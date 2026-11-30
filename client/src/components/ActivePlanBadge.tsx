import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Crown, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { fetchMySubscriptionPlan, type MyPlanResponse } from "@/lib/razorpay";

export default function ActivePlanBadge({ className = "" }: { className?: string }) {
  const navigate = useNavigate();
  const [planInfo, setPlanInfo] = useState<MyPlanResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchMySubscriptionPlan().then((data) => {
      if (!cancelled && data) {
        setPlanInfo(data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!planInfo) return null;

  const isPaid = planInfo.plan !== "free" && planInfo.planStatus === "active";

  return (
    <button
      type="button"
      onClick={() => navigate("/pricing")}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition hover:opacity-90 ${
        isPaid
          ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
          : "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
      } ${className}`}
      title="View or upgrade subscription plan"
    >
      {isPaid ? (
        <Crown className="h-3.5 w-3.5 text-amber-500" />
      ) : (
        <Sparkles className="h-3.5 w-3.5 text-blue-500" />
      )}
      <span className="uppercase">{planInfo.plan} Plan</span>
      {isPaid && planInfo.expiresAt && (
        <span className="text-[10px] opacity-75">
          (Till {new Date(planInfo.expiresAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })})
        </span>
      )}
      {!isPaid && (
        <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] bg-blue-100 text-blue-700">
          Upgrade
        </Badge>
      )}
    </button>
  );
}
