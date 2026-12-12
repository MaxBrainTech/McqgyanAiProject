import "./dns-fallback";
import { Pool, type PoolConfig } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import dotenv from "dotenv";
import * as schema from "@shared/schema";

dotenv.config({ override: true });

const isProduction = process.env.NODE_ENV === "production";
const useSsl =
  isProduction ||
  Boolean(
    process.env.DATABASE_URL?.includes("neon.tech") ||
    process.env.DATABASE_URL?.includes("sslmode=require"),
  );

const poolConfig: PoolConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    }
  : {
      user: process.env.DB_USER,
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      password: process.env.DB_PASSWORD,
      port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 5432,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    };

const pool = new Pool(poolConfig);

export const db = drizzle(pool, { schema });
export default pool;

let baseTablesPromise: Promise<void> | null = null;

async function safeCreateTable(tableName: string, createSql: string) {
  try {
    const regCheck = await pool.query(`SELECT to_regclass($1) as rel;`, [
      `public."${tableName}"`,
    ]);
    if (regCheck.rows[0]?.rel) {
      return;
    }
  } catch {
    // Ignore to_regclass errors and proceed to fallback
  }

  try {
    await pool.query(createSql);
  } catch (err: any) {
    if (
      err.code === "23505" ||
      err.code === "42P07" ||
      err.message?.includes("already exists") ||
      err.message?.includes("pg_type_typname_nsp_index") ||
      err.message?.includes("duplicate key value")
    ) {
      return;
    }
    console.warn(
      `[db] Table initialization notice for ${tableName}:`,
      err.message || err,
    );
  }
}

async function safeAddColumn(tableName: string, columnDdl: string) {
  try {
    await pool.query(
      `ALTER TABLE IF EXISTS "${tableName}" ADD COLUMN IF NOT EXISTS ${columnDdl};`,
    );
  } catch {
    // Ignore if table is missing or column exists
  }
}

export async function ensureBaseTables() {
  if (baseTablesPromise) return baseTablesPromise;

  baseTablesPromise = (async () => {
    // 1. users
    await safeCreateTable(
      "users",
      `CREATE TABLE IF NOT EXISTS "users" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "username" text NOT NULL UNIQUE,
        "password" text NOT NULL
      );`,
    );

    // 2. tests
    await safeCreateTable(
      "tests",
      `CREATE TABLE IF NOT EXISTS "tests" (
        "id" serial PRIMARY KEY NOT NULL,
        "user_id" text NOT NULL,
        "title" text NOT NULL,
        "mcqs" json NOT NULL,
        "created_at" timestamp DEFAULT now()
      );`,
    );

    // 3. mcq_tests
    await safeCreateTable(
      "mcq_tests",
      `CREATE TABLE IF NOT EXISTS "mcq_tests" (
        "id" serial PRIMARY KEY NOT NULL,
        "class_level" integer,
        "subject" text,
        "total_questions" integer,
        "difficulty" text,
        "medium" varchar(20),
        "generated_by" text,
        "created_at" timestamp DEFAULT now()
      );`,
    );

    // 4. mcqs
    await safeCreateTable(
      "mcqs",
      `CREATE TABLE IF NOT EXISTS "mcqs" (
        "id" serial PRIMARY KEY NOT NULL,
        "question" text NOT NULL,
        "options" json,
        "correct_answer" text NOT NULL,
        "test_id" integer REFERENCES "mcq_tests"("id") ON DELETE SET NULL,
        "created_at" timestamp DEFAULT now()
      );`,
    );
    try {
      await pool.query(
        `CREATE INDEX IF NOT EXISTS "mcq_test_idx" ON "mcqs" ("test_id");`,
      );
    } catch {}

    // 5. test_sessions
    await safeCreateTable(
      "test_sessions",
      `CREATE TABLE IF NOT EXISTS "test_sessions" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "mode" text DEFAULT 'language' NOT NULL,
        "language" text,
        "subject_language" text,
        "science_category" text,
        "class_level" integer NOT NULL,
        "difficulty" text NOT NULL,
        "test_type" text DEFAULT 'mixed' NOT NULL,
        "chapter" integer NOT NULL,
        "test_length" integer DEFAULT 10 NOT NULL,
        "current_question" integer DEFAULT 0 NOT NULL,
        "total_score" integer DEFAULT 0 NOT NULL,
        "correct_answers" integer DEFAULT 0 NOT NULL,
        "conversation_history" text DEFAULT '[]' NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "mcq_test_id" integer
      );`,
    );

    // 6. teachers
    await safeCreateTable(
      "teachers",
      `CREATE TABLE IF NOT EXISTS "teachers" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "username" text NOT NULL UNIQUE,
        "password" text NOT NULL,
        "full_name" text NOT NULL,
        "email" text NOT NULL UNIQUE,
        "school" text,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "is_verified" text DEFAULT 'false' NOT NULL,
        "is_approved" text DEFAULT 'false' NOT NULL,
        "verified_at" timestamp,
        "verification_token" text
      );`,
    );

    // 7. custom_tests
    await safeCreateTable(
      "custom_tests",
      `CREATE TABLE IF NOT EXISTS "custom_tests" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "teacher_id" varchar NOT NULL,
        "title" text NOT NULL,
        "subject" text NOT NULL,
        "class_level" integer NOT NULL,
        "difficulty" text NOT NULL,
        "duration_minutes" integer DEFAULT 30 NOT NULL,
        "syllabus" text NOT NULL,
        "num_questions" integer NOT NULL,
        "language" text DEFAULT 'english',
        "test_type" text DEFAULT 'mcq' NOT NULL,
        "gpt_model" text DEFAULT 'gpt-4o-mini' NOT NULL,
        "share_code" text NOT NULL UNIQUE,
        "instructions" text,
        "status" text DEFAULT 'draft' NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );`,
    );

    // 8. custom_questions
    await safeCreateTable(
      "custom_questions",
      `CREATE TABLE IF NOT EXISTS "custom_questions" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "test_id" varchar NOT NULL,
        "question_number" integer NOT NULL,
        "question" text NOT NULL,
        "question_type" text NOT NULL,
        "options" text,
        "correct_option" text,
        "correct_answer" text NOT NULL,
        "explanation" text NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );`,
    );

    // 9. custom_test_submissions
    await safeCreateTable(
      "custom_test_submissions",
      `CREATE TABLE IF NOT EXISTS "custom_test_submissions" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "test_id" varchar NOT NULL,
        "student_name" text NOT NULL,
        "student_id" text,
        "score" integer DEFAULT 0 NOT NULL,
        "total_questions" integer DEFAULT 0,
        "time_taken_seconds" integer DEFAULT 0 NOT NULL,
        "submission_type" text,
        "start_time" timestamp NOT NULL,
        "end_time" timestamp,
        "answers" text DEFAULT '{}' NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );`,
    );

    // 10. answer_sheet_evaluations
    await safeCreateTable(
      "answer_sheet_evaluations",
      `CREATE TABLE IF NOT EXISTS "answer_sheet_evaluations" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_name" text,
        "class_level" integer,
        "subject" text,
        "total_images" integer NOT NULL,
        "evaluation_summary" text NOT NULL,
        "gpt_model" text DEFAULT 'gpt-4o' NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );`,
    );

    // 11. student_profiles
    await safeCreateTable(
      "student_profiles",
      `CREATE TABLE IF NOT EXISTS "student_profiles" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_id" text NOT NULL UNIQUE,
        "full_name" text,
        "display_name" text,
        "email_address" text,
        "class_level" integer,
        "school" text,
        "medium" text,
        "board" text,
        "country" text,
        "state" text,
        "city" text,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );`,
    );

    // 12. student_score_history
    await safeCreateTable(
      "student_score_history",
      `CREATE TABLE IF NOT EXISTS "student_score_history" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_id" text NOT NULL,
        "user_email" text,
        "subject" text NOT NULL,
        "mode" text,
        "difficulty" text,
        "language" text DEFAULT 'english' NOT NULL,
        "class_level" integer,
        "score" integer DEFAULT 0 NOT NULL,
        "max_score" integer DEFAULT 0 NOT NULL,
        "percentage" integer DEFAULT 0 NOT NULL,
        "total_questions" integer DEFAULT 0 NOT NULL,
        "correct_answers" integer DEFAULT 0 NOT NULL,
        "insights" json DEFAULT '{}' NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );`,
    );

    await safeAddColumn("test_sessions", '"subject_language" text');
    await safeAddColumn("student_profiles", '"full_name" text');
    await safeAddColumn("student_profiles", '"display_name" text');
    await safeAddColumn("student_profiles", '"email_address" text');
    await safeAddColumn("student_profiles", '"class_level" integer');
    await safeAddColumn("student_profiles", '"school" text');
    await safeAddColumn("student_profiles", '"medium" text');
    await safeAddColumn("student_profiles", '"board" text');
    await safeAddColumn("student_profiles", '"country" text');
    await safeAddColumn("student_profiles", '"state" text');
    await safeAddColumn("student_profiles", '"city" text');
    await safeAddColumn(
      "teachers",
      "\"is_approved\" text DEFAULT 'false' NOT NULL",
    );
    await safeAddColumn("student_score_history", '"class_level" integer');

    // Token & generation time tracking columns
    await safeAddColumn("test_sessions", '"prompt_tokens" integer DEFAULT 0');
    await safeAddColumn(
      "test_sessions",
      '"completion_tokens" integer DEFAULT 0',
    );
    await safeAddColumn("test_sessions", '"total_tokens" integer DEFAULT 0');
    await safeAddColumn(
      "test_sessions",
      '"generation_time_ms" integer DEFAULT 0',
    );
    await safeAddColumn("test_sessions", '"model_used" text');

    await safeAddColumn("generated_tests", '"prompt_tokens" integer DEFAULT 0');
    await safeAddColumn(
      "generated_tests",
      '"completion_tokens" integer DEFAULT 0',
    );
    await safeAddColumn("generated_tests", '"total_tokens" integer DEFAULT 0');
    await safeAddColumn(
      "generated_tests",
      '"generation_time_ms" integer DEFAULT 0',
    );
    await safeAddColumn("generated_tests", '"model_used" text');

    // 13. generated_tests
    await safeCreateTable(
      "generated_tests",
      `CREATE TABLE IF NOT EXISTS "generated_tests" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_id" text NOT NULL,
        "student_name" text,
        "student_email" text,
        "class_level" integer,
        "subject" text NOT NULL,
        "chapter_topic" text,
        "medium" text,
        "board" text,
        "difficulty" text,
        "test_type" text,
        "test_mode" text,
        "question_count" integer DEFAULT 0 NOT NULL,
        "prompt_tokens" integer DEFAULT 0,
        "completion_tokens" integer DEFAULT 0,
        "total_tokens" integer DEFAULT 0,
        "generation_time_ms" integer DEFAULT 0,
        "model_used" text,
        "created_at" timestamp DEFAULT now() NOT NULL
      );`,
    );
    try {
      await pool.query(
        `CREATE INDEX IF NOT EXISTS "idx_generated_tests_student_id" ON "generated_tests" ("student_id");`,
      );
      await pool.query(
        `CREATE INDEX IF NOT EXISTS "idx_generated_tests_class_level" ON "generated_tests" ("class_level");`,
      );
      await pool.query(
        `CREATE INDEX IF NOT EXISTS "idx_generated_tests_subject" ON "generated_tests" ("subject");`,
      );
      await pool.query(
        `CREATE INDEX IF NOT EXISTS "idx_generated_tests_created_at" ON "generated_tests" ("created_at");`,
      );
    } catch {}

    // 14. generated_test_questions
    await safeCreateTable(
      "generated_test_questions",
      `CREATE TABLE IF NOT EXISTS "generated_test_questions" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "generated_test_id" varchar NOT NULL REFERENCES "generated_tests"("id") ON DELETE CASCADE,
        "question_number" integer NOT NULL,
        "question" text NOT NULL,
        "option_a" text,
        "option_b" text,
        "option_c" text,
        "option_d" text,
        "correct_option" text,
        "correct_answer" text NOT NULL,
        "explanation" text,
        "created_at" timestamp DEFAULT now() NOT NULL
      );`,
    );
    try {
      await pool.query(
        `CREATE INDEX IF NOT EXISTS "idx_generated_test_questions_test_id" ON "generated_test_questions" ("generated_test_id");`,
      );
    } catch {}

    // 15. predefined_topics
    await safeCreateTable(
      "predefined_topics",
      `CREATE TABLE IF NOT EXISTS "predefined_topics" (
        "id" serial PRIMARY KEY NOT NULL,
        "subject_key" text NOT NULL,
        "chapter_id" integer NOT NULL,
        "title_en" text NOT NULL,
        "title_hi" text NOT NULL,
        "description_en" text NOT NULL DEFAULT '',
        "description_hi" text NOT NULL DEFAULT '',
        "updated_at" timestamp DEFAULT now() NOT NULL,
        UNIQUE ("subject_key", "chapter_id")
      );`,
    );
    try {
      await pool.query(
        `CREATE INDEX IF NOT EXISTS "idx_predefined_topics_subject_key" ON "predefined_topics" ("subject_key");`,
      );
    } catch {}

    // 16. payments (Razorpay transactions & subscriptions)
    await safeCreateTable(
      "payments",
      `CREATE TABLE IF NOT EXISTS "payments" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_role" text NOT NULL,
        "user_id" text NOT NULL,
        "user_email" text,
        "user_name" text,
        "plan_id" text NOT NULL,
        "plan_name" text NOT NULL,
        "amount_inr" integer NOT NULL,
        "amount_paise" integer NOT NULL,
        "currency" text DEFAULT 'INR' NOT NULL,
        "razorpay_order_id" text NOT NULL UNIQUE,
        "razorpay_payment_id" text,
        "razorpay_signature" text,
        "status" text DEFAULT 'created' NOT NULL,
        "failure_reason" text,
        "valid_from" timestamp,
        "valid_until" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );`,
    );
    try {
      await pool.query(
        `CREATE INDEX IF NOT EXISTS "idx_payments_user" ON "payments" ("user_role", "user_id");`,
      );
      await pool.query(
        `CREATE INDEX IF NOT EXISTS "idx_payments_status" ON "payments" ("status");`,
      );
    } catch {}

    await safeAddColumn("payments", '"invoice_number" text');
    await safeAddColumn("payments", '"base_amount_paise" integer');
    await safeAddColumn("payments", '"gst_amount_paise" integer');

    // 16b. plan_question_usage (Tracks monthly Easy/Medium/Hard/Mixed question quota usage)
    await safeCreateTable(
      "plan_question_usage",
      `CREATE TABLE IF NOT EXISTS "plan_question_usage" (
        "id" varchar PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "user_role" text DEFAULT 'student' NOT NULL,
        "user_id" text NOT NULL,
        "difficulty" text NOT NULL,
        "question_count" integer NOT NULL,
        "source" text NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );`,
    );
    try {
      await pool.query(
        `CREATE INDEX IF NOT EXISTS "idx_plan_usage_user_date" ON "plan_question_usage" ("user_role", "user_id", "created_at");`,
      );
    } catch {}

    await safeAddColumn(
      "student_profiles",
      "\"subscription_plan\" text DEFAULT 'free'",
    );
    await safeAddColumn(
      "student_profiles",
      "\"plan_status\" text DEFAULT 'active'",
    );
    await safeAddColumn("student_profiles", '"plan_expires_at" timestamp');

    await safeAddColumn(
      "teachers",
      "\"subscription_plan\" text DEFAULT 'free'",
    );
    await safeAddColumn("teachers", "\"plan_status\" text DEFAULT 'active'");
    await safeAddColumn("teachers", '"plan_expires_at" timestamp');

    // 17. schools (Central registry for admin-approved school accounts)
    await safeCreateTable(
      "schools",
      `CREATE TABLE IF NOT EXISTS "schools" (
        "id" varchar(64) PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
        "school_code" varchar(64) NOT NULL UNIQUE,
        "school_name" varchar(255) NOT NULL,
        "username" varchar(100) NOT NULL UNIQUE,
        "email" varchar(255) NOT NULL UNIQUE,
        "password_hash" text NOT NULL,
        "board" varchar(100) DEFAULT 'CBSE',
        "phone" varchar(30),
        "address" text,
        "city" varchar(120),
        "state" varchar(120),
        "country" varchar(120) DEFAULT 'India',
        "default_language" varchar(30) DEFAULT 'english',
        "table_prefix" varchar(80) NOT NULL UNIQUE,
        "is_approved" boolean DEFAULT false NOT NULL,
        "approved_at" timestamp,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );`,
    );

    await safeCreateTable(
      "language_tutor_sessions",
      `CREATE TABLE IF NOT EXISTS "language_tutor_sessions" (
        "id" varchar(64) PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
        "user_id" text NOT NULL,
        "user_email" text,
        "user_name" text,
        "language" varchar(32) NOT NULL,
        "model_id" varchar(64) NOT NULL,
        "ab_test_group" varchar(32) DEFAULT 'default' NOT NULL,
        "prompt_version" varchar(64) NOT NULL,
        "pricing_version" varchar(64) NOT NULL,
        "usd_to_inr_rate" double precision DEFAULT 85.0 NOT NULL,
        "planned_minutes" integer NOT NULL,
        "started_at" timestamp DEFAULT now() NOT NULL,
        "ended_at" timestamp,
        "duration_seconds" integer DEFAULT 0 NOT NULL,
        "total_input_tokens" integer DEFAULT 0 NOT NULL,
        "cached_input_tokens" integer DEFAULT 0 NOT NULL,
        "uncached_input_tokens" integer DEFAULT 0 NOT NULL,
        "output_tokens" integer DEFAULT 0 NOT NULL,
        "audio_input_tokens" integer DEFAULT 0 NOT NULL,
        "cached_audio_input_tokens" integer DEFAULT 0 NOT NULL,
        "audio_output_tokens" integer DEFAULT 0 NOT NULL,
        "text_input_tokens" integer DEFAULT 0 NOT NULL,
        "cached_text_input_tokens" integer DEFAULT 0 NOT NULL,
        "text_output_tokens" integer DEFAULT 0 NOT NULL,
        "cache_hit_pct" double precision DEFAULT 0 NOT NULL,
        "estimated_cost_usd" double precision DEFAULT 0 NOT NULL,
        "estimated_cost_inr" double precision DEFAULT 0 NOT NULL,
        "avg_latency_ms" integer DEFAULT 0 NOT NULL,
        "response_count" integer DEFAULT 0 NOT NULL,
        "status" varchar(32) DEFAULT 'active' NOT NULL,
        "disconnect_reason" text,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "idx_lt_sessions_user_started" ON "language_tutor_sessions" ("user_id", "started_at");
      CREATE INDEX IF NOT EXISTS "idx_lt_sessions_model" ON "language_tutor_sessions" ("model_id");
      CREATE INDEX IF NOT EXISTS "idx_lt_sessions_status" ON "language_tutor_sessions" ("status");`,
    );

    await safeCreateTable(
      "language_tutor_usage_events",
      `CREATE TABLE IF NOT EXISTS "language_tutor_usage_events" (
        "id" varchar(64) PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
        "session_id" varchar(64) NOT NULL REFERENCES "language_tutor_sessions"("id") ON DELETE CASCADE,
        "user_id" text NOT NULL,
        "response_id" varchar(128) NOT NULL,
        "model_id" varchar(64) NOT NULL,
        "turn_index" integer DEFAULT 1 NOT NULL,
        "latency_ms" integer DEFAULT 0 NOT NULL,
        "total_input_tokens" integer DEFAULT 0 NOT NULL,
        "cached_input_tokens" integer DEFAULT 0 NOT NULL,
        "uncached_input_tokens" integer DEFAULT 0 NOT NULL,
        "output_tokens" integer DEFAULT 0 NOT NULL,
        "audio_input_tokens" integer DEFAULT 0 NOT NULL,
        "cached_audio_input_tokens" integer DEFAULT 0 NOT NULL,
        "audio_output_tokens" integer DEFAULT 0 NOT NULL,
        "text_input_tokens" integer DEFAULT 0 NOT NULL,
        "cached_text_input_tokens" integer DEFAULT 0 NOT NULL,
        "text_output_tokens" integer DEFAULT 0 NOT NULL,
        "cache_hit_pct" double precision DEFAULT 0 NOT NULL,
        "estimated_cost_usd" double precision DEFAULT 0 NOT NULL,
        "estimated_cost_inr" double precision DEFAULT 0 NOT NULL,
        "raw_usage_json" json,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_lt_usage_session_response" ON "language_tutor_usage_events" ("session_id", "response_id");
      CREATE INDEX IF NOT EXISTS "idx_lt_usage_session" ON "language_tutor_usage_events" ("session_id");
      CREATE INDEX IF NOT EXISTS "idx_lt_usage_created" ON "language_tutor_usage_events" ("created_at");`,
    );
    

    await pool
      .query(
        `CREATE UNIQUE INDEX IF NOT EXISTS "uq_lt_usage_session_response" ON "language_tutor_usage_events" ("session_id", "response_id");`,
      )
      .catch(() => {});

    // Question Bank normalized folder-ID hierarchy tables
    await safeCreateTable(
      "question_bank_classes",
      `CREATE TABLE IF NOT EXISTS "question_bank_classes" (
        "id" varchar(64) PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
        "class_level" integer NOT NULL,
        "name" varchar(64) NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_qb_classes_level" ON "question_bank_classes" ("class_level");`,
    );

    await safeCreateTable(
      "question_bank_subjects",
      `CREATE TABLE IF NOT EXISTS "question_bank_subjects" (
        "id" varchar(64) PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
        "class_id" varchar(64) NOT NULL REFERENCES "question_bank_classes"("id") ON DELETE CASCADE,
        "name" varchar(128) NOT NULL,
        "subject_key" varchar(128) NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_qb_subjects_class_key" ON "question_bank_subjects" ("class_id", "subject_key");
      CREATE INDEX IF NOT EXISTS "idx_qb_subjects_class" ON "question_bank_subjects" ("class_id");`,
    );

    await safeCreateTable(
      "question_bank_chapters",
      `CREATE TABLE IF NOT EXISTS "question_bank_chapters" (
        "id" varchar(64) PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
        "subject_id" varchar(64) NOT NULL REFERENCES "question_bank_subjects"("id") ON DELETE CASCADE,
        "chapter_no" varchar(32) NOT NULL,
        "chapter_no_key" varchar(32) NOT NULL,
        "chapter_name" text NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_qb_chapters_subject_no" ON "question_bank_chapters" ("subject_id", "chapter_no_key");
      CREATE INDEX IF NOT EXISTS "idx_qb_chapters_subject" ON "question_bank_chapters" ("subject_id");`,
    );

    await safeCreateTable(
      "question_bank_topics",
      `CREATE TABLE IF NOT EXISTS "question_bank_topics" (
        "id" varchar(64) PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
        "chapter_id" varchar(64) NOT NULL REFERENCES "question_bank_chapters"("id") ON DELETE CASCADE,
        "parent_topic_id" varchar(64) REFERENCES "question_bank_topics"("id") ON DELETE CASCADE,
        "parent_topic_key" text DEFAULT '' NOT NULL,
        "name" text NOT NULL,
        "topic_key" text NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_qb_topics_chapter_parent_key" ON "question_bank_topics" ("chapter_id", "parent_topic_key", "topic_key");
      CREATE INDEX IF NOT EXISTS "idx_qb_topics_chapter" ON "question_bank_topics" ("chapter_id");
      CREATE INDEX IF NOT EXISTS "idx_qb_topics_parent" ON "question_bank_topics" ("parent_topic_id");`,
    );

    await safeCreateTable(
      "question_bank_difficulties",
      `CREATE TABLE IF NOT EXISTS "question_bank_difficulties" (
        "id" varchar(64) PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
        "topic_id" varchar(64) NOT NULL REFERENCES "question_bank_topics"("id") ON DELETE CASCADE,
        "level" varchar(16) NOT NULL CHECK ("level" IN ('Easy', 'Medium', 'Hard')),
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_qb_difficulties_topic_level" ON "question_bank_difficulties" ("topic_id", "level");
      CREATE INDEX IF NOT EXISTS "idx_qb_difficulties_topic" ON "question_bank_difficulties" ("topic_id");`,
    );

    await safeCreateTable(
      "question_bank_upload_batches",
      `CREATE TABLE IF NOT EXISTS "question_bank_upload_batches" (
        "id" varchar(64) PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
        "class_id" varchar(64) NOT NULL REFERENCES "question_bank_classes"("id") ON DELETE CASCADE,
        "class_level" integer NOT NULL,
        "file_name" text NOT NULL,
        "uploaded_by" text,
        "total_rows" integer DEFAULT 0 NOT NULL,
        "inserted_count" integer DEFAULT 0 NOT NULL,
        "skipped_count" integer DEFAULT 0 NOT NULL,
        "error_count" integer DEFAULT 0 NOT NULL,
        "errors_json" json,
        "created_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "idx_qb_batches_class" ON "question_bank_upload_batches" ("class_id");
      CREATE INDEX IF NOT EXISTS "idx_qb_batches_created" ON "question_bank_upload_batches" ("created_at");`,
    );

    await safeCreateTable(
      "question_bank_questions",
      `CREATE TABLE IF NOT EXISTS "question_bank_questions" (
        "id" varchar(64) PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
        "class_id" varchar(64) NOT NULL REFERENCES "question_bank_classes"("id") ON DELETE CASCADE,
        "subject_id" varchar(64) NOT NULL REFERENCES "question_bank_subjects"("id") ON DELETE CASCADE,
        "chapter_id" varchar(64) NOT NULL REFERENCES "question_bank_chapters"("id") ON DELETE CASCADE,
        "topic_id" varchar(64) NOT NULL REFERENCES "question_bank_topics"("id") ON DELETE CASCADE,
        "difficulty_id" varchar(64) NOT NULL REFERENCES "question_bank_difficulties"("id") ON DELETE CASCADE,
        "difficulty" varchar(16) NOT NULL CHECK ("difficulty" IN ('Easy', 'Medium', 'Hard')),
        "question_text" text NOT NULL,
        "option_a" text NOT NULL,
        "option_b" text NOT NULL,
        "option_c" text NOT NULL,
        "option_d" text NOT NULL,
        "correct_option" varchar(1) NOT NULL CHECK ("correct_option" IN ('A', 'B', 'C', 'D')),
        "correct_answer" text NOT NULL,
        "explanation" text,
        "question_hash" varchar(64) NOT NULL,
        "upload_batch_id" varchar(64) REFERENCES "question_bank_upload_batches"("id") ON DELETE SET NULL,
        "is_active" boolean DEFAULT true NOT NULL,
        "created_at" timestamp DEFAULT now() NOT NULL,
        "updated_at" timestamp DEFAULT now() NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_qb_questions_diff_hash" ON "question_bank_questions" ("difficulty_id", "question_hash");
      CREATE INDEX IF NOT EXISTS "idx_qb_questions_hierarchy" ON "question_bank_questions" ("class_id", "subject_id", "chapter_id", "topic_id", "difficulty_id");
      CREATE INDEX IF NOT EXISTS "idx_qb_questions_batch" ON "question_bank_questions" ("upload_batch_id");`,
    );
  })();

  return baseTablesPromise;
}

export async function ensureStudentScoreHistoryTable() {
  return ensureBaseTables();
}

export const databaseReady = ensureBaseTables().catch((err) => {
  console.warn("[db] databaseReady notice:", err.message || err);
});
