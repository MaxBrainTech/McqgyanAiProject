import pool from "./db";

export function sanitizeSchoolPrefix(raw: string): string {
  const cleaned = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

  if (!cleaned || !/^school_[a-z0-9_]+$/.test(cleaned)) {
    throw new Error("Invalid school table prefix");
  }
  return cleaned;
}

export function getSchoolTableNames(tablePrefix: string) {
  const prefix = sanitizeSchoolPrefix(tablePrefix);
  return {
    profile: `${prefix}_profile`,
    teachers: `${prefix}_teachers`,
    students: `${prefix}_students`,
    tests: `${prefix}_tests`,
    testQuestions: `${prefix}_test_questions`,
    testSubmissions: `${prefix}_test_submissions`,
  };
}

export async function provisionSchoolTables(school: {
  id: string;
  school_name: string;
  email: string;
  board?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  default_language?: string | null;
  table_prefix: string;
}) {
  const tables = getSchoolTableNames(school.table_prefix);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${tables.profile} (
        id SERIAL PRIMARY KEY,
        school_id VARCHAR(64) NOT NULL UNIQUE,
        school_name VARCHAR(255) NOT NULL,
        board VARCHAR(100) DEFAULT 'CBSE',
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(30),
        address TEXT,
        city VARCHAR(120),
        state VARCHAR(120),
        country VARCHAR(120) DEFAULT 'India',
        principal_name VARCHAR(255),
        default_language VARCHAR(30) DEFAULT 'english',
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${tables.teachers} (
        id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE,
        username VARCHAR(100),
        subject VARCHAR(120),
        class_range VARCHAR(60),
        phone VARCHAR(30),
        status VARCHAR(40) NOT NULL DEFAULT 'active',
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${tables.students} (
        id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        contact_no VARCHAR(30),
        roll_number VARCHAR(80),
        class_level INTEGER NOT NULL DEFAULT 9,
        section VARCHAR(30),
        medium VARCHAR(30) DEFAULT 'english',
        status VARCHAR(40) NOT NULL DEFAULT 'active',
        firebase_uid VARCHAR(128),
        invitation_token_hash VARCHAR(128),
        invitation_expires_at TIMESTAMP,
        registered_at TIMESTAMP,
        deleted_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      ALTER TABLE ${tables.students}
        ADD COLUMN IF NOT EXISTS contact_no VARCHAR(30),
        ADD COLUMN IF NOT EXISTS firebase_uid VARCHAR(128),
        ADD COLUMN IF NOT EXISTS invitation_token_hash VARCHAR(128),
        ADD COLUMN IF NOT EXISTS invitation_expires_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS registered_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
    `);

    // Existing legacy deleted records start their 30-day Trash retention from rollout.
    await client.query(`
      UPDATE ${tables.students}
         SET deleted_at = NOW()
       WHERE status = 'deleted' AND deleted_at IS NULL;
    `);

    await client.query(`
      ALTER TABLE ${tables.teachers} ALTER COLUMN email DROP NOT NULL;
      ALTER TABLE ${tables.teachers} ALTER COLUMN class_range DROP NOT NULL;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${tables.tests} (
        id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        title VARCHAR(255) NOT NULL,
        subject VARCHAR(120) NOT NULL,
        class_level INTEGER NOT NULL,
        difficulty VARCHAR(40) NOT NULL,
        duration_minutes INTEGER NOT NULL DEFAULT 30,
        syllabus TEXT,
        num_questions INTEGER NOT NULL DEFAULT 10,
        language VARCHAR(30) NOT NULL DEFAULT 'english',
        test_type VARCHAR(40) NOT NULL DEFAULT 'mcq',
        gpt_model VARCHAR(80),
        instructions TEXT,
        share_code VARCHAR(16) NOT NULL UNIQUE,
        status VARCHAR(40) NOT NULL DEFAULT 'published',
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    // Keep existing school databases compatible when teacher assignment is added.
    await client.query(`
      ALTER TABLE ${tables.tests}
      ADD COLUMN IF NOT EXISTS teacher_id VARCHAR(64),
      ADD COLUMN IF NOT EXISTS teacher_name VARCHAR(255)
    `);

    // Convert legacy soft-deleted teachers to permanent deletion while retaining test attribution.
    await client.query(`
      UPDATE ${tables.tests}
         SET teacher_id = NULL
       WHERE teacher_id IN (SELECT id FROM ${tables.teachers} WHERE status = 'deleted');
      DELETE FROM ${tables.teachers} WHERE status = 'deleted';
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${tables.testSubmissions} (
        id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        test_id VARCHAR(64) NOT NULL REFERENCES ${tables.tests}(id) ON DELETE CASCADE,
        student_id VARCHAR(64),
        student_name VARCHAR(255) NOT NULL,
        score NUMERIC NOT NULL DEFAULT 0,
        total_questions INTEGER NOT NULL DEFAULT 0,
        time_taken_seconds INTEGER NOT NULL DEFAULT 0,
        submission_type VARCHAR(20),
        start_time TIMESTAMP NOT NULL DEFAULT NOW(),
        end_time TIMESTAMP,
        answers TEXT DEFAULT '{}',
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS ${tables.testQuestions} (
        id VARCHAR(64) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        test_id VARCHAR(64) NOT NULL REFERENCES ${tables.tests}(id) ON DELETE CASCADE,
        question_number INTEGER NOT NULL,
        question TEXT NOT NULL,
        question_type VARCHAR(40) NOT NULL DEFAULT 'mcq',
        options TEXT,
        correct_option VARCHAR(10),
        correct_answer TEXT NOT NULL,
        explanation TEXT
      );
    `);

    await client.query(
      `INSERT INTO ${tables.profile}
        (school_id, school_name, board, email, phone, address, city, state, country, default_language)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (school_id) DO NOTHING`,
      [
        school.id,
        school.school_name,
        school.board || "CBSE",
        school.email,
        school.phone || null,
        school.address || null,
        school.city || null,
        school.state || null,
        school.country || "India",
        school.default_language || "english",
      ],
    );

    await client.query("COMMIT");
    return tables;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
