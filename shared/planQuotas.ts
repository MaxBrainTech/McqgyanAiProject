export type PlanTier = "free" | "trial" | "standard" | "pro" | "premium";
export type DifficultyLevel = "easy" | "medium" | "hard" | "mixed";

export interface PlanQuestionLimits {
  easy: number;
  medium: number;
  hard: number;
  mixed: number;
  total: number;
  aiCopyCheck: number;
}

export const PLAN_QUESTION_LIMITS: Record<PlanTier, PlanQuestionLimits> = {
  free: {
    easy: 20,
    medium: 10,
    hard: 0,
    mixed: 0,
    total: 30,
    aiCopyCheck: 0,
  },
  trial: {
    easy: 60,
    medium: 20,
    hard: 0,
    mixed: 0,
    total: 80,
    aiCopyCheck: 0,
  },
  standard: {
    easy: 60,
    medium: 40,
    hard: 20,
    mixed: 120,
    total: 120,
    aiCopyCheck: 0,
  },
  pro: {
    easy: 80,
    medium: 60,
    hard: 40,
    mixed: 180,
    total: 180,
    aiCopyCheck: 0,
  },
  premium: {
    easy: 100,
    medium: 80,
    hard: 60,
    mixed: 240,
    total: 240,
    aiCopyCheck: 1,
  },
};

export const normalizePlanTier = (raw?: string | null): PlanTier => {
  const val = String(raw ?? "free").trim().toLowerCase();
  if (val === "trial") return "trial";
  if (val === "standard" || val === "std") return "standard";
  if (val === "pro") return "pro";
  if (val === "premium" || val === "prem") return "premium";
  return "free";
};

export const normalizeDifficulty = (raw?: string | null): DifficultyLevel => {
  const val = String(raw ?? "easy").trim().toLowerCase();
  if (val === "medium") return "medium";
  if (val === "hard") return "hard";
  if (val === "mixed") return "mixed";
  return "easy";
};
