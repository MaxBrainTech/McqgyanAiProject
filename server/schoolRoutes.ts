import type { Express, Request, Response } from "express";
import bcrypt from "bcrypt";
import { randomUUID } from "crypto";
import pool from "./db";
import {
  generateSchoolToken,
  requireSchoolAuth,
  requireAdminAuth,
  setAuthCookie,
  type SchoolTokenPayload,
} from "./lib/authTokens";
import {
  getSchoolTableNames,
  provisionSchoolTables,
  sanitizeSchoolPrefix,
} from "./schoolProvisioning";
import { generateTestQuestionsBatch, getModelForDifficulty } from "./openai";
import {
  validateCurriculumSelection,
  type CurriculumSelection,
} from "@shared/curriculum";

function buildTablePrefix(schoolName: string): string {
  const slug = schoolName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 22);
  const suffix = randomUUID().replace(/-/g, "").slice(0, 8);
  return sanitizeSchoolPrefix(`school_${slug || "inst"}_${suffix}`);
}

export function registerSchoolRoutes(app: Express) {
  // 1. School submits credentials -> saved as unapproved (is_approved = false)
  app.post("/api/school/register", async (req: Request, res: Response) => {
    try {
      const {
        schoolName,
        username,
        email,
        password,
        board,
        phone,
        address,
        city,
        state,
        country,
        defaultLanguage,
      } = req.body || {};

      if (
        !schoolName?.trim() ||
        !username?.trim() ||
        !email?.trim() ||
        !password
      ) {
        return res.status(400).json({
          error: "School name, username, email, and password are required.",
        });
      }

      const normalizedEmail = String(email).trim().toLowerCase();
      const normalizedUsername = String(username).trim().toLowerCase();

      const existing = await pool.query(
        `SELECT id FROM schools WHERE LOWER(email) = $1 OR LOWER(username) = $2 LIMIT 1`,
        [normalizedEmail, normalizedUsername],
      );

      if (existing.rows.length > 0) {
        return res.status(409).json({
          error: "A school request with this email or username already exists.",
        });
      }

      const passwordHash = await bcrypt.hash(String(password), 10);
      const schoolCode = `SCH-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const tablePrefix = buildTablePrefix(schoolName);

      const inserted = await pool.query(
        `INSERT INTO schools
          (school_code, school_name, username, email, password_hash, board, phone, address, city, state, country, default_language, table_prefix, is_approved)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, FALSE)
         RETURNING id, school_code, school_name, username, email, board, is_approved, created_at`,
        [
          schoolCode,
          schoolName.trim(),
          normalizedUsername,
          normalizedEmail,
          passwordHash,
          board?.trim() || "CBSE",
          phone?.trim() || null,
          address?.trim() || null,
          city?.trim() || null,
          state?.trim() || null,
          country?.trim() || "India",
          defaultLanguage === "hindi" ? "hindi" : "english",
          tablePrefix,
        ],
      );

      return res.status(201).json({
        school: inserted.rows[0],
        message:
          "School credentials submitted. Access will be enabled once approved by an admin.",
      });
    } catch (error) {
      console.error("[SCHOOL REGISTER ERROR]", error);
      return res
        .status(500)
        .json({ error: "Failed to submit school credentials" });
    }
  });

  // 2. Admin lists schools (pending + approved)
  app.get(
    "/api/admin/schools",
    requireAdminAuth,
    async (_req: Request, res: Response) => {
      try {
        const result = await pool.query(
          `SELECT id, school_code, school_name, username, email, board, phone, city, state, table_prefix, is_approved, approved_at, created_at
         FROM schools
         ORDER BY created_at DESC`,
        );
        return res.json(result.rows);
      } catch (error) {
        console.error("[ADMIN SCHOOLS LIST ERROR]", error);
        return res.status(500).json({ error: "Failed to fetch schools" });
      }
    },
  );

  // 3. Admin approves school -> provisions separate tables for that school
  app.patch(
    "/api/admin/schools/:schoolId/approve",
    requireAdminAuth,
    async (req: Request, res: Response) => {
      try {
        const { schoolId } = req.params;
        const found = await pool.query(`SELECT * FROM schools WHERE id = $1`, [
          schoolId,
        ]);

        if (found.rows.length === 0) {
          return res.status(404).json({ error: "School not found" });
        }

        const school = found.rows[0];
        const tables = await provisionSchoolTables(school);

        const updated = await pool.query(
          `UPDATE schools
           SET is_approved = TRUE, approved_at = NOW(), updated_at = NOW()
           WHERE id = $1
           RETURNING id, school_code, school_name, username, email, board, table_prefix, is_approved, approved_at`,
          [schoolId],
        );

        return res.json({
          school: updated.rows[0],
          provisionedTables: tables,
          message: "School approved and dedicated database tables provisioned.",
        });
      } catch (error) {
        console.error("[ADMIN APPROVE SCHOOL ERROR]", error);
        return res.status(500).json({ error: "Failed to approve school" });
      }
    },
  );

  // 4. School Login (only succeeds if is_approved = true)
  app.post("/api/school/login", async (req: Request, res: Response) => {
    try {
      const identifier = String(req.body?.username ?? req.body?.email ?? "")
        .trim()
        .toLowerCase();
      const password = String(req.body?.password ?? "");

      if (!identifier || !password) {
        return res
          .status(400)
          .json({ error: "Username/email and password are required." });
      }

      const result = await pool.query(
        `SELECT * FROM schools WHERE LOWER(username) = $1 OR LOWER(email) = $1 LIMIT 1`,
        [identifier],
      );

      if (result.rows.length === 0) {
        return res.status(401).json({ error: "Invalid school credentials." });
      }

      const school = result.rows[0];
      const isMatch = await bcrypt.compare(password, school.password_hash);
      if (!isMatch) {
        return res.status(401).json({ error: "Invalid school credentials." });
      }

      if (!school.is_approved) {
        return res.status(403).json({
          error:
            "Your school account is awaiting admin approval before dashboard access is enabled.",
          pendingApproval: true,
        });
      }

      // Ensure tables exist
      await provisionSchoolTables(school);

      const token = generateSchoolToken({
        id: school.id,
        email: school.email,
        username: school.username,
        schoolName: school.school_name,
        tablePrefix: school.table_prefix,
      });

      setAuthCookie(res, token);

      return res.json({
        id: school.id,
        schoolCode: school.school_code,
        schoolName: school.school_name,
        username: school.username,
        email: school.email,
        board: school.board,
        approved: true,
        token,
      });
    } catch (error) {
      console.error("[SCHOOL LOGIN ERROR]", error);
      return res.status(500).json({ error: "School login failed" });
    }
  });

  // 5. School Profile / Settings (GET & PUT on that school's own profile table)
  app.get(
    "/api/school/profile",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);

        const profileRes = await pool.query(
          `SELECT * FROM ${tables.profile} WHERE school_id = $1 LIMIT 1`,
          [schoolAuth.id],
        );

        if (profileRes.rows.length === 0) {
          return res.status(404).json({ error: "School profile not found" });
        }

        return res.json(profileRes.rows[0]);
      } catch (error) {
        console.error("[SCHOOL PROFILE GET ERROR]", error);
        return res.status(500).json({ error: "Failed to load school profile" });
      }
    },
  );

  app.put(
    "/api/school/profile",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const {
          schoolName,
          board,
          phone,
          address,
          city,
          state,
          country,
          principalName,
          defaultLanguage,
        } = req.body || {};

        if (!schoolName?.trim()) {
          return res.status(400).json({ error: "School name is required" });
        }

        const updated = await pool.query(
          `UPDATE ${tables.profile}
         SET school_name = $1,
             board = $2,
             phone = $3,
             address = $4,
             city = $5,
             state = $6,
             country = $7,
             principal_name = $8,
             default_language = $9,
             updated_at = NOW()
         WHERE school_id = $10
         RETURNING *`,
          [
            schoolName.trim(),
            board?.trim() || "CBSE",
            phone?.trim() || null,
            address?.trim() || null,
            city?.trim() || null,
            state?.trim() || null,
            country?.trim() || "India",
            principalName?.trim() || null,
            defaultLanguage === "hindi" ? "hindi" : "english",
            schoolAuth.id,
          ],
        );

        await pool.query(
          `UPDATE schools SET school_name = $1, board = $2, updated_at = NOW() WHERE id = $3`,
          [schoolName.trim(), board?.trim() || "CBSE", schoolAuth.id],
        );

        return res.json(updated.rows[0]);
      } catch (error) {
        console.error("[SCHOOL PROFILE UPDATE ERROR]", error);
        return res
          .status(500)
          .json({ error: "Failed to update school profile" });
      }
    },
  );

  // 6. Teacher Management (List, Add, Bulk Excel Import, Edit & Status Toggle ONLY — no delete)
  app.get(
    "/api/school/teachers",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const result = await pool.query(
          `SELECT * FROM ${tables.teachers} ORDER BY created_at DESC`,
        );
        return res.json(result.rows);
      } catch (error) {
        console.error("[SCHOOL TEACHERS LIST ERROR]", error);
        return res.status(500).json({ error: "Failed to load teachers" });
      }
    },
  );

  app.post(
    "/api/school/teachers",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const { fullName, email, username, subject, classRange, phone } =
          req.body || {};

        if (!fullName?.trim() || !email?.trim()) {
          return res
            .status(400)
            .json({ error: "Teacher full name and email are required." });
        }

        const inserted = await pool.query(
          `INSERT INTO ${tables.teachers}
          (full_name, email, username, subject, class_range, phone, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'active')
         RETURNING *`,
          [
            fullName.trim(),
            email.trim().toLowerCase(),
            username?.trim() || null,
            subject?.trim() || null,
            classRange?.trim() || null,
            phone?.trim() || null,
          ],
        );

        return res.status(201).json(inserted.rows[0]);
      } catch (error: any) {
        if (error?.code === "23505") {
          return res.status(409).json({
            error: "A teacher with this email already exists in this school.",
          });
        }
        console.error("[SCHOOL ADD TEACHER ERROR]", error);
        return res.status(500).json({ error: "Failed to add teacher" });
      }
    },
  );

  app.post(
    "/api/school/teachers/bulk",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const rows = Array.isArray(req.body?.teachers) ? req.body.teachers : [];

        if (rows.length === 0) {
          return res.status(400).json({ error: "No teacher rows provided." });
        }

        let imported = 0;
        let skipped = 0;
        const errors: string[] = [];

        for (let i = 0; i < rows.length; i++) {
          const item = rows[i] || {};
          const fullName = String(item.fullName ?? item.full_name ?? "").trim();
          const email = String(item.email ?? "")
            .trim()
            .toLowerCase();

          if (!fullName || !email || !email.includes("@")) {
            skipped++;
            errors.push(`Row ${i + 1}: Missing valid full name or email`);
            continue;
          }

          try {
            const result = await pool.query(
              `INSERT INTO ${tables.teachers}
                (full_name, email, username, subject, class_range, phone, status)
               VALUES ($1, $2, $3, $4, $5, $6, 'active')
               ON CONFLICT (email) DO NOTHING
               RETURNING id`,
              [
                fullName,
                email,
                String(item.username ?? "").trim() || null,
                String(item.subject ?? "").trim() || null,
                String(item.classRange ?? item.class_range ?? "").trim() ||
                  null,
                String(item.phone ?? "").trim() || null,
              ],
            );

            if (result.rows.length > 0) {
              imported++;
            } else {
              skipped++;
              errors.push(`Row ${i + 1}: Duplicate email (${email})`);
            }
          } catch (rowErr: any) {
            skipped++;
            errors.push(`Row ${i + 1}: ${rowErr?.message || "Insert error"}`);
          }
        }

        return res.json({
          imported,
          skipped,
          errors: errors.slice(0, 10),
        });
      } catch (error) {
        console.error("[SCHOOL BULK TEACHERS ERROR]", error);
        return res
          .status(500)
          .json({ error: "Failed to bulk import teachers" });
      }
    },
  );

  app.patch(
    "/api/school/teachers/:teacherId",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const { teacherId } = req.params;
        const { fullName, email, subject, classRange, phone, status } =
          req.body || {};

        if (!fullName?.trim() || !email?.trim()) {
          return res
            .status(400)
            .json({ error: "Teacher full name and email are required." });
        }

        const normalizedStatus = status === "inactive" ? "inactive" : "active";

        const updated = await pool.query(
          `UPDATE ${tables.teachers}
           SET full_name = $1,
               email = $2,
               subject = $3,
               class_range = $4,
               phone = $5,
               status = $6
           WHERE id = $7
           RETURNING *`,
          [
            String(fullName).trim(),
            String(email).trim().toLowerCase(),
            subject ? String(subject).trim() : null,
            classRange ? String(classRange).trim() : null,
            phone ? String(phone).trim() : null,
            normalizedStatus,
            teacherId,
          ],
        );

        if (updated.rows.length === 0) {
          return res.status(404).json({ error: "Teacher not found" });
        }

        return res.json(updated.rows[0]);
      } catch (error: any) {
        if (error?.code === "23505") {
          return res.status(409).json({
            error: "Another teacher already uses this email.",
          });
        }
        console.error("[SCHOOL UPDATE TEACHER ERROR]", error);
        return res.status(500).json({ error: "Failed to update teacher" });
      }
    },
  );

  // 7. Student Management (List, Add, Bulk Excel Import, Edit & Status Toggle ONLY — no delete)
  app.get(
    "/api/school/students",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const result = await pool.query(
          `SELECT * FROM ${tables.students} ORDER BY created_at DESC`,
        );
        return res.json(result.rows);
      } catch (error) {
        console.error("[SCHOOL STUDENTS LIST ERROR]", error);
        return res.status(500).json({ error: "Failed to load students" });
      }
    },
  );

  app.post(
    "/api/school/students",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const { fullName, email, rollNumber, classLevel, section, medium } =
          req.body || {};

        if (!fullName?.trim()) {
          return res
            .status(400)
            .json({ error: "Student full name is required." });
        }

        const parsedClass = Number(classLevel) || 9;

        const inserted = await pool.query(
          `INSERT INTO ${tables.students}
          (full_name, email, roll_number, class_level, section, medium, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'active')
         RETURNING *`,
          [
            fullName.trim(),
            email?.trim().toLowerCase() || null,
            rollNumber?.trim() || null,
            parsedClass,
            section?.trim() || null,
            medium === "hindi" ? "hindi" : "english",
          ],
        );

        return res.status(201).json(inserted.rows[0]);
      } catch (error) {
        console.error("[SCHOOL ADD STUDENT ERROR]", error);
        return res.status(500).json({ error: "Failed to add student" });
      }
    },
  );

  app.post(
    "/api/school/students/bulk",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const rows = Array.isArray(req.body?.students) ? req.body.students : [];

        if (rows.length === 0) {
          return res.status(400).json({ error: "No student rows provided." });
        }

        let imported = 0;
        let skipped = 0;
        const errors: string[] = [];

        for (let i = 0; i < rows.length; i++) {
          const item = rows[i] || {};
          const fullName = String(item.fullName ?? item.full_name ?? "").trim();
          const rawClass = Number(
            item.classLevel ?? item.class_level ?? item.class ?? 9,
          );
          const classLevel =
            Number.isFinite(rawClass) && rawClass >= 1 && rawClass <= 12
              ? Math.floor(rawClass)
              : 9;
          const rawMedium = String(item.medium ?? "english")
            .trim()
            .toLowerCase();
          const medium = rawMedium === "hindi" ? "hindi" : "english";

          if (!fullName) {
            skipped++;
            errors.push(`Row ${i + 1}: Missing student full name`);
            continue;
          }

          try {
            await pool.query(
              `INSERT INTO ${tables.students}
                (full_name, email, roll_number, class_level, section, medium, status)
               VALUES ($1, $2, $3, $4, $5, $6, 'active')`,
              [
                fullName,
                String(item.email ?? "")
                  .trim()
                  .toLowerCase() || null,
                String(item.rollNumber ?? item.roll_number ?? "").trim() ||
                  null,
                classLevel,
                String(item.section ?? "").trim() || null,
                medium,
              ],
            );
            imported++;
          } catch (rowErr: any) {
            skipped++;
            errors.push(`Row ${i + 1}: ${rowErr?.message || "Insert error"}`);
          }
        }

        return res.json({
          imported,
          skipped,
          errors: errors.slice(0, 10),
        });
      } catch (error) {
        console.error("[SCHOOL BULK STUDENTS ERROR]", error);
        return res
          .status(500)
          .json({ error: "Failed to bulk import students" });
      }
    },
  );

  app.patch(
    "/api/school/students/:studentId",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const { studentId } = req.params;
        const {
          fullName,
          email,
          rollNumber,
          classLevel,
          section,
          medium,
          status,
        } = req.body || {};

        if (!fullName?.trim()) {
          return res
            .status(400)
            .json({ error: "Student full name is required." });
        }

        const parsedClass = Number(classLevel) || 9;
        const normalizedMedium = medium === "hindi" ? "hindi" : "english";
        const normalizedStatus = status === "inactive" ? "inactive" : "active";

        const updated = await pool.query(
          `UPDATE ${tables.students}
           SET full_name = $1,
               email = $2,
               roll_number = $3,
               class_level = $4,
               section = $5,
               medium = $6,
               status = $7
           WHERE id = $8
           RETURNING *`,
          [
            String(fullName).trim(),
            email ? String(email).trim().toLowerCase() : null,
            rollNumber ? String(rollNumber).trim() : null,
            parsedClass,
            section ? String(section).trim() : null,
            normalizedMedium,
            normalizedStatus,
            studentId,
          ],
        );

        if (updated.rows.length === 0) {
          return res.status(404).json({ error: "Student not found" });
        }

        return res.json(updated.rows[0]);
      } catch (error) {
        console.error("[SCHOOL UPDATE STUDENT ERROR]", error);
        return res.status(500).json({ error: "Failed to update student" });
      }
    },
  );

  // 8. Test Generation (mirrors TeacherDashboard /api/teacher/:teacherId/generate-test)
  app.post(
    "/api/school/generate-test",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const {
          title,
          subject,
          classLevel,
          difficulty,
          durationMinutes,
          syllabus,
          numQuestions,
          language,
          testType,
          gptModel,
          instructions,
          curriculumSelection,
          customDifficultyPercentages,
          optionalTopics,
        } = req.body || {};

        const normalizedLanguage = (() => {
          const lang = (language || "").toString().trim().toLowerCase();
          if (lang === "hi" || lang === "hindi") return "hindi";
          if (lang === "en" || lang === "english") return "english";
          return lang || "english";
        })();

        let validatedCurriculumSelection: CurriculumSelection | null = null;
        if (curriculumSelection !== undefined && curriculumSelection !== null) {
          const validation = validateCurriculumSelection(curriculumSelection);
          if (!validation.valid) {
            return res.status(400).json({ error: validation.error });
          }
          validatedCurriculumSelection = validation.data;
        }

        const totalQCount = Math.min(
          Math.max(Number(numQuestions) || 10, 1),
          100,
        );
        const diffKey = (difficulty || "medium")
          .toString()
          .trim()
          .toLowerCase();
        let easyPct = 35;
        let mediumPct = 50;
        let hardPct = 15;

        if (diffKey === "easy") {
          easyPct = 80;
          mediumPct = 10;
          hardPct = 10;
        } else if (diffKey === "medium") {
          easyPct = 35;
          mediumPct = 50;
          hardPct = 15;
        } else if (diffKey === "hard") {
          easyPct = 35;
          mediumPct = 15;
          hardPct = 50;
        } else if (diffKey === "custom") {
          easyPct = Number(customDifficultyPercentages?.easy ?? 0);
          mediumPct = Number(customDifficultyPercentages?.medium ?? 0);
          hardPct = Number(customDifficultyPercentages?.hard ?? 0);
          if (Math.round(easyPct + mediumPct + hardPct) !== 100) {
            return res.status(400).json({
              error: "Custom difficulty percentages must total 100%.",
            });
          }
        }

        const easyCount = Math.round((totalQCount * easyPct) / 100);
        const mediumCount = Math.round((totalQCount * mediumPct) / 100);
        const hardCount = Math.max(0, totalQCount - easyCount - mediumCount);

        const syllabusSummary = validatedCurriculumSelection
          ? validatedCurriculumSelection.selectedChapters
              .map(
                (ch) => `${ch.chapterTitle}: ${ch.selectedTopics.join(", ")}`,
              )
              .join(" | ")
          : syllabus || "";

        if (!syllabusSummary.trim()) {
          return res
            .status(400)
            .json({ error: "At least one chapter/topic is required" });
        }

        const shareCode = Math.random()
          .toString(36)
          .substring(2, 8)
          .toUpperCase();
        const resolvedModel = getModelForDifficulty(difficulty, gptModel);

        const testInsert = await pool.query(
          `INSERT INTO ${tables.tests}
            (title, subject, class_level, difficulty, duration_minutes, syllabus, num_questions, language, test_type, gpt_model, instructions, share_code, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'draft')
           RETURNING *`,
          [
            title,
            subject,
            Number(classLevel) || 9,
            difficulty || "medium",
            Number(durationMinutes) || 30,
            syllabusSummary,
            totalQCount,
            normalizedLanguage,
            testType || "mcq",
            resolvedModel,
            instructions || null,
            shareCode,
          ],
        );

        const createdTest = testInsert.rows[0];

        const extraTopicNotes = Array.isArray(optionalTopics)
          ? optionalTopics
              .map((item: unknown) =>
                typeof item === "string" ? item.trim() : "",
              )
              .filter(Boolean)
          : [];
        const combinedSupplementaryNotes =
          [
            extraTopicNotes.length > 0
              ? `Additional Focus Topics (Optional): ${extraTopicNotes.join(", ")}`
              : "",
            instructions?.trim() || "",
          ]
            .filter(Boolean)
            .join("\n") || null;

        const batchResult = await generateTestQuestionsBatch({
          subject,
          language: normalizedLanguage,
          classLevel: Number(classLevel) || 9,
          difficulty: difficulty || "medium",
          chapterTitle: syllabusSummary,
          testLength: totalQCount,
          gptModel: resolvedModel,
          testType: (testType || "mcq") as "mcq" | "open-ended" | "mixed",
          difficultyBreakdown: {
            easy: easyCount,
            medium: mediumCount,
            hard: hardCount,
          },
          curriculumSelection: validatedCurriculumSelection,
          supplementarySyllabusNotes: combinedSupplementaryNotes,
          logSource: "teacher-custom",
          testId: createdTest.id,
          shareCode,
        });

        const generatedBatch = batchResult?.questions || [];
        let savedCount = 0;

        for (let i = 0; i < generatedBatch.length; i++) {
          const q = generatedBatch[i];
          const qType = q.questionType === "open-ended" ? "open-ended" : "mcq";
          await pool.query(
            `INSERT INTO ${tables.testQuestions}
              (test_id, question_number, question, question_type, options, correct_option, correct_answer, explanation)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              createdTest.id,
              i + 1,
              q.question,
              qType,
              qType === "mcq" &&
              Array.isArray(q.options) &&
              q.options.length > 0
                ? JSON.stringify(q.options)
                : null,
              qType === "mcq" ? q.correctOption : null,
              q.correctAnswer || q.correctOption || "",
              q.explanation || "",
            ],
          );
          savedCount++;
        }

        await pool.query(
          `UPDATE ${tables.tests} SET status = 'published', num_questions = $1 WHERE id = $2`,
          [savedCount, createdTest.id],
        );

        return res.json({
          test: {
            ...createdTest,
            shareCode: createdTest.share_code,
            classLevel: createdTest.class_level,
            durationMinutes: createdTest.duration_minutes,
            numQuestions: savedCount,
            status: "published",
          },
          questionsGenerated: savedCount,
        });
      } catch (error: any) {
        console.error("[SCHOOL GENERATE TEST ERROR]", error);
        return res
          .status(500)
          .json({ error: error?.message || "Failed to generate school test" });
      }
    },
  );

  // 9. List & Fetch School Tests
  app.get(
    "/api/school/tests",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const result = await pool.query(
          `SELECT * FROM ${tables.tests} ORDER BY created_at DESC`,
        );

        const serialized = result.rows.map((row) => ({
          id: row.id,
          title: row.title,
          subject: row.subject,
          classLevel: row.class_level,
          difficulty: row.difficulty,
          durationMinutes: row.duration_minutes,
          syllabus: row.syllabus,
          numQuestions: row.num_questions,
          language: row.language,
          testType: row.test_type,
          shareCode: row.share_code,
          status: row.status,
          createdAt: row.created_at,
        }));

        return res.json(serialized);
      } catch (error) {
        console.error("[SCHOOL TESTS LIST ERROR]", error);
        return res.status(500).json({ error: "Failed to fetch school tests" });
      }
    },
  );

  app.get(
    "/api/school/tests/:testId",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const { testId } = req.params;

        const testRes = await pool.query(
          `SELECT * FROM ${tables.tests} WHERE id = $1 LIMIT 1`,
          [testId],
        );
        if (testRes.rows.length === 0) {
          return res.status(404).json({ error: "Test not found" });
        }

        const qRes = await pool.query(
          `SELECT * FROM ${tables.testQuestions} WHERE test_id = $1 ORDER BY question_number ASC`,
          [testId],
        );

        const row = testRes.rows[0];
        return res.json({
          test: {
            id: row.id,
            title: row.title,
            subject: row.subject,
            classLevel: row.class_level,
            difficulty: row.difficulty,
            durationMinutes: row.duration_minutes,
            syllabus: row.syllabus,
            numQuestions: qRes.rows.length,
            language: row.language,
            testType: row.test_type,
            shareCode: row.share_code,
            status: row.status,
            createdAt: row.created_at,
          },
          questions: qRes.rows.map((q) => ({
            id: q.id,
            questionNumber: q.question_number,
            question: q.question,
            questionType: q.question_type,
            options: q.options ? JSON.parse(q.options) : null,
            correctOption: q.correct_option,
            correctAnswer: q.correct_answer,
            explanation: q.explanation,
          })),
        });
      } catch (error) {
        console.error("[SCHOOL TEST DETAIL ERROR]", error);
        return res.status(500).json({ error: "Failed to fetch test details" });
      }
    },
  );
}
