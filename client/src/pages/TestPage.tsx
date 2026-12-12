

import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import QuestionCard from "@/components/QuestionCard";
import FeedbackSection from "@/components/FeedbackSection";
import ProgressBar from "@/components/ProgressBar";
import TestSummary from "@/components/TestSummary";
import AnimatedExamBackdrop from "@/components/AnimatedExamBackdrop";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useTranslation } from "react-i18next";
import { getLocalizedText, getSubjectTestTitle } from "@/lib/quizText";
import { saveScoreHistoryAttempt, extractClassLevel } from "@/lib/scoreHistory";
import TestTimerBar from "@/components/TestTimerBar";
import { auth } from "@/pages/firebase";
import {
  getEncryptedStorageItem,
  setEncryptedStorageItem,
} from "@/lib/localCrypto";

const normalizeAnswer = (text?: string) =>
  text
    ?.normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const TEST_SESSION_STORAGE_KEY = "mcqgyaan_active_test_session";

type StoredTestPageSession = {
  locationKey?: string;
  config: any;
  sessionId: string | null;
  customQuestions: any[];
  currentQuestionIndex: number;
  currentQuestion: string;
  questionType: string;
  questionOptions: string[];
  questionNumber: number;
  showFeedback: boolean;
  feedbackData: any;
  totalScore: number;
  correctAnswers: number;
  questionReview: any[];
  showSummary: boolean;
  totalQuestions: number;
  durationMinutes?: number;
  endTime?: string | null;
  updatedAt: number;
};

const clearStoredTestPageSession = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TEST_SESSION_STORAGE_KEY);
};

export default function TestPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const routeConfig = location.state?.config;
  const TEST_RELOAD_KEY_STORAGE = "mcqgyaan_reloaded_test_nav_key";

  const [isBlockedReload] = useState(() => {
    if (typeof window === "undefined") return false;
    const reloadedKey = sessionStorage.getItem(TEST_RELOAD_KEY_STORAGE);
    if (reloadedKey && reloadedKey === location.key) {
      sessionStorage.removeItem(TEST_RELOAD_KEY_STORAGE);
      return true;
    }
    return false;
  });

  const [hydrating, setHydrating] = useState(true);

  useEffect(() => {
    clearStoredTestPageSession();

    if (isBlockedReload || !routeConfig) {
      navigate("/", { replace: true });
      return;
    }

    setHydrating(false);

    const markReloaded = () => {
      try {
        sessionStorage.setItem(TEST_RELOAD_KEY_STORAGE, location.key);
      } catch {
        // Ignore storage errors
      }
    };

    window.addEventListener("beforeunload", markReloaded);
    window.addEventListener("pagehide", markReloaded);
    return () => {
      window.removeEventListener("beforeunload", markReloaded);
      window.removeEventListener("pagehide", markReloaded);
    };
  }, [isBlockedReload, routeConfig, location.key, navigate]);

  if (hydrating || isBlockedReload || !routeConfig) {
    return (
      <div className="min-h-[calc(100vh-72px)] bg-background flex items-center justify-center px-4 py-8">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-10 w-10 sm:h-12 sm:w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-base sm:text-lg font-semibold text-primary">
            {t("redirecting")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <TestPageInner
      routeConfig={routeConfig}
      restoredSession={null}
    />
  );
}

function TestPageInner({
  routeConfig,
  restoredSession,
}: {
  routeConfig: any;
  restoredSession: StoredTestPageSession | null;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const config = restoredSession?.config || routeConfig;

  // Scroll to top when page loads
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const isCustomStudentTest = config.mode === "custom-student";
  const [sessionId, setSessionId] = useState<string | null>(restoredSession?.sessionId ?? null);
  const [customQuestions, setCustomQuestions] = useState<any[]>(
    restoredSession?.customQuestions ?? config.customQuestions ?? [],
  );
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(
    restoredSession?.currentQuestionIndex ?? 0,
  );
  const [currentQuestion, setCurrentQuestion] = useState(
    restoredSession?.currentQuestion ?? "",
  );
  const [questionType, setQuestionType] = useState(
    restoredSession?.questionType ?? "",
  );
  const [questionOptions, setQuestionOptions] = useState<string[]>(
    restoredSession?.questionOptions ?? [],
  );
  const [questionNumber, setQuestionNumber] = useState(
    restoredSession?.questionNumber ?? 0,
  );
  const [showFeedback, setShowFeedback] = useState(
    restoredSession?.showFeedback ?? false,
  );
  const [feedbackData, setFeedbackData] = useState<any>(
    restoredSession?.feedbackData ?? null,
  );
  const [totalScore, setTotalScore] = useState(
    restoredSession?.totalScore ?? 0,
  );
  const [correctAnswers, setCorrectAnswers] = useState(
    restoredSession?.correctAnswers ?? 0,
  );
  const [questionReview, setQuestionReview] = useState<any[]>(
    restoredSession?.questionReview ?? [],
  );
  const [showSummary, setShowSummary] = useState(
    restoredSession?.showSummary ?? false,
  );
  const [showEndTestConfirm, setShowEndTestConfirm] = useState(false);
  const [markedQuestions, setMarkedQuestions] = useState<number[]>([]);
  const [scoreEntryId] = useState(
    () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  );
  const [totalQuestions, setTotalQuestions] = useState(
    restoredSession?.totalQuestions ??
      (isCustomStudentTest ? (config.customQuestions?.length || 0) : (Number(config.testLength) || 10)),
  );
  const resolvedDurationMinutes =
    restoredSession?.durationMinutes ||
    Number(config.durationMinutes) ||
    Number(config.testLength) ||
    totalQuestions ||
    10;
  const [durationMinutes, setDurationMinutes] = useState<number>(resolvedDurationMinutes);
  const [endTime, setEndTime] = useState<string | null>(restoredSession?.endTime ?? null);
  const isLastQuestion = questionNumber >= totalQuestions;
  const { toast } = useToast();

  // Initialize countdown endTime as soon as questions are ready
  useEffect(() => {
    if (!config || showSummary || endTime) return;
    if (customQuestions.length > 0 || currentQuestion) {
      const mins = Number(config.durationMinutes) || totalQuestions || Number(config.testLength) || 10;
      setDurationMinutes(mins);
      setEndTime(new Date(Date.now() + mins * 60 * 1000).toISOString());
    }
  }, [config, showSummary, endTime, customQuestions.length, currentQuestion, totalQuestions]);

  // Persist active test session to localStorage so refresh restores the exact question
  useEffect(() => {
    if (!config) return;
    if (showSummary) {
      clearStoredTestPageSession();
      return;
    }
    if (!sessionId && customQuestions.length === 0 && !currentQuestion) return;

    const payload: StoredTestPageSession = {
      locationKey: location.key,
      config,
      sessionId,
      customQuestions,
      currentQuestionIndex,
      currentQuestion,
      questionType,
      questionOptions,
      questionNumber,
      showFeedback,
      feedbackData,
      totalScore,
      correctAnswers,
      questionReview,
      showSummary,
      totalQuestions,
      durationMinutes,
      endTime,
      updatedAt: Date.now(),
    };
    void setEncryptedStorageItem(TEST_SESSION_STORAGE_KEY, payload);
  }, [
    config,
    sessionId,
    customQuestions,
    currentQuestionIndex,
    currentQuestion,
    questionType,
    questionOptions,
    questionNumber,
    showFeedback,
    feedbackData,
    totalScore,
    correctAnswers,
    questionReview,
    showSummary,
    totalQuestions,
    durationMinutes,
    endTime,
  ]);

  useEffect(() => {
    const isActive =
      Boolean(config) &&
      !showSummary &&
      Boolean(sessionId || customQuestions.length > 0 || currentQuestion);
    if (!isActive) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    const handleUnload = () => {
      clearStoredTestPageSession();
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("unload", handleUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("unload", handleUnload);
    };
  }, [config, showSummary, sessionId, customQuestions.length, currentQuestion]);

  const normalizeQuestionType = (type?: string, options?: string[]) => {
    const normalized = (type || "").toString().trim().toLowerCase();

    const hasOptions = Array.isArray(options) && options.length >= 2;

    if (
      normalized === "mcq" ||
      normalized === "multiple_choice" ||
      normalized === "multiple-choice"
    ) {
      return hasOptions ? "mcq" : "open-ended";
    }

    if (hasOptions) {
      return "mcq";
    }

    return normalized || "open-ended";
  };

  // Start test session (skip if already restored from storage or custom student tests)
  useEffect(() => {
    if (restoredSession && (restoredSession.sessionId || restoredSession.customQuestions.length > 0)) {
      return;
    }

    if (isCustomStudentTest) {
      // For custom student tests, load first question from pre-generated questions
      if (customQuestions.length > 0) {
        const firstQuestion = customQuestions[0];
        setCurrentQuestion(firstQuestion.question);
        setQuestionType(normalizeQuestionType(firstQuestion.questionType, firstQuestion.options));
        setQuestionOptions(firstQuestion.options || []);
        setQuestionNumber(1);
        setTotalQuestions(customQuestions.length);
      }
      return;
    }

    // const startSession = async () => {
    //   try {
    //     const response = await apiRequest("POST", "/api/test/start", config);
    //     const data = await response.json();
    //     setSessionId(data.id);
    //   } catch (error) {
    //     toast({
    //       title: "Error",
    //       description: "Failed to start test. Please try again.",
    //       variant: "destructive",
    //     });
    //   }
    // };

    const startSession = async () => {
      try {
        const testLanguageSource = (
          (config.testLanguage as string) ||
          (config.medium as string) ||
          (config.selectedMedium as string) ||
          (config.language as string) ||
          ""
        )
          .toString()
          .toLowerCase();

        const normalizedTestLanguage = testLanguageSource.startsWith("hi")
          ? "hindi"
          : "english";

        const subjectLanguageSource = (
          (config.subjectLanguage as string) ||
          (config.subject as string) ||
          (config.language as string) ||
          ""
        )
          .toString()
          .toLowerCase();

        const normalizedSubjectLanguage =
          config.mode === "science" ? undefined : (subjectLanguageSource || undefined);

        const payload = {
          mode: config.mode,

          // ✅ selected test language
          language: normalizedTestLanguage,
          testLanguage: normalizedTestLanguage,
          subjectLanguage: normalizedSubjectLanguage,

          // ✅ subject fix
          scienceCategory:
            config.mode === "science"
              ? (config.scienceCategory ?? "physics")
              : undefined,

          // 🔥 MAIN FIX
          classLevel: config.class ?? config.classLevel,

          difficulty: config.difficulty ?? "easy",
          chapter: config.chapter,
          testType: config.testType ?? "mcq-only",
          testLength: config.testLength ?? 10,
          ...(config.questionSource
            ? { questionSource: config.questionSource }
            : {}),
          ...(config.curriculumSelection
            ? { curriculumSelection: config.curriculumSelection }
            : {}),
          ...(config.topic ? { topic: config.topic } : {}),
          ...(config.syllabus ? { syllabus: config.syllabus } : {}),
          ...(config.supplementarySyllabusNotes
            ? { supplementarySyllabusNotes: config.supplementarySyllabusNotes }
            : {}),
        };

        console.log("FINAL PAYLOAD:", payload); // 🔥 debug

        const response = await apiRequest("POST", "/api/test/start", payload);
        const data = await response.json();

        setSessionId(data.id);

        // 🚀 BATCH LOAD: If backend returned pre-generated questions upfront, load them immediately
        if (Array.isArray(data.questions) && data.questions.length > 0) {
          setCustomQuestions(data.questions);
          setTotalQuestions(data.questions.length);
          const first = data.questions[0];
          setCurrentQuestion(first.question);
          setQuestionType(normalizeQuestionType(first.questionType, first.options));
          setQuestionOptions(first.options || []);
          setQuestionNumber(1);
        }
      } catch (error) {
        console.error("START TEST ERROR:", error);

        toast({
          title: t("error"),
          description: t("failed_start_test"),
          variant: "destructive",
        });
      }
    };
    startSession();
  }, [config, toast, isCustomStudentTest]);

  // Generate question mutation
  const generateQuestionMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/test/${sessionId}/question`);
      return await response.json();
    },
    onSuccess: (data) => {
      setCurrentQuestion(data.question);
      setQuestionType(normalizeQuestionType(data.questionType, data.options));
      setQuestionOptions(data.options || []);
      setQuestionNumber(data.questionNumber);
      setTotalQuestions(data.totalQuestions);
    },
    onError: () => {
      toast({
        title: t("error"),
        description: t("failed_generate_question"),
        variant: "destructive",
      });
    },
  });

  // Load first question when session is ready (only if questions not already loaded from start)
  useEffect(() => {
    if (sessionId && !currentQuestion && !showSummary && customQuestions.length === 0) {
      generateQuestionMutation.mutate();
    }
  }, [sessionId, customQuestions.length]);

  // Evaluate answer mutation
  const evaluateAnswerMutation = useMutation({
    mutationFn: async (answer: string) => {
      const response = await apiRequest("POST", `/api/test/${sessionId}/evaluate`, {
        answer,
      });
      return await response.json();
    },
    onSuccess: (data, answer) => {
      let submittedAnswer = answer;
      if (
        (questionType === "mcq" || questionOptions.length > 0) &&
        typeof answer === "string" &&
        answer.length === 1
      ) {
        const optionIndex = answer.toUpperCase().charCodeAt(0) - 65;
        submittedAnswer = questionOptions[optionIndex] || answer;
      }

      const questionSnapshot = {
        questionNumber,
        question: currentQuestion,
        options: [...questionOptions],
        userAnswer: submittedAnswer,
        correctAnswer: data.correctAnswer || data.correctOption || "",
        isCorrect: Boolean(data.isCorrect),
        explanation:
          data.explanation || data.feedback || (data.isCorrect ? t("answer_correct_explanation_fallback") : t("answer_wrong_explanation_fallback")),
        questionType,
      };
      setQuestionReview((prev) => [...prev, questionSnapshot]);
      setFeedbackData(data);
      setTotalScore(data.totalScore);
      setCorrectAnswers(data.correctAnswers);
      setShowFeedback(true);
    },
    onError: () => {
      toast({
        title: t("error"),
        description: t("failed_evaluate_answer"),
        variant: "destructive",
      });
    },
  });

  const handleSubmitAnswer = (answer: string) => {
    if (isCustomStudentTest || customQuestions.length > 0) {
      // Prevent duplicate submissions
      if (showFeedback) {
        return;
      }

      // Local evaluation for pre-generated batch questions
      const currentQ = customQuestions[currentQuestionIndex];
      const correctOptionLetter = (currentQ?.correctOption || "").toString().trim().toUpperCase();
      const correctAnswer = currentQ?.correctAnswer || currentQ?.correctOption || "";

      let submittedAnswer = answer;
      let submittedLetter = "";

      if (typeof answer === "string") {
        const trimmed = answer.trim();
        if (/^[A-Da-d]$/.test(trimmed)) {
          submittedLetter = trimmed.toUpperCase();
        }
      }

      if (
        (questionType === "mcq" || questionOptions.length > 0) &&
        submittedLetter
      ) {
        const optionIndex = submittedLetter.charCodeAt(0) - 65;
        submittedAnswer = questionOptions[optionIndex] || answer;
      }

      // Strict letter check if both letters known, otherwise normalize answer
      const isCorrect =
        submittedLetter && correctOptionLetter
          ? submittedLetter === correctOptionLetter
          : normalizeAnswer(submittedAnswer) === normalizeAnswer(correctAnswer);

      const pointsEarned = isCorrect ? 10 : 0;
      const newScore = totalScore + pointsEarned;
      const newCorrect = correctAnswers + (isCorrect ? 1 : 0);
      const targetQuestionNumber = currentQuestionIndex + 1;

      setTotalScore(newScore);
      setCorrectAnswers(newCorrect);
      setQuestionReview((prev) =>
        [
          ...prev.filter((item) => item.questionNumber !== targetQuestionNumber),
          {
            questionNumber: targetQuestionNumber,
            question: currentQ.question,
            options: [...(currentQ.options || [])],
            userAnswer: submittedAnswer,
            correctAnswer,
            isCorrect,
            explanation:
              getLocalizedText(currentQ.explanation, i18n.language) ||
              (isCorrect ? t("answer_correct_explanation_fallback") : t("answer_wrong_explanation_fallback")),
            questionType: currentQ.questionType || questionType,
          },
        ].sort((a, b) => Number(a.questionNumber) - Number(b.questionNumber)),
      );

      // Build feedback data matching the API response shape
      setFeedbackData({
        isCorrect,
        feedback: getLocalizedText(currentQ.explanation, i18n.language) || (isCorrect ? t("answer_correct_explanation_fallback") : t("answer_wrong_explanation_fallback")),
        correctAnswer: currentQ.correctAnswer || currentQ.correctOption,
        score: pointsEarned,
        totalScore: newScore,
        correctAnswers: newCorrect,
        encouragement: isCorrect 
          ? t("excellent_work")
          : t("keep_learning"),
      });
      setShowFeedback(true);
    } else {
      evaluateAnswerMutation.mutate(answer);
    }
  };

  const handleSelectQuestion = (targetIndex: number) => {
    if (targetIndex < 0 || targetIndex >= customQuestions.length) return;
    const targetQuestion = customQuestions[targetIndex];
    if (!targetQuestion) return;

    const targetNumber = targetIndex + 1;
    setCurrentQuestionIndex(targetIndex);
    setCurrentQuestion(targetQuestion.question);
    setQuestionType(normalizeQuestionType(targetQuestion.questionType, targetQuestion.options));
    setQuestionOptions(targetQuestion.options || []);
    setQuestionNumber(targetNumber);

    const existingReview = questionReview.find(
      (item) => item.questionNumber === targetNumber,
    );
    if (existingReview) {
      setFeedbackData({
        isCorrect: Boolean(existingReview.isCorrect),
        feedback: existingReview.explanation || "",
        correctAnswer: existingReview.correctAnswer || "",
        score: existingReview.isCorrect ? 10 : 0,
        totalScore,
        correctAnswers,
        encouragement: existingReview.isCorrect
          ? t("excellent_work")
          : t("keep_learning"),
      });
      setShowFeedback(true);
    } else {
      setFeedbackData(null);
      setShowFeedback(false);
    }
  };

  const toggleMarkForReview = (qNum: number) => {
    setMarkedQuestions((prev) =>
      prev.includes(qNum) ? prev.filter((item) => item !== qNum) : [...prev, qNum],
    );
  };

  useEffect(() => {
    if (customQuestions.length === 0 || showSummary || showEndTestConfirm) return;

    const handleArrowNav = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "ArrowLeft" && currentQuestionIndex > 0) {
        e.preventDefault();
        handleSelectQuestion(currentQuestionIndex - 1);
      } else if (
        e.key === "ArrowRight" &&
        currentQuestionIndex < customQuestions.length - 1
      ) {
        e.preventDefault();
        handleSelectQuestion(currentQuestionIndex + 1);
      }
    };

    window.addEventListener("keydown", handleArrowNav);
    return () => window.removeEventListener("keydown", handleArrowNav);
  });

  const handleNext = () => {
    setShowFeedback(false);
    if (questionNumber < totalQuestions) {
      if (isCustomStudentTest || customQuestions.length > 0) {
        // Load next pre-generated question instantly with ZERO API delay
        const nextIndex = currentQuestionIndex + 1;
        if (nextIndex < customQuestions.length) {
          handleSelectQuestion(nextIndex);
        }
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
        generateQuestionMutation.mutate();
      }
    } else {
      setShowSummary(true);
    }
  };

  const handleEndTest = () => {
    if (!isLastQuestion) {
      setShowEndTestConfirm(true);
    } else {
      setShowSummary(true);
    }
  };

  const handleExitTest = async () => {
    if (!confirm(t("confirm_exit_test"))) {
      return;
    }

    const subject =
      config.mode === "science"
        ? config.scienceCategory
        : (config.subjectLanguage ?? config.language);

    const resolvedClassLevel = extractClassLevel(config) ?? (Number(config?.class ?? config?.classLevel ?? 0) || null);

    await saveScoreHistoryAttempt({
      subject: subject || "quiz",
      totalScore,
      totalQuestions,
      correctAnswers,
      language: i18n.language || "en",
      classLevel: resolvedClassLevel,
      difficulty: config.difficulty,
      mode: config.mode,
      questionPaperTitle: getSubjectTestTitle(subject || "quiz", t),
      questionReview,
    }).catch((error) => {
      console.warn("Failed to save score history on exit", error);
    });

    clearStoredTestPageSession();
    navigate("/");
  };

  const handleNewTest = () => {
    clearStoredTestPageSession();
    navigate('/');
  };

  const handleRetest = () => {
    if (customQuestions.length === 0) return;
    const first = customQuestions[0];
    const resolvedMinutes =
      durationMinutes > 0 ? durationMinutes : Math.max(1, totalQuestions);
    const freshEndTime = new Date(
      Date.now() + resolvedMinutes * 60 * 1000,
    ).toISOString();

    setCurrentQuestionIndex(0);
    setCurrentQuestion(first.question);
    setQuestionType(normalizeQuestionType(first.questionType, first.options));
    setQuestionOptions(first.options || []);
    setQuestionNumber(1);
    setShowFeedback(false);
    setFeedbackData(null);
    setTotalScore(0);
    setCorrectAnswers(0);
    setQuestionReview([]);
    setMarkedQuestions([]);
    setEndTime(freshEndTime);
    setShowSummary(false);
  };

  if (showSummary) {
    const subject =
      config.mode === "science"
        ? config.scienceCategory
        : (config.subjectLanguage ?? config.language);
    const resolvedClassLevel = extractClassLevel(config) ?? (Number(config?.class ?? config?.classLevel ?? 0) || null);

    const testLanguageSource = (
      (config.testLanguage as string) ||
      (config.medium as string) ||
      (config.selectedMedium as string) ||
      (config.language as string) ||
      ""
    )
      .toString()
      .toLowerCase();

    const hasHindiQuestions = questionReview.some((q) =>
      /[\u0900-\u097F]/.test(q.question || "")
    );

    const resolvedLanguage =
      testLanguageSource.startsWith("hi") || hasHindiQuestions ? "hindi" : "english";

    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <TestSummary
            totalScore={totalScore}
            totalQuestions={totalQuestions}
            correctAnswers={correctAnswers}
            subject={subject || "quiz"}
            classLevel={resolvedClassLevel ?? undefined}
            language={resolvedLanguage}
            questionReview={questionReview}
            difficulty={config.difficulty}
            mode={config.mode}
            scoreEntryId={scoreEntryId}
            onRetest={customQuestions.length > 0 ? handleRetest : undefined}
            onNewTest={handleNewTest}
            onHome={() => navigate('/')}
          />
        </div>
      </div>
    );
  }

  // Skip session check for custom student tests or tests where batch questions are already loaded
  if (!isCustomStudentTest && customQuestions.length === 0 && (!sessionId || generateQuestionMutation.isPending)) {
    return (
      <div className="relative min-h-[calc(100vh-72px)] overflow-hidden bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex items-center justify-center px-4 py-8">
        <AnimatedExamBackdrop />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-card/90 backdrop-blur-md p-8 text-center shadow-2xl">
          <div className="relative mx-auto mb-6 h-16 w-16">
            <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping"></div>
            <div className="absolute inset-2 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
          </div>
          <p className="text-base sm:text-lg font-semibold text-primary">
            {!sessionId ? t("preparing_test") : t("ai_generating_question")}
          </p>
          <p className="mt-2 text-base text-muted-foreground">{t("loading_time_hint")}</p>
        </div>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="relative min-h-[calc(100vh-72px)] overflow-hidden bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex items-center justify-center px-4 py-8">
        <AnimatedExamBackdrop />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-card/90 backdrop-blur-md p-8 text-center shadow-2xl">
          <div className="relative mx-auto mb-6 h-16 w-16">
            <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping"></div>
            <div className="absolute inset-2 rounded-full border-4 border-primary/20 border-t-primary animate-spin"></div>
          </div>
          <p className="text-base sm:text-lg font-semibold text-primary">{t("ai_generating_question")}</p>
          <p className="mt-2 text-base text-muted-foreground">{t("loading_time_hint")}</p>
        </div>
      </div>
    );
  }

  const timerBadgeLabel = String(
    config.scienceCategory || config.subjectLanguage || config.mode || "QUIZ",
  ).toUpperCase();
  const timerStudentName =
    auth.currentUser?.displayName ||
    auth.currentUser?.email?.split("@")[0] ||
    "Student";
  const timerClassLabel = config.class ?? config.classLevel ?? "—";

  const answeredQuestionNumbers = new Set(
    questionReview.map((item) => Number(item.questionNumber)),
  );
  const correctQuestionNumbers = new Set(
    questionReview
      .filter((item) => Boolean(item.isCorrect))
      .map((item) => Number(item.questionNumber)),
  );
  const incorrectQuestionNumbers = new Set(
    questionReview
      .filter((item) => !item.isCorrect)
      .map((item) => Number(item.questionNumber)),
  );
  const markedQuestionNumbers = new Set(markedQuestions);
  const canJumpQuestions = customQuestions.length > 0;
  const progressPercent = totalQuestions > 0
    ? Math.min(100, Math.round((answeredQuestionNumbers.size / totalQuestions) * 100))
    : 0;
  const nextUnansweredIndex = canJumpQuestions
    ? customQuestions.findIndex((_, idx) => !answeredQuestionNumbers.has(idx + 1))
    : -1;

  return (
    <div className="min-h-[calc(100vh-72px)] bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 lg:py-4">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px] items-start gap-3 lg:gap-x-5 lg:gap-y-3">
          {/* TIMER: Top on Mobile (order-1), Top-Right on Desktop */}
          {endTime && (
            <div className="order-1 w-full lg:col-start-2 lg:row-start-1">
              <TestTimerBar
                variant="sidebar"
                endTime={endTime}
                shareCode={timerBadgeLabel}
                studentName={timerStudentName}
                classLabel={timerClassLabel}
                durationMinutes={durationMinutes}
                onExpire={() => {
                  if (!showSummary) {
                    toast({
                      title: t("testUi.timesUpTitle"),
                      description: t("testUi.timesUpDesc"),
                    });
                    setShowSummary(true);
                  }
                }}
              />
            </div>
          )}

          {/* LEFT COLUMN: Header, Progress & Question Card */}
          <div className="order-2 w-full min-w-0 space-y-3 lg:col-start-1 lg:row-start-1 lg:row-span-2">
            {/* Compact Header + Progress Bar */}
            <div className="rounded-2xl border bg-card px-4 py-3 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-xl font-bold capitalize truncate">
                    {getSubjectTestTitle(
                      config.mode === "science"
                        ? config.scienceCategory
                        : (config.subjectLanguage ?? config.language),
                      t,
                    )}
                  </h1>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    {t("class")} {config.class} • {t(config.difficulty)}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right hidden sm:block">
                    <div className="text-xs text-muted-foreground">
                      {t("testUi.solved")}: <span className="font-semibold text-foreground">{answeredQuestionNumbers.size}/{totalQuestions}</span>
                    </div>
                    <div className="text-xs font-semibold text-primary">
                      {t("score")}: {totalScore} {t("points")}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (questionReview.length > 0) {
                        setShowEndTestConfirm(true);
                      } else {
                        void handleExitTest();
                      }
                    }}
                    data-testid="button-exit"
                    className="h-9 rounded-xl px-3.5 text-sm font-medium"
                  >
                    {questionReview.length > 0 ? t("end_test") : t("exit_test")}
                  </Button>
                </div>
              </div>

              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-primary to-emerald-500 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {!showFeedback ? (
              <QuestionCard
                key={questionNumber}
                compact
                questionNumber={questionNumber}
                totalQuestions={totalQuestions}
                question={currentQuestion}
                questionType={questionType}
                options={questionOptions}
                language={config.language || ""}
                onSubmit={handleSubmitAnswer}
                isSubmitting={isCustomStudentTest ? false : evaluateAnswerMutation.isPending}
                isMarkedForReview={markedQuestionNumbers.has(questionNumber)}
                onToggleMarkForReview={
                  canJumpQuestions
                    ? () => toggleMarkForReview(questionNumber)
                    : undefined
                }
                canGoPrev={canJumpQuestions && currentQuestionIndex > 0}
                canGoNext={
                  canJumpQuestions &&
                  currentQuestionIndex < customQuestions.length - 1
                }
                onPrev={
                  canJumpQuestions
                    ? () => handleSelectQuestion(currentQuestionIndex - 1)
                    : undefined
                }
                onNext={
                  canJumpQuestions
                    ? () => handleSelectQuestion(currentQuestionIndex + 1)
                    : undefined
                }
              />
            ) : (
              feedbackData && (
                <FeedbackSection
                  compact
                  question={currentQuestion}
                  questionNumber={questionNumber}
                  score={feedbackData.score}
                  maxScore={10}
                  feedback={feedbackData.feedback}
                  correctAnswer={feedbackData.correctAnswer}
                  isCorrect={feedbackData.isCorrect}
                  encouragement={feedbackData.encouragement}
                  language={config.language || ""}
                  isLastQuestion={isLastQuestion}
                  onNext={handleNext}
                  onEndTest={handleEndTest}
                />
              )
            )}
          </div>

          {/* QUESTION NAVIGATOR: Below Question on Mobile (order-3), Bottom-Right on Desktop */}
          <aside className={`order-3 w-full lg:col-start-2 ${endTime ? "lg:row-start-2" : "lg:row-start-1"}`}>
            {/* Question Navigator Box */}
            <div className="rounded-2xl border bg-card p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    {t("testUi.questionNavigator")}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {t("testUi.clickCircleJump")}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {answeredQuestionNumbers.size}/{totalQuestions} {t("testUi.done")}
                </span>
              </div>

              <div
                className={`grid gap-2 max-h-[250px] overflow-y-auto py-1 pr-1 ${
                  totalQuestions > 25 ? "grid-cols-6" : "grid-cols-5"
                }`}
              >
                {Array.from({ length: totalQuestions }, (_, idx) => {
                  const num = idx + 1;
                  const isCorrect = correctQuestionNumbers.has(num);
                  const isIncorrect = incorrectQuestionNumbers.has(num);
                  const isAnswered = isCorrect || isIncorrect;
                  const isMarked = markedQuestionNumbers.has(num);
                  const isCurrent = questionNumber === num;
                  const isClickable = canJumpQuestions || isAnswered || isCurrent;

                  return (
                    <button
                      key={num}
                      type="button"
                      disabled={!isClickable}
                      onClick={() => {
                        if (canJumpQuestions) {
                          handleSelectQuestion(idx);
                        }
                      }}
                      data-testid={`nav-question-${num}`}
                      title={`Question ${num}${isCorrect ? " (Correct)" : isIncorrect ? " (Incorrect)" : ""}${isMarked ? " (Marked for Review)" : ""}`}
                      className={`relative mx-auto flex h-10 w-10 items-center justify-center rounded-full border text-sm font-semibold transition-all ${
                        isCorrect
                          ? `bg-emerald-500 text-white border-emerald-600 shadow-sm hover:bg-emerald-600 ${
                              isCurrent ? "ring-2 ring-offset-2 ring-primary" : ""
                            }`
                          : isIncorrect
                            ? `bg-rose-500 text-white border-rose-600 shadow-sm hover:bg-rose-600 ${
                                isCurrent ? "ring-2 ring-offset-2 ring-primary" : ""
                              }`
                            : isMarked
                              ? `bg-amber-500 text-white border-amber-600 shadow-sm hover:bg-amber-600 ${
                                  isCurrent ? "ring-2 ring-offset-2 ring-primary" : ""
                                }`
                              : isCurrent
                                ? "bg-primary text-primary-foreground border-primary ring-2 ring-primary/30 shadow-sm"
                                : isClickable
                                  ? "bg-muted/40 text-foreground border-border hover:border-primary/60 hover:bg-primary/5"
                                  : "bg-muted/20 text-muted-foreground/50 border-border/50 cursor-not-allowed"
                      }`}
                    >
                      {num}
                      {isAnswered && isMarked && (
                        <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card bg-amber-400" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="grid grid-cols-2 gap-y-1.5 gap-x-2 border-t pt-2.5 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  {t("testUi.correctLabel")} ({correctQuestionNumbers.size})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  {t("testUi.incorrectLabel")} ({incorrectQuestionNumbers.size})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  {t("testUi.marked")} ({markedQuestionNumbers.size})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                  {t("testUi.current")} (Q{questionNumber})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full border border-border bg-muted/50" />
                  {t("testUi.pending")} ({Math.max(0, totalQuestions - answeredQuestionNumbers.size)})
                </span>
              </div>

              <div className="flex flex-col gap-2 pt-0.5">
                {canJumpQuestions &&
                  nextUnansweredIndex !== -1 &&
                  nextUnansweredIndex !== currentQuestionIndex && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleSelectQuestion(nextUnansweredIndex)}
                      className="w-full h-9 rounded-xl text-xs font-semibold"
                    >
                      {t("testUi.jumpNextUnanswered", { num: nextUnansweredIndex + 1 })}
                    </Button>
                  )}

                {questionReview.length > 0 && (
                  <Button
                    type="button"
                    onClick={() => setShowEndTestConfirm(true)}
                    className="w-full h-9 rounded-xl text-sm font-semibold"
                    variant="secondary"
                  >
                    {t("testUi.finishViewResult")}
                  </Button>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      <AlertDialog open={showEndTestConfirm} onOpenChange={setShowEndTestConfirm}>
        <AlertDialogContent className="max-w-md rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold">
              {t("confirm_end_test_title")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base text-muted-foreground">
              {t("confirm_end_test_desc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2 sm:gap-3">
            <AlertDialogCancel className="rounded-xl px-4 py-2">
              {t("continue_test")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowEndTestConfirm(false);
                setShowSummary(true);
              }}
              className="rounded-xl px-4 py-2 bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t("confirm_end_test_button")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
