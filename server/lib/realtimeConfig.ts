import { z } from "zod";

export const SUPPORTED_REALTIME_MODELS = [
  "gpt-realtime-2.1-mini",
  "gpt-realtime-2.1",
] as const;

export type RealtimeModelId = (typeof SUPPORTED_REALTIME_MODELS)[number];

export const DEFAULT_REALTIME_MODEL: RealtimeModelId = "gpt-realtime-2.1-mini";
export const ADVANCED_REALTIME_MODEL: RealtimeModelId = "gpt-realtime-2.1";

export const PROMPT_VERSION = "lt-prompt-v1";
export const PRICING_VERSION = "2026-12-openai-realtime-v1";
export const CACHE_HIT_ALERT_THRESHOLD_PCT = 80;

export interface RealtimeModelPricing {
  audioInputPer1MUsd: number;
  cachedAudioInputPer1MUsd: number;
  audioOutputPer1MUsd: number;
  textInputPer1MUsd: number;
  cachedTextInputPer1MUsd: number;
  textOutputPer1MUsd: number;
  transcriptionPerMinuteUsd: number;
}

/**
 * Official OpenAI Realtime API pricing (USD per 1M tokens) + transcription rate.
 * Update PRICING_VERSION whenever rates change so historical sessions keep their audit trail.
 */
export const REALTIME_MODEL_PRICING: Record<
  RealtimeModelId,
  RealtimeModelPricing
> = {
  "gpt-realtime-2.1-mini": {
    audioInputPer1MUsd: 10.0,
    cachedAudioInputPer1MUsd: 0.3,
    audioOutputPer1MUsd: 20.0,
    textInputPer1MUsd: 0.6,
    cachedTextInputPer1MUsd: 0.06,
    textOutputPer1MUsd: 2.4,
    transcriptionPerMinuteUsd: 0.003,
  },
  "gpt-realtime-2.1": {
    audioInputPer1MUsd: 32.0,
    cachedAudioInputPer1MUsd: 0.4,
    audioOutputPer1MUsd: 64.0,
    textInputPer1MUsd: 4.0,
    cachedTextInputPer1MUsd: 0.4,
    textOutputPer1MUsd: 24.0,
    transcriptionPerMinuteUsd: 0.003,
  },
};

export interface VoicePlanQuota {
  dailyMinutes: number;
  monthlyMinutes: number;
  allowConcurrentSessions: boolean;
}

function parseQuotaMinutesEnv(
  raw: string | undefined,
  fallback: number,
): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function getVoicePlanQuotas(): Record<
  "free" | "pro" | "premium",
  VoicePlanQuota
> {
  return {
    free: {
      dailyMinutes: parseQuotaMinutesEnv(
        process.env.VOICE_QUOTA_FREE_DAILY_MIN,
        10,
      ),
      monthlyMinutes: parseQuotaMinutesEnv(
        process.env.VOICE_QUOTA_FREE_MONTHLY_MIN,
        60,
      ),
      allowConcurrentSessions: false,
    },
    pro: {
      dailyMinutes: parseQuotaMinutesEnv(
        process.env.VOICE_QUOTA_PRO_DAILY_MIN,
        30,
      ),
      monthlyMinutes: parseQuotaMinutesEnv(
        process.env.VOICE_QUOTA_PRO_MONTHLY_MIN,
        300,
      ),
      allowConcurrentSessions: false,
    },
    premium: {
      dailyMinutes: parseQuotaMinutesEnv(
        process.env.VOICE_QUOTA_PREMIUM_DAILY_MIN,
        60,
      ),
      monthlyMinutes: parseQuotaMinutesEnv(
        process.env.VOICE_QUOTA_PREMIUM_MONTHLY_MIN,
        900,
      ),
      allowConcurrentSessions: false,
    },
  };
}

export function getVoicePlanQuota(
  plan: "free" | "pro" | "premium",
): VoicePlanQuota {
  return getVoicePlanQuotas()[plan];
}

export const VOICE_PLAN_QUOTAS: Record<
  "free" | "pro" | "premium",
  VoicePlanQuota
> = getVoicePlanQuotas();

export function getUsdToInrRate(): number {
  const parsed = Number(process.env.USD_TO_INR_RATE);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 85.0;
}

export function isSupportedRealtimeModel(
  value: unknown,
): value is RealtimeModelId {
  return (
    typeof value === "string" &&
    (SUPPORTED_REALTIME_MODELS as readonly string[]).includes(value.trim())
  );
}

/**
 * Resolves the active default Realtime model from environment configuration.
 * Falls back safely to gpt-realtime-2.1-mini if unset or invalid.
 */
export function getConfiguredRealtimeModel(): RealtimeModelId {
  const envModel = process.env.OPENAI_REALTIME_MODEL?.trim();
  if (isSupportedRealtimeModel(envModel)) {
    return envModel;
  }
  if (envModel) {
    console.warn(
      `[RealtimeConfig] Unsupported OPENAI_REALTIME_MODEL "${envModel}", falling back to ${DEFAULT_REALTIME_MODEL}`,
    );
  }
  return DEFAULT_REALTIME_MODEL;
}

/**
 * Resolves model for a new session with optional controlled A/B testing.
 * Never switches model mid-session; always applied only when creating a new session.
 */
export function resolveSessionRealtimeModel(options?: {
  requestedModel?: string | null;
  userId?: string;
}): {
  modelId: RealtimeModelId;
  abTestGroup: "mini" | "full" | "default";
} {
  const trimmedRequestedModel = options?.requestedModel?.trim();
  if (trimmedRequestedModel && isSupportedRealtimeModel(trimmedRequestedModel)) {
    return {
      modelId: trimmedRequestedModel,
      abTestGroup:
        trimmedRequestedModel === ADVANCED_REALTIME_MODEL ? "full" : "mini",
    };
  }

  const abEnabled =
    String(process.env.OPENAI_REALTIME_AB_TEST_ENABLED || "").toLowerCase() ===
    "true";

  if (abEnabled && options?.userId) {
    // Deterministic 50/50 split by userId hash for controlled A/B comparison
    let hash = 0;
    for (let i = 0; i < options.userId.length; i += 1) {
      hash = (hash * 31 + options.userId.charCodeAt(i)) >>> 0;
    }
    const isFull = hash % 2 === 1;
    return {
      modelId: isFull ? ADVANCED_REALTIME_MODEL : DEFAULT_REALTIME_MODEL,
      abTestGroup: isFull ? "full" : "mini",
    };
  }

  const configured = getConfiguredRealtimeModel();
  return {
    modelId: configured,
    abTestGroup: "default",
  };
}

export const RealtimeUsagePayloadSchema = z
  .object({
    total_tokens: z.number().int().nonnegative().nullish(),
    input_tokens: z.number().int().nonnegative().nullish(),
    output_tokens: z.number().int().nonnegative().nullish(),
    input_token_details: z
      .object({
        cached_tokens: z.number().int().nonnegative().nullish(),
        text_tokens: z.number().int().nonnegative().nullish(),
        audio_tokens: z.number().int().nonnegative().nullish(),
        cached_tokens_details: z
          .object({
            text_tokens: z.number().int().nonnegative().nullish(),
            audio_tokens: z.number().int().nonnegative().nullish(),
          })
          .passthrough()
          .nullish(),
      })
      .passthrough()
      .nullish(),
    output_token_details: z
      .object({
        text_tokens: z.number().int().nonnegative().nullish(),
        audio_tokens: z.number().int().nonnegative().nullish(),
        reasoning_tokens: z.number().int().nonnegative().nullish(),
      })
      .passthrough()
      .nullish(),
  })
  .passthrough();

export type RealtimeUsagePayload = z.infer<typeof RealtimeUsagePayloadSchema>;

export interface ComputedTurnUsage {
  totalInputTokens: number;
  cachedInputTokens: number;
  uncachedInputTokens: number;
  outputTokens: number;
  audioInputTokens: number;
  cachedAudioInputTokens: number;
  uncachedAudioInputTokens: number;
  audioOutputTokens: number;
  textInputTokens: number;
  cachedTextInputTokens: number;
  uncachedTextInputTokens: number;
  textOutputTokens: number;
  cacheHitPct: number;
  estimatedCostUsd: number;
  estimatedCostInr: number;
  hasMissingBreakdown: boolean;
}

function toNonNegativeInt(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * Computes transcription cost in USD and INR from session audio duration in seconds.
 */
export function calculateRealtimeTranscriptionCost(
  modelId: RealtimeModelId,
  durationSeconds: number,
  usdToInrRate: number = getUsdToInrRate(),
): {
  estimatedCostUsd: number;
  estimatedCostInr: number;
} {
  const resolvedModelId: RealtimeModelId = isSupportedRealtimeModel(modelId)
    ? (modelId.trim() as RealtimeModelId)
    : DEFAULT_REALTIME_MODEL;
  const pricing = REALTIME_MODEL_PRICING[resolvedModelId];
  const safeRate =
    Number.isFinite(usdToInrRate) && usdToInrRate > 0
      ? usdToInrRate
      : getUsdToInrRate();
  const safeSeconds =
    Number.isFinite(durationSeconds) && durationSeconds > 0
      ? durationSeconds
      : 0;
  const estimatedCostUsd =
    (safeSeconds / 60) * pricing.transcriptionPerMinuteUsd;
  const estimatedCostInr = estimatedCostUsd * safeRate;

  return {
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(6)),
    estimatedCostInr: Number(estimatedCostInr.toFixed(4)),
  };
}

/**
 * Computes token breakdown, cache hit rate, and exact USD/INR cost from a Realtime `response.done` usage object.
 * Cached tokens are a subset of input_tokens and are never double-counted.
 */
export function calculateRealtimeTurnCost(
  modelId: RealtimeModelId,
  usage: RealtimeUsagePayload | undefined | null,
  usdToInrRate: number = getUsdToInrRate(),
): ComputedTurnUsage {
  const resolvedModelId: RealtimeModelId = isSupportedRealtimeModel(modelId)
    ? (modelId.trim() as RealtimeModelId)
    : DEFAULT_REALTIME_MODEL;
  const pricing = REALTIME_MODEL_PRICING[resolvedModelId];
  const safeUsdToInrRate =
    Number.isFinite(usdToInrRate) && usdToInrRate > 0
      ? usdToInrRate
      : getUsdToInrRate();

  const hasAudioInputDetail =
    typeof usage?.input_token_details?.audio_tokens === "number";
  const hasTextInputDetail =
    typeof usage?.input_token_details?.text_tokens === "number";
  const rawAudioIn = hasAudioInputDetail
    ? toNonNegativeInt(usage?.input_token_details?.audio_tokens)
    : 0;
  const rawTextIn = hasTextInputDetail
    ? toNonNegativeInt(usage?.input_token_details?.text_tokens)
    : 0;

  const totalInputTokens =
    typeof usage?.input_tokens === "number"
      ? toNonNegativeInt(usage.input_tokens)
      : rawAudioIn + rawTextIn;

  const hasAudioOutDetail =
    typeof usage?.output_token_details?.audio_tokens === "number";
  const hasTextOutDetail =
    typeof usage?.output_token_details?.text_tokens === "number";
  const rawAudioOut = hasAudioOutDetail
    ? toNonNegativeInt(usage?.output_token_details?.audio_tokens)
    : 0;
  const rawTextOut = hasTextOutDetail
    ? toNonNegativeInt(usage?.output_token_details?.text_tokens)
    : 0;
  const reasoningOut =
    typeof usage?.output_token_details?.reasoning_tokens === "number"
      ? toNonNegativeInt(usage?.output_token_details?.reasoning_tokens)
      : 0;

  const outputTokens =
    typeof usage?.output_tokens === "number"
      ? toNonNegativeInt(usage.output_tokens)
      : rawAudioOut + rawTextOut + reasoningOut;

  const rawCachedAudio =
    usage?.input_token_details?.cached_tokens_details?.audio_tokens;
  const rawCachedText =
    usage?.input_token_details?.cached_tokens_details?.text_tokens;
  const hasCachedAudioDetail = typeof rawCachedAudio === "number";
  const hasCachedTextDetail = typeof rawCachedText === "number";

  const rawCachedInput =
    typeof usage?.input_token_details?.cached_tokens === "number"
      ? toNonNegativeInt(usage.input_token_details.cached_tokens)
      : toNonNegativeInt(rawCachedAudio) + toNonNegativeInt(rawCachedText);
  const cachedInputTokens = Math.min(totalInputTokens, rawCachedInput);
  const uncachedInputTokens = Math.max(0, totalInputTokens - cachedInputTokens);

  let audioInputTokens = 0;
  let textInputTokens = 0;

  if (hasAudioInputDetail && hasTextInputDetail) {
    audioInputTokens = Math.min(totalInputTokens, rawAudioIn);
    textInputTokens = Math.min(
      Math.max(0, totalInputTokens - audioInputTokens),
      rawTextIn,
    );
    const leftoverInput = Math.max(
      0,
      totalInputTokens - (audioInputTokens + textInputTokens),
    );
    textInputTokens += leftoverInput;
  } else if (hasAudioInputDetail) {
    audioInputTokens = Math.min(totalInputTokens, rawAudioIn);
    textInputTokens = Math.max(0, totalInputTokens - audioInputTokens);
  } else if (hasTextInputDetail) {
    textInputTokens = Math.min(totalInputTokens, rawTextIn);
    audioInputTokens = Math.max(0, totalInputTokens - textInputTokens);
  } else {
    textInputTokens = totalInputTokens;
  }

  let cachedAudioInputTokens = 0;
  let cachedTextInputTokens = 0;

  if (hasCachedAudioDetail && hasCachedTextDetail) {
    cachedAudioInputTokens = Math.min(
      audioInputTokens,
      cachedInputTokens,
      toNonNegativeInt(rawCachedAudio),
    );
    cachedTextInputTokens = Math.min(
      textInputTokens,
      Math.max(0, cachedInputTokens - cachedAudioInputTokens),
      toNonNegativeInt(rawCachedText),
    );
  } else if (hasCachedAudioDetail) {
    cachedAudioInputTokens = Math.min(
      audioInputTokens,
      cachedInputTokens,
      toNonNegativeInt(rawCachedAudio),
    );
    cachedTextInputTokens = Math.min(
      textInputTokens,
      Math.max(0, cachedInputTokens - cachedAudioInputTokens),
    );
  } else if (hasCachedTextDetail) {
    cachedTextInputTokens = Math.min(
      textInputTokens,
      cachedInputTokens,
      toNonNegativeInt(rawCachedText),
    );
    cachedAudioInputTokens = Math.min(
      audioInputTokens,
      Math.max(0, cachedInputTokens - cachedTextInputTokens),
    );
  } else if (cachedInputTokens > 0 && totalInputTokens > 0) {
    // Proportional allocation when cached_tokens_details is omitted by API
    const audioRatio =
      audioInputTokens / Math.max(1, audioInputTokens + textInputTokens);
    cachedAudioInputTokens = Math.min(
      audioInputTokens,
      cachedInputTokens,
      Math.round(cachedInputTokens * audioRatio),
    );
    cachedTextInputTokens = Math.min(
      textInputTokens,
      Math.max(0, cachedInputTokens - cachedAudioInputTokens),
    );
    const remainingCached = Math.max(
      0,
      cachedInputTokens - (cachedAudioInputTokens + cachedTextInputTokens),
    );
    if (remainingCached > 0 && audioInputTokens > cachedAudioInputTokens) {
      cachedAudioInputTokens = Math.min(
        audioInputTokens,
        cachedAudioInputTokens + remainingCached,
      );
    }
  }

  const uncachedAudioInputTokens = Math.max(
    0,
    audioInputTokens - cachedAudioInputTokens,
  );
  const uncachedTextInputTokens = Math.max(
    0,
    textInputTokens - cachedTextInputTokens,
  );

  let audioOutputTokens = 0;
  let textOutputTokens = 0;

  if (hasAudioOutDetail) {
    audioOutputTokens = Math.min(outputTokens, rawAudioOut);
    // Remaining output tokens (including text_tokens and reasoning_tokens) bill at text output rate
    textOutputTokens = Math.max(0, outputTokens - audioOutputTokens);
  } else if (hasTextOutDetail) {
    textOutputTokens = Math.min(outputTokens, rawTextOut + reasoningOut);
    audioOutputTokens = Math.max(0, outputTokens - textOutputTokens);
  } else {
    textOutputTokens = outputTokens;
  }

  const estimatedCostUsd =
    (uncachedAudioInputTokens / 1_000_000) * pricing.audioInputPer1MUsd +
    (cachedAudioInputTokens / 1_000_000) * pricing.cachedAudioInputPer1MUsd +
    (audioOutputTokens / 1_000_000) * pricing.audioOutputPer1MUsd +
    (uncachedTextInputTokens / 1_000_000) * pricing.textInputPer1MUsd +
    (cachedTextInputTokens / 1_000_000) * pricing.cachedTextInputPer1MUsd +
    (textOutputTokens / 1_000_000) * pricing.textOutputPer1MUsd;

  const estimatedCostInr = estimatedCostUsd * safeUsdToInrRate;
  const cacheHitPct =
    totalInputTokens > 0 ? (cachedInputTokens / totalInputTokens) * 100 : 0;

  const hasMissingBreakdown =
    (totalInputTokens > 0 && (!hasAudioInputDetail || !hasTextInputDetail)) ||
    (outputTokens > 0 && (!hasAudioOutDetail || !hasTextOutDetail));

  return {
    totalInputTokens,
    cachedInputTokens,
    uncachedInputTokens,
    outputTokens,
    audioInputTokens,
    cachedAudioInputTokens,
    uncachedAudioInputTokens,
    audioOutputTokens,
    textInputTokens,
    cachedTextInputTokens,
    uncachedTextInputTokens,
    textOutputTokens,
    cacheHitPct: Number(cacheHitPct.toFixed(2)),
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(6)),
    estimatedCostInr: Number(estimatedCostInr.toFixed(4)),
    hasMissingBreakdown,
  };
}
