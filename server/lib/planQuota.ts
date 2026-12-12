import pool, { ensureBaseTables } from "../db";
import {
  PLAN_QUESTION_LIMITS,
  normalizeDifficulty,
  normalizePlanTier,
  type DifficultyLevel,
  type PlanQuestionLimits,
  type PlanTier,
} from "@shared/planQuotas";

export interface PlanQuotaUsage {
  easy: number;
  medium: number;
  hard: number;
  mixed: number;
  total: number;
  aiCopyCheck: number;
}

export interface PlanQuotaSummary {
  plan: PlanTier;
  limits: PlanQuestionLimits;
  usage: PlanQuotaUsage;
  remaining: PlanQuestionLimits;
}

export async function getUserActivePlanTier(
  role: "student" | "teacher",
  userId: string,
): Promise<PlanTier> {
  await ensureBaseTables();

  const res =
    role === "student"
      ? await pool.query(
          `SELECT subscription_plan, plan_status, plan_expires_at
           FROM student_profiles WHERE user_id = $1 LIMIT 1`,
          [userId],
        )
      : await pool.query(
          `SELECT subscription_plan, plan_status, plan_expires_at
           FROM teachers WHERE id = $1 LIMIT 1`,
          [userId],
        );

  const row = res.rows[0];
  if (!row) return "free";

  const rawPlan = normalizePlanTier(row.subscription_plan);
  const isActive = String(row.plan_status || "active").toLowerCase() === "active";
  const expiresAt = row.plan_expires_at ? new Date(row.plan_expires_at) : null;
  const notExpired = !expiresAt || expiresAt.getTime() > Date.now();

  if (isActive && notExpired) {
    return rawPlan;
  }
  return "free";
}

export async function getUserPlanQuotaSummary(
  role: "student" | "teacher",
  userId: string,
): Promise<PlanQuotaSummary> {
  const plan = await getUserActivePlanTier(role, userId);
  const limits = PLAN_QUESTION_LIMITS[plan];

  const usageRes = await pool.query(
    `SELECT
       COALESCE(SUM(CASE WHEN difficulty = 'easy' THEN question_count ELSE 0 END), 0)::int AS easy,
       COALESCE(SUM(CASE WHEN difficulty = 'medium' THEN question_count ELSE 0 END), 0)::int AS medium,
       COALESCE(SUM(CASE WHEN difficulty = 'hard' THEN question_count ELSE 0 END), 0)::int AS hard,
       COALESCE(SUM(CASE WHEN difficulty = 'mixed' THEN question_count ELSE 0 END), 0)::int AS mixed,
       COALESCE(SUM(CASE WHEN difficulty IN ('easy', 'medium', 'hard', 'mixed') THEN question_count ELSE 0 END), 0)::int AS total,
       COALESCE(SUM(CASE WHEN difficulty = 'ai_copy_check' THEN question_count ELSE 0 END), 0)::int AS ai_copy_check
     FROM plan_question_usage
     WHERE user_role = $1
       AND user_id = $2
       AND created_at >= DATE_TRUNC('month', NOW())`,
    [role, userId],
  );

  const row = usageRes.rows[0] || {};
  const usage: PlanQuotaUsage = {
    easy: Number(row.easy || 0),
    medium: Number(row.medium || 0),
    hard: Number(row.hard || 0),
    mixed: Number(row.mixed || 0),
    total: Number(row.total || 0),
    aiCopyCheck: Number(row.ai_copy_check || 0),
  };

  const remainingTotal = Math.max(0, limits.total - usage.total);
  const remaining: PlanQuestionLimits = {
    easy: Math.max(0, Math.min(remainingTotal, limits.easy - usage.easy)),
    medium: Math.max(0, Math.min(remainingTotal, limits.medium - usage.medium)),
    hard:
      limits.hard === 0
        ? 0
        : Math.max(0, Math.min(remainingTotal, limits.hard - usage.hard)),
    mixed:
      limits.mixed === 0
        ? 0
        : Math.max(0, Math.min(remainingTotal, limits.mixed - usage.mixed)),
    total: remainingTotal,
    aiCopyCheck: Math.max(0, limits.aiCopyCheck - usage.aiCopyCheck),
  };

  return { plan, limits, usage, remaining };
}

export async function checkQuestionQuota(
  role: "student" | "teacher",
  userId: string,
  rawDifficulty: string,
  requestedCount: number,
): Promise<{
  allowed: boolean;
  code?: "DIFFICULTY_LOCKED" | "QUOTA_EXCEEDED";
  message?: string;
  requiredPlan?: PlanTier;
  summary: PlanQuotaSummary;
}> {
  const difficulty: DifficultyLevel = normalizeDifficulty(rawDifficulty);
  const summary = await getUserPlanQuotaSummary(role, userId);

  if (summary.limits[difficulty] === 0) {
    const label = difficulty === "hard" ? "Hard" : "Mixed";
    return {
      allowed: false,
      code: "DIFFICULTY_LOCKED",
      requiredPlan: "standard",
      message: `${label} questions are locked on the ${summary.plan.toUpperCase()} plan. Upgrade to the Standard plan (or higher) to unlock ${label} mode.`,
      summary,
    };
  }

  const diffLeft = summary.remaining[difficulty];
  const totalLeft = summary.remaining.total;

  if (totalLeft < requestedCount) {
    return {
      allowed: false,
      code: "QUOTA_EXCEEDED",
      requiredPlan: summary.plan === "premium" ? "premium" : "standard",
      message: `Monthly question limit reached (${summary.usage.total}/${summary.limits.total} used on ${summary.plan.toUpperCase()} plan). Remaining: ${totalLeft}. Please upgrade your plan to generate ${requestedCount} more questions.`,
      summary,
    };
  }

  if (diffLeft < requestedCount) {
    const label = difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
    return {
      allowed: false,
      code: "QUOTA_EXCEEDED",
      requiredPlan: summary.plan === "premium" ? "premium" : "standard",
      message: `Monthly ${label} question limit reached (${summary.usage[difficulty]}/${summary.limits[difficulty]} used on ${summary.plan.toUpperCase()} plan). Remaining ${label}: ${diffLeft}. Please upgrade your plan to continue.`,
      summary,
    };
  }

  return { allowed: true, summary };
}

export async function recordQuestionUsage(
  role: "student" | "teacher",
  userId: string,
  rawDifficulty: string,
  questionCount: number,
  source: string,
): Promise<void> {
  if (!userId || questionCount <= 0) return;
  const difficulty = normalizeDifficulty(rawDifficulty);
  await ensureBaseTables();
  await pool.query(
    `INSERT INTO plan_question_usage (user_role, user_id, difficulty, question_count, source)
     VALUES ($1, $2, $3, $4, $5)`,
    [role, userId, difficulty, Math.round(questionCount), source],
  );
}

export async function checkAiCopyCheckQuota(
  role: "student" | "teacher",
  userId: string,
): Promise<{
  allowed: boolean;
  code?: "PREMIUM_REQUIRED" | "QUOTA_EXCEEDED";
  message?: string;
  requiredPlan?: PlanTier;
  summary: PlanQuotaSummary;
}> {
  const summary = await getUserPlanQuotaSummary(role, userId);

  if (summary.limits.aiCopyCheck <= 0) {
    return {
      allowed: false,
      code: "PREMIUM_REQUIRED",
      requiredPlan: "premium",
      message: `Answer Sheet Evaluator (1 AI copy check/month) is available on the Premium plan. Your current plan is ${summary.plan.toUpperCase()}.`,
      summary,
    };
  }

  if (summary.remaining.aiCopyCheck <= 0) {
    return {
      allowed: false,
      code: "QUOTA_EXCEEDED",
      requiredPlan: "premium",
      message:
        "You have already used your 1 AI copy check for this month on the Premium plan. Unused credits do not carry over; your next 1 credit will be available next month.",
      summary,
    };
  }

  return { allowed: true, summary };
}

export async function recordAiCopyCheckUsage(
  role: "student" | "teacher",
  userId: string,
  source = "answer-sheet-evaluator",
): Promise<void> {
  if (!userId) return;
  await ensureBaseTables();
  await pool.query(
    `INSERT INTO plan_question_usage (user_role, user_id, difficulty, question_count, source)
     VALUES ($1, $2, 'ai_copy_check', 1, $3)`,
    [role, userId, source],
  );
}
