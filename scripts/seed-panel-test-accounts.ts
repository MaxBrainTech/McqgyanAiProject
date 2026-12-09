import "dotenv/config";
import bcrypt from "bcrypt";
import pool, { databaseReady } from "../server/db";

const teacher = {
  username: "testteacher1",
  email: "teacher1@test.com",
  password: "teacher@123",
  fullName: "Test Teacher",
  school: "Test School",
};

async function createTeacher() {
  const passwordHash = await bcrypt.hash(teacher.password, 10);

  // Check whether the username or email already exists.
  const existing = await pool.query(
    `SELECT id, username, email
     FROM teachers
     WHERE username = $1 OR LOWER(email) = LOWER($2)
     LIMIT 1`,
    [teacher.username, teacher.email],
  );

  if (existing.rows.length > 0) {
    const row = existing.rows[0];

    // Avoid modifying a different teacher's account.
    if (
      row.username !== teacher.username ||
      row.email.toLowerCase() !== teacher.email.toLowerCase()
    ) {
      throw new Error(
        `Username/email conflict. Existing teacher: ${row.username} (${row.email}). No account was changed.`,
      );
    }

    // Update the existing test teacher account.
    await pool.query(
      `UPDATE teachers
       SET password = $1,
           full_name = $2,
           is_verified = 'true',
           is_approved = 'true',
           verified_at = COALESCE(verified_at, NOW()),
           verification_token = NULL
       WHERE id = $3`,
      [passwordHash, teacher.fullName, row.id],
    );

    console.log(
      `Teacher account updated: ${teacher.username} (${teacher.email})`,
    );

    return;
  }

  // Create a new teacher account.
  await pool.query(
    `INSERT INTO teachers
      (username, password, full_name, email, school,
       is_verified, is_approved, verified_at)
     VALUES ($1, $2, $3, $4, $5, 'true', 'true', NOW())`,
    [
      teacher.username,
      passwordHash,
      teacher.fullName,
      teacher.email,
      teacher.school,
    ],
  );

  console.log(
    `Teacher account created: ${teacher.username} (${teacher.email})`,
  );
}

async function main() {
  if (!process.env.DATABASE_URL && !process.env.DB_HOST) {
    throw new Error("Set DATABASE_URL or DB_HOST/DB_USER/DB_PASSWORD/DB_NAME.");
  }

  await databaseReady;

  await createTeacher();

  console.log("\nTeacher test account is ready.");
  console.log(`Username: ${teacher.username}`);
  console.log(`Email: ${teacher.email}`);
  console.log(`Password: ${teacher.password}`);
}

main()
  .catch((error) => {
    console.error("[TEACHER SEED FAILED]", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
