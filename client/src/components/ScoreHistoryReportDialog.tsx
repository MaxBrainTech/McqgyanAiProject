import { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  ArrowLeft,
  TrendingUp,
  Target,
  Brain,
  BookOpen,
  CalendarClock,
  Sparkles,
  FileText,
  Volume2,
  VolumeX,
  X,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { useTranslation } from "react-i18next";
import {
  buildLearningInsights,
  buildScoreSummary,
  buildSubjectBreakdown,
  doesAttemptMatchClass,
  extractClassLevel,
  limitAttemptsPerSubject,
  normalizeScoreEntry,
  type ScoreHistoryEntry,
  type ScoreInsightSnapshot,
} from "@/lib/scoreHistory";
import { getAuth } from "firebase/auth";
import { authFetch } from "@/lib/authSession";
import { getSubjectLabel } from "@/lib/quizText";
import { generateHistoryReportPdf } from "@/lib/historyPdf";
import { generateQuizPdf, type PdfQuestion } from "@/lib/pdfGenerator";

type ScoreHistoryReportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: ScoreHistoryEntry[];
  activeClassLevel?: number | null;
  studentName?: string;
  studentEmail?: string;
};

const normalizeQuestionPaperItem = (item: any, index: number) => {
  const question = String(item?.question ?? "").trim();
  if (!question) return null;

  let parsedOptions: string[] = [];
  if (Array.isArray(item?.options)) {
    parsedOptions = item.options.map((option: unknown) => String(option ?? "").trim()).filter(Boolean);
  } else if (typeof item?.options === "string" && item.options.trim().length > 0) {
    try {
      const jsonOpts = JSON.parse(item.options);
      if (Array.isArray(jsonOpts)) {
        parsedOptions = jsonOpts.map((option: unknown) => String(option ?? "").trim()).filter(Boolean);
      }
    } catch {}
  }

  return {
    questionNumber: Math.max(1, Number(item?.questionNumber) || index + 1),
    question,
    options: parsedOptions,
    userAnswer: String(item?.userAnswer ?? "").trim(),
    correctAnswer: String(item?.correctAnswer ?? item?.correctOption ?? "").trim(),
    isCorrect: Boolean(item?.isCorrect),
    explanation: String(item?.explanation ?? item?.feedback ?? "").trim() || undefined,
    questionType: String(item?.questionType ?? "").trim() || undefined,
  };
};

const subjectAdvice: Record<string, { en: string; hi: string }> = {
  physics: {
    en: "Work on formulas, numericals, and unit conversion.",
    hi: "सूत्र, संख्यात्मक प्रश्न, और unit conversion पर काम करें।",
  },
  chemistry: {
    en: "Revise reactions, periodic table trends, and equations.",
    hi: "रासायनिक अभिक्रियाएँ, आवर्त सारिणी के रुझान, और समीकरण दोहराएँ।",
  },
  biology: {
    en: "Strengthen diagrams, definitions, and process flow.",
    hi: "आकृतियाँ, परिभाषाएँ, और प्रक्रियाओं को मजबूत करें।",
  },
  general_science: {
    en: "Revise the core concepts from physics, chemistry, and biology together.",
    hi: "भौतिकी, रसायन और जीवविज्ञान के मुख्य सिद्धांत एक साथ दोहराएँ।",
  },
  mathematics: {
    en: "Practice step-by-step solving and formula recall.",
    hi: "कदम-दर-कदम हल करें और सूत्रों को याद रखें।",
  },
  english: {
    en: "Improve grammar, vocabulary, and reading speed.",
    hi: "व्याकरण, शब्दावली, और पढ़ने की गति सुधारें।",
  },
  hindi: {
    en: "Focus on grammar, comprehension, and writing practice.",
    hi: "व्याकरण, समझ, और लेखन अभ्यास पर ध्यान दें।",
  },
  french: {
    en: "Practice vocabulary, verb forms, and sentence structure.",
    hi: "शब्दावली, क्रिया रूप, और वाक्य संरचना का अभ्यास करें।",
  },
  german: {
    en: "Revise common phrases, verbs, and sentence order.",
    hi: "सामान्य वाक्यांश, क्रियाएँ, और वाक्य क्रम दोहराएँ।",
  },
  spanish: {
    en: "Build basic vocabulary and grammar patterns.",
    hi: "मूल शब्दावली और व्याकरण के पैटर्न बनाएं।",
  },
  marathi: {
    en: "Revise translation, grammar, and comprehension.",
    hi: "अनुवाद, व्याकरण, और समझ को दोहराएँ।",
  },
  kannada: {
    en: "Practice sentence meaning, words, and grammar basics.",
    hi: "वाक्य का अर्थ, शब्द, और व्याकरण के मूल बातें अभ्यास करें।",
  },
};

const subjectLabel = (subject: string, t: any) => {
  return getSubjectLabel(subject, t);
};

const formatAttemptDateTime = (timestampOrDate?: string, locale: string = "en") => {
  if (!timestampOrDate) return "";
  const d = new Date(timestampOrDate);
  if (isNaN(d.getTime())) {
    return timestampOrDate;
  }
  const isHi = locale.startsWith("hi");
  const targetLocale = isHi ? "hi-IN" : "en-IN";
  const dateStr = d.toLocaleDateString(targetLocale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const timeStr = d.toLocaleTimeString(targetLocale, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${dateStr}, ${timeStr}`;
};

const getModeLabel = (mode?: string, subject?: string, t?: any) => {
  const normMode = (mode || "").toLowerCase().trim();
  const normSub = (subject || "").toLowerCase().trim();
  const languageSubjects = ["french", "german", "spanish", "hindi", "marathi", "kannada", "sanskrit"];

  if (normMode === "language" || languageSubjects.includes(normSub)) {
    return t("language_learning", { defaultValue: "Language Learning" });
  }
  if (normMode === "science" || ["physics", "chemistry", "biology", "math", "mathematics", "science"].includes(normSub)) {
    return t("science_quiz", { defaultValue: "All Subjects" });
  }
  if (normMode.includes("custom")) {
    return t("custom_mcq", { defaultValue: "Custom MCQ" });
  }
  if (normMode === "chapter") {
    return t("chapters_topics", { defaultValue: "25 Chapters" });
  }
  return normMode ? normMode.charAt(0).toUpperCase() + normMode.slice(1) : t("science_quiz", { defaultValue: "All Subjects" });
};

export default function ScoreHistoryReportDialog({
  open,
  onOpenChange,
  entries,
  activeClassLevel,
  studentName,
  studentEmail,
}: ScoreHistoryReportDialogProps) {
  const { t, i18n } = useTranslation();
  const isHindi = i18n.language.startsWith("hi");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showQuestionPaper, setShowQuestionPaper] = useState(true);
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});
  const [resolvedStudentName, setResolvedStudentName] = useState<string>(() => (studentName || "").trim());
  const [resolvedStudentEmail, setResolvedStudentEmail] = useState<string>(() => (studentEmail || "").trim());

  useEffect(() => {
    const propName = (studentName || "").trim();
    const propEmail = (studentEmail || "").trim();
    if (propName) setResolvedStudentName(propName);
    if (propEmail) setResolvedStudentEmail(propEmail);
    if (!open || (propName && propEmail)) return;

    const user = getAuth().currentUser;
    if (!user) return;
    let cancelled = false;

    const fallbackName = user.displayName?.trim() || user.email?.split("@")[0] || "";
    const fallbackEmail = user.email?.trim() || "";
    if (!propName && fallbackName) setResolvedStudentName((prev) => prev || fallbackName);
    if (!propEmail && fallbackEmail) setResolvedStudentEmail((prev) => prev || fallbackEmail);

    if (!user.uid) return;
    (async () => {
      try {
        const res = await authFetch(`/api/student-profile?userId=${encodeURIComponent(user.uid)}`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const profileName = String(data?.fullName ?? "").trim();
        const profileEmail = String(data?.email ?? "").trim();
        if (!cancelled) {
          if (!propName && profileName) setResolvedStudentName(profileName);
          if (!propEmail && profileEmail) setResolvedStudentEmail(profileEmail);
        }
      } catch {
        // Keep auth fallback values
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, studentName, studentEmail]);

  const trendChartConfig = useMemo(
    () => ({
      percentage: {
        label: t("score_percentage") || "Score %",
        color: "hsl(221 83% 53%)",
      },
    }),
    [t]
  );

  const subjectChartConfig = useMemo(
    () => ({
      average: {
        label: t("performance_average") || "Average",
        color: "hsl(221 83% 53%)",
      },
      best: {
        label: t("best_score") || "Best",
        color: "hsl(142 71% 45%)",
      },
    }),
    [t]
  );
  const dialogScrollRef = useRef<HTMLDivElement | null>(null);

  const scrollReportToTop = () => {
    dialogScrollRef.current?.scrollTo({ top: 0, left: 0, behavior: "auto" });
  };

  const normalizedEntries = useMemo(
    () =>
      [...entries]
        .map(normalizeScoreEntry)
        .filter((entry) => doesAttemptMatchClass(entry, activeClassLevel))
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [entries, activeClassLevel]
  );

  const summary = useMemo(() => buildScoreSummary(normalizedEntries), [normalizedEntries]);
  const subjectBreakdown = useMemo(() => buildSubjectBreakdown(normalizedEntries), [normalizedEntries]);
  const selectedEntry =
    normalizedEntries.find((item) => item.id === selectedId) || normalizedEntries[0] || null;
  const selectedQuestionPaper = selectedEntry?.insights?.questionPaper || null;
  const selectedClassLevel =
    extractClassLevel(selectedEntry) ??
    selectedEntry?.classLevel ??
    selectedEntry?.insights?.classLevel ??
    selectedEntry?.insights?.questionPaper?.classLevel ??
    summary.latestClassLevel ??
    null;
  const visibleQuestionPaper = useMemo(() => {
    if (!selectedEntry) return null;

    const normalizedQuestions = Array.isArray(selectedQuestionPaper?.questions)
      ? selectedQuestionPaper.questions
          .map((item: any, index: number) => normalizeQuestionPaperItem(item, index))
          .filter(Boolean)
      : [];

    const fallbackQuestions = Array.isArray((selectedEntry as any)?.questionReview)
      ? (selectedEntry as any).questionReview
          .map((item: any, index: number) => normalizeQuestionPaperItem(item, index))
          .filter(Boolean)
      : [];

    const questions = [
      ...(normalizedQuestions.length > 0 ? normalizedQuestions : fallbackQuestions),
    ].sort((a, b) => Number(a?.questionNumber || 0) - Number(b?.questionNumber || 0));

    if (!selectedQuestionPaper && questions.length === 0) {
      return null;
    }

    return {
      title: selectedQuestionPaper?.title || t("question_paper_title"),
      subject: selectedQuestionPaper?.subject || selectedEntry.subject,
      classLevel: selectedQuestionPaper?.classLevel ?? selectedClassLevel ?? null,
      difficulty: selectedQuestionPaper?.difficulty || selectedEntry.difficulty || undefined,
      language: selectedQuestionPaper?.language || selectedEntry.language || undefined,
      questions,
    };
  }, [selectedEntry, selectedQuestionPaper, selectedClassLevel, t]);

  const isEarlyAttempt = Boolean(
    selectedEntry?.insights?.isEndedEarly ||
    (selectedEntry?.insights?.attemptedQuestions &&
      selectedEntry.insights.attemptedQuestions < selectedEntry.totalQuestions) ||
    (visibleQuestionPaper?.questions &&
      visibleQuestionPaper.questions.length > 0 &&
      visibleQuestionPaper.questions.length < (selectedEntry?.totalQuestions || 0))
  );

  const attemptedCount =
    selectedEntry?.insights?.attemptedQuestions ||
    (visibleQuestionPaper?.questions &&
    visibleQuestionPaper.questions.length > 0 &&
    visibleQuestionPaper.questions.length < (selectedEntry?.totalQuestions || 0)
      ? visibleQuestionPaper.questions.length
      : selectedEntry?.totalQuestions || 1);

  const displayAccuracy = isEarlyAttempt
    ? selectedEntry?.insights?.attemptedAccuracy ??
      (attemptedCount > 0
        ? Math.round(((selectedEntry?.correctAnswers || 0) / attemptedCount) * 100)
        : Math.round(selectedEntry?.percentage || 0))
    : Math.round(selectedEntry?.percentage || 0);

  const selectedSubjectKey =
    selectedQuestionPaper?.subject || selectedEntry?.subject || "quiz";
  const selectedSubjectLabel = selectedEntry ? subjectLabel(selectedSubjectKey, t) : t("quiz");

  const isHindiTest = useMemo(() => {
    const raw = (
      selectedQuestionPaper?.language ||
      selectedEntry?.language ||
      ""
    ).toLowerCase().trim();
    if (raw.startsWith("hi") || raw === "hindi") return true;

    const questions =
      visibleQuestionPaper?.questions ||
      selectedQuestionPaper?.questions ||
      (selectedEntry as any)?.questionReview ||
      [];
    return (
      Array.isArray(questions) &&
      questions.some(
        (q: any) =>
          /[\u0900-\u097F]/.test(q?.question || "") ||
          /[\u0900-\u097F]/.test(q?.questionText || "") ||
          (Array.isArray(q?.options) && q.options.some((opt: string) => /[\u0900-\u097F]/.test(opt || "")))
      )
    );
  }, [selectedQuestionPaper, selectedEntry, visibleQuestionPaper]);

  const testLanguageDisplay = isHindiTest
    ? isHindi ? "हिंदी" : "Hindi"
    : isHindi ? "English" : "English";

  const selectedMode =
    selectedEntry?.mode ||
    (selectedEntry as any)?.insights?.mode ||
    (selectedEntry as any)?.insights?.questionPaper?.mode;
  const modeLabel = getModeLabel(selectedMode, selectedSubjectKey, t);

  const resolvedDifficulty = useMemo(() => {
    const raw =
      selectedEntry?.difficulty ||
      (selectedEntry as any)?.insights?.difficulty ||
      selectedQuestionPaper?.difficulty ||
      (selectedEntry as any)?.insights?.questionPaper?.difficulty ||
      "medium";
    const clean = String(raw).toLowerCase().trim();
    if (clean === "easy" || clean.includes("easy")) {
      return {
        label: t("difficulty_easy", { defaultValue: "Easy" }),
        color:
          "border-emerald-300 bg-emerald-50/80 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
      };
    }
    if (clean === "hard" || clean.includes("hard")) {
      return {
        label: t("difficulty_hard", { defaultValue: "Hard" }),
        color:
          "border-rose-300 bg-rose-50/80 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300",
      };
    }
    return {
      label: t("difficulty_medium", { defaultValue: "Medium" }),
      color:
        "border-blue-300 bg-blue-50/80 text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
    };
  }, [selectedEntry, selectedQuestionPaper, t]);

  const formattedDateTime = useMemo(() => {
    return formatAttemptDateTime(
      selectedEntry?.timestamp || selectedEntry?.date,
      i18n.language
    );
  }, [selectedEntry, i18n.language]);
  const selectAttemptForSubject = (subjectName: string) => {
    const normalizedTarget = subjectName.toLowerCase().replace(/\s+/g, "_");
    const match = [...normalizedEntries]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .find((entry) => {
        const entrySubject = entry.subject.toLowerCase().replace(/\s+/g, "_");
        const paperSubject = entry.insights?.questionPaper?.subject
          ? entry.insights.questionPaper.subject.toLowerCase().replace(/\s+/g, "_")
          : "";
        return entrySubject === normalizedTarget || paperSubject === normalizedTarget;
      });

    if (match) {
      setSelectedId(match.id);
      setShowQuestionPaper(true);
      requestAnimationFrame(() => {
        scrollReportToTop();
      });
    }
  };

  const selectedInsights = useMemo(() => {
    if (!selectedEntry) return null;
    const saved = selectedEntry.insights;
    if (saved) return saved;

    const fallback = buildLearningInsights(selectedEntry, normalizedEntries);
    return {
      recommendations: fallback.recommendations,
      weaknesses: fallback.weaknesses,
      subjectBreakdown,
    } satisfies ScoreInsightSnapshot;
  }, [normalizedEntries, selectedEntry, subjectBreakdown]);

  useEffect(() => {
    if (open && normalizedEntries.length > 0 && !selectedId) {
      setSelectedId(normalizedEntries[0].id);
    }
  }, [open, normalizedEntries, selectedId]);

  useEffect(() => {
    if (selectedQuestionPaper) {
      setShowQuestionPaper(true);
    }
  }, [selectedQuestionPaper]);

  useEffect(() => {
    if (!open) return;
    scrollReportToTop();
  }, [open, selectedId]);

  const trendData = useMemo(
    () =>
      [...normalizedEntries]
        .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
        .map((entry, index) => ({
          attempt: index + 1,
          label: `#${index + 1}`,
          percentage: entry.percentage,
        })),
    [normalizedEntries]
  );

  const subjectData = useMemo(
    () =>
      subjectBreakdown.map((item) => ({
        subject: subjectLabel(item.subject, t),
        average: item.averagePercentage,
        best: item.bestPercentage,
      })),
    [subjectBreakdown, t]
  );
  const hasTrendData = trendData.length > 0;
  const hasSubjectData = subjectData.length > 0;

  const exportPdf = async () => {
    if (!selectedEntry || !selectedInsights) return;

    await generateHistoryReportPdf({
      entry: selectedEntry,
      history: normalizedEntries,
      insights: selectedInsights,
      subjectBreakdown,
      labels: {
        appName: "MCQGyaan AI",
        title: t("full_report"),
        subject: t("subject"),
        class: t("class"),
        score: t("total_score"),
        accuracy: t("accuracy"),
        attempts: t("attempts"),
        improvement: t("improvement"),
        strongestSubject: t("strongest_subject"),
        weakestSubject: t("weakest_subject"),
        recommendations: t("ai_insight"),
        weaknesses: t("weaknesses"),
        subjectBreakdown: t("subject_breakdown"),
        recentAttempts: t("recent_attempts"),
        generatedOn: t("generated_on"),
      },
    });
  };

  const exportQuestionPaperPdf = async () => {
    if (!selectedEntry || !visibleQuestionPaper || visibleQuestionPaper.questions.length === 0) return;

    const questions: PdfQuestion[] = visibleQuestionPaper.questions.map((item: PdfQuestion) => ({
      question: item.question,
      options: item.options,
      correctAnswer: item.correctAnswer,
      explanation: item.explanation,
      userAnswer: item.userAnswer,
      isCorrect: item.isCorrect,
    }));

    await generateQuizPdf({
      title: visibleQuestionPaper.title || t("question_paper_title"),
      subject: getSubjectLabel(visibleQuestionPaper.subject || selectedEntry.subject, t),
      classLevel: (visibleQuestionPaper.classLevel ?? selectedClassLevel) || "General",
      difficulty: visibleQuestionPaper.difficulty || selectedEntry.difficulty || "Easy",
      language: visibleQuestionPaper.language || selectedEntry.language || "en",
      studentName: resolvedStudentName || undefined,
      studentEmail: resolvedStudentEmail || undefined,
      questions,
      fileName: `${(visibleQuestionPaper.title || selectedEntry.subject || t("question_paper_title"))
        .replace(/[\\/:*?"<>|]+/g, "-")
        .toLowerCase()}-question-paper.pdf`,
      labels: {
        appName: "MCQGyaan AI",
        questionPaper: t("question_paper_title"),
        answerSheet: t("answer_sheet_title", { defaultValue: "Answer Sheet" }),
        subject: t("subject"),
        class: t("class"),
        difficulty: t("difficulty_label", { defaultValue: "Difficulty" }),
        totalQuestions: t("total_questions"),
        shareCode: t("share_code"),
        questions: t("questions"),
        question: t("question"),
        options: t("options"),
        correctAnswer: t("correct_answer"),
        explanation: t("explanation", { defaultValue: "Explanation" }),
        yourAnswer: t("your_answer", { defaultValue: "Your Answer" }),
        notAnswered: t("not_answered"),
        page: t("page"),
        of: t("of"),
        generatedBy: t("generated_by"),
        company: "MCQGyaan AI",
        website: "mcqgyaan.ai",
        correct: t("correct"),
        incorrect: t("incorrect"),
        score: t("score", { defaultValue: "Score" }),
        percentage: t("percentage"),
      },
      mode: "answers",
      scoreSummary: {
        score: selectedEntry.score,
        maxScore: selectedEntry.maxScore,
        percentage: Math.round(selectedEntry.percentage),
        correctAnswers: selectedEntry.correctAnswers,
      },
    });
  };

  const currentAdvice = selectedEntry
    ? subjectAdvice[selectedSubjectKey.toLowerCase().replace(/\s+/g, "_")]?.[
        i18n.language.startsWith("hi") ? "hi" : "en"
      ] || t("analysis_hint_desc")
    : t("analysis_hint_desc");

  const [speakingLang, setSpeakingLang] = useState<"hi" | "en" | null>(null);

  const insightTranslationMap: Record<string, { en: string; hi: string }> = {
    "Keep the same revision rhythm and try harder mixed-topic tests.": {
      en: "Keep the same revision rhythm and try harder mixed-topic tests.",
      hi: "उसी revision rhythm को बनाए रखें और अब मिश्रित विषयों वाले कठिन टेस्ट पर ध्यान दें।",
    },
    "Revise the weak chapter once, then retake a fresh test after practice.": {
      en: "Revise the weak chapter once, then retake a fresh test after practice.",
      hi: "कमज़ोर चैप्टर को दोहराएँ, फिर अभ्यास के बाद ताज़ा टेस्ट दें।",
    },
    "Focus on basics first: read the concept, solve 5 examples, then retry.": {
      en: "Focus on basics first: read the concept, solve 5 examples, then retry.",
      hi: "पहले मूल बातों पर ध्यान दें: अवधारणा पढ़ें, 5 उदाहरण हल करें, फिर दोबारा प्रयास करें।",
    },
    "Nice jump in performance. You are learning faster now.": {
      en: "Nice jump in performance. You are learning faster now.",
      hi: "प्रदर्शन में अच्छी छलांग। आप अब जल्दी सीख रहे हैं।",
    },
    "Your latest attempt dropped compared to the previous one. Revisit the last weak topic.": {
      en: "Your latest attempt dropped compared to the previous one. Revisit the last weak topic.",
      hi: "पिछला प्रयास पिछले प्रयास की तुलना में गिरा है। अंतिम कमजोर विषय को फिर से देखें।",
    },
    "Add a few more attempts to unlock stronger trend analysis.": {
      en: "Add a few more attempts to unlock stronger trend analysis.",
      hi: "मजबूत ट्रेंड विश्लेषण के लिए कुछ और प्रयास जोड़ें।",
    },
    "This subject is currently your weakest area:": {
      en: "This subject is currently your weakest area:",
      hi: "यह विषय वर्तमान में आपकी सबसे कमजोर क्षेत्र है:",
    },
    "Concept clarity is low right now. Start with theory notes before speed practice.": {
      en: "Concept clarity is low right now. Start with theory notes before speed practice.",
      hi: "अभी अवधारणा स्पष्टता कम है। गति अभ्यास करने से पहले सिद्धांत नोट्स से शुरू करें।",
    },
    "Accuracy needs work. Slow down and verify each answer before submitting.": {
      en: "Accuracy needs work. Slow down and verify each answer before submitting.",
      hi: "शुद्धता पर काम करने की आवश्यकता है। सबमिट करने से पहले प्रत्येक उत्तर को धीमे से जांचें।",
    },
    "No major weakness detected from this result. Keep building consistency.": {
      en: "No major weakness detected from this result. Keep building consistency.",
      hi: "इस परिणाम से कोई बड़ी कमजोरी नहीं मिली है। लगातार अभ्यास जारी रखें।",
    },
  };


  const trendTranslationMap: Array<{
    prefix: string;
    hi: string;
  }> = [
    { prefix: "Strong upward trend", hi: "मजबूत ऊपर की दिशा का ट्रेंड" },
    { prefix: "Steady improvement", hi: "धीरे-धीरे सुधरता प्रदर्शन" },
    { prefix: "Stable performance", hi: "स्थिर प्रदर्शन" },
    { prefix: "Needs attention", hi: "ध्यान देने की आवश्यकता" },
    { prefix: "No history yet", hi: "अभी तक कोई इतिहास नहीं" },
  ];

  const translateTrendLabel = (label: string) => {
    if (!isHindi) return label;

    for (const item of trendTranslationMap) {
      if (label.startsWith(item.prefix)) {
        return `${item.hi}${label.slice(item.prefix.length)}`.trim();
      }
    }

    return label;
  };

  const getInsightTextForLang = (text: string, lang: "hi" | "en") => {
    for (const [key, translation] of Object.entries(insightTranslationMap)) {
      if (text.startsWith(key)) {
        const tail = text.slice(key.length).trim();
        const translatedBase = translation[lang];
        let translatedTail = tail;
        if (key === "This subject is currently your weakest area:" && tail) {
          const rawSubject = tail.replace(/[.?!]$/, "").trim();
          const normSubject = rawSubject.toLowerCase().replace(/[^a-z0-9]+/g, "_");
          if (lang === "hi") {
            const subjectHiMap: Record<string, string> = {
              physics: "भौतिक विज्ञान",
              chemistry: "रसायन विज्ञान",
              biology: "जीव विज्ञान",
              math: "गणित",
              mathematics: "गणित",
              science: "विज्ञान",
              english: "अंग्रेज़ी",
              hindi: "हिंदी",
              french: "फ़्रेंच",
              german: "जर्मन",
              spanish: "स्पैनिश",
              marathi: "मराठी",
              kannada: "कन्नड़",
            };
            const mapped =
              subjectHiMap[normSubject] ||
              t(`subjects.${normSubject}`, { lng: "hi", defaultValue: rawSubject });
            translatedTail = mapped + (tail.endsWith(".") ? "।" : "");
          } else {
            translatedTail = rawSubject + (tail.endsWith(".") ? "." : "");
          }
        }
        return `${translatedBase}${translatedTail ? ` ${translatedTail}` : ""}`;
      }
    }
    return text;
  };

  const translateInsightText = (text: string) => {
    return getInsightTextForLang(text, isHindi ? "hi" : "en");
  };

  const stopSpeech = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingLang(null);
  };

  const speakAiFeedback = (lang: "hi" | "en") => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      alert(t("speech_not_supported"));
      return;
    }

    if (speakingLang === lang) {
      stopSpeech();
      return;
    }

    window.speechSynthesis.cancel();

    const isHi = lang === "hi";
    const headerTitle = isHi ? "एआई प्रतिक्रिया" : "AI Feedback";
    const weaknessTitle = isHi ? "कमजोरियाँ" : "Weaknesses";

    const recommendationsText = (selectedInsights?.recommendations || [])
      .map((item) => getInsightTextForLang(item, lang))
      .join(". ");
    const weaknessesText = (selectedInsights?.weaknesses || [])
      .map((item) => getInsightTextForLang(item, lang))
      .join(". ");

    const speechText = [
      headerTitle,
      recommendationsText,
      weaknessesText ? `${weaknessTitle}: ${weaknessesText}` : "",
    ]
      .filter(Boolean)
      .join(". ");

    const utterance = new SpeechSynthesisUtterance(speechText);
    utterance.lang = isHi ? "hi-IN" : "en-US";
    utterance.rate = isHi ? 0.90 : 0.95;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const prefix = isHi ? "hi" : "en";
    const matchingVoice = voices.find((voice) =>
      voice.lang.toLowerCase().replace(/_/g, "-").startsWith(prefix)
    );

    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    utterance.onstart = () => setSpeakingLang(lang);
    utterance.onend = () => setSpeakingLang(null);
    utterance.onerror = () => setSpeakingLang(null);

    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    if (!open && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeakingLang(null);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        ref={dialogScrollRef}
        className="score-history-scrollbar fixed inset-0 !left-0 !top-0 h-[100dvh] w-[100vw] max-w-none !translate-x-0 !translate-y-0 overflow-y-auto overflow-x-hidden rounded-none border-0 p-0"
      >
        <div className="min-h-[100dvh] bg-background dark:bg-background">
          <div className="mx-auto flex min-h-[100dvh] w-full max-w-[1720px] flex-col gap-3 px-3 py-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-4 sm:py-3.5 sm:pb-[calc(1rem+env(safe-area-inset-bottom))] lg:px-5 lg:py-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-3 shadow-[0_10px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl transition-colors dark:border-slate-800 dark:bg-slate-950/85 sm:px-5 lg:py-3.5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <Button variant="outline" size="sm" className="w-full rounded-full px-3.5 h-9 sm:w-auto" onClick={() => onOpenChange(false)}>
                  <ArrowLeft className="mr-1.5 h-4 w-4" />
                  {t("back")}
                </Button>
                <DialogHeader className="text-left space-y-0.5">
                  <DialogTitle className="text-xl font-bold tracking-tight text-slate-950 dark:text-slate-50 sm:text-2xl">
                    {t("score_history")}
                  </DialogTitle>
                  <DialogDescription className="max-w-2xl text-xs leading-5 text-slate-600 dark:text-slate-300 sm:text-sm">
                    {t("score_history_desc")}
                  </DialogDescription>
                </DialogHeader>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeClassLevel ? (
                  <Badge variant="default" className="w-fit rounded-full px-2.5 py-0.5 text-xs bg-blue-600 text-white font-semibold">
                    {t("class")} {activeClassLevel}
                  </Badge>
                ) : null}
                <Badge variant="secondary" className="w-fit rounded-full px-2.5 py-0.5 text-xs dark:bg-slate-800 dark:text-slate-100">
                  {translateTrendLabel(summary.trendLabel)}
                </Badge>
                <Badge variant="outline" className="w-fit rounded-full px-2.5 py-0.5 text-xs dark:border-slate-700 dark:text-slate-100">
                  {summary.attempts} {t("attempts")}
                </Badge>
                <Button variant="outline" size="sm" className="rounded-full px-3.5 h-8 text-xs font-semibold" onClick={exportPdf}>
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  {t("download_pdf")}
                </Button>
              </div>
            </div>
          </div>

          <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)]">
            <aside className="flex min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white/75 shadow-[0_10px_30px_rgba(15,23,42,0.05)] transition-colors dark:border-slate-800 dark:bg-slate-950/50 lg:sticky lg:top-3 lg:max-h-[calc(100dvh-1rem)] lg:self-start lg:overflow-y-auto">
              <div className="grid grid-cols-2 gap-2.5 p-3 sm:p-3.5 lg:grid-cols-1">
                <Card className="flex min-h-[76px] flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 sm:min-h-[82px] sm:p-3.5">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground dark:text-slate-400">
                    {t("average_score")}
                  </p>
                  <p className="text-xl font-bold leading-none text-primary sm:text-2xl">{summary.averagePercentage}%</p>
                </Card>
                <Card className="flex min-h-[76px] flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 sm:min-h-[82px] sm:p-3.5">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground dark:text-slate-400">
                    {t("best_score")}
                  </p>
                  <p className="text-xl font-bold leading-none text-emerald-600 sm:text-2xl">{summary.bestPercentage}%</p>
                </Card>
                <Card className="flex min-h-[76px] flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 sm:min-h-[82px] sm:p-3.5">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground dark:text-slate-400">
                    {t("improvement")}
                  </p>
                  <p className="text-xl font-bold leading-none text-amber-600 sm:text-2xl">
                    {summary.improvement > 0 ? "+" : ""}
                    {Math.round(summary.improvement)}%
                  </p>
                </Card>
                <Card className="flex min-h-[76px] flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 sm:min-h-[82px] sm:p-3.5">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground dark:text-slate-400">
                    {t("weakest_subject")}
                  </p>
                  <p className="break-words text-sm font-bold capitalize leading-5 text-slate-950 dark:text-slate-50 sm:text-base sm:leading-5">
                    {subjectLabel(summary.weakestSubject, t)}
                  </p>
                </Card>
              </div>

              <ScrollArea className="min-h-0 flex-1 px-4 pb-4 sm:px-5 sm:pb-5 lg:hidden">
                <div className="space-y-3 pr-1" />
              </ScrollArea>
            </aside>

            <main className="min-h-0 w-full overflow-x-hidden overflow-y-visible rounded-2xl border border-slate-200/80 bg-card/95 shadow-[0_10px_30px_rgba(15,23,42,0.04)] transition-colors dark:border-slate-800 dark:bg-card/95">
              {selectedEntry && selectedInsights ? (
                <div className="min-h-0">
                  <div className="mx-auto flex w-full max-w-[520px] flex-col space-y-4 px-3 pb-6 pt-4 sm:max-w-7xl sm:space-y-4 sm:px-5 sm:py-5 lg:p-5 xl:p-6">
                    <Card className="rounded-2xl border border-slate-200/70 bg-gradient-to-br from-primary/12 via-white to-accent/10 p-4 shadow-[0_14px_35px_rgba(15,23,42,0.07)] transition-colors dark:border-slate-800 dark:from-sky-950/70 dark:via-slate-950 dark:to-slate-900 sm:p-5">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="max-w-2xl">
                          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary/70 dark:text-sky-300/80">
                            {t("full_report")}
                          </p>
                          <h3 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50 sm:text-3xl capitalize">
                            {subjectLabel(selectedSubjectKey, t)}
                          </h3>
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground dark:text-slate-300 sm:text-sm">
                            <CalendarClock className="h-4 w-4 text-primary/70 shrink-0" />
                            <span className="font-medium">{formattedDateTime}</span>
                          </div>
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 sm:gap-2">
                            {/* Class Badge */}
                            {(selectedClassLevel ?? activeClassLevel) ? (
                              <Badge
                                variant="secondary"
                                className="rounded-full bg-amber-500/15 border border-amber-300/80 text-amber-900 font-bold px-3 py-1 text-xs sm:text-sm dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200"
                              >
                                {t("class")} {selectedClassLevel ?? activeClassLevel}
                              </Badge>
                            ) : null}

                            {/* Difficulty / Level Badge (Easy, Medium, Hard) */}
                            <Badge
                              variant="outline"
                              className={`rounded-full font-semibold px-3 py-1 text-xs sm:text-sm capitalize ${resolvedDifficulty.color}`}
                            >
                              {resolvedDifficulty.label}
                            </Badge>

                            {/* Language Badge */}
                            <Badge
                              variant="outline"
                              className="rounded-full border-indigo-300 bg-indigo-50/70 text-indigo-800 font-semibold px-3 py-1 text-xs sm:text-sm dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300"
                            >
                              {testLanguageDisplay}
                            </Badge>

                            {/* Early attempt / Incomplete status */}
                            {isEarlyAttempt && (
                              <Badge
                                variant="outline"
                                className="rounded-full border-amber-400 bg-amber-100/80 px-3 py-1 text-xs sm:text-sm font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                              >
                                {t("status_incomplete")} ({attemptedCount}/{selectedEntry.totalQuestions})
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4 xl:mt-6 xl:gap-4">
                        <Card className="flex min-h-[76px] flex-col justify-between rounded-3xl border border-slate-200/60 bg-white/90 p-2.5 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 sm:min-h-[112px] sm:p-4">
                          <div className="flex items-start gap-2 sm:items-center">
                            <p className="text-xs leading-5 text-muted-foreground dark:text-slate-400 sm:text-sm">
                              {t("latest_score")}
                            </p>
                          </div>
                          <p className="break-words text-xl font-black leading-none text-primary sm:text-3xl">
                            {selectedEntry.score}/{selectedEntry.maxScore}
                          </p>
                        </Card>
                        <Card className="flex min-h-[76px] flex-col justify-between rounded-3xl border border-slate-200/60 bg-white/90 p-2.5 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 sm:min-h-[112px] sm:p-4">
                          <p className="text-xs leading-5 text-muted-foreground dark:text-slate-400 sm:text-sm">
                            {isEarlyAttempt ? t("accuracy_attempted") : t("accuracy")}
                          </p>
                          <p className="break-words text-xl font-black leading-none text-emerald-600 sm:text-3xl">
                            {displayAccuracy}%
                          </p>
                          {isEarlyAttempt && (
                            <p className="text-[11px] text-muted-foreground dark:text-slate-400">
                              {selectedEntry.correctAnswers}/{attemptedCount} {t("correct")}
                            </p>
                          )}
                        </Card>
                        <Card className="flex min-h-[76px] flex-col justify-between rounded-3xl border border-slate-200/60 bg-white/90 p-2.5 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 sm:min-h-[112px] sm:p-4">
                          <p className="text-xs leading-5 text-muted-foreground dark:text-slate-400 sm:text-sm">
                            {t("strongest_subject")}
                          </p>
                          <p className="break-words text-sm font-bold capitalize leading-5 text-slate-950 dark:text-slate-50 sm:text-lg sm:leading-6">
                            {subjectLabel(summary.strongestSubject, t)}
                          </p>
                        </Card>
                        <Card className="flex min-h-[76px] flex-col justify-between rounded-3xl border border-slate-200/60 bg-white/90 p-2.5 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 sm:min-h-[112px] sm:p-4">
                          <p className="text-xs leading-5 text-muted-foreground dark:text-slate-400 sm:text-sm">
                            {t("weakest_subject")}
                          </p>
                          <p className="break-words text-sm font-bold capitalize leading-5 text-slate-950 dark:text-slate-50 sm:text-lg sm:leading-6">
                            {subjectLabel(summary.weakestSubject, t)}
                          </p>
                        </Card>
                      </div>
                    </Card>

                    <Card className="overflow-hidden rounded-[1.75rem] border border-slate-200/70 bg-white/95 p-4 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 sm:p-5 xl:p-6">
                      <div className="flex flex-col gap-2 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
                        <div className="flex items-center justify-center gap-2 sm:justify-start">
                          <TrendingUp className="h-5 w-5 text-primary" />
                          <h4 className="text-lg font-bold text-slate-950 dark:text-slate-50">{t("performance_graph")}</h4>
                        </div>
                        <Badge variant="secondary" className="mx-auto w-fit rounded-full px-2.5 py-1 text-xs dark:bg-slate-800 dark:text-slate-100 sm:mx-0 sm:px-3 sm:text-sm">
                          {translateTrendLabel(summary.trendLabel)}
                        </Badge>
                      </div>
                      <p className="mt-2 text-center text-xs leading-5 text-muted-foreground dark:text-slate-300 sm:text-left sm:text-sm">
                        {t("analysis_graph_desc")}
                      </p>
                      {hasTrendData ? (
                        <ChartContainer config={trendChartConfig} className="mt-5 h-[260px] w-full max-w-full min-w-0 sm:h-[320px]">
                          <AreaChart data={trendData} margin={{ left: 6, right: 20, top: 16, bottom: 8 }}>
                            <defs>
                              <linearGradient id="historyTrendFill" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="hsl(221 83% 53%)" stopOpacity={0.35} />
                                <stop offset="95%" stopColor="hsl(221 83% 53%)" stopOpacity={0.02} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="4 4" vertical={false} strokeOpacity={0.35} />
                            <XAxis
                              dataKey="label"
                              tickLine={false}
                              axisLine={false}
                              tickMargin={8}
                              interval="preserveStartEnd"
                              padding={{ left: 0, right: 18 }}
                              tick={{ fontSize: 12, fill: "hsl(215 20% 45%)" }}
                            />
                            <YAxis
                              tickLine={false}
                              axisLine={false}
                              domain={[0, 100]}
                              tickMargin={6}
                              width={48}
                              ticks={[0, 25, 50, 75, 100]}
                              allowDecimals={false}
                              tick={{ fontSize: 12, fill: "hsl(215 20% 45%)" }}
                              tickFormatter={(value) => `${value}%`}
                            />
                            <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
                            <Area
                              type="monotone"
                              dataKey="percentage"
                              stroke="var(--color-percentage)"
                              strokeWidth={4}
                              fill="url(#historyTrendFill)"
                              dot={{ r: 4, fill: "#fff", strokeWidth: 2 }}
                            />
                          </AreaChart>
                        </ChartContainer>
                      ) : (
                        <div className="mt-5 flex h-[220px] w-full items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 text-sm text-muted-foreground dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300 sm:h-[320px]">
                          {t("score_history_empty_hint")}
                        </div>
                      )}
                    </Card>

                    <div className="grid gap-4 lg:gap-6 xl:grid-cols-[1.12fr_0.88fr]">
                      <Card className="overflow-hidden rounded-[1.75rem] border border-slate-200/70 bg-white/95 p-4 sm:p-5 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 xl:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                          <div className="flex items-center gap-2 shrink-0">
                            <Brain className="h-5 w-5 text-primary shrink-0" />
                            <h4 className="text-base sm:text-lg font-bold text-slate-950 dark:text-slate-50 whitespace-nowrap">{t("ai_feedback")}</h4>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <Button
                              variant={speakingLang === "hi" ? "default" : "outline"}
                              size="sm"
                              className="rounded-full px-2.5 py-1 text-xs sm:px-3 sm:py-1.5 sm:text-sm whitespace-nowrap shrink-0"
                              onClick={() => speakAiFeedback("hi")}
                            >
                              {speakingLang === "hi" ? (
                                <>
                                  <VolumeX className="mr-1 h-3.5 w-3.5 sm:mr-1.5 sm:h-4 sm:w-4" />
                                  {t("stop_hindi")}
                                </>
                              ) : (
                                <>
                                  <Volume2 className="mr-1 h-3.5 w-3.5 sm:mr-1.5 sm:h-4 sm:w-4" />
                                  {t("listen_hindi")}
                                </>
                              )}
                            </Button>
                            <Button
                              variant={speakingLang === "en" ? "default" : "outline"}
                              size="sm"
                              className="rounded-full px-2.5 py-1 text-xs sm:px-3 sm:py-1.5 sm:text-sm whitespace-nowrap shrink-0"
                              onClick={() => speakAiFeedback("en")}
                            >
                              {speakingLang === "en" ? (
                                <>
                                  <VolumeX className="mr-1 h-3.5 w-3.5 sm:mr-1.5 sm:h-4 sm:w-4" />
                                  {t("stop_english")}
                                </>
                              ) : (
                                <>
                                  <Volume2 className="mr-1 h-3.5 w-3.5 sm:mr-1.5 sm:h-4 sm:w-4" />
                                  {t("listen_english")}
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      {selectedInsights.recommendations.length === 0 && (
                        <p className="mt-2 text-sm text-muted-foreground dark:text-slate-300">
                          {t("analysis_hint_desc")}
                        </p>
                      )}
                      <div className="mt-4 space-y-3">
                        {selectedInsights.recommendations.map((item) => (
                          <div
                            key={item}
                            className="rounded-2xl border border-primary/10 bg-primary/5 p-4 text-sm leading-6 text-slate-900 dark:border-sky-900/50 dark:bg-sky-950/35 dark:text-slate-100"
                          >
                            {translateInsightText(item)}
                          </div>
                        ))}
                      </div>
                      </Card>

                      <Card className="rounded-[1.75rem] border border-slate-200/70 bg-white/95 p-5 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 xl:p-6">
                        <div className="flex items-center gap-2">
                          <Target className="h-5 w-5 text-rose-500" />
                          <h4 className="text-lg font-bold text-slate-950 dark:text-slate-50">{t("weaknesses")}</h4>
                        </div>
                        <div className="mt-4 space-y-3">
                          {selectedInsights.weaknesses.map((item) => (
                            <div
                              key={item}
                              className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-sm leading-6 text-slate-900 dark:border-rose-900/40 dark:bg-rose-950/20 dark:text-slate-100"
                            >
                              {translateInsightText(item)}
                            </div>
                          ))}
                        </div>
                      </Card>
                    </div>

                    <Card className="rounded-[1.75rem] border border-slate-200/70 bg-white/95 p-5 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70 xl:p-6">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2">
                          <BookOpen className="h-5 w-5 text-primary" />
                          <h4 className="text-lg font-bold text-slate-950 dark:text-slate-50">{t("subject_breakdown")}</h4>
                        </div>
                        <Badge variant="secondary" className="w-fit rounded-full px-3 py-1 dark:bg-slate-800 dark:text-slate-100">
                          {selectedSubjectLabel}
                        </Badge>
                      </div>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                        {subjectBreakdown.map((item) => {
                          const normalizedSubject = item.subject.toLowerCase().replace(/\s+/g, "_");
                          const advice =
                            subjectAdvice[normalizedSubject]?.[i18n.language.startsWith("hi") ? "hi" : "en"] ||
                            currentAdvice;

                          const subjectAttempts = normalizedEntries.filter((entry) => {
                            const entrySubject = (entry.subject || "").toLowerCase().replace(/\s+/g, "_");
                            const paperSubject = entry.insights?.questionPaper?.subject
                              ? entry.insights.questionPaper.subject.toLowerCase().replace(/\s+/g, "_")
                              : "";
                            return entrySubject === normalizedSubject || paperSubject === normalizedSubject;
                          });

                          const chronologicalSubjectAttempts = [...subjectAttempts]
                            .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
                            .map((attempt, index) => ({
                              attemptNumber: index + 1,
                              attempt,
                            }));

                          // Take the latest 10 attempts chronologically for UI display
                          const latest10SubjectAttempts = chronologicalSubjectAttempts.slice(-10);

                          // Sort newest first
                          const displayAttempts = [...latest10SubjectAttempts].reverse();

                          const isExpanded = Boolean(expandedSubjects[normalizedSubject]);
                          const visibleAttempts = isExpanded
                            ? displayAttempts
                            : displayAttempts.slice(0, 4);
                          const hasMoreAttempts = displayAttempts.length > 4;
                          const hiddenCount = displayAttempts.length - 4;

                          const isActiveSubject =
                            selectedSubjectKey.toLowerCase().replace(/\s+/g, "_") === normalizedSubject;

                          return (
                            <div
                              key={item.subject}
                              className={`rounded-3xl border bg-slate-50/80 p-4 text-left transition-all dark:border-slate-800 dark:bg-slate-950/50 ${
                                isActiveSubject
                                  ? "border-primary/40 bg-primary/5 shadow-md dark:border-sky-500/40 dark:bg-sky-950/35"
                                  : "hover:border-primary/20 dark:hover:border-slate-700"
                              }`}
                            >
                              <div
                                className="cursor-pointer"
                                onClick={() => selectAttemptForSubject(item.subject)}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-semibold capitalize text-slate-950 dark:text-slate-50">
                                    {subjectLabel(item.subject, t)}
                                  </p>
                                  <Badge variant="secondary" className="rounded-full dark:bg-slate-800 dark:text-slate-100">
                                    {item.averagePercentage}%
                                  </Badge>
                                </div>
                                <p className="mt-2 text-sm leading-6 text-muted-foreground dark:text-slate-300">{advice}</p>
                                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className="h-full rounded-full bg-primary transition-all duration-500"
                                    style={{ width: `${Math.min(100, item.averagePercentage)}%` }}
                                  />
                                </div>
                                <div className="mt-3 flex flex-col gap-1 text-xs text-muted-foreground dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
                                  <span>
                                    {t("attempts")}: {item.attempts}
                                  </span>
                                  <span>
                                    {t("best_score")}: {item.bestPercentage}%
                                  </span>
                                </div>
                              </div>

                              {/* Clickable Attempts List */}
                              {displayAttempts.length > 0 ? (
                                <div className="mt-4 pt-3.5 border-t border-slate-200/80 dark:border-slate-800">
                                  <div className="flex items-center justify-between mb-2">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                      Select Attempt:
                                    </p>
                                    {hasMoreAttempts ? (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setExpandedSubjects((prev) => ({
                                            ...prev,
                                            [normalizedSubject]: !prev[normalizedSubject],
                                          }));
                                        }}
                                        className="h-6 px-2 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-lg"
                                      >
                                        {isExpanded ? (
                                          <>
                                            Show Less
                                            <ChevronUp className="ml-1 h-3.5 w-3.5" />
                                          </>
                                        ) : (
                                          <>
                                            Show More Attempts (+{hiddenCount})
                                            <ChevronDown className="ml-1 h-3.5 w-3.5" />
                                          </>
                                        )}
                                      </Button>
                                    ) : null}
                                  </div>

                                  <div className="flex flex-wrap gap-1.5 sm:gap-2">
                                    {visibleAttempts.map(({ attemptNumber, attempt }, index) => {
                                      const isSelected = selectedId === attempt.id;
                                      const isLatestAttempt = attempt.id === displayAttempts[0]?.attempt.id;
                                      return (
                                        <Button
                                          key={attempt.id}
                                          type="button"
                                          size="sm"
                                          variant={isSelected ? "default" : "outline"}
                                          onClick={() => {
                                            setSelectedId(attempt.id);
                                            setShowQuestionPaper(true);
                                            requestAnimationFrame(() => {
                                              scrollReportToTop();
                                            });
                                          }}
                                          className={`h-8 rounded-xl px-2.5 text-xs font-bold transition-all ${
                                            isSelected
                                              ? "bg-blue-600 text-white shadow-md ring-2 ring-blue-500/40 hover:bg-blue-700 dark:bg-blue-600 dark:text-white"
                                              : "bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-800 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                                          }`}
                                          title={`${attempt.date || new Date(attempt.timestamp).toLocaleDateString()} - Score: ${attempt.score}/${attempt.maxScore} (${attempt.percentage}%)`}
                                        >
                                          {isLatestAttempt ? (
                                            <span
                                              className={`mr-1.5 inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                                                isSelected
                                                  ? "bg-white/25 text-white"
                                                  : "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                                              }`}
                                            >
                                              Latest
                                            </span>
                                          ) : null}
                                          Attempt {attemptNumber}
                                          <span
                                            className={`ml-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                                              isSelected
                                                ? "bg-white/20 text-white"
                                                : attempt.percentage >= 80
                                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                                : attempt.percentage >= 60
                                                ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                                                : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                                            }`}
                                          >
                                            {attempt.percentage}%
                                          </span>
                                        </Button>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </Card>

                    {visibleQuestionPaper ? (
                      <Card className="rounded-[1.75rem] border border-slate-200/70 bg-white/95 p-5 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900/70">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-2">
                            <FileText className="h-5 w-5 text-primary" />
                            <h4 className="text-lg font-bold text-slate-950 dark:text-slate-50">{t("question_paper_review")}</h4>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="outline"
                              className="rounded-full px-4 dark:border-slate-700 dark:text-slate-100"
                              onClick={() => setShowQuestionPaper((value) => !value)}
                            >
                              {showQuestionPaper ? t("hide_question_paper") : t("view_question_paper")}
                            </Button>
                            <Button
                              variant="outline"
                              className="rounded-full px-4 dark:border-slate-700 dark:text-slate-100"
                              onClick={exportQuestionPaperPdf}
                              disabled={visibleQuestionPaper.questions.length === 0}
                            >
                              <Download className="mr-2 h-4 w-4" />
                              {t("download_question_paper")}
                            </Button>
                          </div>
                        </div>

                        <p className="mt-2 text-sm text-muted-foreground dark:text-slate-300">
                          {visibleQuestionPaper.title}
                          {visibleQuestionPaper.classLevel ? ` - ${t("class")} ${visibleQuestionPaper.classLevel}` : ""}
                        </p>

                        {showQuestionPaper ? (
                          <div className="mt-5 space-y-4">
                            {visibleQuestionPaper.questions.map((item: any) => (
                              <div
                                key={`${item.questionNumber}-${item.question}`}
                                className="rounded-3xl border border-slate-200 bg-slate-50/80 p-4 transition-colors dark:border-slate-800 dark:bg-slate-950/50"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="text-sm font-semibold uppercase tracking-wide text-primary/70">
                                      {t("question")} {item.questionNumber}
                                    </p>
                                    <p className="mt-2 text-base font-semibold leading-6 text-slate-950 dark:text-slate-50">{item.question}</p>
                                  </div>
                                  <Badge
                                    variant={item.isCorrect ? "default" : "destructive"}
                                    className="rounded-full px-3 py-1 dark:text-slate-100"
                                  >
                                    {item.isCorrect ? t("correct") : t("incorrect")}
                                  </Badge>
                                </div>

                                {item.options.length > 0 ? (
                                  <div className="mt-4 grid gap-2">
                                    {item.options.map((option: string, index: number) => {
                                      const isCorrectOption =
                                        option.trim().toLowerCase() === item.correctAnswer.trim().toLowerCase();
                                      const isUserAnswer =
                                        option.trim().toLowerCase() === item.userAnswer.trim().toLowerCase();

                                      return (
                                        <div
                                          key={`${item.questionNumber}-${index}`}
                                          className={`rounded-2xl border px-3 py-2 text-sm ${
                                            isCorrectOption
                                              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                                              : isUserAnswer
                                                ? "border-primary/20 bg-primary/5 text-primary"
                                                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-100"
                                          }`}
                                        >
                                          <span className="font-medium">
                                            {String.fromCharCode(65 + index)}.
                                          </span>{" "}
                                          {option.replace(/^\s*[A-D]\.\s*/i, "")}
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : null}

                                <div className="mt-4 grid gap-3 md:grid-cols-2">
                                  <div className="rounded-2xl bg-white p-3 text-sm dark:bg-slate-950/50">
                                    <p className="text-muted-foreground dark:text-slate-400">{t("your_answer")}</p>
                                    <p className="mt-1 break-words font-semibold text-slate-950 dark:text-slate-50">
                                      {item.userAnswer || t("not_answered")}
                                    </p>
                                  </div>
                                  <div className="rounded-2xl bg-white p-3 text-sm dark:bg-slate-950/50">
                                    <p className="text-muted-foreground dark:text-slate-400">{t("correct_answer")}</p>
                                    <p className="mt-1 break-words font-semibold text-emerald-700">
                                      {item.correctAnswer}
                                    </p>
                                  </div>
                                </div>

                                {item.explanation ? (
                                  <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">
                                    <p className="text-muted-foreground dark:text-amber-200/80">{t("explanation")}</p>
                                    <p className="mt-1 leading-6">{item.explanation}</p>
                                  </div>
                                ) : null}
                              </div>
                            ))}

                            {isEarlyAttempt && selectedEntry.totalQuestions > attemptedCount && (
                              <div className="rounded-2xl border border-dashed border-amber-300/80 bg-amber-50/40 p-4 text-center dark:border-amber-800/60 dark:bg-amber-950/20">
                                <p className="text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-300">
                                  {t("questions_unattempted_card", {
                                    start: attemptedCount + 1,
                                    end: selectedEntry.totalQuestions,
                                    count: selectedEntry.totalQuestions - attemptedCount,
                                  })}
                                </p>
                              </div>
                            )}
                          </div>
                        ) : null}
                      </Card>
                    ) : null}

                    <Card className="rounded-[1.75rem] border border-slate-200/70 bg-gradient-to-br from-amber-50 via-white to-white p-5 shadow-sm transition-colors dark:border-slate-800 dark:from-amber-950/25 dark:via-slate-900 dark:to-slate-950 xl:p-6">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-amber-500" />
                        <h4 className="text-lg font-bold text-slate-950 dark:text-slate-50">{t("analysis_hint")}</h4>
                      </div>
                      <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground dark:text-slate-300">{currentAdvice}</p>
                    </Card>
                  </div>
                </div>
              ) : (
                <div className="flex h-full items-center justify-center p-8 text-center text-muted-foreground">
                  {t("no_scores")}
                </div>
              )}
            </main>
          </div>
        </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
