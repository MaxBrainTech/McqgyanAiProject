

import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import QuestionCard from "@/components/QuestionCard";
import FeedbackSection from "@/components/FeedbackSection";
import ProgressBar from "@/components/ProgressBar";
import TestSummary from "@/components/TestSummary";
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

  const [hydrating, setHydrating] = useState(!routeConfig);
  const [restoredSession, setRestoredSession] =
    useState<StoredTestPageSession | null>(null);

  useEffect(() => {
    if (routeConfig) {
      clearStoredTestPageSession();
      setRestoredSession(null);
      setHydrating(false);
      return;
    }

    let cancelled = false;
    (async () => {
      const parsed = await getEncryptedStorageItem<StoredTestPageSession>(
        TEST_SESSION_STORAGE_KEY,
      );
      if (cancelled) return;
      if (!parsed?.config || parsed.showSummary) {
        clearStoredTestPageSession();
        navigate("/", { replace: true });
        return;
      }
      setRestoredSession(parsed);
      setHydrating(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [routeConfig, location.key, navigate]);

  if (hydrating || (!routeConfig && !restoredSession)) {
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
      restoredSession={restoredSession}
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

      setTotalScore(newScore);
      setCorrectAnswers(newCorrect);
      setQuestionReview((prev) => [
        ...prev,
        {
          questionNumber: currentQuestionIndex + 1,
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
      ]);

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

  const handleNext = () => {
    setShowFeedback(false);
    if (questionNumber < totalQuestions) {
      if (isCustomStudentTest || customQuestions.length > 0) {
        // Load next pre-generated question instantly with ZERO API delay
        const nextIndex = currentQuestionIndex + 1;
        if (nextIndex < customQuestions.length) {
          const nextQuestion = customQuestions[nextIndex];
          setCurrentQuestionIndex(nextIndex);
          setCurrentQuestion(nextQuestion.question);
          setQuestionType(normalizeQuestionType(nextQuestion.questionType, nextQuestion.options));
          setQuestionOptions(nextQuestion.options || []);
          setQuestionNumber(nextIndex + 1);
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
      <div className="min-h-[calc(100vh-72px)] bg-background flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-3xl border bg-card/95 p-8 text-center shadow-2xl">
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
      <div className="min-h-[calc(100vh-72px)] bg-background flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-3xl border bg-card/95 p-8 text-center shadow-2xl">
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

  return (
    <div className="min-h-screen bg-background">
      {endTime && (
        <TestTimerBar
          endTime={endTime}
          shareCode={timerBadgeLabel}
          studentName={timerStudentName}
          classLabel={timerClassLabel}
          durationMinutes={durationMinutes}
          onExpire={() => {
            if (!showSummary) {
              toast({
                title: "Time's Up!",
                description: "Your test time has ended and your attempt has been submitted.",
              });
              setShowSummary(true);
            }
          }}
        />
      )}
      <div className="container mx-auto px-4 sm:px-6 py-4 sm:py-6 md:py-8 max-w-4xl">
        <div className="space-y-4 sm:space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-3 sm:gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold capitalize">
                {getSubjectTestTitle(
                  config.mode === "science"
                    ? config.scienceCategory
                    : (config.subjectLanguage ?? config.language),
                  t,
                )}
              </h1>
              <p className="text-base text-muted-foreground">
                {t("class")} {config.class} • {t(config.difficulty)}
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                if (questionReview.length > 0) {
                  setShowEndTestConfirm(true);
                } else {
                  void handleExitTest();
                }
              }}
              data-testid="button-exit"
              className="h-11 rounded-xl px-4 text-base"
            >
              {questionReview.length > 0 ? t("end_test") : t("exit_test")}
            </Button>
          </div>

          <ProgressBar
            current={questionNumber}
            total={totalQuestions}
            score={totalScore}
          />

          {!showFeedback ? (
            <QuestionCard
              questionNumber={questionNumber}
              totalQuestions={totalQuestions}
              question={currentQuestion}
              questionType={questionType}
              options={questionOptions}
              language={config.language || ""}
              onSubmit={handleSubmitAnswer}
              isSubmitting={isCustomStudentTest ? false : evaluateAnswerMutation.isPending}
            />
          ) : (
            feedbackData && (
              <FeedbackSection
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
