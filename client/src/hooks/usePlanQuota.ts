import { useEffect, useState } from "react";
import { authFetch, getStoredAuthRole, getStoredTeacherId } from "@/lib/authSession";
import {
  PLAN_QUESTION_LIMITS,
  normalizePlanTier,
  type DifficultyLevel,
  type PlanQuestionLimits,
  type PlanTier,
} from "@shared/planQuotas";

export interface PlanQuotaState {
  loading: boolean;
  isAuthenticated: boolean;
  plan: PlanTier;
  limits: PlanQuestionLimits;
  usage: PlanQuestionLimits;
  remaining: PlanQuestionLimits;
}

const DEFAULT_LIMITS = PLAN_QUESTION_LIMITS.free;

export function usePlanQuota() {
  const [state, setState] = useState<PlanQuotaState>({
    loading: true,
    isAuthenticated: false,
    plan: "free",
    limits: DEFAULT_LIMITS,
    usage: { easy: 0, medium: 0, hard: 0, mixed: 0, total: 0, aiCopyCheck: 0 },
    remaining: DEFAULT_LIMITS,
  });

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const role = getStoredAuthRole();
      const teacherId = getStoredTeacherId();
      const isTeacher = role === "teacher" || Boolean(teacherId);

      try {
        const res = isTeacher
          ? await fetch("/api/payment/my-plan", { credentials: "include" })
          : await authFetch("/api/payment/my-plan");

        if (!res.ok) {
          if (!cancelled) {
            setState((prev) => ({ ...prev, loading: false, isAuthenticated: false }));
          }
          return;
        }

        const data = await res.json();
        if (cancelled) return;

        const plan = normalizePlanTier(data.plan);
        const quota = data.quota;
        const limits: PlanQuestionLimits = quota?.limits || PLAN_QUESTION_LIMITS[plan];
        const usage: PlanQuestionLimits = quota?.usage || {
          easy: 0,
          medium: 0,
          hard: 0,
          mixed: 0,
          total: 0,
          aiCopyCheck: 0,
        };
        const remaining: PlanQuestionLimits = quota?.remaining || limits;

        setState({
          loading: false,
          isAuthenticated: true,
          plan,
          limits,
          usage,
          remaining,
        });
      } catch {
        if (!cancelled) {
          setState((prev) => ({ ...prev, loading: false }));
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const isDifficultyLocked = (difficulty: DifficultyLevel): boolean => {
    return state.limits[difficulty] === 0;
  };

  const isDifficultyExhausted = (
    difficulty: DifficultyLevel,
    requestedCount = 1,
  ): boolean => {
    if (isDifficultyLocked(difficulty)) return true;
    return (
      state.remaining[difficulty] < requestedCount ||
      state.remaining.total < requestedCount
    );
  };

  return {
    ...state,
    isDifficultyLocked,
    isDifficultyExhausted,
  };
}
