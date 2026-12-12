import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { onAuthStateChanged } from "firebase/auth";
import { Check, Crown, Loader2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { auth } from "@/pages/firebase";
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

type BillingTerm = 1 | 3 | 12;

interface TierConfig {
  code: "TRIAL" | "STD" | "PRO" | "PREM";
  tierKey: "trial" | "standard" | "pro" | "premium";
  name: string;
  nameHi: string;
  tagline: string;
  taglineHi: string;
  badge?: string;
  badgeHi?: string;
  isPopular?: boolean;
  isTrial?: boolean;
  prices: Partial<Record<BillingTerm, number>>;
  questionsPerMonth: {
    easy: number;
    medium: number;
    hard: number | null;
    total: number;
    approxPapers: number;
  };
  highlight?: string;
  highlightHi?: string;
  features: string[];
  featuresHi: string[];
  fineNote?: string;
  fineNoteHi?: string;
  ctaMonthly: string;
  ctaMonthlyHi: string;
  ctaDefault: string;
  ctaDefaultHi: string;
}

const GST_RATE = 0.18;
const PAPER_SIZES_EN = ["10 Qs", "20 Qs", "30 Qs"] as const;
const PAPER_SIZES_HI = ["10 प्रश्न", "20 प्रश्न", "30 प्रश्न"] as const;

const TIERS: TierConfig[] = [
  {
    code: "TRIAL",
    tierKey: "trial",
    name: "Trial",
    nameHi: "ट्रायल (Trial)",
    tagline: "Try MCQGyaan AI for 30 days",
    taglineHi: "30 दिनों के लिए MCQGyaan AI आज़माएँ",
    badge: "TRIAL · ONE-TIME",
    badgeHi: "ट्रायल · एक बार",
    isTrial: true,
    prices: { 1: 49 },
    questionsPerMonth: {
      easy: 60,
      medium: 20,
      hard: null,
      total: 80,
      approxPapers: 4,
    },
    features: [
      "Instant AI evaluation",
      "Detailed answer explanations",
      "Basic progress report",
    ],
    featuresHi: [
      "तुरंत AI मूल्यांकन",
      "विस्तृत उत्तर व्याख्या",
      "बेसिक प्रगति रिपोर्ट",
    ],
    fineNote: "Once per student · Hard mode unlocks on Standard",
    fineNoteHi: "प्रति छात्र एक बार · हार्ड मोड Standard पर अनलॉक होता है",
    ctaMonthly: "Start trial for ₹49",
    ctaMonthlyHi: "₹49 में ट्रायल शुरू करें",
    ctaDefault: "Start trial for ₹49",
    ctaDefaultHi: "₹49 में ट्रायल शुरू करें",
  },
  {
    code: "STD",
    tierKey: "standard",
    name: "Standard",
    nameHi: "स्टैंडर्ड (Standard)",
    tagline: "Regular practice across all levels",
    taglineHi: "सभी स्तरों पर नियमित अभ्यास",
    badge: "MOST POPULAR",
    badgeHi: "सबसे लोकप्रिय",
    isPopular: true,
    prices: { 1: 99, 3: 269, 12: 999 },
    questionsPerMonth: {
      easy: 60,
      medium: 40,
      hard: 20,
      total: 120,
      approxPapers: 6,
    },
    features: [
      "Everything in Trial",
      "Unlocks Hard and Mixed modes",
      "Topic-wise strengths & weak areas",
      "Swayam Prabha video recommendations",
    ],
    featuresHi: [
      "Trial की सभी सुविधाएँ",
      "Hard और Mixed मोड अनलॉक",
      "विषय-वार मजबूत और कमज़ोर क्षेत्र",
      "स्वयं प्रभा वीडियो सुझाव",
    ],
    ctaMonthly: "Choose Standard",
    ctaMonthlyHi: "Standard चुनें",
    ctaDefault: "Choose Standard",
    ctaDefaultHi: "Standard चुनें",
  },
  {
    code: "PRO",
    tierKey: "pro",
    name: "Pro",
    nameHi: "प्रो (Pro)",
    tagline: "Serious preparation for exams",
    taglineHi: "परीक्षाओं की गंभीर तैयारी के लिए",
    prices: { 1: 149, 3: 399, 12: 1499 },
    questionsPerMonth: {
      easy: 80,
      medium: 60,
      hard: 40,
      total: 180,
      approxPapers: 9,
    },
    features: [
      "Everything in Standard",
      "Detailed performance analytics",
      "Personalised study plan",
    ],
    featuresHi: [
      "Standard की सभी सुविधाएँ",
      "विस्तृत प्रदर्शन विश्लेषण",
      "व्यक्तिगत अध्ययन योजना",
    ],
    ctaMonthly: "Choose Pro",
    ctaMonthlyHi: "Pro चुनें",
    ctaDefault: "Choose Pro",
    ctaDefaultHi: "Pro चुनें",
  },
  {
    code: "PREM",
    tierKey: "premium",
    name: "Premium",
    nameHi: "प्रीमियम (Premium)",
    tagline: "Maximum practice + AI copy check",
    taglineHi: "अधिकतम अभ्यास + AI कॉपी जाँच",
    prices: { 1: 199, 3: 539, 12: 1999 },
    questionsPerMonth: {
      easy: 100,
      medium: 80,
      hard: 60,
      total: 240,
      approxPapers: 12,
    },
    highlight:
      "✍️ 1 AI copy check every month – upload a photo or PDF of your handwritten answers (up to 8 pages)",
    highlightHi:
      "✍️ हर महीने 1 AI कॉपी जाँच – अपने हस्तलिखित उत्तरों की फोटो या PDF अपलोड करें (8 पेज तक)",
    features: [
      "Everything in Pro",
      "Highest monthly question limit",
      "Priority support",
    ],
    featuresHi: [
      "Pro की सभी सुविधाएँ",
      "सबसे अधिक मासिक प्रश्न सीमा",
      "प्राथमिकता सहायता",
    ],
    ctaMonthly: "Choose Premium",
    ctaMonthlyHi: "Premium चुनें",
    ctaDefault: "Choose Premium",
    ctaDefaultHi: "Premium चुनें",
  },
];

const PAYG_ROWS = [
  { size: "10 Qs", sizeHi: "10 प्रश्न", key: "10", easy: 6, medium: 9, hard: 14, mixed: 9 },
  { size: "20 Qs", sizeHi: "20 प्रश्न", key: "20", easy: 10, medium: 15, hard: 25, mixed: 15 },
  { size: "30 Qs", sizeHi: "30 प्रश्न", key: "30", easy: 15, medium: 22, hard: 35, mixed: 22 },
] as const;

const formatInr = (amount: number, decimals = 0) =>
  `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;

const formatInclGst = (base: number) => {
  const total = Math.round(base * (1 + GST_RATE) * 100) / 100;
  return formatInr(total, 2);
};

export default function PricingPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { i18n } = useTranslation();
  const isHi = i18n.language?.toLowerCase().startsWith("hi");

  const [term, setTerm] = useState<BillingTerm>(1);
  const [myPlan, setMyPlan] = useState<MyPlanResponse | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [processingPlanId, setProcessingPlanId] = useState<string | null>(null);
  const [checkoutSummary, setCheckoutSummary] = useState<{
    planId: string;
    planName: string;
    baseInr: number;
  } | null>(null);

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
    void loadPlanState();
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

  const openOrderSummary = (item: {
    planId: string;
    planName: string;
    baseInr: number;
  }) => {
    if (!isLoggedIn) {
      try {
        sessionStorage.setItem("postLoginRedirect", "/pricing");
      } catch {}
      toast({
        title: isHi ? "लॉगिन आवश्यक है" : "Login Required",
        description: isHi
          ? "भुगतान जारी रखने के लिए कृपया छात्र या शिक्षक के रूप में लॉगिन करें।"
          : "Please login as a Student or Teacher to continue with payment.",
      });
      navigate("/login");
      return;
    }
    setCheckoutSummary(item);
  };

  const handleCheckout = async (
    planId: string,
    preferredMethod: "upi" | "all" = "all",
  ) => {
    setCheckoutSummary(null);
    setProcessingPlanId(planId);
    await startRazorpayCheckout({
      planId,
      preferredMethod,
      onSuccess: async (res) => {
        setProcessingPlanId(null);
        toast({
          title: isHi ? "भुगतान सफल रहा!" : "Payment Successful!",
          description: res.message || `${res.planName} is now active!`,
        });
        await loadPlanState();
      },
      onError: (msg) => {
        setProcessingPlanId(null);
        toast({
          variant: "destructive",
          title: isHi ? "भुगतान विफल रहा" : "Payment Failed",
          description: msg,
        });
      },
      onCancel: () => {
        setProcessingPlanId(null);
      },
    });
  };

  const visibleTiers = TIERS.filter(
    (tier) => !(tier.isTrial && term !== 1),
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 py-12 px-4 sm:px-6 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="mx-auto max-w-7xl space-y-10">
        {/* Header */}
        <div className="mx-auto max-w-3xl text-center space-y-4">
          <Badge className="rounded-full bg-blue-100 text-blue-700 hover:bg-blue-100 px-3.5 py-1 text-xs font-bold uppercase tracking-wider dark:bg-blue-950/60 dark:text-blue-300">
            {isHi ? "MCQGyaan AI · छात्र प्लान" : "MCQGyaan AI · Student Plans"}
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            {isHi
              ? "स्मार्ट अभ्यास करें। अधिक अंक लाएँ।"
              : "Practice smarter. Score higher."}
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground">
            {isHi
              ? "तुरंत मूल्यांकन और व्याख्या के साथ AI-जनित MCQ अभ्यास पेपर। ₹49 के ट्रायल महीने से शुरू करें, फिर अपनी पसंद का प्लान चुनें।"
              : "AI-generated MCQ practice papers with instant evaluation and explanations. Start with a ₹49 trial month, then pick the plan that fits you."}
          </p>

          {/* Active Plan Pill */}
          {myPlan && myPlan.plan !== "free" && (
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs sm:text-sm font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <Crown className="h-4 w-4" />
              <span>
                {isHi ? "सक्रिय प्लान: " : "Active Plan: "}
                <strong className="uppercase">{myPlan.plan}</strong>
                {myPlan.expiresAt &&
                  ` · ${isHi ? "वैधता:" : "Valid till"} ${new Date(myPlan.expiresAt).toLocaleDateString(isHi ? "hi-IN" : "en-IN")}`}
              </span>
            </div>
          )}

          {/* Modes */}
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1.5 text-xs sm:text-sm font-semibold shadow-sm">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              {isHi ? "आसान – नींव मजबूत करें" : "Easy – build basics"}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1.5 text-xs sm:text-sm font-semibold shadow-sm">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              {isHi ? "मध्यम – परीक्षा अभ्यास" : "Medium – exam practice"}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1.5 text-xs sm:text-sm font-semibold shadow-sm">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              {isHi ? "कठिन – प्रतियोगी स्तर" : "Hard – competitive level"}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1.5 text-xs sm:text-sm font-semibold shadow-sm">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  background:
                    "conic-gradient(#10b981 0 40%, #f59e0b 40% 80%, #ef4444 80% 100%)",
                }}
              />
              {isHi ? "मिश्रित – तीनों का संगम" : "Mixed – all three"}
            </span>
          </div>

          {/* Billing Period Toggle */}
          <div className="flex justify-center pt-2">
            <div
              role="tablist"
              aria-label="Billing period"
              className="inline-flex flex-wrap items-center justify-center gap-1 rounded-2xl border bg-card p-1.5 shadow-sm"
            >
              {(
                [
                  { id: 1 as const, label: isHi ? "मासिक" : "Monthly", save: null },
                  {
                    id: 3 as const,
                    label: isHi ? "3 महीने" : "3 Months",
                    save: isHi ? "~10% बचत" : "Save ~10%",
                  },
                  {
                    id: 12 as const,
                    label: isHi ? "वार्षिक" : "Yearly",
                    save: isHi ? "2 महीने मुफ़्त" : "2 months free",
                  },
                ] as const
              ).map((opt) => {
                const active = term === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTerm(opt.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
                      active
                        ? "bg-blue-600 text-white shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {opt.save && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        }`}
                      >
                        {opt.save}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Plan Cards */}
        <div
          className={`grid grid-cols-1 gap-5 md:grid-cols-2 ${
            visibleTiers.length === 3
              ? "lg:grid-cols-3 max-w-5xl mx-auto"
              : "lg:grid-cols-4"
          }`}
        >
          {visibleTiers.map((tier) => {
            const basePrice = tier.prices[term] ?? tier.prices[1] ?? 0;
            const monthlyBase = tier.prices[1] ?? basePrice;
            const planId = `${tier.code}_${term}M`;
            const isProcessing = processingPlanId === planId;
            const isCurrentTier =
              myPlan?.plan === tier.tierKey && myPlan?.planStatus === "active";

            const perText = tier.isTrial
              ? isHi
                ? "30 दिनों के लिए"
                : "for 30 days"
              : term === 1
              ? isHi
                ? "/माह"
                : "/month"
              : term === 3
              ? isHi
                ? "/3 महीने"
                : "/3 months"
              : isHi
              ? "/वर्ष"
              : "/year";

            const fullTermBase = monthlyBase * term;
            const savePct =
              term > 1
                ? Math.round((1 - basePrice / fullTermBase) * 100)
                : 0;
            const perMonthEq = basePrice / term;

            const badgeLabel = isHi ? tier.badgeHi || tier.badge : tier.badge;
            const highlightText = isHi
              ? tier.highlightHi || tier.highlight
              : tier.highlight;
            const featuresList = isHi ? tier.featuresHi : tier.features;
            const fineNoteText = isHi ? tier.fineNoteHi || tier.fineNote : tier.fineNote;
            const ctaText =
              term === 1
                ? isHi
                  ? tier.ctaMonthlyHi
                  : tier.ctaMonthly
                : isHi
                ? tier.ctaDefaultHi
                : tier.ctaDefault;

            return (
              <Card
                key={tier.code}
                className={`relative flex flex-col rounded-2xl p-6 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${
                  tier.isPopular
                    ? "border-2 border-blue-600 shadow-lg shadow-blue-500/10"
                    : tier.isTrial
                    ? "border-dashed border-2 border-violet-300 bg-gradient-to-b from-violet-50/40 to-card dark:border-violet-800/70 dark:from-violet-950/20"
                    : "border border-border bg-card shadow-sm"
                }`}
              >
                {badgeLabel && (
                  <span
                    className={`absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3.5 py-1 text-[11px] font-bold tracking-wider text-white shadow-sm ${
                      tier.isTrial ? "bg-violet-600" : "bg-blue-600"
                    }`}
                  >
                    {badgeLabel}
                  </span>
                )}

                <div>
                  <h2 className="text-xl font-bold text-foreground">
                    {isHi ? tier.nameHi : tier.name}
                  </h2>
                  <p className="mt-1 min-h-[2.25rem] text-xs sm:text-sm text-muted-foreground">
                    {isHi ? tier.taglineHi : tier.tagline}
                  </p>
                </div>

                <div className="mt-3">
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
                      {formatInr(basePrice)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {perText}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    + 18% GST ·{" "}
                    <strong className="text-foreground">
                      {formatInclGst(basePrice)}
                    </strong>{" "}
                    {isHi ? "GST सहित" : "incl. GST"}
                  </p>
                  <div className="mt-1 min-h-[20px] text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {tier.isTrial ? (
                      isHi ? "ऑटो-रिन्यूअल नहीं" : "No auto-renewal"
                    ) : term > 1 ? (
                      <span>
                        <span className="mr-1.5 font-medium text-muted-foreground line-through">
                          {formatInr(fullTermBase)}
                        </span>
                        {formatInr(
                          Math.round(perMonthEq * 100) / 100,
                          perMonthEq % 1 ? 2 : 0,
                        )}
                        {isHi
                          ? `/माह · ${savePct}% बचत`
                          : `/month · Save ${savePct}%`}
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Questions per month box */}
                <div className="mt-4 rounded-xl bg-muted/50 p-3.5 space-y-1.5 text-xs sm:text-sm">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                    {isHi ? "प्रति माह प्रश्न" : "Questions per month"}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      {isHi ? "आसान (Easy)" : "Easy"}
                    </span>
                    <strong>{tier.questionsPerMonth.easy}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                      {isHi ? "मध्यम (Medium)" : "Medium"}
                    </span>
                    <strong>{tier.questionsPerMonth.medium}</strong>
                  </div>
                  <div
                    className={`flex items-center justify-between ${
                      tier.questionsPerMonth.hard === null
                        ? "text-muted-foreground/60"
                        : ""
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          tier.questionsPerMonth.hard === null
                            ? "bg-slate-300 dark:bg-slate-700"
                            : "bg-rose-500"
                        }`}
                      />
                      {isHi ? "कठिन (Hard)" : "Hard"}
                    </span>
                    <strong>{tier.questionsPerMonth.hard ?? "—"}</strong>
                  </div>
                  <div className="flex items-center justify-between border-t border-dashed pt-2 mt-2 font-semibold text-foreground">
                    <span>{isHi ? "कुल" : "Total"}</span>
                    <span>
                      {tier.questionsPerMonth.total}{" "}
                      {isHi ? "प्रश्न" : "questions"}
                    </span>
                  </div>
                  <p className="text-right text-[11.5px] font-semibold text-blue-600 dark:text-blue-400">
                    {isHi
                      ? `≈ ${tier.questionsPerMonth.approxPapers} पेपर (प्रत्येक 20 प्रश्न)`
                      : `≈ ${tier.questionsPerMonth.approxPapers} papers (20 Qs each)`}
                  </p>
                </div>

                {highlightText && (
                  <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-2 text-xs font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                    {highlightText}
                  </div>
                )}

                {/* Paper Sizes (10, 20, 30 Qs only) */}
                <div className="mt-4">
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {isHi ? "पेपर आकार चुनें" : "Make papers of"}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(isHi ? PAPER_SIZES_HI : PAPER_SIZES_EN).map((sz) => (
                      <Badge
                        key={sz}
                        variant="outline"
                        className="rounded-lg px-2.5 py-0.5 text-xs font-semibold"
                      >
                        {sz}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* Features */}
                <ul className="mt-4 mb-6 flex-1 space-y-2 text-xs sm:text-sm">
                  {featuresList.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                        <Check className="h-3 w-3" />
                      </span>
                      <span className="text-muted-foreground">{feat}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  type="button"
                  disabled={Boolean(processingPlanId)}
                  onClick={() =>
                    openOrderSummary({
                      planId,
                      planName: isHi ? tier.nameHi : tier.name,
                      baseInr: basePrice,
                    })
                  }
                  variant={tier.isPopular ? "default" : "outline"}
                  className={`h-11 w-full rounded-xl font-bold ${
                    tier.isPopular
                      ? "bg-blue-600 hover:bg-blue-700 text-white"
                      : tier.isTrial
                      ? "border-violet-600 text-violet-700 hover:bg-violet-600 hover:text-white dark:text-violet-300"
                      : "border-blue-600 text-blue-600 hover:bg-blue-600 hover:text-white"
                  }`}
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {isHi ? "Razorpay खुल रहा है..." : "Opening Razorpay..."}
                    </>
                  ) : isCurrentTier ? (
                    isHi ? "वर्तमान प्लान · नवीनीकरण करें" : "Current Plan · Renew"
                  ) : (
                    ctaText
                  )}
                </Button>

                {fineNoteText && (
                  <p className="mt-2 text-center text-[11px] text-muted-foreground">
                    {fineNoteText}
                  </p>
                )}
              </Card>
            );
          })}
        </div>

        {/* Trial reminder on 3M / Yearly */}
        {term !== 1 && (
          <p className="text-center text-sm text-muted-foreground">
            {isHi ? "MCQGyaan AI पर नए हैं? " : "New to MCQGyaan AI? "}
            <button
              type="button"
              onClick={() => setTerm(1)}
              className="font-bold text-violet-600 underline underline-offset-2 hover:text-violet-700 dark:text-violet-400"
            >
              {isHi
                ? "पहले ₹49 में एक महीना आज़माएँ"
                : "Try a month for ₹49 first"}
            </button>{" "}
            {isHi ? "– मासिक बिलिंग पर उपलब्ध।" : "– available on monthly billing."}
          </p>
        )}

        {/* Pay as you go (10, 20, 30 Qs only) */}
        <Card className="rounded-2xl border bg-card p-6 shadow-sm">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-4 space-y-2">
              <h3 className="text-xl font-bold">
                {isHi ? "पे-एज़-यू-गो (Pay as you go)" : "Pay as you go"}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {isHi
                  ? "सब्सक्रिप्शन की जरूरत नहीं। अतिरिक्त अभ्यास के लिए कभी भी सिंगल पेपर खरीदें – यह आपके प्लान के प्रश्नों का उपयोग नहीं करता। Razorpay द्वारा प्रति पेपर मूल्य + 18% GST।"
                  : "No subscription needed. Buy a single paper whenever you want extra practice – it does not use your plan's questions. Prices per paper + 18% GST via Razorpay."}
              </p>
            </div>

            <div className="lg:col-span-8 overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-sm">
                <thead>
                  <tr className="border-b text-xs font-bold text-muted-foreground">
                    <th className="py-2.5 px-3 text-left">
                      {isHi ? "पेपर आकार" : "Paper size"}
                    </th>
                    <th className="py-2.5 px-3 text-center">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        {isHi ? "आसान" : "Easy"}
                      </span>
                    </th>
                    <th className="py-2.5 px-3 text-center">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-amber-500" />
                        {isHi ? "मध्यम" : "Medium"}
                      </span>
                    </th>
                    <th className="py-2.5 px-3 text-center">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-rose-500" />
                        {isHi ? "कठिन" : "Hard"}
                      </span>
                    </th>
                    <th className="py-2.5 px-3 text-center">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            background:
                              "conic-gradient(#10b981 0 40%, #f59e0b 40% 80%, #ef4444 80% 100%)",
                          }}
                        />
                        {isHi ? "मिश्रित" : "Mixed"}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {PAYG_ROWS.map((row) => (
                    <tr key={row.key}>
                      <td className="py-3 px-3 font-bold text-foreground">
                        {isHi ? row.sizeHi : row.size}
                      </td>
                      {(
                        [
                          { diff: "EASY", price: row.easy },
                          { diff: "MEDIUM", price: row.medium },
                          { diff: "HARD", price: row.hard },
                          { diff: "MIXED", price: row.mixed },
                        ] as const
                      ).map((cell) => {
                        const paygId = `PAYG_${row.key}_${cell.diff}`;
                        return (
                          <td key={cell.diff} className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              disabled={Boolean(processingPlanId)}
                              onClick={() =>
                                openOrderSummary({
                                  planId: paygId,
                                  planName: `Pay-as-you-go (${row.size} · ${cell.diff})`,
                                  baseInr: cell.price,
                                })
                              }
                              className="inline-flex flex-col items-center rounded-lg border border-transparent px-3 py-1 transition hover:border-blue-200 hover:bg-blue-50/70 dark:hover:border-blue-900 dark:hover:bg-blue-950/40"
                              title={`Buy ${row.size} ${cell.diff} paper (${formatInclGst(cell.price)} incl. GST)`}
                            >
                              <span className="text-base font-extrabold text-foreground">
                                ₹{cell.price}
                              </span>
                              <span className="text-[10.5px] text-muted-foreground">
                                {formatInclGst(cell.price)}{" "}
                                {isHi ? "GST सहित" : "incl. GST"}
                              </span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Card>

        {/* FAQ */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card className="rounded-2xl border p-5 shadow-sm">
            <h4 className="text-sm sm:text-base font-bold text-foreground">
              {isHi ? "मेरे प्रश्न कैसे काम करते हैं?" : "How do my questions work?"}
            </h4>
            <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {isHi
                ? "हर प्लान में आपको हर 30 दिन में Easy, Medium और Hard प्रश्नों का नया सेट मिलता है। इन्हें 10, 20 या 30 प्रश्नों के पेपर में इस्तेमाल करें। बिना उपयोग किए गए प्रश्न अगले महीने नहीं जुड़ते।"
                : "Each plan gives you a fresh set of Easy, Medium and Hard questions every 30 days. Use them in papers of 10, 20 or 30 questions. Unused questions do not carry forward."}
            </p>
          </Card>

          <Card className="rounded-2xl border p-5 shadow-sm">
            <h4 className="text-sm sm:text-base font-bold text-foreground">
              {isHi ? "Mixed पेपर में क्या उपयोग होता है?" : "What does a Mixed paper use?"}
            </h4>
            <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {isHi
                ? "एक Mixed पेपर में लगभग 40% Easy, 40% Medium और 20% Hard प्रश्न होते हैं। यदि एक बैलेंस समाप्त हो जाए, तो कठिन प्रश्नों का उपयोग आसान प्रश्नों के लिए किया जा सकता है।"
                : "A Mixed paper is about 40% Easy, 40% Medium and 20% Hard, taken from each of your balances. If one runs out, your harder questions can be used for easier ones."}
            </p>
          </Card>

          <Card className="rounded-2xl border p-5 shadow-sm">
            <h4 className="text-sm sm:text-base font-bold text-foreground">
              {isHi
                ? "क्या 3-महीने और वार्षिक प्लान में अधिक प्रश्न मिलते हैं?"
                : "Do 3-month and yearly plans give more questions?"}
            </h4>
            <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {isHi
                ? "आपको मासिक प्लान जितने ही मासिक प्रश्न मिलते हैं, जो पूरी अवधि के दौरान हर 30 दिन में कम मासिक कीमत पर रिफिल होते हैं।"
                : "You get the same monthly questions as the monthly plan, refilled every 30 days for the whole term, at a lower price per month."}
            </p>
          </Card>

          <Card className="rounded-2xl border p-5 shadow-sm">
            <h4 className="text-sm sm:text-base font-bold text-foreground">
              {isHi ? "क्या मैं अपग्रेड या रद्द कर सकता/सकती हूँ?" : "Can I upgrade or cancel?"}
            </h4>
            <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {isHi
                ? "कभी भी अपग्रेड करें – आपके वर्तमान प्लान के बचे हुए दिनों का क्रेडिट मिल जाता है। आप जब चाहें ऑटो-रिन्यूअल बंद कर सकते हैं।"
                : "Upgrade any time – the unused days of your current plan are credited. You can turn off auto-renewal whenever you like; your plan runs until the end of the period you paid for."}
            </p>
          </Card>
        </div>

        {/* Schools Banner */}
        <Card className="flex flex-col items-start justify-between gap-4 rounded-2xl border-0 bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 p-6 sm:p-8 text-white shadow-xl sm:flex-row sm:items-center">
          <div>
            <h3 className="text-xl font-bold">
              {isHi
                ? "स्कूलों और कोचिंग संस्थानों के लिए"
                : "For Schools & Coaching Institutes"}
            </h3>
            <p className="mt-1 text-sm text-blue-100/90">
              {isHi
                ? "थोक छात्र लाइसेंस, शिक्षक डैशबोर्ड और कस्टम मूल्य निर्धारण।"
                : "Bulk student licences, teacher dashboard and custom pricing."}
            </p>
          </div>
          <a
            href="mailto:mcqgyaanai@gmail.com?subject=MCQGyaan%20AI%20for%20Schools"
            className="inline-flex items-center justify-center rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow transition hover:bg-blue-50 whitespace-nowrap"
          >
            {isHi ? "सेल्स से संपर्क करें" : "Contact Sales"}
          </a>
        </Card>

        <div className="flex flex-col items-center gap-2 text-center text-xs text-muted-foreground">
          <p className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            {isHi
              ? "Razorpay द्वारा सुरक्षित भुगतान (चेकआउट पर 18% GST स्वतः जुड़ता है)"
              : "Secure payments powered by Razorpay (18% GST added automatically at checkout)"}
          </p>
          <p className="max-w-3xl leading-relaxed">
            {isHi
              ? "सभी कीमतें 18% GST के बिना हैं; प्रत्येक कीमत के नीचे GST-सहित राशि दिखाई गई है। ट्रायल: 30 दिनों के लिए ₹49, प्रति छात्र एक बार, बिना ऑटो-रिन्यूअल। AI कॉपी जाँच (1 कॉपी = अधिकतम 8 हस्तलिखित पेज) केवल Premium में शामिल है।"
              : "All prices are exclusive of 18% GST; the GST-inclusive amount is shown under each price. Trial: ₹49 for 30 days, once per student, no auto-renewal. Paid plans renew automatically until cancelled. AI copy check (1 copy = up to 8 handwritten pages) is included only in Premium."}
          </p>
        </div>
      </div>

      {/* Order Summary Modal with Base + 18% GST Breakdown before Razorpay */}
      <Dialog
        open={Boolean(checkoutSummary)}
        onOpenChange={(open) => {
          if (!open) setCheckoutSummary(null);
        }}
      >
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">
              {isHi ? "भुगतान सारांश (Order Summary)" : "Order Summary"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {isHi
                ? "Razorpay पर आगे बढ़ने से पहले मूल मूल्य और 18% GST का विवरण देखें।"
                : "Review your plan price and 18% GST breakdown before paying on Razorpay."}
            </DialogDescription>
          </DialogHeader>

          {checkoutSummary && (() => {
            const totalPaise = Math.round(checkoutSummary.baseInr * 1.18 * 100);
            const totalInr = (totalPaise / 100).toFixed(2);
            const gstInr = (totalPaise / 100 - checkoutSummary.baseInr).toFixed(2);
            return (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-2.5 text-sm dark:border-slate-800 dark:bg-slate-900/60">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{isHi ? "प्लान" : "Plan"}</span>
                    <span className="font-semibold text-foreground">{checkoutSummary.planName}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      {isHi ? "मूल मूल्य (Original Price)" : "Original Price (Base)"}
                    </span>
                    <span className="font-medium text-foreground">
                      ₹{checkoutSummary.baseInr.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">GST (18%)</span>
                    <span className="font-medium text-foreground">+ ₹{gstInr}</span>
                  </div>
                  <div className="border-t border-slate-200 pt-2.5 flex items-center justify-between dark:border-slate-700">
                    <span className="font-bold text-foreground">
                      {isHi ? "कुल देय राशि (Total)" : "Total Payable"}
                    </span>
                    <span className="text-lg font-extrabold text-blue-600 dark:text-blue-400">
                      ₹{totalInr}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground pt-1">
                    HSN Code: 998313 · {isHi ? "भुगतान का माध्यम चुनें:" : "Choose payment method:"}
                  </p>
                </div>

                <div className="space-y-2">
                  <Button
                    type="button"
                    onClick={() => void handleCheckout(checkoutSummary.planId, "upi")}
                    className="w-full h-11 rounded-xl bg-emerald-600 font-bold text-white hover:bg-emerald-700 justify-between px-4"
                  >
                    <span>{isHi ? "UPI / QR से भुगतान करें" : "Pay with UPI / QR"}</span>
                    <span className="text-xs font-semibold bg-white/20 px-2 py-0.5 rounded-md">
                      ₹{totalInr}
                    </span>
                  </Button>

                  <Button
                    type="button"
                    onClick={() => void handleCheckout(checkoutSummary.planId, "all")}
                    className="w-full h-11 rounded-xl bg-blue-600 font-bold text-white hover:bg-blue-700 justify-between px-4"
                  >
                    <span>
                      {isHi ? "कार्ड / नेटबैंकिंग / वॉलेट" : "Cards / Netbanking / Wallet"}
                    </span>
                    <span className="text-xs font-semibold bg-white/20 px-2 py-0.5 rounded-md">
                      ₹{totalInr}
                    </span>
                  </Button>
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCheckoutSummary(null)}
                    className="w-full rounded-xl"
                  >
                    {isHi ? "रद्द करें" : "Cancel"}
                  </Button>
                </DialogFooter>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
