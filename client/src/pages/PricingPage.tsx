import { useEffect, useState } from "react";
import { Check, Crown, Loader2, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/pages/firebase";
import { useToast } from "@/hooks/use-toast";
import {
  ensureStudentToken,
  getStoredAuthRole,
  getStoredTeacherId,
} from "@/lib/authSession";
import {
  fetchMySubscriptionPlan,
  startRazorpayCheckout,
  type MyPlanResponse,
} from "@/lib/razorpay";

export default function PricingPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [myPlan, setMyPlan] = useState<MyPlanResponse | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [processingPlan, setProcessingPlan] = useState<
    "pro" | "premium" | null
  >(null);

  const loadPlanState = async () => {
    const role = getStoredAuthRole();
    const teacherId = getStoredTeacherId();
    if (role === "teacher" && teacherId) {
      setIsLoggedIn(true);
      const data = await fetchMySubscriptionPlan();
      setMyPlan(data);
      return;
    }

    const currentUser = auth.currentUser;
    if (currentUser) {
      setIsLoggedIn(true);
      await ensureStudentToken(
        currentUser.uid,
        currentUser.email,
        await currentUser.getIdToken(),
      );
      const data = await fetchMySubscriptionPlan();
      setMyPlan(data);
    }
  };

  useEffect(() => {
    loadPlanState();
    const unsub = onAuthStateChanged(auth, async (user) => {
      const role = getStoredAuthRole();
      if (role === "teacher" && getStoredTeacherId()) {
        setIsLoggedIn(true);
        const data = await fetchMySubscriptionPlan();
        setMyPlan(data);
        return;
      }
      if (user) {
        setIsLoggedIn(true);
        await ensureStudentToken(user.uid, user.email, await user.getIdToken());
        const data = await fetchMySubscriptionPlan();
        setMyPlan(data);
      } else {
        setIsLoggedIn(false);
        setMyPlan(null);
      }
    });
    return () => unsub();
  }, []);

  const handlePlanSelect = async (planId: "free" | "pro" | "premium") => {
    if (planId === "free") {
      navigate("/");
      return;
    }

    if (!isLoggedIn) {
      try {
        sessionStorage.setItem("postLoginRedirect", "/pricing");
      } catch {
        // ignore
      }
      toast({
        title: "Login Required",
        description:
          "Please login as a Student or Teacher to upgrade your plan.",
      });
      navigate("/login");
      return;
    }

    setProcessingPlan(planId);
    await startRazorpayCheckout({
      planId,
      onSuccess: async (res) => {
        setProcessingPlan(null);
        toast({
          title: "Payment Successful!",
          description: res.message || `${res.planName} is now active!`,
        });
        await loadPlanState();
      },
      onError: (msg) => {
        setProcessingPlan(null);
        toast({
          variant: "destructive",
          title: "Payment Failed",
          description: msg,
        });
      },
      onCancel: () => {
        setProcessingPlan(null);
      },
    });
  };

  const plans = [
    {
      id: "free" as const,
      name: t("plan_free"),
      price: "0",
      description: t("plan_free_desc"),
      features: [
        { text: t("feature_language_learning"), included: true },
        { text: t("feature_science_quizzes"), included: true },
        { text: t("feature_10_questions"), included: true },
        { text: t("feature_difficulty_levels"), included: true },
        { text: t("feature_instant_feedback"), included: true },
        { text: t("feature_custom_tests_limit"), included: false },
        { text: t("feature_answer_sheet_evaluator"), included: false },
        { text: t("feature_teacher_dashboard"), included: false },
      ],
      cta: t("cta_get_started"),
      highlighted: false,
    },
    {
      id: "pro" as const,
      name: t("plan_pro"),
      price: "99",
      period: t("month"),
      description: t("plan_pro_desc"),
      features: [
        { text: t("feature_language_learning"), included: true },
        { text: t("feature_science_quizzes"), included: true },
        { text: t("feature_50_questions"), included: true },
        { text: t("feature_difficulty_levels"), included: true },
        { text: t("feature_instant_feedback"), included: true },
        { text: t("feature_unlimited_custom_tests"), included: true },
        { text: t("feature_answer_eval_10"), included: true },
        { text: t("feature_teacher_dashboard_basic"), included: true },
      ],
      cta: t("cta_upgrade_pro"),
      highlighted: true,
    },
    {
      id: "premium" as const,
      name: t("plan_premium"),
      price: "299",
      period: t("month"),
      description: t("plan_premium_desc"),
      features: [
        { text: t("feature_language_learning"), included: true },
        { text: t("feature_science_quizzes"), included: true },
        { text: t("feature_100_questions"), included: true },
        { text: t("feature_difficulty_levels"), included: true },
        { text: t("feature_instant_feedback"), included: true },
        { text: t("feature_unlimited_custom_tests"), included: true },
        { text: t("feature_unlimited_answer_eval"), included: true },
        { text: t("feature_teacher_dashboard_advanced"), included: true },
      ],
      cta: t("cta_upgrade_premium"),
      highlighted: false,
    },
  ];

  const comparisonFeatures = [
    t("comparison_language_learning"),
    t("comparison_science_quiz"),
    t("comparison_custom_mcq"),
    t("comparison_gpt_model"),
    t("comparison_answer_evaluation"),
    t("comparison_offline_access"),
    t("comparison_api_access"),
    t("comparison_priority_support"),
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Header Section */}
      <div className="container mx-auto px-4 sm:px-6 py-12 sm:py-20 text-center">
        <h1 className="text-4xl sm:text-5xl font-bold mb-6 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
          {t("pricing_title")}
        </h1>

        <p className="text-lg text-gray-600 dark:text-gray-300 mb-8 max-w-2xl mx-auto">
          {t("pricing_desc_before")}
          <span className="font-bold text-blue-600 dark:text-blue-400">
            {t("pricing_free_date")}
          </span>
          {t("pricing_desc_after")}
        </p>

        {/* Free Until / Active Plan Badge */}
        {myPlan && myPlan.plan !== "free" && myPlan.planStatus === "active" ? (
          <div className="inline-flex flex-wrap items-center justify-center gap-2 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/30 dark:to-indigo-900/30 border border-blue-200 dark:border-blue-800 rounded-full px-6 py-3 mb-12 shadow-sm">
            <Crown className="h-4 w-4 text-amber-500" />
            <p className="text-sm font-semibold text-blue-800 dark:text-blue-200">
              Active Plan: <span className="uppercase">{myPlan.plan}</span>
              {myPlan.expiresAt
                ? ` • Valid until ${new Date(myPlan.expiresAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}`
                : ""}
            </p>
          </div>
        ) : (
          <div className="inline-block bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border border-green-200 dark:border-green-800 rounded-full px-6 py-3 mb-12">
            <p className="text-sm font-semibold text-green-700 dark:text-green-400">
              {t("free_access_notice")}
            </p>
          </div>
        )}
      </div>

      {/* Pricing Cards */}
      <div className="container mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          {plans.map((plan) => {
            const isCurrentActive =
              myPlan?.plan === plan.id && myPlan?.planStatus === "active";
            const isBusy = processingPlan === plan.id;

            return (
              <Card
                key={plan.id}
                className={`flex flex-col h-full transition-all duration-300 ${
                  plan.highlighted
                    ? "md:scale-105 border-2 border-blue-500 shadow-2xl"
                    : "border border-gray-200 dark:border-gray-700"
                } hover-elevate`}
              >
                {plan.highlighted && (
                  <div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white py-2 px-4 text-center text-sm font-bold rounded-t-lg">
                    {t("recommended")}
                  </div>
                )}

                <div className="flex-1 p-6 sm:p-8">
                  {/* Plan Name */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-2xl font-bold">{plan.name}</h3>
                    {isCurrentActive && (
                      <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100">
                        <ShieldCheck className="h-3.5 w-3.5 mr-1" />
                        Active
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
                    {plan.description}
                  </p>

                  {/* Price */}
                  <div className="mb-8">
                    <div className="flex items-baseline gap-1">
                      <span className="text-5xl font-bold">₹{plan.price}</span>
                      {plan.period && (
                        <span className="text-gray-600 dark:text-gray-400">
                          /{plan.period}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                      {plan.id === "free"
                        ? t("free_until_date")
                        : "Instant activation via Razorpay"}
                    </p>
                  </div>

                  {/* CTA Button */}
                  <Button
                    onClick={() => handlePlanSelect(plan.id)}
                    disabled={
                      Boolean(processingPlan) ||
                      (plan.id !== "free" && isCurrentActive)
                    }
                    className={`w-full mb-8 ${
                      plan.highlighted
                        ? "bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
                        : ""
                    }`}
                    variant={plan.highlighted ? "default" : "outline"}
                  >
                    {isBusy && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {isCurrentActive && plan.id !== "free"
                      ? "Current Active Plan"
                      : isBusy
                        ? "Opening Razorpay..."
                        : plan.cta}
                  </Button>

                  {/* Features List */}
                  <div className="space-y-4">
                    {plan.features.map((feature, idx) => (
                      <div key={idx} className="flex items-start gap-3">
                        {feature.included ? (
                          <Check className="h-5 w-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                        ) : (
                          <X className="h-5 w-5 text-gray-300 dark:text-gray-600 flex-shrink-0 mt-0.5" />
                        )}
                        <span
                          className={`text-sm ${
                            feature.included
                              ? "text-gray-900 dark:text-gray-100"
                              : "text-gray-400 dark:text-gray-600"
                          }`}
                        >
                          {feature.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Detailed Comparison Table */}
        <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden shadow-lg">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-100 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-600">
                  <th className="px-6 py-4 text-left text-sm font-bold text-gray-900 dark:text-white">
                    {t("features")}
                  </th>
                  <th className="px-6 py-4 text-center text-sm font-bold text-gray-900 dark:text-white">
                    {t("plan_free")}
                  </th>
                  <th className="px-6 py-4 text-center text-sm font-bold bg-blue-50 dark:bg-blue-900/20 text-gray-900 dark:text-white">
                    {t("plan_pro")}
                  </th>
                  <th className="px-6 py-4 text-center text-sm font-bold text-gray-900 dark:text-white">
                    {t("plan_premium")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {comparisonFeatures.map((feature, idx) => (
                  <tr
                    key={idx}
                    className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50"
                  >
                    <td className="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">
                      {feature}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <Check className="h-5 w-5 text-green-600 dark:text-green-400 mx-auto" />
                    </td>
                    <td className="px-6 py-4 text-center bg-blue-50/50 dark:bg-blue-900/10">
                      <Check className="h-5 w-5 text-green-600 dark:text-green-400 mx-auto" />
                    </td>
                    <td className="px-6 py-4 text-center">
                      <Check className="h-5 w-5 text-green-600 dark:text-green-400 mx-auto" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* FAQ Section */}
        <div className="mt-16">
          <h2 className="text-3xl font-bold text-center mb-12">
            {t("faq_title")}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <Card className="p-6 sm:p-8">
              <h3 className="font-bold text-lg mb-3">
                {t("faq_free_features")}
              </h3>

              <p className="text-gray-600 dark:text-gray-400 text-sm">
                {t("faq_free_features_desc")}
              </p>
            </Card>

            <Card className="p-6 sm:p-8">
              <h3 className="font-bold text-lg mb-3">{t("faq_change_plan")}</h3>

              <p className="text-gray-600 dark:text-gray-400 text-sm">
                {t("faq_change_plan_desc")}
              </p>
            </Card>

            <Card className="p-6 sm:p-8">
              <h3 className="font-bold text-lg mb-3">{t("faq_refund")}</h3>

              <p className="text-gray-600 dark:text-gray-400 text-sm">
                {t("faq_refund_desc")}
              </p>
            </Card>

            <Card className="p-6 sm:p-8">
              <h3 className="font-bold text-lg mb-3">
                {t("faq_teacher_discount")}
              </h3>

              <p className="text-gray-600 dark:text-gray-400 text-sm">
                {t("faq_teacher_discount_desc")}
              </p>
            </Card>

            <Card className="p-6 sm:p-8">
              <h3 className="font-bold text-lg mb-3">
                {t("faq_teacher_discount")}
              </h3>

              <p className="text-gray-600 dark:text-gray-400 text-sm">
                {t("faq_teacher_discount_desc")}
              </p>
            </Card>

            <Card className="p-6 sm:p-8">
              <h3 className="font-bold text-lg mb-3">
                {t("faq_payment_methods")}
              </h3>

              <p className="text-gray-600 dark:text-gray-400 text-sm">
                {t("faq_payment_methods_desc")}
              </p>
            </Card>
          </div>
        </div>

        {/* CTA Section */}
        <div className="mt-16 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg p-12 text-center text-white">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">
            {t("cta_ready_learning")}
          </h2>

          <p className="text-lg mb-8 opacity-90">{t("cta_join_students")}</p>
          <Button
            onClick={() => navigate("/")}
            variant="default"
            className="bg-white text-blue-600 hover:bg-gray-100 font-bold px-8 py-3 text-lg"
          >
            {t("start_free_now")}
          </Button>
        </div>
      </div>
    </div>
  );
}
