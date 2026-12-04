-- Migration: 0009_language_tutor_metering.sql
-- Adds Language Tutor session metering, prompt caching metrics, and response-level usage tracking

CREATE TABLE IF NOT EXISTS "language_tutor_sessions" (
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
CREATE INDEX IF NOT EXISTS "idx_lt_sessions_status" ON "language_tutor_sessions" ("status");

CREATE TABLE IF NOT EXISTS "language_tutor_usage_events" (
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
CREATE INDEX IF NOT EXISTS "idx_lt_usage_created" ON "language_tutor_usage_events" ("created_at");
