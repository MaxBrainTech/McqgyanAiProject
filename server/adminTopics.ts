import type { Express } from "express";
import pool, { ensureBaseTables } from "./db";
import { requireAdminSession } from "./adminAuth";

export interface LocalizedChapterItem {
  id: number;
  title: {
    english: string;
    hindi: string;
  };
  description: {
    english: string;
    hindi: string;
  };
}

export type ChapterStore = Record<string, LocalizedChapterItem[]>;

export interface SubjectMetadataItem {
  key: string;
  label: string;
  category: "School Subjects (Class 6–9)" | "Science & Secondary (Class 9–12)" | "Languages";
}

export const SUBJECT_METADATA: SubjectMetadataItem[] = [
  // School Subjects (Class 6-9)
  { key: "school_english", label: "English (School)", category: "School Subjects (Class 6–9)" },
  { key: "school_hindi", label: "Hindi (School)", category: "School Subjects (Class 6–9)" },
  { key: "school_mathematics", label: "Mathematics", category: "School Subjects (Class 6–9)" },
  { key: "school_science", label: "Science", category: "School Subjects (Class 6–9)" },
  { key: "school_social_science", label: "Social Science", category: "School Subjects (Class 6–9)" },
  { key: "school_computer", label: "Computer Science", category: "School Subjects (Class 6–9)" },

  // Science & Secondary (Class 9-12)
  { key: "physics", label: "Physics", category: "Science & Secondary (Class 9–12)" },
  { key: "chemistry", label: "Chemistry", category: "Science & Secondary (Class 9–12)" },
  { key: "biology", label: "Biology", category: "Science & Secondary (Class 9–12)" },
  { key: "general", label: "General Science", category: "Science & Secondary (Class 9–12)" },

  // Languages
  { key: "english", label: "English", category: "Languages" },
  { key: "french", label: "French", category: "Languages" },
  { key: "german", label: "German", category: "Languages" },
  { key: "italian", label: "Italian", category: "Languages" },
];

/**
 * Ensures the predefined_topics table is seeded on first run, and syncs
 * the in-memory chaptersStore with the database.
 */
export async function initializePredefinedTopics(chaptersStore: ChapterStore) {
  try {
    await ensureBaseTables();

    const countRes = await pool.query(`SELECT COUNT(*)::int AS count FROM predefined_topics`);
    const existingCount = Number(countRes.rows[0]?.count ?? 0);

    if (existingCount === 0) {
      // Seed all default chapters into predefined_topics
      for (const [subjectKey, items] of Object.entries(chaptersStore)) {
        for (const item of items) {
          await pool.query(
            `INSERT INTO predefined_topics (subject_key, chapter_id, title_en, title_hi, description_en, description_hi)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (subject_key, chapter_id) DO NOTHING`,
            [
              subjectKey,
              item.id,
              item.title.english,
              item.title.hindi,
              item.description.english || "",
              item.description.hindi || "",
            ],
          );
        }
      }
      console.log("[predefined_topics] Seeded default predefined topics into PostgreSQL.");
    } else {
      // Load from DB into in-memory chaptersStore
      const rowsRes = await pool.query(
        `SELECT subject_key, chapter_id, title_en, title_hi, description_en, description_hi
         FROM predefined_topics
         ORDER BY subject_key ASC, chapter_id ASC`,
      );

      // Reset keys present in DB
      const grouped: ChapterStore = {};
      for (const row of rowsRes.rows) {
        const key = String(row.subject_key);
        if (!grouped[key]) {
          grouped[key] = [];
        }
        grouped[key].push({
          id: Number(row.chapter_id),
          title: {
            english: String(row.title_en ?? ""),
            hindi: String(row.title_hi ?? ""),
          },
          description: {
            english: String(row.description_en ?? ""),
            hindi: String(row.description_hi ?? ""),
          },
        });
      }

      for (const key of Object.keys(chaptersStore)) {
        if (grouped[key] && grouped[key].length > 0) {
          chaptersStore[key] = grouped[key];
        } else if (chaptersStore[key]?.length > 0) {
          for (const item of chaptersStore[key]) {
            await pool.query(
              `INSERT INTO predefined_topics (subject_key, chapter_id, title_en, title_hi, description_en, description_hi)
               VALUES ($1, $2, $3, $4, $5, $6)
               ON CONFLICT (subject_key, chapter_id) DO NOTHING`,
              [
                key,
                item.id,
                item.title.english,
                item.title.hindi,
                item.description.english || "",
                item.description.hindi || "",
              ],
            );
          }
          console.log(
            `[predefined_topics] Seeded ${chaptersStore[key].length} missing topics for '${key}' into PostgreSQL.`,
          );
        } else {
          chaptersStore[key] = [];
        }
      }
      for (const key of Object.keys(grouped)) {
        if (!chaptersStore[key]) {
          chaptersStore[key] = grouped[key];
        }
      }

      console.log(`[predefined_topics] Synced ${rowsRes.rows.length} topics from PostgreSQL.`);
    }
  } catch (err) {
    console.error("[predefined_topics] Initialization failed (using in-memory defaults):", err);
  }
}

export function registerAdminTopicRoutes(app: Express, chaptersStore: ChapterStore) {
  // List all subjects and their predefined topics
  app.get("/api/admin/topics", requireAdminSession, async (req, res) => {
    try {
      const subjects = SUBJECT_METADATA.map((meta) => ({
        ...meta,
        topics: chaptersStore[meta.key] || [],
      }));

      // Include any extra subject keys that might exist dynamically
      const knownKeys = new Set(SUBJECT_METADATA.map((m) => m.key));
      for (const key of Object.keys(chaptersStore)) {
        if (!knownKeys.has(key)) {
          subjects.push({
            key,
            label: key,
            category: "School Subjects (Class 6–9)",
            topics: chaptersStore[key] || [],
          });
        }
      }

      return res.json({ subjects });
    } catch (error: any) {
      console.error("[ADMIN TOPICS GET ERROR]", error);
      return res.status(500).json({ error: "Failed to load predefined topics" });
    }
  });

  // Add a new predefined topic to a subject
  app.post("/api/admin/topics", requireAdminSession, async (req, res) => {
    try {
      const subjectKey = String(req.body?.subjectKey ?? "").trim().toLowerCase();
      const titleEn = String(req.body?.titleEn ?? "").trim();
      const titleHi = String(req.body?.titleHi ?? "").trim() || titleEn;
      const descriptionEn = String(req.body?.descriptionEn ?? "").trim();
      const descriptionHi = String(req.body?.descriptionHi ?? "").trim() || descriptionEn;

      if (!subjectKey) {
        return res.status(400).json({ error: "Subject key is required" });
      }
      if (!titleEn) {
        return res.status(400).json({ error: "Topic title (English) is required" });
      }

      await ensureBaseTables();

      const currentList = chaptersStore[subjectKey] || [];
      const maxMemId = currentList.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0);

      const dbMaxRes = await pool.query(
        `SELECT COALESCE(MAX(chapter_id), 0)::int AS max_id FROM predefined_topics WHERE subject_key = $1`,
        [subjectKey],
      );
      const maxDbId = Number(dbMaxRes.rows[0]?.max_id ?? 0);
      const nextChapterId = Math.max(maxMemId, maxDbId) + 1;

      await pool.query(
        `INSERT INTO predefined_topics (subject_key, chapter_id, title_en, title_hi, description_en, description_hi, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
        [subjectKey, nextChapterId, titleEn, titleHi, descriptionEn, descriptionHi],
      );

      const newItem: LocalizedChapterItem = {
        id: nextChapterId,
        title: { english: titleEn, hindi: titleHi },
        description: { english: descriptionEn, hindi: descriptionHi },
      };

      if (!chaptersStore[subjectKey]) {
        chaptersStore[subjectKey] = [];
      }
      chaptersStore[subjectKey].push(newItem);

      return res.status(201).json({
        subjectKey,
        topic: newItem,
        message: "Predefined topic added successfully",
      });
    } catch (error: any) {
      console.error("[ADMIN TOPICS CREATE ERROR]", error);
      return res.status(500).json({ error: "Failed to add predefined topic" });
    }
  });

  // Update an existing predefined topic
  app.patch("/api/admin/topics/:subjectKey/:chapterId", requireAdminSession, async (req, res) => {
    try {
      const subjectKey = String(req.params.subjectKey ?? "").trim().toLowerCase();
      const chapterId = Number(req.params.chapterId);

      if (!subjectKey || !Number.isFinite(chapterId) || chapterId <= 0) {
        return res.status(400).json({ error: "Invalid subject key or chapter ID" });
      }

      const titleEn = String(req.body?.titleEn ?? "").trim();
      const titleHi = String(req.body?.titleHi ?? "").trim() || titleEn;
      const descriptionEn = String(req.body?.descriptionEn ?? "").trim();
      const descriptionHi = String(req.body?.descriptionHi ?? "").trim() || descriptionEn;

      if (!titleEn) {
        return res.status(400).json({ error: "Topic title (English) is required" });
      }

      await ensureBaseTables();

      const updateRes = await pool.query(
        `UPDATE predefined_topics
         SET title_en = $1,
             title_hi = $2,
             description_en = $3,
             description_hi = $4,
             updated_at = NOW()
         WHERE subject_key = $5 AND chapter_id = $6
         RETURNING *`,
        [titleEn, titleHi, descriptionEn, descriptionHi, subjectKey, chapterId],
      );

      if (updateRes.rowCount === 0) {
        // Fallback insert if row wasn't in DB yet
        await pool.query(
          `INSERT INTO predefined_topics (subject_key, chapter_id, title_en, title_hi, description_en, description_hi, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW())
           ON CONFLICT (subject_key, chapter_id) DO UPDATE SET
             title_en = EXCLUDED.title_en,
             title_hi = EXCLUDED.title_hi,
             description_en = EXCLUDED.description_en,
             description_hi = EXCLUDED.description_hi,
             updated_at = NOW()`,
          [subjectKey, chapterId, titleEn, titleHi, descriptionEn, descriptionHi],
        );
      }

      const updatedItem: LocalizedChapterItem = {
        id: chapterId,
        title: { english: titleEn, hindi: titleHi },
        description: { english: descriptionEn, hindi: descriptionHi },
      };

      const list = chaptersStore[subjectKey] || [];
      const index = list.findIndex((item) => Number(item.id) === chapterId);
      if (index >= 0) {
        list[index] = updatedItem;
      } else {
        list.push(updatedItem);
      }
      chaptersStore[subjectKey] = list;

      return res.json({
        subjectKey,
        topic: updatedItem,
        message: "Predefined topic updated successfully",
      });
    } catch (error: any) {
      console.error("[ADMIN TOPICS UPDATE ERROR]", error);
      return res.status(500).json({ error: "Failed to update predefined topic" });
    }
  });

  // Delete a predefined topic
  app.delete("/api/admin/topics/:subjectKey/:chapterId", requireAdminSession, async (req, res) => {
    try {
      const subjectKey = String(req.params.subjectKey ?? "").trim().toLowerCase();
      const chapterId = Number(req.params.chapterId);

      if (!subjectKey || !Number.isFinite(chapterId) || chapterId <= 0) {
        return res.status(400).json({ error: "Invalid subject key or chapter ID" });
      }

      await ensureBaseTables();

      await pool.query(
        `DELETE FROM predefined_topics WHERE subject_key = $1 AND chapter_id = $2`,
        [subjectKey, chapterId],
      );

      if (chaptersStore[subjectKey]) {
        chaptersStore[subjectKey] = chaptersStore[subjectKey].filter(
          (item) => Number(item.id) !== chapterId,
        );
      }

      return res.json({
        success: true,
        subjectKey,
        chapterId,
        message: "Predefined topic deleted successfully",
      });
    } catch (error: any) {
      console.error("[ADMIN TOPICS DELETE ERROR]", error);
      return res.status(500).json({ error: "Failed to delete predefined topic" });
    }
  });
}
