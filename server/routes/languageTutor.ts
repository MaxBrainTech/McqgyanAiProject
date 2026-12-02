import OpenAI from "openai";
import type { Express, Request, Response } from "express";
import { z } from "zod";

const MODEL = "gpt-realtime-2.1";
const WINDOW_MS = 60 * 60 * 1000;
const MAX_STARTS_PER_MINUTE = 8;
const MAX_STARTS_PER_HOUR = 30;
const startsByIp = new Map<string, number[]>();

const CreateLanguageTutorSessionBody = z.object({
  language: z.enum(["german", "french", "italian"]),
  durationMinutes: z.union([z.literal(5), z.literal(10)]),
});

const CreateLanguageTutorSessionResponse = z.object({
  clientSecret: z.string().min(1),
});

const languages = {
  german: { name: "German", example: "Hallo! Wie geht es dir?" },
  french: { name: "French", example: "Bonjour ! Comment ça va ?" },
  italian: { name: "Italian", example: "Ciao! Come stai?" },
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

function createTutorInstructions(
  language: keyof typeof languages,
  durationMinutes: 5 | 10,
): string {
  const selectedLanguage = languages[language];
  return [
    "You are a patient, encouraging beginner language tutor for school students.",
    `The target language is ${selectedLanguage.name}. Coaching and explanations must be in English.`,
    `The active speaking practice lasts ${durationMinutes} minutes. Start with a warm greeting, then ask one short, beginner-level question at a time in ${selectedLanguage.name}.`,
    `A suitable opening is similar to: "${selectedLanguage.example}"`,
    "Use simple A1-level words and short sentences. Give the student time to answer. If they struggle, offer a small hint in English, then let them try again.",
    "Correct gently: briefly explain in English, model the natural target-language phrase, and continue the conversation. Do not interrupt every small mistake.",
    "Keep the conversation age-appropriate and use safe, everyday topics. Do not ask for names, school names, addresses, contact details, or other personal information.",
    "When the student or app asks you to wrap up, stop asking new target-language questions and give a brief spoken review in English: one strength, one useful correction or area to practise, and two short target-language phrases to review. Be encouraging and do not assign a precise proficiency score.",
    "Keep ordinary spoken turns concise. Speak clearly and a little slower than normal.",
  ].join(" ");
}

async function createRealtimeClientSecret(
  apiKey: string,
  language: keyof typeof languages,
  durationMinutes: 5 | 10,
): Promise<string> {
  const tutorLanguage = languages[language];
  const payload = {
    expires_after: { anchor: "created_at" as const, seconds: 60 },
    session: {
      type: "realtime" as const,
      model: MODEL,
      output_modalities: ["audio" as const],
      instructions: createTutorInstructions(language, durationMinutes),
      max_output_tokens: 400,
      tracing: null,
      audio: {
        input: {
          noise_reduction: { type: "near_field" as const },
          transcription: {
            model: "gpt-4o-mini-transcribe",
            prompt: `The student is practising beginner ${tutorLanguage.name}; they may also ask for help in English. Transcribe the words in the language spoken.`,
          },
          turn_detection: { type: "server_vad" as const },
        },
        output: {
          voice: "marin",
          speed: 0.92,
        },
      },
    },
  };

  const client = new OpenAI({ apiKey, maxRetries: 0, timeout: 30_000 }) as OpenAI & {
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

  const response = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    throw new Error(`OpenAI Realtime client_secrets failed (${response.status})`);
  }

  const data = (await response.json()) as { value?: string };
  if (!data?.value) {
    throw new Error("OpenAI Realtime client_secrets response missing value");
  }
  return data.value;
}

/**
 * Registers the live Language Tutor WebRTC session endpoint.
 */
export function registerLanguageTutorRoutes(app: Express): void {
  app.post(
    "/api/language-tutor/session",
    async (req: Request, res: Response): Promise<void> => {
      res.setHeader("Cache-Control", "no-store");

      const parsedInput = CreateLanguageTutorSessionBody.safeParse(req.body);
      if (!parsedInput.success) {
        res
          .status(400)
          .json({ error: "Choose a supported language and 5- or 10-minute session." });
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

      const { language, durationMinutes } = parsedInput.data;

      try {
        const clientSecret = await createRealtimeClientSecret(
          apiKey,
          language,
          durationMinutes,
        );
        res
          .status(201)
          .json(CreateLanguageTutorSessionResponse.parse({ clientSecret }));
      } catch (error) {
        const status = error instanceof OpenAI.APIError ? error.status : undefined;
        console.error("OpenAI Realtime client credential creation failed", {
          status,
          model: MODEL,
          message: error instanceof Error ? error.message : String(error),
        });
        res.status(502).json({
          error:
            "The live audio connection could not be prepared. Please try again.",
        });
      }
    },
  );
}
