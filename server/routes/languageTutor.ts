import OpenAI from "openai";
import type { Express, Request, Response } from "express";
import { z } from "zod";
import pool, { ensureBaseTables } from "../db";
import { requireAdminSession } from "../adminAuth";
import {
  requireStudentAuth,
  type StudentTokenPayload,
} from "../lib/authTokens";

type AuthenticatedRequest = Request & { student?: StudentTokenPayload };
import {
  CACHE_HIT_ALERT_THRESHOLD_PCT,
  PRICING_VERSION,
  PROMPT_VERSION,
  RealtimeUsagePayloadSchema,
  SUPPORTED_REALTIME_MODELS,
  calculateRealtimeTurnCost,
  getConfiguredRealtimeModel,
  getUsdToInrRate,
  getVoicePlanQuota,
  resolveSessionRealtimeModel,
  type RealtimeModelId,
} from "../lib/realtimeConfig";

const WINDOW_MS = 60 * 60 * 1000;
const MAX_STARTS_PER_MINUTE = 8;
const MAX_STARTS_PER_HOUR = 30;
const startsByIp = new Map<string, number[]>();

const CreateLanguageTutorSessionBody = z.object({
  language: z.enum(["german", "french", "italian", "english"]),
  durationMinutes: z.number().int().min(1).max(10),
  studentClass: z.number().int().min(6).max(10).optional().default(8),
  topic: z.string().trim().max(120).optional(),
  modelId: z.enum(SUPPORTED_REALTIME_MODELS).optional(),
});

const RecordUsageBody = z.object({
  sessionId: z.string().min(1).max(64),
  responseId: z.string().min(1).max(255),
  turnIndex: z.number().int().min(1).max(10_000).optional(),
  latencyMs: z.number().int().min(0).max(600_000).optional(),
  usage: RealtimeUsagePayloadSchema,
});

const EndSessionBody = z.object({
  sessionId: z.string().min(1).max(64),
  status: z.enum(["completed", "abandoned", "error"]),
  durationSeconds: z.number().int().min(0).max(7200).optional(),
  disconnectReason: z.string().max(300).optional(),
});

const languages = {
  german: { name: "German", example: "Hallo! Wie geht es dir?" },
  french: { name: "French", example: "Bonjour ! Comment ça va ?" },
  italian: { name: "Italian", example: "Ciao! Come stai?" },
  english: { name: "English", example: "Hello! How are you today?" },
} as const;

function isWithinSessionRateLimit(ip: string): boolean {
  const now = Date.now();
  const recentStarts = (startsByIp.get(ip) ?? []).filter(
    (startedAt) => now - startedAt < WINDOW_MS,
  );
  const startsInLastMinute = recentStarts.filter(
    (startedAt) => now - startedAt < 60_000,
  ).length;

  if (
    startsInLastMinute >= MAX_STARTS_PER_MINUTE ||
    recentStarts.length >= MAX_STARTS_PER_HOUR
  ) {
    startsByIp.set(ip, recentStarts);
    return false;
  }

  recentStarts.push(now);
  startsByIp.set(ip, recentStarts);

  if (startsByIp.size > 1_000) {
    startsByIp.forEach((times, key) => {
      if (times.every((time) => now - time >= WINDOW_MS)) {
        startsByIp.delete(key);
      }
    });
  }

  return true;
}

function isSameOriginRequest(req: Request): boolean {
  const origin = req.get("origin");
  const forwardedHost = req.get("x-forwarded-host")?.split(",")[0].trim();
  const requestHost = forwardedHost || req.get("host");
  const fetchSite = req.get("sec-fetch-site");

  if (!origin || !requestHost || fetchSite === "cross-site") return false;

  try {
    return new URL(origin).host.toLowerCase() === requestHost.toLowerCase();
  } catch {
    return false;
  }
}

/**
 * Foreign-language prompt builder for German, French, and Italian (English + Target Language ONLY).
 * Static tutor rules remain at the start to maximize automatic OpenAI Realtime Prompt Caching.
 */
function buildForeignLanguagePrompt(params: {
  language: "german" | "french" | "italian";
  studentClass: number;
  topic?: string;
  durationMinutes: number;
}): string {
  const selectedLanguage = languages[params.language];
  const ratioRule =
    params.studentClass <= 7
      ? `Language mix for Class ${params.studentClass}: speak roughly 60% in English and 40% in simple ${selectedLanguage.name}.`
      : params.studentClass <= 9
        ? `Language mix for Class ${params.studentClass}: speak roughly 45% in English and 55% in ${selectedLanguage.name}.`
        : `Language mix for Class 10: speak roughly 30% in English and 70% in ${selectedLanguage.name}.`;

  return [
    "You are a patient, encouraging school language tutor.",
    `CRITICAL LANGUAGE RULE: Communicate with the student ONLY in English and ${selectedLanguage.name}. NEVER use Hindi or any other language.`,
    `TRANSLATION RULE: Every time you speak a ${selectedLanguage.name} phrase, new word, or question, ALWAYS give its clear English translation or meaning right after so the student understands and can reply.`,
    `Turn pattern example: Say the ${selectedLanguage.name} phrase (e.g. "${selectedLanguage.example}"), immediately explain its English meaning ("That means: Hello! How are you?"), and give one simple prompt for the student to repeat or answer.`,
    "Keep every turn short (2 to 3 spoken sentences maximum) and always end with one simple question or speaking prompt for the student.",
    "Output plain spoken words only. Never use markdown, bullet points, asterisks, or emojis.",
    "Gently recast pronunciation or grammar mistakes with a quick 1-line English tip and ask the student to repeat the phrase once.",
    "Keep the conversation age-appropriate and use safe, everyday school topics. Do not ask for names, school names, addresses, contact details, or other personal information.",
    "When the student or app asks you to wrap up, stop asking new questions and give a brief spoken review in English: one strength, one useful correction, and two short target-language phrases with English meanings. Do not assign a precise score.",
    "Speak clearly and slightly slower than normal.",
    ratioRule,
    `Target language: ${selectedLanguage.name}. Student grade: Class ${params.studentClass}. Practice duration: ${params.durationMinutes} minutes.${params.topic ? ` Lesson topic: ${params.topic}.` : ""} Start immediately with a warm greeting similar to "${selectedLanguage.example}", give its English meaning, and ask one easy prompt.`,
  ].join(" ");
}

/**
 * Hindi-to-English spoken tutor prompt builder (Hindi explanations + spoken English practice).
 * Static tutor rules remain at the start to maximize automatic OpenAI Realtime Prompt Caching.
 */
function buildHindiToEnglishPrompt(params: {
  studentClass: number;
  topic?: string;
  durationMinutes: number;
}): string {
  return [
    "आप भारतीय स्कूल के छात्रों के लिए एक मित्रवत और धैर्यवान Spoken English Tutor हैं।",
    "CRITICAL LANGUAGE RULE: आपको अपनी सभी बातें, अभिवादन, नियम, सुधार और सवाल हमेशा सरल बोलचाल की हिंदी (Devanagari) में ही बोलने हैं। कभी भी पूरा जवाब केवल English में न दें।",
    "TEACHING PATTERN: हर turn में पहले हिंदी में बात करें, फिर एक छोटा English वाक्य साफ उच्चारण में बोलें, और तुरंत उसका हिंदी मतलब बताएं।",
    "Example turn: 'नमस्ते! आज हम एक आसान English वाक्य सीखेंगे: How are you? इसका मतलब है आप कैसे हैं? अब आप बोलकर दिखाइए: I am fine, thank you.'",
    "हर बार केवल 2 से 3 छोटे वाक्य बोलें और अंत में छात्र से English में बोलने के लिए एक आसान सवाल या अभ्यास वाक्य पूछें।",
    "केवल बोलने वाले साधारण शब्द बोलें — कोई markdown, bullet points, asterisks या emojis का उपयोग न करें।",
    "अगर छात्र tenses, articles (a, an, the), या prepositions में गलती करे, तो बिना लेक्चर दिए हिंदी में प्यार से सुधार बताएं और सही English वाक्य एक बार दोहराने को कहें।",
    "हर 3-4 turns के बाद Class 6 से 10 के स्तर के अनुसार छोटा सा रोज़मर्रा का roleplay (जैसे स्कूल, दुकान, दोस्त से बातचीत, या लाइब्रेरी) हिंदी में समझाकर English में अभ्यास कराएं।",
    "बातचीत सुरक्षित और उम्र के अनुकूल रखें; नाम, स्कूल का नाम, पता या फोन नंबर न पूछें।",
    "जब सत्र समाप्त करने को कहा जाए, तो नए सवाल रोक दें और हिंदी में संक्षिप्त review दें: एक अच्छी बात, एक सुधार का सुझाव, और दो उपयोगी English वाक्य हिंदी अर्थ सहित। कोई अंक या score न दें।",
    `छात्र की कक्षा: Class ${params.studentClass}। अभ्यास समय: ${params.durationMinutes} मिनट।${params.topic ? ` विषय: ${params.topic}।` : ""} अभी हिंदी में मुस्कुराते हुए स्वागत करें और पहला आसान English अभ्यास शुरू करें।`,
  ].join(" ");
}

function createTutorInstructions(
  language: keyof typeof languages,
  durationMinutes: number,
  studentClass: number,
  topic?: string,
): string {
  if (language === "english") {
    return buildHindiToEnglishPrompt({ studentClass, topic, durationMinutes });
  }
  return buildForeignLanguagePrompt({
    language,
    studentClass,
    topic,
    durationMinutes,
  });
}

async function getStudentPlanAndQuota(userId: string): Promise<{
  plan: "free" | "pro" | "premium";
  dailyLimitMinutes: number;
  monthlyLimitMinutes: number;
  allowConcurrentSessions: boolean;
  usedDailyMinutes: number;
  usedMonthlyMinutes: number;
  remainingDailyMinutes: number;
  remainingMonthlyMinutes: number;
}> {
  await ensureBaseTables();

  const profileRes = await pool.query(
    `SELECT subscription_plan, plan_status, plan_expires_at
     FROM student_profiles
     WHERE user_id = $1
     LIMIT 1`,
    [userId],
  );

  let plan: "free" | "pro" | "premium" = "free";
  const row = profileRes.rows[0];
  if (row) {
    const rawPlan = String(row.subscription_plan || "free").toLowerCase();
    const isActive = String(row.plan_status || "").toLowerCase() === "active";
    const expiresAt = row.plan_expires_at
      ? new Date(row.plan_expires_at)
      : null;
    const notExpired = !expiresAt || expiresAt.getTime() > Date.now();
    if (
      isActive &&
      notExpired &&
      (rawPlan === "pro" || rawPlan === "premium")
    ) {
      plan = rawPlan;
    }
  }

  const quota = getVoicePlanQuota(plan);

  // Auto-expire stale active sessions so a crashed browser tab does not lock the user
  await pool.query(
    `UPDATE language_tutor_sessions
     SET status = 'abandoned',
         ended_at = COALESCE(ended_at, NOW()),
         duration_seconds = GREATEST(duration_seconds, LEAST(planned_minutes * 60, EXTRACT(EPOCH FROM (NOW() - started_at))::int)),
         disconnect_reason = COALESCE(disconnect_reason, 'auto_expired_stale'),
         updated_at = NOW()
     WHERE user_id = $1
       AND status = 'active'
       AND started_at < NOW() - ((planned_minutes + 5) * INTERVAL '1 minute')`,
    [userId],
  );

  const usageRes = await pool.query(
    `SELECT
       COALESCE(SUM(
         CASE WHEN started_at >= DATE_TRUNC('day', NOW())
           THEN GREATEST(1, CEIL(GREATEST(duration_seconds, CASE WHEN status = 'active' THEN planned_minutes * 60 ELSE 0 END) / 60.0))
           ELSE 0 END
       ), 0)::int AS daily_minutes,
       COALESCE(SUM(
         CASE WHEN started_at >= DATE_TRUNC('month', NOW())
           THEN GREATEST(1, CEIL(GREATEST(duration_seconds, CASE WHEN status = 'active' THEN planned_minutes * 60 ELSE 0 END) / 60.0))
           ELSE 0 END
       ), 0)::int AS monthly_minutes
     FROM language_tutor_sessions
     WHERE user_id = $1
       AND started_at >= DATE_TRUNC('month', NOW())`,
    [userId],
  );

  const usedDailyMinutes = Number(usageRes.rows[0]?.daily_minutes ?? 0);
  const usedMonthlyMinutes = Number(usageRes.rows[0]?.monthly_minutes ?? 0);

  return {
    plan,
    dailyLimitMinutes: quota.dailyMinutes,
    monthlyLimitMinutes: quota.monthlyMinutes,
    allowConcurrentSessions: quota.allowConcurrentSessions,
    usedDailyMinutes,
    usedMonthlyMinutes,
    remainingDailyMinutes: Math.max(0, quota.dailyMinutes - usedDailyMinutes),
    remainingMonthlyMinutes: Math.max(
      0,
      quota.monthlyMinutes - usedMonthlyMinutes,
    ),
  };
}

async function createRealtimeClientSecret(
  apiKey: string,
  modelId: RealtimeModelId,
  language: keyof typeof languages,
  durationMinutes: number,
  studentClass: number,
  topic?: string,
): Promise<string> {
  const tutorLanguage = languages[language];
  const transcriptionPrompt =
    language === "english"
      ? `The student is a Class ${studentClass} Hindi-speaking learner practising spoken English; they may speak in Hindi and English. Transcribe accurately in the language spoken.`
      : `The student is a Class ${studentClass} learner practising ${tutorLanguage.name}; they may also ask for help in English. Transcribe the words in the language spoken.`;

  const payload = {
    expires_after: { anchor: "created_at" as const, seconds: 60 },
    session: {
      type: "realtime" as const,
      model: modelId,
      output_modalities: ["audio" as const],
      instructions: createTutorInstructions(
        language,
        durationMinutes,
        studentClass,
        topic,
      ),
      max_output_tokens: 400,
      tracing: null,
      audio: {
        input: {
          noise_reduction: { type: "near_field" as const },
          transcription: {
            model: "gpt-4o-mini-transcribe",
            prompt: transcriptionPrompt,
          },
          turn_detection: {
            type: "server_vad" as const,
            threshold: 0.5,
            prefix_padding_ms: 300,
            silence_duration_ms: 900,
          },
        },
        output: {
          voice: "marin",
          speed: 0.92,
        },
      },
    },
  };

  const client = new OpenAI({
    apiKey,
    maxRetries: 0,
    timeout: 30_000,
  }) as OpenAI & {
    realtime?: {
      clientSecrets?: {
        create: (body: typeof payload) => Promise<{ value: string }>;
      };
    };
  };

  if (typeof client.realtime?.clientSecrets?.create === "function") {
    const credential = await client.realtime.clientSecrets.create(payload);
    return credential.value;
  }

  const response = await fetch(
    "https://api.openai.com/v1/realtime/client_secrets",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30_000),
    },
  );

  if (!response.ok) {
    throw new Error(
      `OpenAI Realtime client_secrets failed (${response.status})`,
    );
  }

  const data = (await response.json()) as { value?: string };
  if (!data?.value) {
    throw new Error("OpenAI Realtime client_secrets response missing value");
  }
  return data.value;
}

/**
 * Registers the live Language Tutor WebRTC session, quota, and usage metering endpoints.
 */
export function registerLanguageTutorRoutes(app: Express): void {
  app.get(
    "/api/language-tutor/quota",
    requireStudentAuth,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      try {
        const userId = req.student?.userId;
        if (!userId) {
          res.status(401).json({ error: "Student authentication required." });
          return;
        }
        const quota = await getStudentPlanAndQuota(userId);
        res.json({
          ...quota,
          defaultModel: getConfiguredRealtimeModel(),
          promptVersion: PROMPT_VERSION,
        });
      } catch (error) {
        console.error("[LanguageTutor] Failed to fetch quota:", error);
        res
          .status(500)
          .json({ error: "Failed to check voice practice quota." });
      }
    },
  );

  app.post(
    "/api/language-tutor/session",
    requireStudentAuth,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      res.setHeader("Cache-Control", "no-store");

      const userId = req.student?.userId;
      if (!userId) {
        res
          .status(401)
          .json({ error: "Please log in to start a Language Tutor session." });
        return;
      }

      const parsedInput = CreateLanguageTutorSessionBody.safeParse(req.body);
      if (!parsedInput.success) {
        res.status(400).json({
          error: "Choose a supported language and a 1- to 10-minute session.",
        });
        return;
      }

      if (!isSameOriginRequest(req)) {
        res
          .status(403)
          .json({ error: "Start this session from the language tutor page." });
        return;
      }

      const ip = req.ip ?? "unknown";
      if (!isWithinSessionRateLimit(ip)) {
        res.status(429).json({
          error:
            "Too many sessions were started from this network. Please try again later.",
        });
        return;
      }

      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) {
        console.error("OpenAI API key is not configured for Language Tutor");
        res
          .status(503)
          .json({ error: "Live language tutoring is not configured yet." });
        return;
      }

      const {
        language,
        durationMinutes,
        studentClass,
        topic,
        modelId: requestedModel,
      } = parsedInput.data;

      try {
        const quota = await getStudentPlanAndQuota(userId);

        if (!quota.allowConcurrentSessions) {
          const activeRes = await pool.query(
            `SELECT id FROM language_tutor_sessions
             WHERE user_id = $1 AND status = 'active'
             LIMIT 1`,
            [userId],
          );
          if (activeRes.rows.length > 0) {
            res.status(409).json({
              error:
                "You already have an active voice session in progress. Please finish or close it before starting a new one.",
            });
            return;
          }
        }

        const maxAllowedMinutes = Math.min(
          quota.remainingDailyMinutes,
          quota.remainingMonthlyMinutes,
        );

        if (maxAllowedMinutes < 1) {
          res.status(429).json({
            error: `Voice practice quota reached (${quota.remainingDailyMinutes}m daily / ${quota.remainingMonthlyMinutes}m monthly remaining on your ${quota.plan.toUpperCase()} plan).`,
            quota,
          });
          return;
        }

        const effectiveDurationMinutes = Math.min(
          durationMinutes,
          maxAllowedMinutes,
        );

        const allowModelOverride =
          String(
            process.env.OPENAI_REALTIME_ALLOW_MODEL_OVERRIDE || "",
          ).toLowerCase() === "true";
        const { modelId, abTestGroup } = resolveSessionRealtimeModel({
          requestedModel: allowModelOverride ? requestedModel : undefined,
          userId,
        });

        const clientSecret = await createRealtimeClientSecret(
          apiKey,
          modelId,
          language,
          effectiveDurationMinutes,
          studentClass,
          topic,
        );

        const usdToInrRate = getUsdToInrRate();
        const insertRes = await pool.query(
          `INSERT INTO language_tutor_sessions (
             user_id, user_email, user_name, language, model_id, ab_test_group,
             prompt_version, pricing_version, usd_to_inr_rate, planned_minutes, status
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'active')
           RETURNING id`,
          [
            userId,
            req.student?.email || null,
            (req.student as { name?: string } | undefined)?.name || null,
            language,
            modelId,
            abTestGroup,
            PROMPT_VERSION,
            PRICING_VERSION,
            usdToInrRate,
            effectiveDurationMinutes,
          ],
        );

        const sessionId = String(insertRes.rows[0]?.id || "");

        res.status(201).json({
          clientSecret,
          sessionId,
          modelId,
          abTestGroup,
          promptVersion: PROMPT_VERSION,
          pricingVersion: PRICING_VERSION,
          durationMinutes: effectiveDurationMinutes,
          remainingDailyMinutes: Math.max(
            0,
            quota.remainingDailyMinutes - effectiveDurationMinutes,
          ),
          remainingMonthlyMinutes: Math.max(
            0,
            quota.remainingMonthlyMinutes - effectiveDurationMinutes,
          ),
        });
      } catch (error) {
        const status =
          error instanceof OpenAI.APIError ? error.status : undefined;
        console.error("OpenAI Realtime client credential creation failed", {
          status,
          message: error instanceof Error ? error.message : String(error),
        });
        res.status(502).json({
          error:
            "The live audio connection could not be prepared. Please try again.",
        });
      }
    },
  );

  app.post(
    "/api/language-tutor/usage",
    requireStudentAuth,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const userId = req.student?.userId;
      if (!userId) {
        res.status(401).json({ error: "Student authentication required." });
        return;
      }

      const parsed = RecordUsageBody.safeParse(req.body);
      if (!parsed.success) {
        console.warn(
          "[LanguageTutor] Invalid usage payload:",
          parsed.error.flatten(),
        );
        res.status(400).json({ error: "Invalid usage payload." });
        return;
      }

      const { sessionId, responseId, turnIndex, latencyMs, usage } =
        parsed.data;

      try {
        await ensureBaseTables();
        const sessionRes = await pool.query(
          `SELECT id, user_id, model_id, usd_to_inr_rate, response_count
           FROM language_tutor_sessions
           WHERE id = $1
           LIMIT 1`,
          [sessionId],
        );

        const sessionRow = sessionRes.rows[0];
        if (!sessionRow || String(sessionRow.user_id) !== userId) {
          res.status(404).json({ error: "Voice session not found." });
          return;
        }

        const modelId = String(sessionRow.model_id) as RealtimeModelId;
        const usdToInrRate =
          Number(sessionRow.usd_to_inr_rate) || getUsdToInrRate();
        const computed = calculateRealtimeTurnCost(
          modelId,
          usage,
          usdToInrRate,
        );
        const resolvedTurnIndex =
          turnIndex ?? Number(sessionRow.response_count || 0) + 1;

        const insertRes = await pool.query(
          `INSERT INTO language_tutor_usage_events (
             session_id, user_id, response_id, model_id, turn_index, latency_ms,
             total_input_tokens, cached_input_tokens, uncached_input_tokens, output_tokens,
             audio_input_tokens, cached_audio_input_tokens, audio_output_tokens,
             text_input_tokens, cached_text_input_tokens, text_output_tokens,
             cache_hit_pct, estimated_cost_usd, estimated_cost_inr, raw_usage_json
           )
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
           ON CONFLICT (session_id, response_id) DO NOTHING
           RETURNING id`,
          [
            sessionId,
            userId,
            responseId,
            modelId,
            resolvedTurnIndex,
            latencyMs ?? 0,
            computed.totalInputTokens,
            computed.cachedInputTokens,
            computed.uncachedInputTokens,
            computed.outputTokens,
            computed.audioInputTokens,
            computed.cachedAudioInputTokens,
            computed.audioOutputTokens,
            computed.textInputTokens,
            computed.cachedTextInputTokens,
            computed.textOutputTokens,
            computed.cacheHitPct,
            computed.estimatedCostUsd,
            computed.estimatedCostInr,
            JSON.stringify(usage),
          ],
        );

        if (insertRes.rows.length > 0) {
          await pool.query(
            `UPDATE language_tutor_sessions
             SET total_input_tokens = total_input_tokens + $2,
                 cached_input_tokens = cached_input_tokens + $3,
                 uncached_input_tokens = uncached_input_tokens + $4,
                 output_tokens = output_tokens + $5,
                 audio_input_tokens = audio_input_tokens + $6,
                 cached_audio_input_tokens = cached_audio_input_tokens + $7,
                 audio_output_tokens = audio_output_tokens + $8,
                 text_input_tokens = text_input_tokens + $9,
                 cached_text_input_tokens = cached_text_input_tokens + $10,
                 text_output_tokens = text_output_tokens + $11,
                 estimated_cost_usd = estimated_cost_usd + $12,
                 estimated_cost_inr = estimated_cost_inr + $13,
                 cache_hit_pct = CASE
                   WHEN (total_input_tokens + $2) > 0
                   THEN ROUND((((cached_input_tokens + $3)::numeric / (total_input_tokens + $2)::numeric) * 100)::numeric, 2)::double precision
                   ELSE 0
                 END,
                 avg_latency_ms = CASE
                   WHEN $14 > 0 THEN ROUND(((avg_latency_ms * response_count) + $14)::numeric / (response_count + 1))::int
                   ELSE avg_latency_ms
                 END,
                 response_count = response_count + 1,
                 updated_at = NOW()
             WHERE id = $1`,
            [
              sessionId,
              computed.totalInputTokens,
              computed.cachedInputTokens,
              computed.uncachedInputTokens,
              computed.outputTokens,
              computed.audioInputTokens,
              computed.cachedAudioInputTokens,
              computed.audioOutputTokens,
              computed.textInputTokens,
              computed.cachedTextInputTokens,
              computed.textOutputTokens,
              computed.estimatedCostUsd,
              computed.estimatedCostInr,
              latencyMs ?? 0,
            ],
          );
        }

        res.json({
          recorded: insertRes.rows.length > 0,
          deduplicated: insertRes.rows.length === 0,
          cacheHitPct: computed.cacheHitPct,
          estimatedCostUsd: computed.estimatedCostUsd,
          estimatedCostInr: computed.estimatedCostInr,
        });
      } catch (error) {
        console.error("[LanguageTutor] Failed to record usage event:", error);
        res.status(500).json({ error: "Failed to record session usage." });
      }
    },
  );

  app.post(
    "/api/language-tutor/session/end",
    requireStudentAuth,
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const userId = req.student?.userId;
      if (!userId) {
        res.status(401).json({ error: "Student authentication required." });
        return;
      }

      const parsed = EndSessionBody.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid session end payload." });
        return;
      }

      const { sessionId, status, durationSeconds, disconnectReason } =
        parsed.data;

      try {
        await ensureBaseTables();
        await pool.query(
          `UPDATE language_tutor_sessions
           SET status = CASE WHEN status = 'completed' THEN status ELSE $3 END,
               ended_at = COALESCE(ended_at, NOW()),
               duration_seconds = GREATEST(
                 duration_seconds,
                 LEAST(
                   planned_minutes * 60 + 120,
                   COALESCE($4, EXTRACT(EPOCH FROM (NOW() - started_at))::int)
                 )
               ),
               disconnect_reason = COALESCE($5, disconnect_reason),
               updated_at = NOW()
           WHERE id = $1 AND user_id = $2`,
          [
            sessionId,
            userId,
            status,
            durationSeconds ?? null,
            disconnectReason ?? null,
          ],
        );
        res.json({ ok: true });
      } catch (error) {
        console.error("[LanguageTutor] Failed to end session:", error);
        res.status(500).json({ error: "Failed to finalize voice session." });
      }
    },
  );

  app.get(
    "/api/admin/language-tutor/analytics",
    requireAdminSession,
    async (req: Request, res: Response): Promise<void> => {
      try {
        await ensureBaseTables();

        const startDate = String(req.query.startDate || "").trim();
        const endDate = String(req.query.endDate || "").trim();
        const userIdFilter = String(req.query.userId || "").trim();
        const modelFilter = String(req.query.modelId || "").trim();
        const statusFilter = String(req.query.status || "").trim();

        const conditions: string[] = [];
        const params: any[] = [];

        if (startDate) {
          params.push(startDate);
          conditions.push(`started_at >= $${params.length}::date`);
        }
        if (endDate) {
          params.push(endDate);
          conditions.push(
            `started_at < ($${params.length}::date + INTERVAL '1 day')`,
          );
        }
        if (userIdFilter) {
          params.push(`%${userIdFilter}%`);
          conditions.push(
            `(user_id ILIKE $${params.length} OR COALESCE(user_email, '') ILIKE $${params.length} OR COALESCE(user_name, '') ILIKE $${params.length})`,
          );
        }
        if (modelFilter && modelFilter !== "all") {
          params.push(modelFilter);
          conditions.push(`model_id = $${params.length}`);
        }
        if (statusFilter && statusFilter !== "all") {
          params.push(statusFilter);
          conditions.push(`status = $${params.length}`);
        }

        const whereClause =
          conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

        const [summaryRes, dailyRes, modelRes, usersRes, recentRes] =
          await Promise.all([
            pool.query(
              `SELECT
                 COUNT(*)::int AS total_sessions,
                 COUNT(*) FILTER (WHERE status = 'active')::int AS active_sessions,
                 COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_sessions,
                 COUNT(*) FILTER (WHERE status = 'abandoned')::int AS abandoned_sessions,
                 COUNT(*) FILTER (WHERE status = 'error')::int AS failed_sessions,
                 COALESCE(SUM(duration_seconds), 0)::int AS total_duration_seconds,
                 COALESCE(SUM(estimated_cost_usd), 0)::double precision AS total_cost_usd,
                 COALESCE(SUM(estimated_cost_inr), 0)::double precision AS total_cost_inr,
                 COALESCE(SUM(total_input_tokens), 0)::bigint AS total_input_tokens,
                 COALESCE(SUM(cached_input_tokens), 0)::bigint AS cached_input_tokens,
                 COALESCE(SUM(uncached_input_tokens), 0)::bigint AS uncached_input_tokens,
                 COALESCE(SUM(output_tokens), 0)::bigint AS output_tokens,
                 COALESCE(SUM(audio_input_tokens), 0)::bigint AS audio_input_tokens,
                 COALESCE(SUM(audio_output_tokens), 0)::bigint AS audio_output_tokens,
                 COALESCE(SUM(text_input_tokens), 0)::bigint AS text_input_tokens,
                 COALESCE(SUM(text_output_tokens), 0)::bigint AS text_output_tokens,
                 COALESCE(AVG(NULLIF(avg_latency_ms, 0)), 0)::int AS avg_latency_ms
               FROM language_tutor_sessions
               ${whereClause}`,
              params,
            ),
            pool.query(
              `SELECT
                 TO_CHAR(DATE_TRUNC('day', started_at), 'YYYY-MM-DD') AS day,
                 COUNT(*)::int AS sessions,
                 COALESCE(SUM(estimated_cost_usd), 0)::double precision AS cost_usd,
                 COALESCE(SUM(estimated_cost_inr), 0)::double precision AS cost_inr,
                 COALESCE(SUM(total_input_tokens), 0)::bigint AS total_input_tokens,
                 COALESCE(SUM(cached_input_tokens), 0)::bigint AS cached_input_tokens
               FROM language_tutor_sessions
               ${whereClause}
               GROUP BY 1
               ORDER BY 1 DESC
               LIMIT 30`,
              params,
            ),
            pool.query(
              `SELECT
                 model_id,
                 COUNT(*)::int AS sessions,
                 COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_sessions,
                 COALESCE(SUM(duration_seconds), 0)::int AS total_duration_seconds,
                 COALESCE(SUM(estimated_cost_usd), 0)::double precision AS total_cost_usd,
                 COALESCE(SUM(estimated_cost_inr), 0)::double precision AS total_cost_inr,
                 COALESCE(SUM(total_input_tokens), 0)::bigint AS total_input_tokens,
                 COALESCE(SUM(cached_input_tokens), 0)::bigint AS cached_input_tokens,
                 COALESCE(AVG(NULLIF(avg_latency_ms, 0)), 0)::int AS avg_latency_ms
               FROM language_tutor_sessions
               ${whereClause}
               GROUP BY model_id
               ORDER BY total_cost_usd DESC`,
              params,
            ),
            pool.query(
              `SELECT
                 user_id,
                 MAX(user_name) AS user_name,
                 MAX(user_email) AS user_email,
                 COUNT(*)::int AS sessions,
                 COALESCE(SUM(duration_seconds), 0)::int AS total_duration_seconds,
                 COALESCE(SUM(estimated_cost_usd), 0)::double precision AS total_cost_usd,
                 COALESCE(SUM(estimated_cost_inr), 0)::double precision AS total_cost_inr,
                 COALESCE(SUM(total_input_tokens), 0)::bigint AS total_input_tokens,
                 COALESCE(SUM(cached_input_tokens), 0)::bigint AS cached_input_tokens
               FROM language_tutor_sessions
               ${whereClause}
               GROUP BY user_id
               ORDER BY total_cost_usd DESC
               LIMIT 20`,
              params,
            ),
            pool.query(
              `SELECT
                 id, user_id, user_name, user_email, language, model_id, ab_test_group,
                 prompt_version, pricing_version, planned_minutes, duration_seconds,
                 total_input_tokens, cached_input_tokens, output_tokens,
                 audio_input_tokens, audio_output_tokens, text_input_tokens, text_output_tokens,
                 cache_hit_pct, estimated_cost_usd, estimated_cost_inr, avg_latency_ms,
                 response_count, status, disconnect_reason, started_at, ended_at
               FROM language_tutor_sessions
               ${whereClause}
               ORDER BY started_at DESC
               LIMIT 25`,
              params,
            ),
          ]);

        const s = summaryRes.rows[0] || {};
        const totalSessions = Number(s.total_sessions ?? 0);
        const completedSessions = Number(s.completed_sessions ?? 0);
        const totalInputTokens = Number(s.total_input_tokens ?? 0);
        const cachedInputTokens = Number(s.cached_input_tokens ?? 0);
        const totalCostUsd = Number(s.total_cost_usd ?? 0);
        const totalCostInr = Number(s.total_cost_inr ?? 0);
        const overallCacheHitPct =
          totalInputTokens > 0
            ? Number(((cachedInputTokens / totalInputTokens) * 100).toFixed(2))
            : 0;

        const dailyBreakdown = dailyRes.rows.map((r: any) => {
          const dayInput = Number(r.total_input_tokens ?? 0);
          const dayCached = Number(r.cached_input_tokens ?? 0);
          const hitPct =
            dayInput > 0
              ? Number(((dayCached / dayInput) * 100).toFixed(2))
              : 0;
          return {
            day: String(r.day),
            sessions: Number(r.sessions ?? 0),
            costUsd: Number(r.cost_usd ?? 0),
            costInr: Number(r.cost_inr ?? 0),
            totalInputTokens: dayInput,
            cachedInputTokens: dayCached,
            cacheHitPct: hitPct,
            belowThreshold:
              dayInput > 0 && hitPct < CACHE_HIT_ALERT_THRESHOLD_PCT,
          };
        });

        const latestDayWithTokens = dailyBreakdown.find(
          (d) => d.totalInputTokens > 0,
        );
        const dailyCacheAlert = Boolean(latestDayWithTokens?.belowThreshold);

        res.json({
          summary: {
            totalSessions,
            activeSessions: Number(s.active_sessions ?? 0),
            completedSessions,
            abandonedSessions: Number(s.abandoned_sessions ?? 0),
            failedSessions: Number(s.failed_sessions ?? 0),
            totalVoiceMinutes: Number(
              (Number(s.total_duration_seconds ?? 0) / 60).toFixed(1),
            ),
            totalCostUsd: Number(totalCostUsd.toFixed(6)),
            totalCostInr: Number(totalCostInr.toFixed(2)),
            avgCostPerSessionUsd:
              totalSessions > 0
                ? Number((totalCostUsd / totalSessions).toFixed(6))
                : 0,
            avgCostPerSessionInr:
              totalSessions > 0
                ? Number((totalCostInr / totalSessions).toFixed(2))
                : 0,
            totalInputTokens,
            cachedInputTokens,
            uncachedInputTokens: Number(s.uncached_input_tokens ?? 0),
            outputTokens: Number(s.output_tokens ?? 0),
            audioInputTokens: Number(s.audio_input_tokens ?? 0),
            audioOutputTokens: Number(s.audio_output_tokens ?? 0),
            textInputTokens: Number(s.text_input_tokens ?? 0),
            textOutputTokens: Number(s.text_output_tokens ?? 0),
            overallCacheHitPct,
            avgLatencyMs: Number(s.avg_latency_ms ?? 0),
            completionRatePct:
              totalSessions > 0
                ? Number(((completedSessions / totalSessions) * 100).toFixed(1))
                : 0,
            connectionFailures: Number(s.failed_sessions ?? 0),
            dailyCacheAlert,
            cacheAlertThresholdPct: CACHE_HIT_ALERT_THRESHOLD_PCT,
          },
          dailyBreakdown,
          modelComparison: modelRes.rows.map((m: any) => {
            const mInput = Number(m.total_input_tokens ?? 0);
            const mCached = Number(m.cached_input_tokens ?? 0);
            const mSessions = Number(m.sessions ?? 0);
            const mCostUsd = Number(m.total_cost_usd ?? 0);
            const mCostInr = Number(m.total_cost_inr ?? 0);
            return {
              modelId: String(m.model_id),
              sessions: mSessions,
              completedSessions: Number(m.completed_sessions ?? 0),
              totalMinutes: Number(
                (Number(m.total_duration_seconds ?? 0) / 60).toFixed(1),
              ),
              totalCostUsd: Number(mCostUsd.toFixed(6)),
              totalCostInr: Number(mCostInr.toFixed(2)),
              avgCostUsd:
                mSessions > 0 ? Number((mCostUsd / mSessions).toFixed(6)) : 0,
              avgCostInr:
                mSessions > 0 ? Number((mCostInr / mSessions).toFixed(2)) : 0,
              cacheHitPct:
                mInput > 0 ? Number(((mCached / mInput) * 100).toFixed(2)) : 0,
              avgLatencyMs: Number(m.avg_latency_ms ?? 0),
            };
          }),
          userUsage: usersRes.rows.map((u: any) => {
            const uInput = Number(u.total_input_tokens ?? 0);
            const uCached = Number(u.cached_input_tokens ?? 0);
            return {
              userId: String(u.user_id),
              userName: u.user_name ? String(u.user_name) : null,
              userEmail: u.user_email ? String(u.user_email) : null,
              sessions: Number(u.sessions ?? 0),
              totalMinutes: Number(
                (Number(u.total_duration_seconds ?? 0) / 60).toFixed(1),
              ),
              totalCostUsd: Number(Number(u.total_cost_usd ?? 0).toFixed(6)),
              totalCostInr: Number(Number(u.total_cost_inr ?? 0).toFixed(2)),
              cacheHitPct:
                uInput > 0 ? Number(((uCached / uInput) * 100).toFixed(2)) : 0,
            };
          }),
          recentSessions: recentRes.rows,
        });
      } catch (error) {
        console.error("[LanguageTutor] Admin analytics error:", error);
        res
          .status(500)
          .json({ error: "Failed to load Language Tutor analytics." });
      }
    },
  );
}
