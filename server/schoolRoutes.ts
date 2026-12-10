import type { Express, Request, Response } from "express";
import bcrypt from "bcrypt";
import { randomUUID, randomBytes, createHash } from "crypto";
import pool from "./db";
import { sendSchoolStudentInvitationEmail } from "./services/emailService";
import { verifyFirebaseStudentIdToken } from "./firebaseStudentAuth";
import {
  generateSchoolToken,
  requireSchoolAuth,
  requireAdminAuth,
  requireStudentAuth,
  setAuthCookie,
  type SchoolTokenPayload,
} from "./lib/authTokens";
import {
  getSchoolTableNames,
  provisionSchoolTables,
  sanitizeSchoolPrefix,
} from "./schoolProvisioning";
import {
  generateTestQuestionsBatch,
  getModelForDifficulty,
  evaluateAnswer,
  improveQuestion,
} from "./openai";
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

const SCHOOL_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const SCHOOL_USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,30}$/;

const SCHOOL_PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const ALLOWED_SCHOOL_BOARDS = ["CBSE", "RBSE", "Other"];

const ALLOWED_SCHOOL_LANGUAGES = ["english", "hindi"];

export function registerSchoolRoutes(app: Express) {
  // 1. School submits credentials -> saved as unapproved (is_approved = false)

  app.post("/api/school/register", async (req: Request, res: Response) => {
    try {
      const {
        schoolName,
        username,
        email,
        password,
        confirmPassword,
        board,
        phone,
        address,
        city,
        state,
        country,
        defaultLanguage,
      } = req.body || {};

      // Normalize inputs
      const schoolNameValue = String(schoolName ?? "").trim();
      const usernameValue = String(username ?? "").trim();
      const emailValue = String(email ?? "")
        .trim()
        .toLowerCase();

      const passwordValue = String(password ?? "");
      const confirmPasswordValue = String(confirmPassword ?? "");

      const boardValue = String(board ?? "").trim();
      const phoneValue = String(phone ?? "").trim();
      const addressValue = String(address ?? "").trim();
      const cityValue = String(city ?? "").trim();
      const stateValue = String(state ?? "").trim();

      const languageValue = String(defaultLanguage ?? "");
      const countryValue = String(country ?? "India").trim() || "India";

      // ---------------------------------------------
      // SCHOOL NAME VALIDATION
      // ---------------------------------------------

      if (schoolNameValue.length < 2 || schoolNameValue.length > 120) {
        return res.status(400).json({
          error: "School name must contain between 2 and 120 characters.",
        });
      }

      // ---------------------------------------------
      // USERNAME VALIDATION
      // ---------------------------------------------

      if (!SCHOOL_USERNAME_PATTERN.test(usernameValue)) {
        return res.status(400).json({
          error: "Username must contain 3–30 letters, numbers or underscores.",
        });
      }

      // ---------------------------------------------
      // EMAIL VALIDATION
      // ---------------------------------------------

      if (emailValue.length > 254 || !SCHOOL_EMAIL_PATTERN.test(emailValue)) {
        return res.status(400).json({
          error: "Please enter a valid school email address.",
        });
      }

      // ---------------------------------------------
      // PASSWORD VALIDATION
      // ---------------------------------------------

      if (
        passwordValue.length > 128 ||
        !SCHOOL_PASSWORD_PATTERN.test(passwordValue)
      ) {
        return res.status(400).json({
          error:
            "Password must contain at least 8 characters, including uppercase, lowercase, a number and a special character.",
        });
      }

      // ---------------------------------------------
      // CONFIRM PASSWORD VALIDATION
      // ---------------------------------------------

      if (!confirmPasswordValue) {
        return res.status(400).json({
          error: "Please confirm your password.",
        });
      }

      if (passwordValue !== confirmPasswordValue) {
        return res.status(400).json({
          error: "Password and confirm password do not match.",
        });
      }

      // ---------------------------------------------
      // EDUCATION BOARD VALIDATION
      // ---------------------------------------------

      if (!ALLOWED_SCHOOL_BOARDS.includes(boardValue)) {
        return res.status(400).json({
          error: "Please select a valid education board.",
        });
      }

      // ---------------------------------------------
      // PHONE VALIDATION
      // ---------------------------------------------

      if (phoneValue) {
        const normalizedPhone = phoneValue.replace(/[\s()-]/g, "");

        if (!/^(?:\+91)?[6-9]\d{9}$/.test(normalizedPhone)) {
          return res.status(400).json({
            error: "Please enter a valid 10-digit Indian mobile number.",
          });
        }
      }

      // ---------------------------------------------
      // CITY / STATE / ADDRESS VALIDATION
      // ---------------------------------------------

      if (cityValue.length > 80) {
        return res.status(400).json({
          error: "City cannot exceed 80 characters.",
        });
      }

      if (stateValue.length > 80) {
        return res.status(400).json({
          error: "State cannot exceed 80 characters.",
        });
      }

      if (addressValue.length > 250) {
        return res.status(400).json({
          error: "Address cannot exceed 250 characters.",
        });
      }

      // ---------------------------------------------
      // LANGUAGE VALIDATION
      // ---------------------------------------------

      if (!ALLOWED_SCHOOL_LANGUAGES.includes(languageValue)) {
        return res.status(400).json({
          error: "Please select a valid default test language.",
        });
      }

      // ---------------------------------------------
      // DUPLICATE SCHOOL VALIDATION
      // ---------------------------------------------

      const existing = await pool.query(
        `SELECT id
       FROM schools
       WHERE LOWER(email) = $1
          OR LOWER(username) = $2
       LIMIT 1`,
        [emailValue, usernameValue.toLowerCase()],
      );

      if (existing.rows.length > 0) {
        return res.status(409).json({
          error: "A school request with this email or username already exists.",
        });
      }

      // ---------------------------------------------
      // PASSWORD HASHING
      // ---------------------------------------------

      const passwordHash = await bcrypt.hash(passwordValue, 10);

      // ---------------------------------------------
      // CREATE SCHOOL ACCOUNT
      // ---------------------------------------------

      const schoolCode = `SCH-${Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase()}`;

      const tablePrefix = buildTablePrefix(schoolNameValue);

      const inserted = await pool.query(
        `INSERT INTO schools
        (
          school_code,
          school_name,
          username,
          email,
          password_hash,
          board,
          phone,
          address,
          city,
          state,
          country,
          default_language,
          table_prefix,
          is_approved
        )
       VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12, $13, FALSE
       )
       RETURNING
          id,
          school_code,
          school_name,
          username,
          email,
          board,
          is_approved,
          created_at`,
        [
          schoolCode,
          schoolNameValue,
          usernameValue.toLowerCase(),
          emailValue,
          passwordHash,
          boardValue,
          phoneValue || null,
          addressValue || null,
          cityValue || null,
          stateValue || null,
          countryValue,
          languageValue,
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

      return res.status(500).json({
        error: "Failed to submit school credentials.",
      });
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

      // Required fields
      if (!identifier || !password) {
        return res.status(400).json({
          error: "Username/email and password are required.",
        });
      }

      // Maximum length validation
      if (identifier.length > 254 || password.length > 128) {
        return res.status(400).json({
          error: "Login details exceed the allowed length.",
        });
      }

      // Validate email only when email is provided
      if (identifier.includes("@") && !SCHOOL_EMAIL_PATTERN.test(identifier)) {
        return res.status(400).json({
          error: "Please enter a valid email address.",
        });
      }

      // Database lookup and logic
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
        if (phone && !/^[+()\d\s-]{7,20}$/.test(String(phone).trim())) {
          return res
            .status(400)
            .json({ error: "Enter a valid school contact number." });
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
        const { fullName, username, subject, phone } = req.body || {};

        if (!String(fullName || "").trim()) {
          return res
            .status(400)
            .json({ error: "Teacher full name is required." });
        }
        if (phone && !/^[+()\d\s-]{7,20}$/.test(String(phone).trim())) {
          return res
            .status(400)
            .json({ error: "Enter a valid teacher contact number." });
        }

        const inserted = await pool.query(
          `INSERT INTO ${tables.teachers}
          (full_name, username, subject, phone, status)
         VALUES ($1, $2, $3, $4, 'active')
         RETURNING *`,
          [
            fullName.trim(),
            username?.trim() || null,
            subject?.trim() || null,
            phone?.trim() || null,
          ],
        );

        return res.status(201).json(inserted.rows[0]);
      } catch (error: any) {
        if (error?.code === "23505") {
          return res.status(409).json({
            error: "A teacher with this name already exists in this school.",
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
          const phone = String(item.phone ?? "").trim();
          if (!fullName || (phone && !/^[+()\d\s-]{7,20}$/.test(phone))) {
            skipped++;
            errors.push(
              `Row ${i + 1}: Missing teacher name or invalid phone number`,
            );
            continue;
          }

          try {
            const result = await pool.query(
              `INSERT INTO ${tables.teachers}
                (full_name, username, subject, phone, status)
               VALUES ($1, $2, $3, $4, 'active')
               RETURNING id`,
              [
                fullName,
                String(item.username ?? "").trim() || null,
                String(item.subject ?? "").trim() || null,
                String(item.phone ?? "").trim() || null,
              ],
            );

            if (result.rows.length > 0) {
              imported++;
            } else {
              skipped++;
              errors.push(`Row ${i + 1}: Could not import teacher`);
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
        const { fullName, subject, phone, status } = req.body || {};

        if (!String(fullName || "").trim()) {
          return res
            .status(400)
            .json({ error: "Teacher full name is required." });
        }
        if (phone && !/^[+()\d\s-]{7,20}$/.test(String(phone).trim())) {
          return res
            .status(400)
            .json({ error: "Enter a valid teacher contact number." });
        }

        const normalizedStatus = status === "inactive" ? "inactive" : "active";

        const updated = await pool.query(
          `UPDATE ${tables.teachers}
           SET full_name = $1,
               subject = $2,
               phone = $3,
               status = $4
           WHERE id = $5 AND status <> 'deleted'
           RETURNING *`,
          [
            String(fullName).trim(),
            subject ? String(subject).trim() : null,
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
            error: "Could not update this teacher.",
          });
        }
        console.error("[SCHOOL UPDATE TEACHER ERROR]", error);
        return res.status(500).json({ error: "Failed to update teacher" });
      }
    },
  );

  // Permanently remove the teacher roster profile while keeping historical test attribution.
  app.delete(
    "/api/school/teachers/:teacherId",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      const schoolAuth = (req as any).school as SchoolTokenPayload;
      const tables = getSchoolTableNames(schoolAuth.tablePrefix);
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const found = await client.query(
          `SELECT id, full_name FROM ${tables.teachers} WHERE id = $1 FOR UPDATE`,
          [req.params.teacherId],
        );
        if (!found.rows.length) {
          await client.query("ROLLBACK");
          return res.status(404).json({ error: "Teacher not found." });
        }
        // Keep teacher_name as a historical snapshot; clear only the live profile reference.
        await client.query(
          `UPDATE ${tables.tests} SET teacher_id = NULL WHERE teacher_id = $1`,
          [req.params.teacherId],
        );
        await client.query(`DELETE FROM ${tables.teachers} WHERE id = $1`, [
          req.params.teacherId,
        ]);
        await client.query("COMMIT");
        return res.json({
          deleted: true,
          teacher: found.rows[0],
          message: "Teacher deleted successfully.",
        });
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        console.error("[SCHOOL DELETE TEACHER ERROR]", error);
        return res.status(500).json({ error: "Failed to delete teacher" });
      } finally {
        client.release();
      }
    },
  );

  // 7. Student Management (List, Add, Bulk Excel Import, Edit & Status Toggle)

  app.get(
    "/api/school/students",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const result = await pool.query(
          `SELECT * FROM ${tables.students} WHERE status <> 'deleted' ORDER BY created_at DESC`,
        );
        return res.json(result.rows);
      } catch (error) {
        console.error("[SCHOOL STUDENTS LIST ERROR]", error);
        return res.status(500).json({ error: "Failed to load students" });
      }
    },
  );

  app.get(
    "/api/school/students/trash",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const result = await pool.query(
          `SELECT id, full_name, email, class_level, section, deleted_at,
                  GREATEST(0, 30 - CEIL(EXTRACT(EPOCH FROM (NOW() - deleted_at)) / 86400))::int AS days_remaining
             FROM ${tables.students}
            WHERE status = 'deleted' AND deleted_at IS NOT NULL
            ORDER BY deleted_at DESC`,
        );
        return res.json(result.rows);
      } catch (error) {
        console.error("[SCHOOL STUDENT TRASH LIST ERROR]", error);
        return res.status(500).json({ error: "Failed to load student trash" });
      }
    },
  );

  app.post(
    "/api/school/students",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      const schoolAuth = (req as any).school as SchoolTokenPayload;
      const tables = getSchoolTableNames(schoolAuth.tablePrefix);
      const {
        fullName,
        email,
        rollNumber,
        classLevel,
        section,
        medium,
        contactNo,
      } = req.body || {};
      const normalizedEmail = String(email || "")
        .trim()
        .toLowerCase();
      const parsedClass = Number(classLevel);
      const normalizedMedium = String(medium || "")
        .trim()
        .toLowerCase();

      if (
        !String(fullName || "").trim() ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
        !String(rollNumber || "").trim() ||
        !Number.isInteger(parsedClass) ||
        parsedClass < 6 ||
        parsedClass > 10 ||
        !String(section || "").trim() ||
        !["english", "hindi"].includes(normalizedMedium)
      ) {
        return res.status(400).json({
          error:
            "Full name, valid email, roll number, class (6–10), section and medium are required.",
        });
      }
      if (contactNo && !/^[+()\d\s-]{7,20}$/.test(String(contactNo).trim())) {
        return res.status(400).json({ error: "Enter a valid contact number." });
      }

      let invitationHash: string | null = null;
      try {
        const duplicateStudent = await pool.query(
          `SELECT id FROM ${tables.students} WHERE LOWER(email)=$1 AND status <> 'deleted' LIMIT 1`,
          [normalizedEmail],
        );
        if (duplicateStudent.rows.length) {
          return res.status(409).json({
            error: "A student with this email already exists in this school.",
          });
        }

        // student_profiles is the website's PostgreSQL record of registered students.
        // Matching user_id is retained as the Firebase UID for direct school linking.
        const registeredProfile = await pool.query(
          `SELECT user_id FROM student_profiles
           WHERE LOWER(TRIM(email_address)) = $1
           LIMIT 1`,
          [normalizedEmail],
        );
        const alreadyRegistered = registeredProfile.rows.length > 0;
        const firebaseUid = alreadyRegistered
          ? registeredProfile.rows[0].user_id
          : null;
        let invitationToken: string | null = null;
        let expiresAt: Date | null = null;

        if (!alreadyRegistered) {
          invitationToken = randomBytes(32).toString("hex");
          invitationHash = createHash("sha256")
            .update(invitationToken)
            .digest("hex");
          expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
        }

        const inserted = await pool.query(
          `INSERT INTO ${tables.students}
            (full_name,email,contact_no,roll_number,class_level,section,medium,status,invitation_token_hash,invitation_expires_at,firebase_uid,registered_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'active',$8,$9,$10,CASE WHEN $10::varchar IS NOT NULL THEN NOW() ELSE NULL END)
           RETURNING id,full_name,email,contact_no,roll_number,class_level,section,medium,status,created_at`,
          [
            String(fullName).trim(),
            normalizedEmail,
            String(contactNo || "").trim() || null,
            String(rollNumber).trim(),
            parsedClass,
            String(section).trim(),
            normalizedMedium,
            invitationHash,
            expiresAt,
            firebaseUid,
          ],
        );

        if (!alreadyRegistered) {
          const appUrl = String(
            process.env.APP_URL || process.env.BASE_URL || "",
          ).replace(/\/+$/, "");
          if (!appUrl)
            throw new Error(
              "APP_URL must be configured to send student invitations.",
            );
          const invitationUrl = `${appUrl}/signup?schoolInvite=${encodeURIComponent(invitationToken!)}`;
          await sendSchoolStudentInvitationEmail(
            normalizedEmail,
            String(fullName).trim(),
            schoolAuth.schoolName,
            invitationUrl,
          );
        }

        return res.status(201).json({
          student: inserted.rows[0],
          invitationSent: !alreadyRegistered,
          alreadyRegistered,
          message: alreadyRegistered
            ? "Student added and linked to the existing website account. No registration email was sent."
            : "Student added. A registration invitation has been emailed.",
        });
      } catch (error: any) {
        if (invitationHash) {
          await pool
            .query(
              `DELETE FROM ${tables.students} WHERE invitation_token_hash=$1`,
              [invitationHash],
            )
            .catch(() => undefined);
        }
        console.error("[SCHOOL ADD STUDENT ERROR]", error);
        return res.status(error?.code === "23505" ? 409 : 500).json({
          error:
            error?.code === "23505"
              ? "A student with this email or roll number already exists."
              : error?.message || "Failed to add student and send invitation.",
        });
      }
    },
  );

  // Claim a school invitation only after Firebase confirms the student's email.
  app.post(
    "/api/school/students/claim-invitation",
    async (req: Request, res: Response) => {
      try {
        const bearer = String(req.headers.authorization || "");
        const idToken = bearer.startsWith("Bearer ") ? bearer.slice(7) : "";
        const inviteToken = String(req.body?.invitationToken || "");
        if (!idToken || !inviteToken) {
          return res.status(400).json({
            error: "A Firebase ID token and invitation are required.",
          });
        }
        const firebaseStudent = await verifyFirebaseStudentIdToken(idToken);
        const tokenHash = createHash("sha256")
          .update(inviteToken)
          .digest("hex");
        const schools = await pool.query(
          "SELECT id, school_name, table_prefix FROM schools WHERE is_approved = TRUE",
        );
        for (const school of schools.rows) {
          const tables = getSchoolTableNames(school.table_prefix);
          const claimed = await pool.query(
            `UPDATE ${tables.students}
             SET firebase_uid=$1, invitation_token_hash=NULL,
                 invitation_expires_at=NULL, registered_at=NOW()
           WHERE invitation_token_hash=$2
             AND invitation_expires_at > NOW()
             AND LOWER(email)=$3
             AND status='active'
             AND firebase_uid IS NULL
           RETURNING id,full_name,email,contact_no,roll_number,class_level,section,medium`,
            [firebaseStudent.uid, tokenHash, firebaseStudent.email],
          );
          if (claimed.rows.length) {
            return res.json({
              success: true,
              schoolName: school.school_name,
              student: claimed.rows[0],
            });
          }
        }
        return res.status(400).json({
          error:
            "Invitation is invalid, expired, already used, or does not match this verified email address.",
        });
      } catch (error: any) {
        console.error("[SCHOOL INVITATION CLAIM ERROR]", error);
        return res.status(401).json({
          error: error?.message || "Could not verify student registration.",
        });
      }
    },
  );

  // Link an already-registered Firebase student to their existing school record.
  // This is safe because the Firebase token must contain a verified email address.
  app.post(
    "/api/school/students/claim-by-email",
    async (req: Request, res: Response) => {
      try {
        const bearer = String(req.headers.authorization || "");
        const idToken = bearer.startsWith("Bearer ") ? bearer.slice(7) : "";
        if (!idToken) {
          return res
            .status(400)
            .json({ error: "A Firebase ID token is required." });
        }

        const firebaseStudent = await verifyFirebaseStudentIdToken(idToken);
        const schools = await pool.query(
          "SELECT id, school_name, table_prefix FROM schools WHERE is_approved = TRUE",
        );

        const matches: Array<{
          school: any;
          tables: ReturnType<typeof getSchoolTableNames>;
          student: any;
        }> = [];
        for (const school of schools.rows) {
          const tables = getSchoolTableNames(school.table_prefix);
          const result = await pool.query(
            `SELECT id, full_name, email, firebase_uid
             FROM ${tables.students}
            WHERE LOWER(email) = $1 AND status = 'active'
              AND (firebase_uid IS NULL OR firebase_uid = $2)
            LIMIT 2`,
            [firebaseStudent.email, firebaseStudent.uid],
          );
          for (const student of result.rows)
            matches.push({ school, tables, student });
        }

        if (matches.length > 1) {
          return res.status(409).json({
            error:
              "This email is registered with more than one school. Please contact your school administrator.",
          });
        }

        if (!matches.length) {
          return res.json({
            linked: false,
            message:
              "No unlinked active school student record was found for this verified email.",
          });
        }

        const match = matches[0];
        if (match.student.firebase_uid === firebaseStudent.uid) {
          return res.json({
            linked: true,
            alreadyLinked: true,
            schoolName: match.school.school_name,
          });
        }

        const linked = await pool.query(
          `UPDATE ${match.tables.students}
            SET firebase_uid = $1,
                invitation_token_hash = NULL,
                invitation_expires_at = NULL,
                registered_at = COALESCE(registered_at, NOW())
          WHERE id = $2 AND LOWER(email) = $3 AND status = 'active'
            AND firebase_uid IS NULL
          RETURNING id`,
          [firebaseStudent.uid, match.student.id, firebaseStudent.email],
        );

        if (!linked.rows.length) {
          return res.status(409).json({
            error:
              "This student record has already been linked to another account. Please contact your school administrator.",
          });
        }

        return res.json({ linked: true, schoolName: match.school.school_name });
      } catch (error: any) {
        console.error("[SCHOOL STUDENT EMAIL LINK ERROR]", error);
        return res.status(401).json({
          error: error?.message || "Could not link this student account.",
        });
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
        if (!rows.length)
          return res.status(400).json({ error: "No student rows provided." });

        const appUrl = String(
          process.env.APP_URL || process.env.BASE_URL || "",
        ).replace(/\/+$/, "");

        let imported = 0;
        let skipped = 0;
        let invitationsSent = 0;
        let alreadyRegistered = 0;
        const errors: string[] = [];
        for (let i = 0; i < rows.length; i++) {
          const item = rows[i] || {};
          const fullName = String(item.fullName ?? item.full_name ?? "").trim();
          const email = String(item.email ?? "")
            .trim()
            .toLowerCase();
          const rollNumber = String(
            item.rollNumber ?? item.roll_number ?? "",
          ).trim();
          const section = String(item.section ?? "").trim();
          const classLevel = Number(
            item.classLevel ?? item.class_level ?? item.class,
          );
          const medium = String(item.medium ?? "")
            .trim()
            .toLowerCase();
          const contactNo = String(
            item.contactNo ?? item.contact_no ?? "",
          ).trim();

          if (
            !fullName ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            !rollNumber ||
            !Number.isInteger(classLevel) ||
            classLevel < 6 ||
            classLevel > 10 ||
            !section ||
            !["english", "hindi"].includes(medium) ||
            (contactNo && !/^[+()\d\s-]{7,20}$/.test(contactNo))
          ) {
            skipped++;
            errors.push(
              `Row ${i + 1}: Required fields are missing or invalid.`,
            );
            continue;
          }

          const duplicate = await pool.query(
            `SELECT id FROM ${tables.students} WHERE LOWER(email)=$1 AND status <> 'deleted' LIMIT 1`,
            [email],
          );
          if (duplicate.rows.length) {
            skipped++;
            errors.push(
              `Row ${i + 1}: A student with this email already exists.`,
            );
            continue;
          }
          let invitationHash: string | null = null;
          try {
            const registeredProfile = await pool.query(
              `SELECT user_id FROM student_profiles
               WHERE LOWER(TRIM(email_address)) = $1
               LIMIT 1`,
              [email],
            );
            const isAlreadyRegistered = registeredProfile.rows.length > 0;
            const firebaseUid = isAlreadyRegistered
              ? registeredProfile.rows[0].user_id
              : null;
            let invitationToken: string | null = null;
            let invitationExpiresAt: Date | null = null;

            if (!isAlreadyRegistered) {
              if (!appUrl) {
                throw new Error(
                  "APP_URL must be configured to send student invitations.",
                );
              }
              invitationToken = randomBytes(32).toString("hex");
              invitationHash = createHash("sha256")
                .update(invitationToken)
                .digest("hex");
              invitationExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
            }

            await pool.query(
              `INSERT INTO ${tables.students}
                (full_name,email,contact_no,roll_number,class_level,section,medium,status,invitation_token_hash,invitation_expires_at,firebase_uid,registered_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7,'active',$8,$9,$10,CASE WHEN $10::varchar IS NOT NULL THEN NOW() ELSE NULL END)`,
              [
                fullName,
                email,
                contactNo || null,
                rollNumber,
                classLevel,
                section,
                medium,
                invitationHash,
                invitationExpiresAt,
                firebaseUid,
              ],
            );
            if (!isAlreadyRegistered) {
              await sendSchoolStudentInvitationEmail(
                email,
                fullName,
                schoolAuth.schoolName,
                `${appUrl}/signup?schoolInvite=${encodeURIComponent(invitationToken!)}`,
              );
              invitationsSent++;
            } else {
              alreadyRegistered++;
            }
            imported++;
          } catch (rowError: any) {
            if (invitationHash) {
              await pool
                .query(
                  `DELETE FROM ${tables.students} WHERE invitation_token_hash=$1`,
                  [invitationHash],
                )
                .catch(() => undefined);
            }
            skipped++;
            errors.push(
              `Row ${i + 1}: ${rowError?.message || "Could not add student."}`,
            );
          }
        }
        return res.json({
          imported,
          skipped,
          invitationsSent,
          alreadyRegistered,
          errors: errors.slice(0, 20),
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
          contactNo,
          rollNumber,
          classLevel,
          section,
          medium,
          status,
        } = req.body || {};

        if (
          !String(fullName || "").trim() ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim()) ||
          !String(rollNumber || "").trim() ||
          !Number.isInteger(Number(classLevel)) ||
          Number(classLevel) < 6 ||
          Number(classLevel) > 10 ||
          !String(section || "").trim() ||
          !["english", "hindi"].includes(String(medium || "").toLowerCase())
        ) {
          return res.status(400).json({
            error:
              "Name, valid email, roll number, class (6–10), section and medium are required.",
          });
        }

        if (contactNo && !/^[+()\d\s-]{7,20}$/.test(String(contactNo).trim())) {
          return res
            .status(400)
            .json({ error: "Enter a valid contact number." });
        }
        const parsedClass = Number(classLevel);
        const normalizedMedium = medium === "hindi" ? "hindi" : "english";
        const normalizedStatus = status === "inactive" ? "inactive" : "active";

        const updated = await pool.query(
          `UPDATE ${tables.students}
           SET full_name = $1,
               email = $2,
               contact_no = $3,
               roll_number = $4,
               class_level = $5,
               section = $6,
               medium = $7,
               status = $8
           WHERE id = $9 AND status <> 'deleted'
           RETURNING *`,
          [
            String(fullName).trim(),
            String(email || "")
              .trim()
              .toLowerCase(),
            contactNo ? String(contactNo).trim() : null,
            String(rollNumber || "").trim(),
            parsedClass,
            String(section || "").trim(),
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

  // Restore a student from Trash before the 30-day retention period expires.
  app.post(
    "/api/school/students/:studentId/restore",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const result = await pool.query(
          `UPDATE ${tables.students}
              SET status = 'active', deleted_at = NULL
            WHERE id = $1
              AND status = 'deleted'
              AND deleted_at IS NOT NULL
              AND deleted_at > NOW() - INTERVAL '30 days'
            RETURNING id, full_name, email, status`,
          [req.params.studentId],
        );
        if (!result.rows.length) {
          return res.status(404).json({
            error: "Student not found or the 30-day Trash period has expired.",
          });
        }
        return res.json({
          restored: true,
          student: result.rows[0],
          message: "Student restored successfully.",
        });
      } catch (error) {
        console.error("[SCHOOL RESTORE STUDENT ERROR]", error);
        return res.status(500).json({ error: "Failed to restore student" });
      }
    },
  );

  // Move a student profile to Trash for 30 days; submissions and results remain untouched.
  app.delete(
    "/api/school/students/:studentId",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const result = await pool.query(
          `UPDATE ${tables.students}
           SET status = 'deleted', deleted_at = NOW(),
               invitation_token_hash = NULL, invitation_expires_at = NULL
           WHERE id = $1 AND status <> 'deleted'
           RETURNING id, full_name, email, status, deleted_at`,
          [req.params.studentId],
        );
        if (!result.rows.length) {
          return res
            .status(404)
            .json({ error: "Student not found or already deleted." });
        }
        return res.json({
          deleted: true,
          student: result.rows[0],
          message:
            "Student moved to Trash. The profile will be permanently deleted after 30 days.",
        });
      } catch (error) {
        console.error("[SCHOOL DELETE STUDENT ERROR]", error);
        return res.status(500).json({ error: "Failed to delete student" });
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

        // Apply the teacher-assignment schema migration for already-authenticated
        // school sessions too. Login-time provisioning alone is insufficient when
        // a school remains logged in while a new deployment is released.
        await pool.query(`
          ALTER TABLE ${tables.tests}
          ADD COLUMN IF NOT EXISTS teacher_id VARCHAR(64),
          ADD COLUMN IF NOT EXISTS teacher_name VARCHAR(255)
        `);

        const {
          title,
          subject,
          teacherId,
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

        if (!teacherId || typeof teacherId !== "string") {
          return res.status(400).json({ error: "Please select a teacher." });
        }

        // Resolve the teacher inside this authenticated school's roster and
        // reject inactive or cross-school teacher IDs.
        const teacherResult = await pool.query(
          `SELECT id, full_name FROM ${tables.teachers} WHERE id = $1 AND status = 'active' LIMIT 1`,
          [teacherId],
        );
        if (teacherResult.rows.length === 0) {
          return res.status(400).json({
            error:
              "Selected teacher is not active or does not belong to this school.",
          });
        }
        const assignedTeacher = teacherResult.rows[0];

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
            (title, subject, teacher_id, teacher_name, class_level, difficulty, duration_minutes, syllabus, num_questions, language, test_type, gpt_model, instructions, share_code, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'draft')
           RETURNING *`,
          [
            title,
            subject,
            assignedTeacher.id,
            assignedTeacher.full_name,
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
            teacherId: createdTest.teacher_id,
            teacherName: createdTest.teacher_name,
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

  // Reuse an existing school test by copying its configuration and questions.
  app.post(
    "/api/school/tests/:testId/reuse",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      const schoolAuth = (req as any).school as SchoolTokenPayload;
      const tables = getSchoolTableNames(schoolAuth.tablePrefix);
      const client = await pool.connect();
      try {
        const { testId } = req.params;
        const title = String(req.body?.title || "").trim();
        const teacherId = String(req.body?.teacherId || "").trim();
        if (title.length < 3 || !teacherId) {
          return res.status(400).json({
            error: "A new test title and active teacher are required.",
          });
        }
        const teacher = await client.query(
          `SELECT id, full_name FROM ${tables.teachers} WHERE id = $1 AND status = 'active' LIMIT 1`,
          [teacherId],
        );
        if (!teacher.rows.length)
          return res
            .status(400)
            .json({ error: "Selected teacher is not active." });
        await client.query("BEGIN");
        const source = await client.query(
          `SELECT * FROM ${tables.tests} WHERE id = $1 LIMIT 1`,
          [testId],
        );
        if (!source.rows.length) {
          await client.query("ROLLBACK");
          return res.status(404).json({ error: "Source test not found." });
        }
        const sourceQuestions = await client.query(
          `SELECT * FROM ${tables.testQuestions} WHERE test_id = $1 ORDER BY question_number ASC`,
          [testId],
        );
        if (!sourceQuestions.rows.length) {
          await client.query("ROLLBACK");
          return res
            .status(400)
            .json({ error: "This test has no questions to reuse." });
        }
        let shareCode = "";
        for (let i = 0; i < 10; i++) {
          shareCode = Math.random().toString(36).slice(2, 8).toUpperCase();
          const exists = await client.query(
            `SELECT 1 FROM ${tables.tests} WHERE UPPER(share_code) = $1 LIMIT 1`,
            [shareCode],
          );
          const globalExists = await client
            .query(
              `SELECT 1 FROM custom_tests WHERE UPPER(share_code) = $1 LIMIT 1`,
              [shareCode],
            )
            .catch(() => ({ rows: [] as any[] }));
          let schoolCollision = false;
          if (!exists.rows.length && !globalExists.rows.length) {
            const allSchools = await client.query(
              `SELECT table_prefix FROM schools WHERE is_approved = TRUE AND id <> $1`,
              [schoolAuth.id],
            );
            for (const other of allSchools.rows) {
              const otherTables = getSchoolTableNames(other.table_prefix);
              const collision = await client.query(
                `SELECT 1 FROM ${otherTables.tests} WHERE UPPER(share_code) = $1 LIMIT 1`,
                [shareCode],
              );
              if (collision.rows.length) {
                schoolCollision = true;
                break;
              }
            }
          } else {
            schoolCollision = true;
          }
          if (!schoolCollision) break;
          shareCode = "";
        }
        if (!shareCode)
          throw new Error(
            "Could not generate a unique test code. Please retry.",
          );
        const old = source.rows[0];
        const created = await client.query(
          `INSERT INTO ${tables.tests}
            (title, subject, teacher_id, teacher_name, class_level, difficulty, duration_minutes, syllabus, num_questions, language, test_type, gpt_model, instructions, share_code, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'published') RETURNING *`,
          [
            title,
            old.subject,
            teacherId,
            teacher.rows[0].full_name,
            old.class_level,
            old.difficulty,
            old.duration_minutes,
            old.syllabus,
            sourceQuestions.rows.length,
            old.language,
            old.test_type,
            old.gpt_model,
            old.instructions,
            shareCode,
          ],
        );
        for (const q of sourceQuestions.rows) {
          await client.query(
            `INSERT INTO ${tables.testQuestions}
              (test_id, question_number, question, question_type, options, correct_option, correct_answer, explanation)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
            [
              created.rows[0].id,
              q.question_number,
              q.question,
              q.question_type,
              q.options,
              q.correct_option,
              q.correct_answer,
              q.explanation,
            ],
          );
        }
        await client.query("COMMIT");
        const row = created.rows[0];
        return res.status(201).json({
          test: {
            id: row.id,
            title: row.title,
            subject: row.subject,
            teacherId: row.teacher_id,
            teacherName: row.teacher_name,
            classLevel: row.class_level,
            difficulty: row.difficulty,
            durationMinutes: row.duration_minutes,
            numQuestions: sourceQuestions.rows.length,
            shareCode: row.share_code,
            status: row.status,
          },
          questionsCopied: sourceQuestions.rows.length,
        });
      } catch (error: any) {
        await client.query("ROLLBACK").catch(() => {});
        console.error("[SCHOOL REUSE TEST ERROR]", error);
        return res
          .status(500)
          .json({ error: error?.message || "Failed to reuse test." });
      } finally {
        client.release();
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

        const serialized = await Promise.all(
          result.rows.map(async (row) => {
            const submissionResult = await pool.query(
              `SELECT id, student_id, student_name, score, total_questions, time_taken_seconds, submission_type, start_time, end_time, created_at FROM ${tables.testSubmissions} WHERE test_id = $1 AND end_time IS NOT NULL ORDER BY end_time DESC`,
              [row.id],
            );
            return {
              submissions: submissionResult.rows.map((sub) => ({
                ...sub,
                studentName: sub.student_name,
                totalQuestions: sub.total_questions,
                timeTakenSeconds: sub.time_taken_seconds,
                startTime: sub.start_time,
                endTime: sub.end_time,
                submissionType: sub.submission_type,
              })),
              id: row.id,
              title: row.title,
              subject: row.subject,
              teacherId: row.teacher_id,
              teacherName: row.teacher_name,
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
            };
          }),
        );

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
        const submissionsResult = await pool.query(
          `SELECT id, student_id, student_name, score, total_questions, time_taken_seconds, submission_type, start_time, end_time, created_at, answers FROM ${tables.testSubmissions} WHERE test_id = $1 AND end_time IS NOT NULL ORDER BY end_time DESC`,
          [testId],
        );
        return res.json({
          submissions: submissionsResult.rows.map((sub) => ({
            ...sub,
            studentName: sub.student_name,
            totalQuestions: sub.total_questions,
            timeTakenSeconds: sub.time_taken_seconds,
            startTime: sub.start_time,
            endTime: sub.end_time,
            submissionType: sub.submission_type,
          })),
          test: {
            id: row.id,
            title: row.title,
            subject: row.subject,
            teacherId: row.teacher_id,
            teacherName: row.teacher_name,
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
  // School-owned question editing endpoints. All lookups and writes are
  // scoped to the authenticated school's isolated tables.
  app.patch(
    "/api/school/tests/:testId/question/:questionId/edit",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const { testId, questionId } = req.params;
        const { question, options, correctOption, correctAnswer, explanation } =
          req.body || {};

        const existing = await pool.query(
          `SELECT q.* FROM ${tables.testQuestions} q
           INNER JOIN ${tables.tests} t ON t.id = q.test_id
           WHERE q.id = $1 AND q.test_id = $2 LIMIT 1`,
          [questionId, testId],
        );
        if (!existing.rows.length)
          return res.status(404).json({ error: "Question not found" });
        if (typeof question !== "string" || question.trim().length < 5) {
          return res
            .status(400)
            .json({ error: "Question must be at least 5 characters" });
        }
        if (typeof explanation !== "string" || explanation.trim().length < 5) {
          return res
            .status(400)
            .json({ error: "Explanation must be at least 5 characters" });
        }

        const current = existing.rows[0];
        const isMcq = current.question_type === "mcq";
        let nextOptions: string | null = null;
        let nextCorrectOption: string | null = null;
        let nextCorrectAnswer = String(correctAnswer || "").trim();

        if (isMcq) {
          if (!Array.isArray(options))
            return res
              .status(400)
              .json({ error: "MCQ questions must have an options array" });
          if (!/^[A-D]$/.test(String(correctOption || ""))) {
            return res
              .status(400)
              .json({ error: "Select a valid correct option (A, B, C, or D)" });
          }
          const selectedIndex = String(correctOption).charCodeAt(0) - 65;
          const validOptions = options
            .map((value: unknown, index: number) => ({
              text: String(value ?? "").trim(),
              index,
            }))
            .filter(
              (item: { text: string; index: number }) => item.text.length > 0,
            );
          if (validOptions.length < 2)
            return res.status(400).json({
              error: "MCQ questions must have at least 2 valid options",
            });
          const newCorrectIndex = validOptions.findIndex(
            (item: { text: string; index: number }) =>
              item.index === selectedIndex,
          );
          if (newCorrectIndex < 0)
            return res
              .status(400)
              .json({ error: "The selected correct option cannot be empty" });
          const finalOptions = validOptions.map(
            (item: { text: string; index: number }) => item.text,
          );
          nextOptions = JSON.stringify(finalOptions);
          nextCorrectOption = String.fromCharCode(65 + newCorrectIndex);
          nextCorrectAnswer = finalOptions[newCorrectIndex];
        } else if (nextCorrectAnswer.length < 5) {
          return res
            .status(400)
            .json({ error: "Correct answer must be at least 5 characters" });
        }

        const updated = await pool.query(
          `UPDATE ${tables.testQuestions}
           SET question = $1, options = $2, correct_option = $3,
               correct_answer = $4, explanation = $5
           WHERE id = $6 AND test_id = $7
           RETURNING id, question_number, question, question_type, options,
                     correct_option, correct_answer, explanation`,
          [
            question.trim(),
            nextOptions,
            nextCorrectOption,
            nextCorrectAnswer,
            explanation.trim(),
            questionId,
            testId,
          ],
        );
        const row = updated.rows[0];
        return res.json({
          id: row.id,
          questionNumber: row.question_number,
          question: row.question,
          questionType: row.question_type,
          options: row.options ? JSON.parse(row.options) : null,
          correctOption: row.correct_option,
          correctAnswer: row.correct_answer,
          explanation: row.explanation,
        });
      } catch (error: any) {
        console.error("[SCHOOL QUESTION EDIT ERROR]", error);
        return res
          .status(500)
          .json({ error: error?.message || "Failed to edit school question" });
      }
    },
  );

  app.post(
    "/api/school/tests/:testId/question/:questionId/ai-edit",
    requireSchoolAuth,
    async (req: Request, res: Response) => {
      try {
        const schoolAuth = (req as any).school as SchoolTokenPayload;
        const tables = getSchoolTableNames(schoolAuth.tablePrefix);
        const { testId, questionId } = req.params;
        const feedback = String(req.body?.feedback || "").trim();
        if (feedback.length < 10) {
          return res.status(400).json({
            error: "Please provide detailed feedback (at least 10 characters)",
          });
        }

        const result = await pool.query(
          `SELECT q.*, t.subject, t.class_level, t.difficulty, t.gpt_model
           FROM ${tables.testQuestions} q
           INNER JOIN ${tables.tests} t ON t.id = q.test_id
           WHERE q.id = $1 AND q.test_id = $2 LIMIT 1`,
          [questionId, testId],
        );
        if (!result.rows.length)
          return res.status(404).json({ error: "Question not found" });
        const current = result.rows[0];
        const parsedOptions = current.options
          ? typeof current.options === "string"
            ? JSON.parse(current.options)
            : current.options
          : undefined;

        const improved = await improveQuestion({
          originalQuestion: current.question,
          questionType: current.question_type,
          options: parsedOptions,
          correctAnswer: current.correct_answer,
          explanation: current.explanation || "",
          teacherFeedback: feedback,
          subject: current.subject,
          classLevel: Number(current.class_level),
          difficulty: current.difficulty,
          gptModel: current.gpt_model || undefined,
        });

        if (
          !improved.question ||
          improved.question.trim().length < 5 ||
          !improved.explanation ||
          improved.explanation.trim().length < 5
        ) {
          return res.status(500).json({
            error: "AI generated an incomplete question. Please try again.",
          });
        }

        let nextOptions: string | null = null;
        let nextCorrectOption: string | null = null;
        let nextCorrectAnswer = "";
        if (current.question_type === "mcq") {
          if (
            !Array.isArray(improved.options) ||
            improved.options.length < 2 ||
            !/^[A-D]$/.test(String(improved.correctOption || ""))
          ) {
            return res.status(500).json({
              error: "AI generated invalid options. Please try again.",
            });
          }
          const correctIndex = improved.correctOption!.charCodeAt(0) - 65;
          if (
            correctIndex >= improved.options.length ||
            improved.options.some((option) => !String(option || "").trim())
          ) {
            return res.status(500).json({
              error: "AI generated an inconsistent question. Please try again.",
            });
          }
          nextOptions = JSON.stringify(improved.options);
          nextCorrectOption = improved.correctOption!;
          nextCorrectAnswer = improved.options[correctIndex];
        } else {
          if (
            !improved.correctAnswer ||
            improved.correctAnswer.trim().length < 5
          ) {
            return res.status(500).json({
              error: "AI generated an invalid answer. Please try again.",
            });
          }
          nextCorrectAnswer = improved.correctAnswer.trim();
        }

        const updated = await pool.query(
          `UPDATE ${tables.testQuestions}
           SET question = $1, options = $2, correct_option = $3,
               correct_answer = $4, explanation = $5
           WHERE id = $6 AND test_id = $7
           RETURNING id, question_number, question, question_type, options,
                     correct_option, correct_answer, explanation`,
          [
            improved.question.trim(),
            nextOptions,
            nextCorrectOption,
            nextCorrectAnswer,
            improved.explanation.trim(),
            questionId,
            testId,
          ],
        );
        const row = updated.rows[0];
        return res.json({
          id: row.id,
          questionNumber: row.question_number,
          question: row.question,
          questionType: row.question_type,
          options: row.options ? JSON.parse(row.options) : null,
          correctOption: row.correct_option,
          correctAnswer: row.correct_answer,
          explanation: row.explanation,
        });
      } catch (error: any) {
        console.error("[SCHOOL QUESTION AI EDIT ERROR]", error);
        return res.status(500).json({
          error: error?.message || "Failed to improve school question",
        });
      }
    },
  );

  // Student-facing school-test endpoints. These are registered before the
  // global custom-test routes and resolve only approved schools' isolated tables.
  const findSchoolTest = async (key: string, byCode = false) => {
    const schools = await pool.query(
      `SELECT id, table_prefix FROM schools WHERE is_approved = TRUE`,
    );
    for (const school of schools.rows) {
      const t = getSchoolTableNames(school.table_prefix);
      const found = await pool.query(
        `SELECT * FROM ${t.tests} WHERE ${byCode ? "UPPER(share_code) = UPPER($1)" : "id = $1"} LIMIT 1`,
        [key],
      );
      if (found.rows.length) return { school, tables: t, test: found.rows[0] };
    }
    return null;
  };
  const schoolTestPayload = async (resolved: any, includeAnswers = false) => {
    const questions = await pool.query(
      `SELECT * FROM ${resolved.tables.testQuestions} WHERE test_id = $1 ORDER BY question_number ASC`,
      [resolved.test.id],
    );
    return {
      test: {
        id: resolved.test.id,
        title: resolved.test.title,
        subject: resolved.test.subject,
        classLevel: resolved.test.class_level,
        difficulty: resolved.test.difficulty,
        durationMinutes: resolved.test.duration_minutes,
        numQuestions: questions.rows.length,
        language: resolved.test.language,
        testType: resolved.test.test_type,
        shareCode: resolved.test.share_code,
      },
      questions: questions.rows.map((q: any) => ({
        id: q.id,
        questionNumber: q.question_number,
        question: q.question,
        questionType: q.question_type,
        options: q.options
          ? typeof q.options === "string"
            ? JSON.parse(q.options)
            : q.options
          : null,
        ...(includeAnswers
          ? {
              correctOption: q.correct_option,
              correctAnswer: q.correct_answer,
              explanation: q.explanation,
            }
          : {}),
      })),
    };
  };

  const findRegisteredSchoolStudent = async (resolved: any, req: Request) => {
    const studentAuth = (req as any).student;
    if (!studentAuth?.userId) return null;
    const result = await pool.query(
      `SELECT id, full_name, email FROM ${resolved.tables.students}
       WHERE firebase_uid=$1 AND status='active' LIMIT 1`,
      [studentAuth.userId],
    );
    return result.rows[0] || null;
  };

  app.get(
    "/api/custom-test/:shareCode",
    requireStudentAuth,
    async (req, res, next) => {
      try {
        const resolved = await findSchoolTest(req.params.shareCode, true);
        if (!resolved) return next();
        const registeredStudent = await findRegisteredSchoolStudent(
          resolved,
          req,
        );
        if (!registeredStudent) {
          return res.status(403).json({
            error:
              "This test is available only to active students registered with this school.",
          });
        }
        const payload = await schoolTestPayload(resolved, false);
        return res.json(payload);
      } catch (error) {
        console.error("[SCHOOL STUDENT TEST LOAD]", error);
        return res.status(500).json({ error: "Failed to load school test" });
      }
    },
  );

  app.post(
    "/api/custom-test/start",
    requireStudentAuth,
    async (req, res, next) => {
      try {
        const { testId, studentName } = req.body || {};
        const resolved = await findSchoolTest(String(testId || ""));
        if (!resolved) return next();
        const registeredStudent = await findRegisteredSchoolStudent(
          resolved,
          req,
        );
        if (!registeredStudent) {
          return res.status(403).json({
            error:
              "Only active students registered with this school can start this test.",
          });
        }
        const canonicalStudentName = registeredStudent.full_name;
        const studentId = registeredStudent.id;
        const existing = await pool.query(
          `SELECT * FROM ${resolved.tables.testSubmissions} WHERE test_id=$1 AND student_id=$2 ORDER BY created_at DESC LIMIT 1`,
          [testId, studentId],
        );
        if (existing.rows[0]?.end_time)
          return res.status(403).json({
            error: "You have already submitted this test.",
            alreadySubmitted: true,
          });
        if (existing.rows[0])
          return res.json({
            submissionId: existing.rows[0].id,
            startTime: existing.rows[0].start_time,
            durationMinutes: resolved.test.duration_minutes,
          });
        const created = await pool.query(
          `INSERT INTO ${resolved.tables.testSubmissions} (test_id, student_id, student_name, total_questions, start_time, answers) VALUES ($1,$2,$3,$4,NOW(),'{}') RETURNING id,start_time`,
          [
            testId,
            studentId,
            canonicalStudentName,
            resolved.test.num_questions,
          ],
        );
        return res.json({
          submissionId: created.rows[0].id,
          startTime: created.rows[0].start_time,
          durationMinutes: resolved.test.duration_minutes,
        });
      } catch (error) {
        console.error("[SCHOOL STUDENT TEST START]", error);
        return res.status(500).json({ error: "Failed to start school test" });
      }
    },
  );

  app.post(
    "/api/custom-test/evaluate",
    requireStudentAuth,
    async (req, res, next) => {
      try {
        const { testId, questionId, studentAnswer, submissionId } =
          req.body || {};
        const resolved = await findSchoolTest(String(testId || ""));
        if (!resolved) return next();
        const registeredStudent = await findRegisteredSchoolStudent(
          resolved,
          req,
        );
        if (!registeredStudent) {
          return res.status(403).json({
            error:
              "Only active students registered with this school can access this test.",
          });
        }
        const questionResult = await pool.query(
          `SELECT * FROM ${resolved.tables.testQuestions} WHERE test_id=$1 AND id=$2 LIMIT 1`,
          [testId, questionId],
        );
        if (!questionResult.rows.length)
          return res.status(404).json({ error: "Question not found" });
        const q = questionResult.rows[0];
        const isMcq = q.question_type === "mcq" || Boolean(q.options);
        const correct = String(q.correct_answer || q.correct_option || "")
          .trim()
          .toLowerCase();
        const answer = String(studentAnswer || "")
          .trim()
          .toLowerCase();
        let optionText = "";
        try {
          const opts =
            typeof q.options === "string" ? JSON.parse(q.options) : q.options;
          if (Array.isArray(opts)) {
            const idx =
              String(q.correct_option || "")
                .toUpperCase()
                .charCodeAt(0) - 65;
            optionText =
              idx >= 0
                ? String(opts[idx] ?? "")
                    .trim()
                    .toLowerCase()
                : "";
          } else if (opts && typeof opts === "object") {
            optionText = String(
              opts[q.correct_option] ??
                opts[String(q.correct_option).toLowerCase()] ??
                "",
            )
              .trim()
              .toLowerCase();
          }
        } catch {}
        const isCorrect =
          answer === correct ||
          answer ===
            String(q.correct_option || "")
              .trim()
              .toLowerCase() ||
          (!!optionText && answer === optionText);
        const evaluation = isMcq
          ? {
              isCorrect,
              score: isCorrect ? 10 : 0,
              correctAnswer: q.correct_answer,
              correctOption: q.correct_option,
              explanation: q.explanation || "",
            }
          : await evaluateAnswer({
              question: q.question,
              studentAnswer: String(studentAnswer || ""),
              correctAnswer: q.correct_answer,
              language: resolved.test.language || "english",
              classLevel: resolved.test.class_level,
              difficulty: resolved.test.difficulty,
              gptModel: resolved.test.gpt_model || "gpt-4o-mini",
            });
        if (submissionId) {
          const sub = await pool.query(
            `SELECT answers,end_time FROM ${resolved.tables.testSubmissions} WHERE id=$1 AND test_id=$2 AND student_id=$3`,
            [submissionId, testId, registeredStudent.id],
          );
          if (sub.rows[0] && !sub.rows[0].end_time) {
            let answers: any = {};
            try {
              answers = JSON.parse(sub.rows[0].answers || "{}");
            } catch {}
            answers[String(questionId)] = String(studentAnswer || "");
            await pool.query(
              `UPDATE ${resolved.tables.testSubmissions} SET answers=$1 WHERE id=$2`,
              [JSON.stringify(answers), submissionId],
            );
          }
        }
        const evaluationExplanation =
          "explanation" in evaluation ? evaluation.explanation : "";
        return res.json({
          ...evaluation,
          correctAnswer: q.correct_answer,
          correctOption: q.correct_option,
          explanation: evaluationExplanation || q.explanation || "",
        });
      } catch (error) {
        console.error("[SCHOOL STUDENT TEST EVALUATE]", error);
        return res.status(500).json({ error: "Failed to evaluate answer" });
      }
    },
  );

  app.post(
    "/api/custom-test/submit",
    requireStudentAuth,
    async (req, res, next) => {
      try {
        const {
          testId,
          submissionId,
          studentName,
          answers,
          submissionType,
          startTime,
        } = req.body || {};
        const resolved = await findSchoolTest(String(testId || ""));
        if (!resolved) return next();
        const registeredStudent = await findRegisteredSchoolStudent(
          resolved,
          req,
        );
        if (!registeredStudent) {
          return res.status(403).json({
            error:
              "Only active students registered with this school can submit this test.",
          });
        }
        const payload = await schoolTestPayload(resolved, true);
        const answerMap =
          typeof answers === "string"
            ? JSON.parse(answers || "{}")
            : answers || {};
        let totalScore = 0;
        let correctAnswers = 0;
        const results = [];
        for (const q of payload.questions as any[]) {
          const rawAnswer = String(answerMap[q.id] || "");
          const answer = rawAnswer.trim().toLowerCase();
          const correct = String(q.correctAnswer || q.correctOption || "")
            .trim()
            .toLowerCase();
          let optionText = "";
          if (Array.isArray(q.options)) {
            const idx =
              String(q.correctOption || "")
                .toUpperCase()
                .charCodeAt(0) - 65;
            optionText =
              idx >= 0
                ? String(q.options[idx] ?? "")
                    .trim()
                    .toLowerCase()
                : "";
          } else if (q.options && typeof q.options === "object") {
            optionText = String(
              q.options[q.correctOption] ??
                q.options[String(q.correctOption || "").toLowerCase()] ??
                "",
            )
              .trim()
              .toLowerCase();
          }
          const isMcq = q.questionType === "mcq" || Boolean(q.options);
          const evaluation = isMcq
            ? {
                isCorrect:
                  answer === correct ||
                  answer ===
                    String(q.correctOption || "")
                      .trim()
                      .toLowerCase() ||
                  (!!optionText && answer === optionText),
                score: 0,
              }
            : await evaluateAnswer({
                question: q.question,
                studentAnswer: rawAnswer,
                correctAnswer: q.correctAnswer,
                language: resolved.test.language || "english",
                classLevel: resolved.test.class_level,
                difficulty: resolved.test.difficulty,
                gptModel: resolved.test.gpt_model || "gpt-4o-mini",
              });
          const score = evaluation.isCorrect
            ? Number((evaluation as any).score ?? 10)
            : Number((evaluation as any).score ?? 0);
          totalScore += score;
          if (evaluation.isCorrect) correctAnswers++;
          results.push({
            questionId: q.id,
            questionNumber: q.questionNumber,
            ...evaluation,
            score,
            correctAnswer: q.correctAnswer,
            correctOption: q.correctOption,
            explanation: (evaluation as any).feedback || q.explanation,
            studentAnswer: rawAnswer,
          });
        }
        const started = startTime ? new Date(startTime) : new Date();
        const ended = new Date();
        const elapsed =
          submissionType === "auto"
            ? Number(resolved.test.duration_minutes) * 60
            : Math.max(
                0,
                Math.round((ended.getTime() - started.getTime()) / 1000),
              );
        const updated = await pool.query(
          `UPDATE ${resolved.tables.testSubmissions} SET student_name=$1, score=$2, total_questions=$3, time_taken_seconds=$4, submission_type=$5, start_time=$6, end_time=$7, answers=$8 WHERE id=$9 AND test_id=$10 AND student_id=$11 RETURNING *`,
          [
            registeredStudent.full_name,
            totalScore,
            payload.questions.length,
            elapsed,
            submissionType === "auto" ? "auto" : "manual",
            started,
            ended,
            JSON.stringify(answerMap),
            submissionId,
            testId,
            registeredStudent.id,
          ],
        );
        if (!updated.rows.length)
          return res.status(404).json({ error: "Test session not found" });
        return res.json({
          submission: updated.rows[0],
          totalScore,
          correctAnswers,
          totalQuestions: payload.questions.length,
          timeTakenSeconds: elapsed,
          results,
        });
      } catch (error) {
        console.error("[SCHOOL STUDENT TEST SUBMIT]", error);
        return res.status(500).json({ error: "Failed to submit school test" });
      }
    },
  );
}
