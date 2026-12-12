import type { Express, NextFunction, Request, Response } from "express";
import multer from "multer";
import path from "path";
import pool, { ensureBaseTables } from "./db";
import { requireAdminSession } from "./adminAuth";
import {
  computeQuestionHash,
  normalizeDifficulty,
  normalizeDisplayText,
  parseQuestionBankWorkbook,
  type CorrectOptionLetter,
  type DifficultyLevel,
  type ParsedQuestionRow,
} from "./lib/questionBankParser";
import { invalidateQuestionBankCache } from "./services/questionBankSelector";

const ALLOWED_EXTENSIONS = new Set([".xlsx", ".xls", ".csv"]);
const INSERT_CHUNK_SIZE = 1000;
const HIERARCHY_CHUNK_SIZE = 2000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error("Only .xlsx, .xls, and .csv files are supported."));
      return;
    }
    cb(null, true);
  },
});

function handleExcelUploadMiddleware(req: Request, res: Response, next: NextFunction) {
  upload.single("file")(req, res, (err: any) => {
    if (err) {
      return res.status(400).json({
        error: err?.message || "Invalid file upload",
      });
    }
    if (!req.file) {
      return res.status(400).json({ error: "Please select an Excel (.xlsx/.xls) or CSV file." });
    }
    next();
  });
}

function parseClassLevel(raw: unknown): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1 || num > 12) {
    return null;
  }
  return num;
}

function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

export interface ImportQuestionsResult {
  batchId: string;
  classId: string;
  classLevel: number;
  fileName: string;
  sheetName: string;
  totalRows: number;
  validRowCount: number;
  insertedCount: number;
  skippedCount: number;
  inFileDuplicateCount: number;
  dbDuplicateCount: number;
  errorCount: number;
  errors: Array<{ rowNumber: number; reason: string }>;
  folderSummary: {
    subjectsTouched: number;
    chaptersTouched: number;
    topicsTouched: number;
    difficultiesTouched: number;
  };
}

export async function importParsedQuestionBankRows(params: {
  classLevel: number;
  fileName: string;
  uploadedBy: string | null;
  sheetName: string;
  totalRows: number;
  validRows: ParsedQuestionRow[];
  inFileDuplicateCount: number;
  errorCount: number;
  errors: Array<{ rowNumber: number; reason: string }>;
}): Promise<ImportQuestionsResult> {
  await ensureBaseTables();

  const {
    classLevel,
    fileName,
    uploadedBy,
    sheetName,
    totalRows,
    validRows,
    inFileDuplicateCount,
    errorCount,
    errors,
  } = params;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1. Class Folder
    const classRes = await client.query<{ id: string }>(
      `INSERT INTO "question_bank_classes" ("class_level", "name")
       VALUES ($1, $2)
       ON CONFLICT ("class_level")
       DO UPDATE SET "name" = EXCLUDED."name"
       RETURNING "id"`,
      [classLevel, `Class ${classLevel}`],
    );
    const classId = classRes.rows[0].id;

    // 2. Subject Folders under Class
    const subjectMap = new Map<string, string>(); // subjectKey -> subjectId
    const uniqueSubjects = new Map<string, string>();
    for (const row of validRows) {
      if (!uniqueSubjects.has(row.subjectKey)) {
        uniqueSubjects.set(row.subjectKey, row.subject);
      }
    }

    if (uniqueSubjects.size > 0) {
      const subjectEntries = Array.from(uniqueSubjects.entries());
      for (const chunk of chunkArray(subjectEntries, HIERARCHY_CHUNK_SIZE)) {
        const res = await client.query<{ id: string; subject_key: string }>(
          `INSERT INTO "question_bank_subjects" ("class_id", "name", "subject_key")
           SELECT $1, t.name, t.subject_key
           FROM UNNEST($2::varchar[], $3::varchar[]) AS t(name, subject_key)
           ON CONFLICT ("class_id", "subject_key")
           DO UPDATE SET "name" = COALESCE(NULLIF("question_bank_subjects"."name", ''), EXCLUDED."name")
           RETURNING "id", "subject_key"`,
          [
            classId,
            chunk.map(([, name]) => name),
            chunk.map(([key]) => key),
          ],
        );
        for (const r of res.rows) {
          subjectMap.set(r.subject_key, r.id);
        }
      }
    }

    // 3. Chapter Folders under Subject
    const chapterMap = new Map<string, string>(); // `${subjectId}::${chapterNoKey}` -> chapterId
    const uniqueChapters = new Map<
      string,
      { subjectId: string; chapterNo: string; chapterNoKey: string; chapterName: string }
    >();
    for (const row of validRows) {
      const subjectId = subjectMap.get(row.subjectKey)!;
      const key = `${subjectId}::${row.chapterNoKey}`;
      if (!uniqueChapters.has(key)) {
        uniqueChapters.set(key, {
          subjectId,
          chapterNo: row.chapterNo,
          chapterNoKey: row.chapterNoKey,
          chapterName: row.chapterName,
        });
      }
    }

    if (uniqueChapters.size > 0) {
      const chapterItems = Array.from(uniqueChapters.values());
      for (const chunk of chunkArray(chapterItems, HIERARCHY_CHUNK_SIZE)) {
        const res = await client.query<{
          id: string;
          subject_id: string;
          chapter_no_key: string;
        }>(
          `INSERT INTO "question_bank_chapters" ("subject_id", "chapter_no", "chapter_no_key", "chapter_name")
           SELECT t.subject_id, t.chapter_no, t.chapter_no_key, t.chapter_name
           FROM UNNEST($1::varchar[], $2::varchar[], $3::varchar[], $4::text[])
             AS t(subject_id, chapter_no, chapter_no_key, chapter_name)
           ON CONFLICT ("subject_id", "chapter_no_key")
           DO UPDATE SET "chapter_name" = COALESCE(NULLIF("question_bank_chapters"."chapter_name", ''), EXCLUDED."chapter_name")
           RETURNING "id", "subject_id", "chapter_no_key"`,
          [
            chunk.map((c) => c.subjectId),
            chunk.map((c) => c.chapterNo),
            chunk.map((c) => c.chapterNoKey),
            chunk.map((c) => c.chapterName),
          ],
        );
        for (const r of res.rows) {
          chapterMap.set(`${r.subject_id}::${r.chapter_no_key}`, r.id);
        }
      }
    }

    // 4a. Parent Topic Folders (only when separate Topic + Sub-topic columns exist)
    const parentTopicMap = new Map<string, string>(); // `${chapterId}::${parentTopicKey}` -> parentTopicId
    const uniqueParentTopics = new Map<
      string,
      { chapterId: string; name: string; topicKey: string }
    >();
    for (const row of validRows) {
      if (!row.parentTopicName || !row.parentTopicKey) continue;
      const subjectId = subjectMap.get(row.subjectKey)!;
      const chapterId = chapterMap.get(`${subjectId}::${row.chapterNoKey}`)!;
      const pKey = `${chapterId}::${row.parentTopicKey}`;
      if (!uniqueParentTopics.has(pKey)) {
        uniqueParentTopics.set(pKey, {
          chapterId,
          name: row.parentTopicName,
          topicKey: row.parentTopicKey,
        });
      }
    }

    if (uniqueParentTopics.size > 0) {
      const parentItems = Array.from(uniqueParentTopics.values());
      for (const chunk of chunkArray(parentItems, HIERARCHY_CHUNK_SIZE)) {
        const res = await client.query<{ id: string; chapter_id: string; topic_key: string }>(
          `INSERT INTO "question_bank_topics" ("chapter_id", "parent_topic_id", "parent_topic_key", "name", "topic_key")
           SELECT t.chapter_id, NULL, '', t.name, t.topic_key
           FROM UNNEST($1::varchar[], $2::text[], $3::text[])
             AS t(chapter_id, name, topic_key)
           ON CONFLICT ("chapter_id", "parent_topic_key", "topic_key")
           DO UPDATE SET "name" = COALESCE(NULLIF("question_bank_topics"."name", ''), EXCLUDED."name")
           RETURNING "id", "chapter_id", "topic_key"`,
          [
            chunk.map((p) => p.chapterId),
            chunk.map((p) => p.name),
            chunk.map((p) => p.topicKey),
          ],
        );
        for (const r of res.rows) {
          parentTopicMap.set(`${r.chapter_id}::${r.topic_key}`, r.id);
        }
      }
    }

    // 4b. Leaf Topic / Sub-topic Folders under Chapter (and optional Parent Topic)
    const topicMap = new Map<string, string>(); // `${chapterId}::${parentTopicKey}::${topicKey}` -> topicId
    const uniqueTopics = new Map<
      string,
      {
        chapterId: string;
        parentTopicId: string;
        parentTopicKey: string;
        name: string;
        topicKey: string;
      }
    >();
    for (const row of validRows) {
      const subjectId = subjectMap.get(row.subjectKey)!;
      const chapterId = chapterMap.get(`${subjectId}::${row.chapterNoKey}`)!;
      const parentTopicId = row.parentTopicKey
        ? parentTopicMap.get(`${chapterId}::${row.parentTopicKey}`) || ""
        : "";
      const compositeKey = `${chapterId}::${row.parentTopicKey}::${row.topicKey}`;
      if (!uniqueTopics.has(compositeKey)) {
        uniqueTopics.set(compositeKey, {
          chapterId,
          parentTopicId,
          parentTopicKey: row.parentTopicKey,
          name: row.topicName,
          topicKey: row.topicKey,
        });
      }
    }

    if (uniqueTopics.size > 0) {
      const topicItems = Array.from(uniqueTopics.values());
      for (const chunk of chunkArray(topicItems, HIERARCHY_CHUNK_SIZE)) {
        const res = await client.query<{
          id: string;
          chapter_id: string;
          parent_topic_key: string;
          topic_key: string;
        }>(
          `INSERT INTO "question_bank_topics" ("chapter_id", "parent_topic_id", "parent_topic_key", "name", "topic_key")
           SELECT t.chapter_id, NULLIF(t.parent_topic_id, ''), t.parent_topic_key, t.name, t.topic_key
           FROM UNNEST($1::varchar[], $2::text[], $3::text[], $4::text[], $5::text[])
             AS t(chapter_id, parent_topic_id, parent_topic_key, name, topic_key)
           ON CONFLICT ("chapter_id", "parent_topic_key", "topic_key")
           DO UPDATE SET "name" = COALESCE(NULLIF("question_bank_topics"."name", ''), EXCLUDED."name")
           RETURNING "id", "chapter_id", "parent_topic_key", "topic_key"`,
          [
            chunk.map((t) => t.chapterId),
            chunk.map((t) => t.parentTopicId),
            chunk.map((t) => t.parentTopicKey),
            chunk.map((t) => t.name),
            chunk.map((t) => t.topicKey),
          ],
        );
        for (const r of res.rows) {
          topicMap.set(`${r.chapter_id}::${r.parent_topic_key}::${r.topic_key}`, r.id);
        }
      }
    }

    // 5. Difficulty Folders under Topic / Sub-topic
    const difficultyMap = new Map<string, string>(); // `${topicId}::${level}` -> difficultyId
    const uniqueDifficulties = new Map<string, { topicId: string; level: DifficultyLevel }>();
    for (const row of validRows) {
      const subjectId = subjectMap.get(row.subjectKey)!;
      const chapterId = chapterMap.get(`${subjectId}::${row.chapterNoKey}`)!;
      const topicId = topicMap.get(`${chapterId}::${row.parentTopicKey}::${row.topicKey}`)!;
      const diffKey = `${topicId}::${row.difficulty}`;
      if (!uniqueDifficulties.has(diffKey)) {
        uniqueDifficulties.set(diffKey, { topicId, level: row.difficulty });
      }
    }

    if (uniqueDifficulties.size > 0) {
      const diffItems = Array.from(uniqueDifficulties.values());
      for (const chunk of chunkArray(diffItems, HIERARCHY_CHUNK_SIZE)) {
        const res = await client.query<{ id: string; topic_id: string; level: string }>(
          `INSERT INTO "question_bank_difficulties" ("topic_id", "level")
           SELECT t.topic_id, t.level
           FROM UNNEST($1::varchar[], $2::varchar[]) AS t(topic_id, level)
           ON CONFLICT ("topic_id", "level")
           DO UPDATE SET "level" = EXCLUDED."level"
           RETURNING "id", "topic_id", "level"`,
          [chunk.map((d) => d.topicId), chunk.map((d) => d.level)],
        );
        for (const r of res.rows) {
          difficultyMap.set(`${r.topic_id}::${r.level}`, r.id);
        }
      }
    }

    // 6. Create Upload Batch Record
    const batchRes = await client.query<{ id: string }>(
      `INSERT INTO "question_bank_upload_batches" (
         "class_id", "class_level", "file_name", "uploaded_by",
         "total_rows", "inserted_count", "skipped_count", "error_count", "errors_json"
       )
       VALUES ($1, $2, $3, $4, $5, 0, 0, $6, $7)
       RETURNING "id"`,
      [classId, classLevel, fileName, uploadedBy, totalRows, errorCount, JSON.stringify(errors)],
    );
    const batchId = batchRes.rows[0].id;

    // 7. Insert Questions in chunks (deduplicating against same difficulty bucket)
    let insertedCount = 0;
    let dbDuplicateCount = 0;

    for (const chunk of chunkArray(validRows, INSERT_CHUNK_SIZE)) {
      const classIds: string[] = [];
      const subjectIds: string[] = [];
      const chapterIds: string[] = [];
      const topicIds: string[] = [];
      const difficultyIds: string[] = [];
      const difficulties: string[] = [];
      const questionTexts: string[] = [];
      const optionAs: string[] = [];
      const optionBs: string[] = [];
      const optionCs: string[] = [];
      const optionDs: string[] = [];
      const correctOptions: string[] = [];
      const correctAnswers: string[] = [];
      const explanations: Array<string | null> = [];
      const questionHashes: string[] = [];
      const batchIds: string[] = [];

      for (const row of chunk) {
        const subjectId = subjectMap.get(row.subjectKey)!;
        const chapterId = chapterMap.get(`${subjectId}::${row.chapterNoKey}`)!;
        const topicId = topicMap.get(`${chapterId}::${row.parentTopicKey}::${row.topicKey}`)!;
        const difficultyId = difficultyMap.get(`${topicId}::${row.difficulty}`)!;

        classIds.push(classId);
        subjectIds.push(subjectId);
        chapterIds.push(chapterId);
        topicIds.push(topicId);
        difficultyIds.push(difficultyId);
        difficulties.push(row.difficulty);
        questionTexts.push(row.questionText);
        optionAs.push(row.optionA);
        optionBs.push(row.optionB);
        optionCs.push(row.optionC);
        optionDs.push(row.optionD);
        correctOptions.push(row.correctOption);
        correctAnswers.push(row.correctAnswer);
        explanations.push(row.explanation);
        questionHashes.push(row.questionHash);
        batchIds.push(batchId);
      }

      const insertRes = await client.query(
        `INSERT INTO "question_bank_questions" (
           "class_id", "subject_id", "chapter_id", "topic_id", "difficulty_id", "difficulty",
           "question_text", "option_a", "option_b", "option_c", "option_d",
           "correct_option", "correct_answer", "explanation", "question_hash", "upload_batch_id"
         )
         SELECT
           t.class_id, t.subject_id, t.chapter_id, t.topic_id, t.difficulty_id, t.difficulty,
           t.question_text, t.option_a, t.option_b, t.option_c, t.option_d,
           t.correct_option, t.correct_answer, t.explanation, t.question_hash, t.upload_batch_id
         FROM UNNEST(
           $1::varchar[], $2::varchar[], $3::varchar[], $4::varchar[], $5::varchar[], $6::varchar[],
           $7::text[], $8::text[], $9::text[], $10::text[], $11::text[],
           $12::varchar[], $13::text[], $14::text[], $15::varchar[], $16::varchar[]
         ) AS t(
           class_id, subject_id, chapter_id, topic_id, difficulty_id, difficulty,
           question_text, option_a, option_b, option_c, option_d,
           correct_option, correct_answer, explanation, question_hash, upload_batch_id
         )
         ON CONFLICT ("difficulty_id", "question_hash") DO NOTHING`,
        [
          classIds,
          subjectIds,
          chapterIds,
          topicIds,
          difficultyIds,
          difficulties,
          questionTexts,
          optionAs,
          optionBs,
          optionCs,
          optionDs,
          correctOptions,
          correctAnswers,
          explanations,
          questionHashes,
          batchIds,
        ],
      );

      const insertedInChunk = insertRes.rowCount ?? 0;
      insertedCount += insertedInChunk;
      dbDuplicateCount += chunk.length - insertedInChunk;
    }

    const skippedCount = inFileDuplicateCount + dbDuplicateCount;

    await client.query(
      `UPDATE "question_bank_upload_batches"
       SET "inserted_count" = $1, "skipped_count" = $2
       WHERE "id" = $3`,
      [insertedCount, skippedCount, batchId],
    );

    await client.query("COMMIT");
    invalidateQuestionBankCache(classLevel);

    return {
      batchId,
      classId,
      classLevel,
      fileName,
      sheetName,
      totalRows,
      validRowCount: validRows.length,
      insertedCount,
      skippedCount,
      inFileDuplicateCount,
      dbDuplicateCount,
      errorCount,
      errors,
      folderSummary: {
        subjectsTouched: uniqueSubjects.size,
        chaptersTouched: uniqueChapters.size,
        topicsTouched: uniqueTopics.size,
        difficultiesTouched: uniqueDifficulties.size,
      },
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export function registerAdminQuestionBankRoutes(app: Express) {
  // 1. Folder-ID Hierarchy & Summary Counts
  app.get("/api/admin/question-bank/tree", requireAdminSession, async (req: Request, res: Response) => {
    try {
      await ensureBaseTables();

      const requestedClassLevel =
        req.query.classLevel !== undefined && req.query.classLevel !== "" && req.query.classLevel !== "all"
          ? parseClassLevel(req.query.classLevel)
          : null;
      const requestedClassId =
        typeof req.query.classId === "string" && req.query.classId && req.query.classId !== "all"
          ? req.query.classId
          : null;

      const classesRes = await pool.query<{
        id: string;
        class_level: number;
        name: string;
        subject_count: string;
        chapter_count: string;
        topic_count: string;
        question_count: string;
      }>(`
        SELECT
          c.id,
          c.class_level,
          c.name,
          COUNT(DISTINCT s.id)::text AS subject_count,
          COUNT(DISTINCT ch.id)::text AS chapter_count,
          COUNT(DISTINCT t.id)::text AS topic_count,
          COUNT(DISTINCT q.id)::text AS question_count
        FROM "question_bank_classes" c
        LEFT JOIN "question_bank_subjects" s ON s.class_id = c.id
        LEFT JOIN "question_bank_chapters" ch ON ch.subject_id = s.id
        LEFT JOIN "question_bank_topics" t ON t.chapter_id = ch.id
        LEFT JOIN "question_bank_questions" q ON q.class_id = c.id AND q.is_active = true
        GROUP BY c.id, c.class_level, c.name
        ORDER BY c.class_level ASC
      `);

      const classes = classesRes.rows.map((r) => ({
        id: r.id,
        classLevel: r.class_level,
        name: r.name,
        subjectCount: Number(r.subject_count || 0),
        chapterCount: Number(r.chapter_count || 0),
        topicCount: Number(r.topic_count || 0),
        questionCount: Number(r.question_count || 0),
      }));

      const targetClass =
        (requestedClassId && classes.find((c) => c.id === requestedClassId)) ||
        (requestedClassLevel !== null && classes.find((c) => c.classLevel === requestedClassLevel)) ||
        (requestedClassId || requestedClassLevel !== null ? null : classes[0] ?? null);

      if (!targetClass) {
        return res.json({
          classes,
          selectedClassId: null,
          subjects: [],
          chapters: [],
          topics: [],
          difficulties: [],
        });
      }

      const [subjectsRes, chaptersRes, topicsRes, difficultiesRes] = await Promise.all([
        pool.query<{ id: string; class_id: string; name: string; question_count: string }>(
          `SELECT s.id, s.class_id, s.name, COUNT(q.id)::text AS question_count
           FROM "question_bank_subjects" s
           LEFT JOIN "question_bank_questions" q ON q.subject_id = s.id AND q.is_active = true
           WHERE s.class_id = $1
           GROUP BY s.id, s.class_id, s.name
           ORDER BY s.name ASC`,
          [targetClass.id],
        ),
        pool.query<{
          id: string;
          subject_id: string;
          chapter_no: string;
          chapter_name: string;
          question_count: string;
        }>(
          `SELECT ch.id, ch.subject_id, ch.chapter_no, ch.chapter_name, COUNT(q.id)::text AS question_count
           FROM "question_bank_chapters" ch
           INNER JOIN "question_bank_subjects" s ON s.id = ch.subject_id
           LEFT JOIN "question_bank_questions" q ON q.chapter_id = ch.id AND q.is_active = true
           WHERE s.class_id = $1
           GROUP BY ch.id, ch.subject_id, ch.chapter_no, ch.chapter_name
           ORDER BY
             CASE WHEN ch.chapter_no ~ '^[0-9]+$' THEN 0 ELSE 1 END,
             CASE WHEN ch.chapter_no ~ '^[0-9]+$' THEN ch.chapter_no::integer ELSE 0 END,
             ch.chapter_no ASC`,
          [targetClass.id],
        ),
        pool.query<{
          id: string;
          chapter_id: string;
          parent_topic_id: string | null;
          name: string;
          question_count: string;
        }>(
          `SELECT t.id, t.chapter_id, t.parent_topic_id, t.name, COUNT(q.id)::text AS question_count
           FROM "question_bank_topics" t
           INNER JOIN "question_bank_chapters" ch ON ch.id = t.chapter_id
           INNER JOIN "question_bank_subjects" s ON s.id = ch.subject_id
           LEFT JOIN "question_bank_questions" q ON q.topic_id = t.id AND q.is_active = true
           WHERE s.class_id = $1
           GROUP BY t.id, t.chapter_id, t.parent_topic_id, t.name
           ORDER BY t.name ASC`,
          [targetClass.id],
        ),
        pool.query<{
          id: string;
          topic_id: string;
          level: DifficultyLevel;
          question_count: string;
        }>(
          `SELECT d.id, d.topic_id, d.level, COUNT(q.id)::text AS question_count
           FROM "question_bank_difficulties" d
           INNER JOIN "question_bank_topics" t ON t.id = d.topic_id
           INNER JOIN "question_bank_chapters" ch ON ch.id = t.chapter_id
           INNER JOIN "question_bank_subjects" s ON s.id = ch.subject_id
           LEFT JOIN "question_bank_questions" q ON q.difficulty_id = d.id AND q.is_active = true
           WHERE s.class_id = $1
           GROUP BY d.id, d.topic_id, d.level
           ORDER BY
             CASE d.level WHEN 'Easy' THEN 1 WHEN 'Medium' THEN 2 WHEN 'Hard' THEN 3 ELSE 4 END`,
          [targetClass.id],
        ),
      ]);

      return res.json({
        classes,
        selectedClassId: targetClass.id,
        subjects: subjectsRes.rows.map((r) => ({
          id: r.id,
          classId: r.class_id,
          name: r.name,
          questionCount: Number(r.question_count || 0),
        })),
        chapters: chaptersRes.rows.map((r) => ({
          id: r.id,
          subjectId: r.subject_id,
          chapterNo: r.chapter_no,
          chapterName: r.chapter_name,
          questionCount: Number(r.question_count || 0),
        })),
        topics: topicsRes.rows.map((r) => ({
          id: r.id,
          chapterId: r.chapter_id,
          parentTopicId: r.parent_topic_id,
          name: r.name,
          questionCount: Number(r.question_count || 0),
        })),
        difficulties: difficultiesRes.rows.map((r) => ({
          id: r.id,
          topicId: r.topic_id,
          level: r.level,
          questionCount: Number(r.question_count || 0),
        })),
      });
    } catch (error: any) {
      console.error("[ADMIN QB TREE ERROR]", error);
      return res.status(500).json({ error: error.message || "Failed to load Question Bank tree" });
    }
  });

  // 2. Preview Excel File (validates without writing to DB)
  app.post(
    "/api/admin/question-bank/preview",
    requireAdminSession,
    handleExcelUploadMiddleware,
    async (req: Request, res: Response) => {
      try {
        const classLevel = parseClassLevel(req.body?.classLevel ?? 6);
        if (!classLevel) {
          return res.status(400).json({ error: "Please select a valid Class (1 to 12)." });
        }

        const parsed = parseQuestionBankWorkbook(req.file!.buffer, classLevel, {
          maxErrorSamples: 50,
        });

        return res.json({
          fileName: req.file!.originalname,
          classLevel,
          sheetName: parsed.sheetName,
          totalRows: parsed.totalRows,
          validRowCount: parsed.validRows.length,
          inFileDuplicateCount: parsed.inFileDuplicateCount,
          errorCount: parsed.errorCount,
          errors: parsed.errors,
          breakdown: parsed.breakdown,
          excludedColumns: ["Q ID", "Textbook", "Key Check"],
          sampleRows: parsed.validRows.slice(0, 5).map((r) => ({
            rowNumber: r.rowNumber,
            subject: r.subject,
            chapterNo: r.chapterNo,
            chapterName: r.chapterName,
            topicName: r.parentTopicName ? `${r.parentTopicName} -> ${r.topicName}` : r.topicName,
            difficulty: r.difficulty,
            questionText: r.questionText,
            correctOption: r.correctOption,
          })),
        });
      } catch (error: any) {
        console.error("[ADMIN QB PREVIEW ERROR]", error);
        return res.status(400).json({ error: error.message || "Failed to parse Excel file" });
      }
    },
  );

  // 3. Upload & Import Excel File into Normalized Folder Hierarchy
  app.post(
    "/api/admin/question-bank/upload",
    requireAdminSession,
    handleExcelUploadMiddleware,
    async (req: Request, res: Response) => {
      try {
        const classLevel = parseClassLevel(req.body?.classLevel);
        if (!classLevel) {
          return res.status(400).json({ error: "Please select a valid Class (1 to 12)." });
        }

        const parsed = parseQuestionBankWorkbook(req.file!.buffer, classLevel, {
          maxErrorSamples: 100,
        });

        if (parsed.validRows.length === 0) {
          return res.status(400).json({
            error: "No valid questions found in the uploaded file.",
            details: parsed.errors.slice(0, 10),
          });
        }

        const adminEmail = (req as any).session?.admin?.email ?? null;
        const result = await importParsedQuestionBankRows({
          classLevel,
          fileName: req.file!.originalname || "upload.xlsx",
          uploadedBy: adminEmail,
          sheetName: parsed.sheetName,
          totalRows: parsed.totalRows,
          validRows: parsed.validRows,
          inFileDuplicateCount: parsed.inFileDuplicateCount,
          errorCount: parsed.errorCount,
          errors: parsed.errors,
        });

        return res.status(201).json(result);
      } catch (error: any) {
        console.error("[ADMIN QB UPLOAD ERROR]", error);
        return res.status(500).json({ error: error.message || "Failed to import Question Bank file" });
      }
    },
  );

  // 4. Paginated & Filtered Question Browser
  app.get("/api/admin/question-bank/questions", requireAdminSession, async (req: Request, res: Response) => {
    try {
      await ensureBaseTables();

      const {
        classId,
        classLevel,
        subjectId,
        chapterId,
        topicId,
        difficultyId,
        difficulty,
        search,
      } = req.query;

      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
      const offset = (page - 1) * limit;

      const conditions: string[] = [`q.is_active = true`];
      const values: any[] = [];
      const addCondition = (sqlFragment: string, val: any) => {
        values.push(val);
        conditions.push(sqlFragment.replace("?", `$${values.length}`));
      };

      if (typeof classId === "string" && classId && classId !== "all") {
        addCondition("q.class_id = ?", classId);
      } else if (classLevel !== undefined && classLevel !== "" && classLevel !== "all") {
        const parsedLevel = parseClassLevel(classLevel);
        if (parsedLevel !== null) {
          addCondition("c.class_level = ?", parsedLevel);
        }
      }

      if (typeof subjectId === "string" && subjectId && subjectId !== "all") {
        addCondition("q.subject_id = ?", subjectId);
      }
      if (typeof chapterId === "string" && chapterId && chapterId !== "all") {
        addCondition("q.chapter_id = ?", chapterId);
      }
      if (typeof topicId === "string" && topicId && topicId !== "all") {
        values.push(topicId);
        const idx = values.length;
        conditions.push(`(q.topic_id = $${idx} OR t.parent_topic_id = $${idx})`);
      }
      if (typeof difficultyId === "string" && difficultyId && difficultyId !== "all") {
        addCondition("q.difficulty_id = ?", difficultyId);
      }
      if (typeof difficulty === "string" && difficulty && difficulty !== "all") {
        const normDiff = normalizeDifficulty(difficulty);
        if (normDiff) {
          addCondition("q.difficulty = ?", normDiff);
        }
      }
      if (typeof search === "string" && search.trim()) {
        const term = `%${search.trim()}%`;
        values.push(term);
        const idx = values.length;
        conditions.push(
          `(q.question_text ILIKE $${idx} OR q.option_a ILIKE $${idx} OR q.option_b ILIKE $${idx} OR q.option_c ILIKE $${idx} OR q.option_d ILIKE $${idx} OR q.correct_answer ILIKE $${idx} OR t.name ILIKE $${idx})`,
        );
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

      const countQuery = `
        SELECT COUNT(*)::integer AS total
        FROM "question_bank_questions" q
        INNER JOIN "question_bank_classes" c ON c.id = q.class_id
        INNER JOIN "question_bank_topics" t ON t.id = q.topic_id
        ${whereClause}
      `;

      const listQuery = `
        SELECT
          q.id,
          q.class_id,
          c.class_level,
          c.name AS class_name,
          q.subject_id,
          s.name AS subject_name,
          q.chapter_id,
          ch.chapter_no,
          ch.chapter_name,
          q.topic_id,
          t.parent_topic_id,
          pt.name AS parent_topic_name,
          t.name AS topic_name,
          q.difficulty_id,
          q.difficulty,
          q.question_text,
          q.option_a,
          q.option_b,
          q.option_c,
          q.option_d,
          q.correct_option,
          q.correct_answer,
          q.explanation,
          q.upload_batch_id,
          q.created_at,
          q.updated_at
        FROM "question_bank_questions" q
        INNER JOIN "question_bank_classes" c ON c.id = q.class_id
        INNER JOIN "question_bank_subjects" s ON s.id = q.subject_id
        INNER JOIN "question_bank_chapters" ch ON ch.id = q.chapter_id
        INNER JOIN "question_bank_topics" t ON t.id = q.topic_id
        LEFT JOIN "question_bank_topics" pt ON pt.id = t.parent_topic_id
        ${whereClause}
        ORDER BY q.created_at DESC, q.id ASC
        LIMIT $${values.length + 1} OFFSET $${values.length + 2}
      `;

      const [countRes, listRes] = await Promise.all([
        pool.query<{ total: number }>(countQuery, values),
        pool.query(listQuery, [...values, limit, offset]),
      ]);

      const total = countRes.rows[0]?.total ?? 0;

      return res.json({
        questions: listRes.rows.map((r) => ({
          id: r.id,
          classId: r.class_id,
          classLevel: r.class_level,
          className: r.class_name,
          subjectId: r.subject_id,
          subjectName: r.subject_name,
          chapterId: r.chapter_id,
          chapterNo: r.chapter_no,
          chapterName: r.chapter_name,
          topicId: r.topic_id,
          parentTopicId: r.parent_topic_id,
          parentTopicName: r.parent_topic_name,
          topicName: r.topic_name,
          difficultyId: r.difficulty_id,
          difficulty: r.difficulty,
          questionText: r.question_text,
          optionA: r.option_a,
          optionB: r.option_b,
          optionC: r.option_c,
          optionD: r.option_d,
          correctOption: r.correct_option,
          correctAnswer: r.correct_answer,
          explanation: r.explanation,
          uploadBatchId: r.upload_batch_id,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        })),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      });
    } catch (error: any) {
      console.error("[ADMIN QB QUESTIONS GET ERROR]", error);
      return res.status(500).json({ error: error.message || "Failed to fetch questions" });
    }
  });

  // 5. Update a Question
  app.patch("/api/admin/question-bank/questions/:id", requireAdminSession, async (req: Request, res: Response) => {
    try {
      await ensureBaseTables();
      const { id } = req.params;

      const existingRes = await pool.query<{
        id: string;
        class_level: number;
        subject_key: string;
        chapter_no_key: string;
        topic_id: string;
        parent_topic_key: string;
        topic_key: string;
        difficulty_id: string;
        difficulty: DifficultyLevel;
        question_text: string;
        option_a: string;
        option_b: string;
        option_c: string;
        option_d: string;
        correct_option: CorrectOptionLetter;
        correct_answer: string;
        explanation: string | null;
      }>(
        `SELECT
           q.id, c.class_level, s.subject_key, ch.chapter_no_key,
           q.topic_id, t.parent_topic_key, t.topic_key, q.difficulty_id,
           q.difficulty, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d,
           q.correct_option, q.correct_answer, q.explanation
         FROM "question_bank_questions" q
         INNER JOIN "question_bank_classes" c ON c.id = q.class_id
         INNER JOIN "question_bank_subjects" s ON s.id = q.subject_id
         INNER JOIN "question_bank_chapters" ch ON ch.id = q.chapter_id
         INNER JOIN "question_bank_topics" t ON t.id = q.topic_id
         WHERE q.id = $1`,
        [id],
      );

      if (existingRes.rowCount === 0) {
        return res.status(404).json({ error: "Question not found" });
      }
      const cur = existingRes.rows[0];

      const nextDifficulty =
        req.body?.difficulty !== undefined
          ? normalizeDifficulty(req.body.difficulty)
          : cur.difficulty;
      if (!nextDifficulty) {
        return res.status(400).json({ error: "Difficulty must be Easy, Medium, or Hard." });
      }

      const nextQuestionText =
        req.body?.questionText !== undefined
          ? normalizeDisplayText(req.body.questionText)
          : cur.question_text;
      const nextOptionA =
        req.body?.optionA !== undefined ? normalizeDisplayText(req.body.optionA) : cur.option_a;
      const nextOptionB =
        req.body?.optionB !== undefined ? normalizeDisplayText(req.body.optionB) : cur.option_b;
      const nextOptionC =
        req.body?.optionC !== undefined ? normalizeDisplayText(req.body.optionC) : cur.option_c;
      const nextOptionD =
        req.body?.optionD !== undefined ? normalizeDisplayText(req.body.optionD) : cur.option_d;

      const rawOpt =
        req.body?.correctOption !== undefined
          ? normalizeDisplayText(req.body.correctOption).toUpperCase()
          : cur.correct_option;
      if (rawOpt !== "A" && rawOpt !== "B" && rawOpt !== "C" && rawOpt !== "D") {
        return res.status(400).json({ error: "Correct option must be A, B, C, or D." });
      }

      if (!nextQuestionText || !nextOptionA || !nextOptionB || !nextOptionC || !nextOptionD) {
        return res.status(400).json({ error: "Question text and all 4 options are required." });
      }

      const optionMap: Record<CorrectOptionLetter, string> = {
        A: nextOptionA,
        B: nextOptionB,
        C: nextOptionC,
        D: nextOptionD,
      };

      const nextCorrectAnswer =
        req.body?.correctAnswer !== undefined && normalizeDisplayText(req.body.correctAnswer)
          ? normalizeDisplayText(req.body.correctAnswer)
          : optionMap[rawOpt];

      const nextExplanation =
        req.body?.explanation !== undefined
          ? normalizeDisplayText(req.body.explanation) || null
          : cur.explanation;

      let nextDifficultyId = cur.difficulty_id;
      if (nextDifficulty !== cur.difficulty) {
        const diffRes = await pool.query<{ id: string }>(
          `INSERT INTO "question_bank_difficulties" ("topic_id", "level")
           VALUES ($1, $2)
           ON CONFLICT ("topic_id", "level") DO UPDATE SET "level" = EXCLUDED."level"
           RETURNING "id"`,
          [cur.topic_id, nextDifficulty],
        );
        nextDifficultyId = diffRes.rows[0].id;
      }

      const nextHash = computeQuestionHash({
        classLevel: cur.class_level,
        subjectKey: cur.subject_key,
        chapterNoKey: cur.chapter_no_key,
        parentTopicKey: cur.parent_topic_key,
        topicKey: cur.topic_key,
        difficulty: nextDifficulty,
        questionText: nextQuestionText,
        optionA: nextOptionA,
        optionB: nextOptionB,
        optionC: nextOptionC,
        optionD: nextOptionD,
      });

      await pool.query(
        `UPDATE "question_bank_questions"
         SET
           "difficulty_id" = $1,
           "difficulty" = $2,
           "question_text" = $3,
           "option_a" = $4,
           "option_b" = $5,
           "option_c" = $6,
           "option_d" = $7,
           "correct_option" = $8,
           "correct_answer" = $9,
           "explanation" = $10,
           "question_hash" = $11,
           "updated_at" = now()
         WHERE "id" = $12`,
        [
          nextDifficultyId,
          nextDifficulty,
          nextQuestionText,
          nextOptionA,
          nextOptionB,
          nextOptionC,
          nextOptionD,
          rawOpt,
          nextCorrectAnswer,
          nextExplanation,
          nextHash,
          id,
        ],
      );

      invalidateQuestionBankCache(cur.class_level);
      return res.json({ message: "Question updated successfully", id });
    } catch (error: any) {
      if (error?.code === "23505") {
        return res.status(409).json({
          error: "A duplicate question with identical text and options already exists in this folder.",
        });
      }
      console.error("[ADMIN QB PATCH ERROR]", error);
      return res.status(500).json({ error: error.message || "Failed to update question" });
    }
  });

  // 6. Delete a single Question
  app.delete("/api/admin/question-bank/questions/:id", requireAdminSession, async (req: Request, res: Response) => {
    try {
      await ensureBaseTables();
      const { id } = req.params;
      const result = await pool.query(`DELETE FROM "question_bank_questions" WHERE "id" = $1`, [id]);
      if (result.rowCount === 0) {
        return res.status(404).json({ error: "Question not found" });
      }
      invalidateQuestionBankCache();
      return res.json({ message: "Question deleted", id });
    } catch (error: any) {
      console.error("[ADMIN QB DELETE ERROR]", error);
      return res.status(500).json({ error: error.message || "Failed to delete question" });
    }
  });

  // 7. Upload Batch History + Batch Rollback
  app.get("/api/admin/question-bank/batches", requireAdminSession, async (_req: Request, res: Response) => {
    try {
      await ensureBaseTables();
      const result = await pool.query(`
        SELECT
          b.id,
          b.class_id,
          b.class_level,
          b.file_name,
          b.uploaded_by,
          b.total_rows,
          b.inserted_count,
          b.skipped_count,
          b.error_count,
          b.created_at,
          COUNT(q.id)::integer AS active_questions_count
        FROM "question_bank_upload_batches" b
        LEFT JOIN "question_bank_questions" q ON q.upload_batch_id = b.id
        GROUP BY b.id
        ORDER BY b.created_at DESC
        LIMIT 50
      `);

      return res.json({
        batches: result.rows.map((r) => ({
          id: r.id,
          classId: r.class_id,
          classLevel: r.class_level,
          fileName: r.file_name,
          uploadedBy: r.uploaded_by,
          totalRows: r.total_rows,
          insertedCount: r.inserted_count,
          skippedCount: r.skipped_count,
          errorCount: r.error_count,
          activeQuestionsCount: r.active_questions_count,
          createdAt: r.created_at,
        })),
      });
    } catch (error: any) {
      console.error("[ADMIN QB BATCHES ERROR]", error);
      return res.status(500).json({ error: error.message || "Failed to load upload history" });
    }
  });

  app.delete("/api/admin/question-bank/batches/:id", requireAdminSession, async (req: Request, res: Response) => {
    try {
      await ensureBaseTables();
      const { id } = req.params;
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const qDel = await client.query(
          `DELETE FROM "question_bank_questions" WHERE "upload_batch_id" = $1`,
          [id],
        );
        const bDel = await client.query(
          `DELETE FROM "question_bank_upload_batches" WHERE "id" = $1`,
          [id],
        );
        if (bDel.rowCount === 0) {
          await client.query("ROLLBACK");
          return res.status(404).json({ error: "Upload batch not found" });
        }
        await client.query("COMMIT");
        invalidateQuestionBankCache();
        return res.json({
          message: "Upload batch and its questions deleted",
          batchId: id,
          deletedQuestions: qDel.rowCount ?? 0,
        });
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    } catch (error: any) {
      console.error("[ADMIN QB BATCH DELETE ERROR]", error);
      return res.status(500).json({ error: error.message || "Failed to delete batch" });
    }
  });
}
