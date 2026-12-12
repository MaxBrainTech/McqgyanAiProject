import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  BookOpen,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
  Wifi,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export type DisclaimerAcceptanceDetail = {
  version: string;
  language: "en" | "hi";
  acceptedAt: string;
};

export interface PreTestDisclaimerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (detail: DisclaimerAcceptanceDetail) => void;
  testInfo?: {
    paperTitle?: string;
    questions?: number | string;
    minutes?: number | string;
    marks?: number | string;
    negativeMarking?: boolean;
  };
  confirmLabelEn?: string;
  confirmLabelHi?: string;
  isSubmitting?: boolean;
}

const COPY = {
  en: {
    title: "Before you start your test",
    subtitle: "Please read these 7 short points. It takes less than a minute.",
    paper: "Paper",
    questions: "Questions",
    minutes: "Minutes",
    marks: "Marks",
    negative: "Negative marking",
    negNo: "No",
    negYes: "Yes",
    points: [
      {
        title: "This is a practice (mock) test",
        desc: "It is not an official exam of CBSE, NCERT or any board. Your score is for practice and learning. It is not an official result or certificate.",
        warn: false,
      },
      {
        title: "No guarantee of exam results",
        desc: "A good score here does not guarantee that you will pass, or get the same marks, in your real exam.",
        warn: true,
      },
      {
        title: "AI can make mistakes",
        desc: "Some questions and explanations are made with AI. If something looks wrong, check your NCERT textbook or ask your teacher, and report it to us.",
        warn: false,
      },
      {
        title: "Be honest",
        desc: "Take the test yourself. Do not share your login, and do not take a test for someone else.",
        warn: false,
      },
      {
        title: "Your data stays safe",
        desc: "We save your answers and score only to show your result, and to your teacher if they gave you this test. We never sell your data or show you ads.",
        warn: false,
      },
      {
        title: "Under 18? Your parent or school has agreed",
        desc: "If you are below 18, you are using MCQGyaan AI with the permission of your parent/guardian or your school. If you are not sure, please ask them first.",
        warn: false,
      },
      {
        title: "Keep your internet on",
        desc: "Use a stable internet connection and don't close the page. If the connection breaks, some answers may not be saved.",
        warn: false,
      },
    ],
    agree: "I have read these points and I want to start the test.",
    more: "More details:",
    terms: "Terms & Conditions",
    privacy: "Privacy Policy",
    faqs: "FAQs",
    back: "Back",
    start: "Start Test",
    starting: "Starting…",
    version: "Notice version 1.0 · 11 Dec 2026",
  },
  hi: {
    title: "टेस्ट शुरू करने से पहले",
    subtitle:
      "कृपया ये 7 छोटी बातें पढ़ें। इसमें एक मिनट से भी कम समय लगेगा।",
    paper: "पेपर",
    questions: "प्रश्न",
    minutes: "मिनट",
    marks: "अंक",
    negative: "नेगेटिव मार्किंग",
    negNo: "नहीं",
    negYes: "हाँ",
    points: [
      {
        title: "यह एक अभ्यास (मॉक) टेस्ट है",
        desc: "यह CBSE, NCERT या किसी भी बोर्ड की आधिकारिक परीक्षा नहीं है। आपका स्कोर अभ्यास और सीखने के लिए है। यह कोई आधिकारिक परिणाम या प्रमाणपत्र नहीं है।",
        warn: false,
      },
      {
        title: "परीक्षा परिणाम की कोई गारंटी नहीं",
        desc: "यहाँ अच्छा स्कोर आने का मतलब यह नहीं है कि आप असली परीक्षा में पास होंगे या आपके उतने ही अंक आएँगे।",
        warn: true,
      },
      {
        title: "AI से गलती हो सकती है",
        desc: "कुछ प्रश्न और व्याख्याएँ AI की मदद से बनाई गई हैं। अगर कुछ गलत लगे, तो अपनी NCERT पाठ्यपुस्तक देखें या अपने शिक्षक से पूछें, और हमें रिपोर्ट करें।",
        warn: false,
      },
      {
        title: "ईमानदारी से टेस्ट दें",
        desc: "टेस्ट स्वयं दें। अपना लॉगिन किसी के साथ साझा न करें, और किसी और की जगह टेस्ट न दें।",
        warn: false,
      },
      {
        title: "आपका डेटा सुरक्षित है",
        desc: "हम आपके उत्तर और स्कोर केवल आपका परिणाम दिखाने के लिए सहेजते हैं, और अगर यह टेस्ट आपके शिक्षक ने दिया है तो उन्हें दिखाने के लिए। हम आपका डेटा कभी नहीं बेचते और आपको विज्ञापन नहीं दिखाते।",
        warn: false,
      },
      {
        title: "18 वर्ष से कम? आपके माता-पिता या स्कूल ने अनुमति दी है",
        desc: "अगर आपकी आयु 18 वर्ष से कम है, तो आप MCQGyaan AI का उपयोग अपने माता-पिता/अभिभावक या अपने स्कूल की अनुमति से कर रहे हैं। अगर आपको पक्का नहीं पता, तो पहले उनसे पूछ लें।",
        warn: false,
      },
      {
        title: "इंटरनेट चालू रखें",
        desc: "स्थिर इंटरनेट कनेक्शन का उपयोग करें और पेज बंद न करें। कनेक्शन टूटने पर कुछ उत्तर सेव नहीं हो सकते हैं।",
        warn: false,
      },
    ],
    agree: "मैंने ये बातें पढ़ ली हैं और मैं टेस्ट शुरू करना चाहता/चाहती हूँ।",
    more: "अधिक जानकारी:",
    terms: "नियम और शर्तें",
    privacy: "गोपनीयता नीति",
    faqs: "अक्सर पूछे जाने वाले प्रश्न",
    back: "वापस",
    start: "टेस्ट शुरू करें",
    starting: "शुरू हो रहा है…",
    version:
      "सूचना संस्करण 1.0 · 11 दिसंबर 2026 · अंग्रेज़ी और हिंदी में अंतर होने पर अंग्रेज़ी संस्करण मान्य होगा।",
  },
} as const;

const POINT_ICONS = [
  BookOpen,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  Lock,
  Users,
  Wifi,
];

export default function PreTestDisclaimerModal({
  open,
  onOpenChange,
  onConfirm,
  testInfo,
  confirmLabelEn,
  confirmLabelHi,
  isSubmitting = false,
}: PreTestDisclaimerModalProps) {
  const { i18n } = useTranslation();
  const [lang, setLang] = useState<"en" | "hi">(() =>
    i18n.language?.toLowerCase().startsWith("hi") ? "hi" : "en",
  );
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    if (open) {
      setAgreed(false);
      setLang(i18n.language?.toLowerCase().startsWith("hi") ? "hi" : "en");
    }
  }, [open, i18n.language]);

  const copy = COPY[lang];
  const startLabel =
    lang === "hi"
      ? confirmLabelHi || copy.start
      : confirmLabelEn || copy.start;

  const handleConfirm = () => {
    if (!agreed || isSubmitting) return;
    const detail: DisclaimerAcceptanceDetail = {
      version: "1.0",
      language: lang,
      acceptedAt: new Date().toISOString(),
    };
    try {
      window.dispatchEvent(
        new CustomEvent("mcq-disclaimer-accepted", { detail }),
      );
    } catch {}
    onConfirm(detail);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 text-xs font-extrabold text-white shadow-sm">
              文A
            </div>
            <span className="text-base font-bold bg-gradient-to-r from-blue-600 to-amber-600 bg-clip-text text-transparent">
              MCQGyaan AI
            </span>
          </div>

          <div
            className="flex rounded-full bg-muted p-0.5 mr-6"
            role="group"
            aria-label="Language"
          >
            <button
              type="button"
              onClick={() => setLang("en")}
              aria-pressed={lang === "en"}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                lang === "en"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang("hi")}
              aria-pressed={lang === "hi"}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                lang === "hi"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              हिंदी
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="text-center space-y-1">
            <DialogTitle className="text-xl sm:text-2xl font-extrabold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-indigo-400 dark:to-violet-400">
              {copy.title}
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm text-muted-foreground">
              {copy.subtitle}
            </DialogDescription>
          </div>

          {/* Test Details Grid */}
          {testInfo && (
            <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 p-3 space-y-2">
              {testInfo.paperTitle && (
                <p className="text-xs sm:text-sm font-bold text-foreground px-1">
                  {copy.paper}: {testInfo.paperTitle}
                </p>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-lg bg-white dark:bg-slate-900 px-2.5 py-2 text-center border border-slate-100 dark:border-slate-800">
                  <p className="text-sm font-bold text-foreground">
                    {testInfo.questions ?? "—"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {copy.questions}
                  </p>
                </div>
                <div className="rounded-lg bg-white dark:bg-slate-900 px-2.5 py-2 text-center border border-slate-100 dark:border-slate-800">
                  <p className="text-sm font-bold text-foreground">
                    {testInfo.minutes ?? "—"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {copy.minutes}
                  </p>
                </div>
                <div className="rounded-lg bg-white dark:bg-slate-900 px-2.5 py-2 text-center border border-slate-100 dark:border-slate-800">
                  <p className="text-sm font-bold text-foreground">
                    {testInfo.marks ?? testInfo.questions ?? "—"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {copy.marks}
                  </p>
                </div>
                <div className="rounded-lg bg-white dark:bg-slate-900 px-2.5 py-2 text-center border border-slate-100 dark:border-slate-800">
                  <p className="text-sm font-bold text-foreground">
                    {testInfo.negativeMarking ? copy.negYes : copy.negNo}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {copy.negative}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 7 Points */}
          <ul className="space-y-2.5">
            {copy.points.map((pt, idx) => {
              const Icon = POINT_ICONS[idx] || BookOpen;
              return (
                <li
                  key={pt.title}
                  className={`flex items-start gap-3 rounded-xl border p-3 ${
                    pt.warn
                      ? "border-amber-300 bg-amber-50/90 dark:border-amber-800/60 dark:bg-amber-950/30"
                      : "border-border bg-card"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      pt.warn
                        ? "bg-amber-200/70 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300"
                        : "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-foreground leading-snug">
                      {pt.title}
                    </h4>
                    <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                      {pt.desc}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Sticky Footer */}
        <div className="border-t border-border bg-background px-5 py-3.5 space-y-2.5 shrink-0">
          <label
            className={`flex items-start gap-3 rounded-xl border-2 p-2.5 cursor-pointer transition ${
              agreed
                ? "border-indigo-600 bg-indigo-50/60 dark:border-indigo-500 dark:bg-indigo-950/30"
                : "border-border hover:border-indigo-300"
            }`}
          >
            <Checkbox
              checked={agreed}
              onCheckedChange={(val) => setAgreed(Boolean(val))}
              className="mt-0.5"
              data-testid="checkbox-pretest-disclaimer"
            />
            <span className="text-xs sm:text-sm font-semibold text-foreground leading-snug">
              {copy.agree}
            </span>
          </label>

          <p className="text-[11px] sm:text-xs text-muted-foreground px-0.5">
            {copy.more}{" "}
            <a
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline underline-offset-2"
            >
              {copy.terms}
            </a>{" "}
            ·{" "}
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline underline-offset-2"
            >
              {copy.privacy}
            </a>{" "}
            ·{" "}
            <a
              href="/faqs"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline underline-offset-2"
            >
              {copy.faqs}
            </a>
          </p>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="rounded-xl px-5"
            >
              {copy.back}
            </Button>
            <Button
              type="button"
              disabled={!agreed || isSubmitting}
              onClick={handleConfirm}
              data-testid="button-pretest-start"
              className="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 font-bold text-white shadow-md hover:opacity-95 disabled:opacity-45"
            >
              {isSubmitting ? copy.starting : startLabel}
            </Button>
          </div>

          <p className="text-center text-[10.5px] text-muted-foreground">
            {copy.version}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
