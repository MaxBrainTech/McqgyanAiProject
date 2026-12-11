import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  CalendarClock,
  CheckCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Loader2,
  Target,
  TrendingUp,
  Trophy,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "react-i18next";
import {
  getLocalizedText,
  getSubjectLabel,
  getSubjectTestTitle,
} from "@/lib/quizText";
import { generateQuizPdf } from "@/lib/pdfGenerator";
import TestTimerBar from "@/components/TestTimerBar";
import PreTestDisclaimerModal from "@/components/PreTestDisclaimerModal";
import { extractClassLevel, saveScoreHistoryAttempt } from "@/lib/scoreHistory";
import { getClientAppUrl } from "@/lib/appUrl";
import { authFetch, getStoredStudentUserId } from "@/lib/authSession";
import { auth } from "@/pages/firebase";
import {
  getEncryptedStorageItem,
  setEncryptedStorageItem,
} from "@/lib/localCrypto";

type ResultMap = Record<string, any>;
type AnswerMap = Record<string, string>;

type StoredSession = {
  shareCode: string;
  studentName: string;
  submissionId?: string;
  startTime?: string;
  endTime?: string;
  durationMinutes?: number;
  testId?: string;
  testData?: any;
  currentQuestionIndex?: number;
  answers?: AnswerMap;
  results?: ResultMap;
  testStarted?: boolean;
  testCompleted?: boolean;
  finalResult?: any;
  scoreHistorySaved?: boolean;
  updatedAt?: number;
};

const STORAGE_PREFIX = "mcqgyaan_custom_test";
const ACTIVE_CODE_KEY = "mcqgyaan_custom_test_active_code";

const getStorageKey = (code: string) =>
  `${STORAGE_PREFIX}:${code || "pending"}`;

const clearStoredSession = (code?: string) => {
  if (typeof window === "undefined") return;
  if (code) {
    localStorage.removeItem(getStorageKey(code));
  }
  localStorage.removeItem(ACTIVE_CODE_KEY);
};

const loadInitialStoredSession = (): StoredSession | null => {
  if (typeof window === "undefined") return null;

  const activeCode = localStorage.getItem(ACTIVE_CODE_KEY);
  if (activeCode) {
    const raw = localStorage.getItem(getStorageKey(activeCode));
    if (raw) {
      // Encrypted sessions are hydrated asynchronously via getEncryptedStorageItem
      if (raw.startsWith("enc1.")) {
        return null;
      }
      try {
        const parsed = JSON.parse(raw) as StoredSession | null;
        if (parsed?.shareCode && parsed.testStarted) {
          return parsed;
        }
      } catch {
        localStorage.removeItem(getStorageKey(activeCode));
      }
    }
  }

  // Fallback: scan started sessions and pick the most recently updated one, cleaning up unstarted drafts
  const validEntries: StoredSession[] = [];
  const keysToRemove: string[] = [];

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key || !key.startsWith(`${STORAGE_PREFIX}:`)) continue;

    const raw = localStorage.getItem(key);
    if (!raw) {
      keysToRemove.push(key);
      continue;
    }
    if (raw.startsWith("enc1.")) {
      // Do not remove encrypted entries during synchronous init
      continue;
    }

    try {
      const parsed = JSON.parse(raw) as StoredSession | null;
      if (parsed?.shareCode && parsed.testStarted) {
        validEntries.push(parsed);
      } else {
        keysToRemove.push(key);
      }
    } catch {
      keysToRemove.push(key);
    }
  }

  keysToRemove.forEach((key) => localStorage.removeItem(key));

  if (validEntries.length === 0) return null;
  validEntries.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return validEntries[0];
};

const normalizeQuestionType = (type?: string, options?: any[]) => {
  const normalized = (type || "").toString().trim().toLowerCase();
  if (
    normalized === "mcq" ||
    normalized === "multiple_choice" ||
    normalized === "multiple-choice"
  )
    return "mcq";
  if (
    (!normalized || normalized.length === 0) &&
    Array.isArray(options) &&
    options.length > 0
  )
    return "mcq";
  return normalized || "open-ended";
};

const cleanOption = (opt: string) =>
  (opt ?? "").replace(/^[A-D][.)]?\s*/i, "").trim();

const getTestDurationMinutes = (test: any) =>
  Number(test?.durationMinutes ?? 0);

export default function CustomTestPage() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const isFreshEntry = Boolean((location.state as any)?.freshEntry);

  const initialSessionRef = useRef<StoredSession | null>(
    isFreshEntry ? null : loadInitialStoredSession(),
  );
  const initialSession = initialSessionRef.current;

  const linkedShareCode = searchParams.get("code");
  const [shareCode, setShareCode] = useState(
    linkedShareCode?.trim().toUpperCase() || initialSession?.shareCode || "",
  );
  const [studentName, setStudentName] = useState(
    () => initialSession?.studentName || auth.currentUser?.displayName || "",
  );
  const [testData, setTestData] = useState<any>(
    initialSession?.testData || null,
  );
  const [testStarted, setTestStarted] = useState(
    Boolean(initialSession?.testStarted),
  );
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(
    initialSession?.currentQuestionIndex || 0,
  );
  const [answers, setAnswers] = useState<AnswerMap>(
    initialSession?.answers || {},
  );
  const [results, setResults] = useState<ResultMap>(
    initialSession?.results || {},
  );
  const [testCompleted, setTestCompleted] = useState(
    Boolean(initialSession?.testCompleted),
  );
  const [finalResult, setFinalResult] = useState<any>(
    initialSession?.finalResult || null,
  );
  const [submissionId, setSubmissionId] = useState<string | null>(
    initialSession?.submissionId || null,
  );
  const [startTime, setStartTime] = useState<string | null>(
    initialSession?.startTime || null,
  );
  const [endTime, setEndTime] = useState<string | null>(
    initialSession?.endTime || null,
  );
  const [durationMinutes, setDurationMinutes] = useState<number>(
    initialSession?.durationMinutes || 0,
  );
  const [timeRemaining, setTimeRemaining] = useState<number>(() => {
    if (!initialSession?.endTime) return 0;
    return Math.max(
      0,
      Math.ceil(
        (new Date(initialSession.endTime).getTime() - Date.now()) / 1000,
      ),
    );
  });
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isLoadingTest, setIsLoadingTest] = useState(false);
  const [isCheckingLinkedTest, setIsCheckingLinkedTest] = useState(false);
  const [linkAccessError, setLinkAccessError] = useState("");
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const [showQuestionReview, setShowQuestionReview] = useState(false);
  const [pendingStartPayload, setPendingStartPayload] = useState<{
    normalizedCode: string;
    data: any;
  } | null>(null);
  const [markedQuestions, setMarkedQuestions] = useState<number[]>([]);
  const toggleMarkForReview = (qNum: number) => {
    setMarkedQuestions((prev) =>
      prev.includes(qNum) ? prev.filter((item) => item !== qNum) : [...prev, qNum],
    );
  };
  const finalizingRef = useRef(false);
  const scoreHistorySavedRef = useRef(
    Boolean(initialSession?.scoreHistorySaved),
  );
  const latestSessionRef = useRef({
    submissionId: initialSession?.submissionId || (null as string | null),
    studentName: initialSession?.studentName || "",
    startTime: initialSession?.startTime || (null as string | null),
    endTime: initialSession?.endTime || (null as string | null),
    answers: (initialSession?.answers || {}) as AnswerMap,
    testData: initialSession?.testData || (null as any),
  });

  const storageKey = getStorageKey(shareCode);

  useEffect(() => {
    if (linkedShareCode) {
      setShareCode(linkedShareCode.trim().toUpperCase());
    }
  }, [linkedShareCode]);

  const currentQuestion = testData?.questions?.[currentQuestionIndex];
  const currentQuestionType = normalizeQuestionType(
    currentQuestion?.questionType,
    currentQuestion?.options,
  );
  const headerClassLabel =
    testData?.test?.classLevel ??
    testData?.test?.class ??
    (testData?.test as any)?.class_number ??
    (testData?.test as any)?.class_level ??
    "—";

  const isMCQ = currentQuestionType === "mcq";
  const currentAnswer = currentQuestion?.id
    ? answers[currentQuestion.id] || ""
    : "";
  const totalQuestions = testData?.questions?.length || 0;
  const activeDurationMinutes =
    testData?.test?.durationMinutes ?? durationMinutes;

  const buildQuestionReview = (
    overrideResultsArray?: any[],
    overrideFinalResult?: any,
  ) => {
    const evalMap = new Map<string, any>();
    if (Array.isArray(overrideResultsArray)) {
      overrideResultsArray.forEach((r: any) => {
        if (r?.questionId) {
          evalMap.set(String(r.questionId), r);
        }
      });
    }

    return (testData?.questions || []).map((question: any, index: number) => {
      const evalRes = evalMap.get(String(question.id)) || results[question.id];

      let optionsList: string[] = [];
      if (Array.isArray(question.options)) {
        optionsList = question.options;
      } else if (
        typeof question.options === "string" &&
        question.options.trim().length > 0
      ) {
        try {
          const parsed = JSON.parse(question.options);
          if (Array.isArray(parsed)) optionsList = parsed;
        } catch {}
      }

      const userAnswer = evalRes?.studentAnswer || answers[question.id] || "";
      const correctAnswer =
        evalRes?.correctAnswer ||
        question.correctAnswer ||
        question.correctOption ||
        "";
      const isCorrect =
        evalRes?.isCorrect !== undefined ? Boolean(evalRes.isCorrect) : false;
      const explanation =
        evalRes?.explanation || evalRes?.feedback || question.explanation || "";

      return {
        questionNumber: index + 1,
        question: question.question || "",
        options: optionsList,
        userAnswer,
        correctAnswer,
        isCorrect,
        explanation,
        questionType: question.questionType,
      };
    });
  };

  const calculateStats = () => {
    const hasEvalResults = Object.keys(results).length > 0;
    if (hasEvalResults) {
      const total = Object.keys(results).length;
      const correct = Object.values(results).filter(
        (r: any) => r.isCorrect,
      ).length;
      const totalScore = Object.values(results).reduce(
        (sum: number, r: any) => sum + (r.score || 0),
        0,
      );
      const maxScore = total * 10;
      return { correct, total, totalScore, maxScore };
    }

    let correct = 0;
    const total = testData?.questions?.length || 0;
    testData?.questions?.forEach((q: any) => {
      const ans = answers[q.id];
      const correctOption = q.correctOption || q.correctAnswer;
      if (ans && ans === correctOption) correct++;
    });
    const totalScore = total > 0 ? (correct / total) * 100 : 0;
    const maxScore = total * 10;
    return { correct, total, totalScore, maxScore };
  };

  const saveCurrentAttemptToHistory = async (submissionResultData?: any) => {
    if (scoreHistorySavedRef.current || !testData?.test) return;

    const currentFinal = submissionResultData || finalResult;
    const evalResultsArray = currentFinal?.results;

    const stats = currentFinal
      ? {
          totalScore: currentFinal.totalScore || 0,
          correct: currentFinal.correctAnswers || 0,
          total: currentFinal.totalQuestions || totalQuestions,
        }
      : calculateStats();

    const resolvedClassLevel =
      extractClassLevel(testData?.test) ??
      extractClassLevel({ classLevel: headerClassLabel }) ??
      null;

    await saveScoreHistoryAttempt({
      subject: testData?.test?.subject || testData?.test?.title || "quiz",
      totalScore: stats.totalScore || 0,
      totalQuestions: stats.total || totalQuestions,
      correctAnswers: stats.correct || 0,
      language: i18n.language || "en",
      classLevel: resolvedClassLevel,
      difficulty: String(testData?.test?.difficulty || ""),
      mode: "custom-test",
      questionPaperTitle: testData?.test?.title || t("question_paper_title"),
      questionReview: buildQuestionReview(evalResultsArray, currentFinal),
    });

    scoreHistorySavedRef.current = true;
    persistSession({ scoreHistorySaved: true });
  };

  const persistSession = (patch?: Partial<StoredSession>) => {
    const activeShareCode = patch?.shareCode ?? shareCode;
    const isStarted = patch?.testStarted ?? testStarted;
    if (!activeShareCode || !isStarted) return;

    const session: StoredSession = {
      shareCode: activeShareCode,
      studentName,
      submissionId: submissionId || undefined,
      startTime: startTime || undefined,
      endTime: endTime || undefined,
      durationMinutes,
      testId: testData?.test?.id,
      testData: testData || undefined,
      currentQuestionIndex,
      answers,
      results,
      testStarted: isStarted,
      testCompleted,
      finalResult,
      scoreHistorySaved: scoreHistorySavedRef.current,
      updatedAt: Date.now(),
      ...patch,
    };

    void setEncryptedStorageItem(getStorageKey(session.shareCode), session);
    localStorage.setItem(ACTIVE_CODE_KEY, session.shareCode);
  };

  useEffect(() => {
    latestSessionRef.current = {
      submissionId,
      studentName,
      startTime,
      endTime,
      answers,
      testData,
    };
  }, [submissionId, studentName, startTime, endTime, answers, testData]);

  const loadTestData = async (code: string) => {
    const res = await authFetch(`/api/custom-test/${code}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || "Test not found");
    }
    return data;
  };

  useEffect(() => {
    if (!linkedShareCode || testStarted) return;
    let cancelled = false;
    setIsCheckingLinkedTest(true);
    setLinkAccessError("");
    void loadTestData(linkedShareCode.trim().toUpperCase())
      .then(() => {
        if (!cancelled) setIsCheckingLinkedTest(false);
      })
      .catch((error: any) => {
        if (!cancelled) {
          setLinkAccessError(error?.message || "You cannot access this test.");
          setIsCheckingLinkedTest(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [linkedShareCode, testStarted]);

  useEffect(() => {
    if (!shareCode || testData || !testStarted) return;

    let cancelled = false;
    void (async () => {
      try {
        const data = await loadTestData(shareCode);
        if (cancelled) return;
        setTestData(data);
        setDurationMinutes(getTestDurationMinutes(data.test));
        persistSession({
          testData: data,
          durationMinutes: getTestDurationMinutes(data.test),
        });
      } catch {
        if (!cancelled) {
          clearStoredSession(shareCode);
          setTestStarted(false);
          setTestData(null);
          setShareCode("");
          toast({
            variant: "destructive",
            title: t("alert", { defaultValue: "Alert" }),
            description: t("testUi.pleaseEnterValidCode"),
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [shareCode, testData, testStarted, toast, t]);

  const startBackendSession = async (testId: string, name: string) => {
    const res = await apiRequest("POST", "/api/custom-test/start", {
      testId,
      studentName: name,
      studentId: getStoredStudentUserId(),
    });
    return res.json();
  };

  const finalizeSubmission = async (submissionType: "manual" | "auto") => {
    const snapshot = latestSessionRef.current;
    if (!snapshot.testData?.test?.id || finalizingRef.current || testCompleted)
      return;

    finalizingRef.current = true;
    setIsFinalizing(true);

    try {
      const now = new Date();
      const normalizedSubmissionType =
        submissionType === "auto" ? "auto" : "manual";
      const payload = {
        submissionId: snapshot.submissionId,
        testId: snapshot.testData.test.id,
        studentName: snapshot.studentName,
        answers: snapshot.answers,
        submissionType: normalizedSubmissionType,
        startTime: snapshot.startTime,
        endTime: now.toISOString(),
      };

      const res = await apiRequest("POST", "/api/custom-test/submit", payload);
      const data = await res.json();

      setFinalResult(data);
      setTestCompleted(true);
      void saveCurrentAttemptToHistory(data).catch((saveError) => {
        console.warn("Failed to save custom test history", saveError);
      });
      persistSession({
        testCompleted: true,
        finalResult: data,
        durationMinutes,
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: t("error"),
        description: error?.message || t("evaluate_failed"),
      });
    } finally {
      setIsFinalizing(false);
      finalizingRef.current = false;
    }
  };

  useEffect(() => {
    window.dispatchEvent(new Event("mcqgyaan:test-state-change"));
  }, [testStarted, testCompleted]);

  useEffect(() => {
    if (!testStarted || testCompleted) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [testStarted, testCompleted]);

  useEffect(() => {
    if (!shareCode || !testStarted) return;
    persistSession();
    window.dispatchEvent(new Event("mcqgyaan:test-state-change"));
  }, [
    shareCode,
    studentName,
    submissionId,
    startTime,
    durationMinutes,
    testData,
    currentQuestionIndex,
    answers,
    results,
    testStarted,
    testCompleted,
    finalResult,
  ]);

  useEffect(() => {
    if (testStarted && testData?.test && !durationMinutes) {
      setDurationMinutes(getTestDurationMinutes(testData.test));
    }
  }, [testStarted, testData, durationMinutes]);

  // Auto-fill student name from Firebase Auth & student profile
  useEffect(() => {
    let cancelled = false;

    const fillFromProfile = async (uid: string, fallbackName: string) => {
      try {
        const res = await authFetch(
          `/api/student-profile?userId=${encodeURIComponent(uid)}`,
        );
        if (res.ok) {
          const profile = await res.json();
          const resolved = String(
            profile?.fullName ||
              profile?.displayName ||
              fallbackName ||
              "",
          ).trim();
          if (!cancelled && resolved) {
            setStudentName((prev) => prev || resolved);
            return;
          }
        }
      } catch {
        // Ignore profile fetch errors and fall back to auth displayName
      }
      if (!cancelled && fallbackName) {
        setStudentName((prev) => prev || fallbackName);
      }
    };

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) return;
      const fallbackName =
        user.displayName || user.email?.split("@")[0] || "";
      void fillFromProfile(user.uid, fallbackName);
    });

    if (auth.currentUser) {
      const fallbackName =
        auth.currentUser.displayName ||
        auth.currentUser.email?.split("@")[0] ||
        "";
      void fillFromProfile(auth.currentUser.uid, fallbackName);
    }

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // Hydrate AES-256-GCM encrypted custom test session on refresh
  useEffect(() => {
    if (testStarted || isFreshEntry) return;

    let cancelled = false;
    (async () => {
      const activeCode = localStorage.getItem(ACTIVE_CODE_KEY);
      if (!activeCode) return;

      const parsed = await getEncryptedStorageItem<StoredSession>(
        getStorageKey(activeCode),
      );

      if (cancelled || !parsed?.shareCode || !parsed.testStarted) return;

      const isExpired =
        Boolean(parsed.endTime) &&
        new Date(parsed.endTime as string).getTime() <= Date.now();
      if (parsed.testCompleted || isExpired) {
        clearStoredSession(parsed.shareCode);
        return;
      }

      localStorage.setItem(ACTIVE_CODE_KEY, parsed.shareCode);
      setShareCode(parsed.shareCode);
      setStudentName(parsed.studentName || auth.currentUser?.displayName || "");
      setTestData(parsed.testData || null);
      setSubmissionId(parsed.submissionId || null);
      setStartTime(parsed.startTime || null);
      setEndTime(parsed.endTime || null);
      setDurationMinutes(parsed.durationMinutes || 0);
      setCurrentQuestionIndex(parsed.currentQuestionIndex || 0);
      setAnswers(parsed.answers || {});
      setResults(parsed.results || {});
      setTestCompleted(Boolean(parsed.testCompleted));
      setFinalResult(parsed.finalResult || null);
      scoreHistorySavedRef.current = Boolean(parsed.scoreHistorySaved);
      if (parsed.endTime) {
        setTimeRemaining(
          Math.max(
            0,
            Math.ceil((new Date(parsed.endTime).getTime() - Date.now()) / 1000),
          ),
        );
      }
      setTestStarted(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [isFreshEntry]);

  const handleStartTest = async () => {
    if (!shareCode.trim()) {
      toast({
        variant: "destructive",
        title: t("error"),
        description: t("enter_share_code"),
      });
      return;
    }

    if (!studentName.trim()) {
      toast({
        variant: "destructive",
        title: t("error"),
        description: t("enter_student_name"),
      });
      return;
    }

    try {
      setIsLoadingTest(true);
      const normalizedCode = shareCode.trim().toUpperCase();
      setShareCode(normalizedCode);

      const data = await loadTestData(normalizedCode);
      setLinkAccessError("");
      setPendingStartPayload({ normalizedCode, data });
    } catch (error: any) {
      let description = error?.message || t("invalid_share_code");
      if (typeof description === "string" && description.includes("{")) {
        try {
          const jsonPart = description.slice(description.indexOf("{"));
          const parsedErr = JSON.parse(jsonPart);
          if (parsedErr?.error) description = parsedErr.error;
        } catch {
          // Keep original error message
        }
      }
      const isNotFound =
        description.trim().toLowerCase() === "test not found" ||
        description.trim().toLowerCase().includes("not found");
      toast({
        variant: "destructive",
        title: description.toLowerCase().includes("already submitted")
          ? t("error")
          : t("alert", { defaultValue: "Alert" }),
        description: isNotFound ? t("testUi.pleaseEnterValidCode") : description,
      });
    } finally {
      setIsLoadingTest(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!currentQuestion?.id) return;
    const answer = answers[currentQuestion.id] || "";

    if (!answer.trim()) {
      toast({
        variant: "destructive",
        title: t("error"),
        description: t("provide_answer"),
      });
      return;
    }

    try {
      setIsSubmittingAnswer(true);
      const res = await apiRequest("POST", "/api/custom-test/evaluate", {
        testId: testData.test.id,
        questionId: currentQuestion.id,
        studentAnswer: answer,
        submissionId,
      });
      const result = await res.json();

      setResults((prev) => ({ ...prev, [currentQuestion.id]: result }));

      if (currentQuestionIndex < totalQuestions - 1) {
        setCurrentQuestionIndex((prev) => prev + 1);
      } else {
        await finalizeSubmission("manual");
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: t("error"),
        description: t("evaluate_failed"),
      });
    } finally {
      setIsSubmittingAnswer(false);
    }
  };

  const getPerformanceKey = (percentage: number) => {
    if (percentage >= 85) return "performance_excellent";
    if (percentage >= 60) return "performance_good";
    if (percentage >= 40) return "performance_average";
    return "performance_needs_improvement";
  };

  const getPerformanceClasses = (percentage: number) => {
    if (percentage >= 85) {
      return {
        badge:
          "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300",
        bar: "bg-green-500",
      };
    }
    if (percentage >= 60) {
      return {
        badge:
          "bg-yellow-100 text-yellow-700 dark:bg-yellow-950/40 dark:text-yellow-300",
        bar: "bg-yellow-500",
      };
    }
    return {
      badge: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300",
      bar: "bg-red-500",
    };
  };

  const downloadQuestionPaper = () => {
    const classLabel =
      testData?.test?.classLevel ??
      testData?.test?.class ??
      (testData?.test as any)?.class_number ??
      (testData?.test as any)?.class_level ??
      "—";

    generateQuizPdf({
      title: testData?.test?.title || t("question_paper_title"),
      subject: getSubjectLabel(testData?.test?.subject, t),
      classLevel: classLabel,
      difficulty: String(
        t(
          `difficulty.${testData?.test?.difficulty}`,
          testData?.test?.difficulty,
        ),
      ),
      language: i18n.language || "en",
      shareCode,
      studentName: studentName.trim() || undefined,
      studentEmail: auth.currentUser?.email?.trim() || undefined,
      fileName: `${(testData?.test?.title || t("question_paper_title")).replace(/[\\/:*?"<>|]+/g, "-")}.pdf`,
      labels: {
        appName: "MCQGyaan AI",
        questionPaper: t("question_paper_title"),
        answerSheet: t("download_answer_sheet"),
        subject: t("result_subject"),
        class: t("class"),
        difficulty: t("difficulty_label"),
        totalQuestions: t("total_questions"),
        shareCode: t("share_code"),
        questions: t("questions"),
        question: t("question"),
        options: t("teacherDashboard.options"),
        correctAnswer: t("correct_answer"),
        explanation: t("explanation"),
        yourAnswer: t("your_answer"),
        notAnswered: t("not_answered"),
        page: t("page"),
        of: t("of"),
        generatedBy: t("generated_by"),
        company: "Max Brain Technologies",
        website: getClientAppUrl(),
        correct: t("correct"),
        incorrect: t("incorrect"),
        score: t("score"),
        percentage: t("percentage"),
      },
      questions: (testData?.questions || []).map((q: any) => ({
        question: q.question,
        options: Array.isArray(q.options)
          ? q.options.map((opt: string) =>
              cleanOption(getLocalizedText(opt, i18n.language)),
            )
          : [],
        correctAnswer: q.correctAnswer || q.correctOption,
        explanation: q.explanation,
      })),
    })
      .then(() => {
        toast({
          title: t("download_questions"),
          description: t("pdf_download_ready"),
        });
      })
      .catch(() => {
        toast({
          variant: "destructive",
          title: t("error"),
          description: t("pdf_generation_failed"),
        });
      });
  };

  const handleExitTest = async () => {
    if (!confirm(t("confirm_exit_test"))) {
      return;
    }

    let submittedData: any = null;
    if (testStarted && !testCompleted && testData?.test?.id) {
      try {
        const res = await apiRequest("POST", "/api/custom-test/submit", {
          submissionId,
          testId: testData.test.id,
          studentName,
          answers,
          submissionType: "manual",
          startTime,
          endTime: new Date().toISOString(),
        });
        submittedData = await res.json();
      } catch (submitErr) {
        console.warn("Failed to submit partial custom test on exit", submitErr);
      }
    }

    if (!scoreHistorySavedRef.current) {
      await saveCurrentAttemptToHistory(submittedData || undefined).catch(
        (error) => {
          console.warn("Failed to save custom test history on exit", error);
        },
      );
    }

    clearStoredSession(shareCode);
    setTestStarted(false);
    setTestData(null);
    setShareCode("");
    setStudentName("");
    setCurrentQuestionIndex(0);
    setAnswers({});
    setResults({});
    setTestCompleted(false);
    setFinalResult(null);
    scoreHistorySavedRef.current = false;
    navigate("/");
  };

  const downloadAnswerSheet = () => {
    const stats = finalResult
      ? {
          totalScore: finalResult.totalScore || 0,
          correct: finalResult.correctAnswers || 0,
          total: finalResult.totalQuestions || totalQuestions,
          maxScore: (finalResult.totalQuestions || totalQuestions) * 10,
        }
      : calculateStats();

    const percentage = Math.round(
      (stats.totalScore / (stats.maxScore || 1)) * 100,
    );
    const classLabel =
      testData?.test?.classLevel ??
      testData?.test?.class ??
      (testData?.test as any)?.class_number ??
      (testData?.test as any)?.class_level ??
      "—";

    generateQuizPdf({
      title: testData?.test?.title || t("download_answer_sheet"),
      subject: getSubjectLabel(testData?.test?.subject, t),
      classLevel: classLabel,
      difficulty: String(
        t(
          `difficulty.${testData?.test?.difficulty}`,
          testData?.test?.difficulty,
        ),
      ),
      language: i18n.language || "en",
      shareCode,
      studentName: studentName.trim() || undefined,
      studentEmail: auth.currentUser?.email?.trim() || undefined,
      mode: "answers",
      fileName: `${(testData?.test?.title || t("download_answer_sheet")).replace(/[\\/:*?"<>|]+/g, "-")}-answers.pdf`,
      labels: {
        appName: "MCQGyaan AI",
        questionPaper: t("question_paper_title"),
        answerSheet: t("download_answer_sheet"),
        subject: t("result_subject"),
        class: t("class"),
        difficulty: t("difficulty_label"),
        totalQuestions: t("total_questions"),
        shareCode: t("share_code"),
        questions: t("questions"),
        question: t("question"),
        options: t("teacherDashboard.options"),
        correctAnswer: t("correct_answer"),
        explanation: t("explanation"),
        yourAnswer: t("your_answer"),
        notAnswered: t("not_answered"),
        page: t("page"),
        of: t("of"),
        generatedBy: t("generated_by"),
        company: "Max Brain Technologies",
        website: getClientAppUrl(),
        correct: t("correct"),
        incorrect: t("incorrect"),
        score: t("score"),
        percentage: t("percentage"),
      },
      scoreSummary: {
        score: stats.totalScore,
        maxScore: stats.maxScore,
        percentage,
        correctAnswers: stats.correct,
      },
      questions: (testData?.questions || []).map((q: any) => {
        const result = results[q.id];
        return {
          question: q.question,
          options: Array.isArray(q.options)
            ? q.options.map((opt: string) =>
                cleanOption(getLocalizedText(opt, i18n.language)),
              )
            : [],
          correctAnswer:
            result?.correctAnswer || q.correctAnswer || q.correctOption,
          explanation: result?.explanation || q.explanation,
          userAnswer: answers[q.id],
          isCorrect: result?.isCorrect,
        };
      }),
    })
      .then(() => {
        toast({
          title: t("download_answer_sheet"),
          description: t("pdf_download_ready"),
        });
      })
      .catch(() => {
        toast({
          variant: "destructive",
          title: t("error"),
          description: t("pdf_generation_failed"),
        });
      });
  };

  if (!testStarted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>{t("take_custom_test")}</CardTitle>
            <CardDescription>{t("enter_share_code_teacher")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isCheckingLinkedTest && (
              <p className="text-sm text-muted-foreground">
                Checking test access...
              </p>
            )}
            {linkAccessError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {linkAccessError}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="studentName">{t("student_name")}</Label>
              <Input
                id="studentName"
                placeholder={t("enter_student_name")}
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                data-testid="input-student-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="shareCode">{t("share_code")}</Label>
              <Input
                id="shareCode"
                placeholder={t("enter_code_placeholder")}
                value={shareCode}
                onChange={(e) => {
                  setShareCode(e.target.value.toUpperCase());
                  setLinkAccessError("");
                }}
                maxLength={6}
                data-testid="input-share-code"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={handleStartTest}
                disabled={
                  isLoadingTest ||
                  isCheckingLinkedTest ||
                  Boolean(linkAccessError)
                }
                className="rounded-xl px-4"
                data-testid="button-start-test"
              >
                {isLoadingTest ? t("loading") : t("start_test")}
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate("/")}
                className="rounded-xl px-4"
                data-testid="button-back"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t("back")}
              </Button>
            </div>
          </CardContent>
        </Card>

        <PreTestDisclaimerModal
          open={Boolean(pendingStartPayload)}
          onOpenChange={(open) => {
            if (!open && !isLoadingTest) setPendingStartPayload(null);
          }}
          isSubmitting={isLoadingTest}
          testInfo={
            pendingStartPayload
              ? {
                  paperTitle:
                    pendingStartPayload.data?.test?.title ||
                    getSubjectLabel(pendingStartPayload.data?.test?.subject, t),
                  questions: pendingStartPayload.data?.questions?.length || 10,
                  minutes:
                    getTestDurationMinutes(pendingStartPayload.data?.test) ||
                    Math.max(
                      1,
                      Number(pendingStartPayload.data?.questions?.length || 10),
                    ),
                  marks:
                    (pendingStartPayload.data?.questions?.length || 10) * 10,
                  negativeMarking: false,
                }
              : undefined
          }
          onConfirm={async () => {
            if (!pendingStartPayload) return;
            const { normalizedCode, data } = pendingStartPayload;
            try {
              setIsLoadingTest(true);
              const session = await startBackendSession(
                data.test.id,
                studentName.trim(),
              );
              const testDuration =
                getTestDurationMinutes(data.test) ||
                Math.max(1, Number(data?.questions?.length || 10));
              const resolvedStartTime = new Date().toISOString();
              const sessionEndMs = session.endTime
                ? new Date(session.endTime).getTime()
                : 0;
              const resolvedEndTime =
                sessionEndMs > Date.now()
                  ? session.endTime
                  : new Date(
                      Date.now() + testDuration * 60 * 1000,
                    ).toISOString();

              setTestData(data);
              setTestStarted(true);
              setCurrentQuestionIndex(0);
              setAnswers({});
              setResults({});
              setTestCompleted(false);
              setFinalResult(null);
              scoreHistorySavedRef.current = false;
              setSubmissionId(session.submissionId || null);
              setStartTime(resolvedStartTime);
              setEndTime(resolvedEndTime);
              setDurationMinutes(testDuration);
              setTimeRemaining(
                Math.max(
                  0,
                  Math.ceil(
                    (new Date(resolvedEndTime).getTime() - Date.now()) / 1000,
                  ),
                ),
              );

              void setEncryptedStorageItem(getStorageKey(normalizedCode), {
                shareCode: normalizedCode,
                studentName: studentName.trim(),
                testId: data.test.id,
                testData: data,
                submissionId: session.submissionId,
                startTime: resolvedStartTime,
                endTime: resolvedEndTime,
                durationMinutes: testDuration,
                currentQuestionIndex: 0,
                answers: {},
                results: {},
                testStarted: true,
                testCompleted: false,
                scoreHistorySaved: false,
                updatedAt: Date.now(),
              });
              localStorage.setItem(ACTIVE_CODE_KEY, normalizedCode);
              setPendingStartPayload(null);
            } catch (error: any) {
              toast({
                variant: "destructive",
                title: t("error"),
                description: error?.message || "Failed to start test",
              });
            } finally {
              setIsLoadingTest(false);
            }
          }}
        />
      </div>
    );
  }

  if (testCompleted) {
    const derivedResultsList =
      Array.isArray(finalResult?.results) && finalResult.results.length > 0
        ? finalResult.results
        : Object.values(results);

    const derivedTotal =
      finalResult?.totalQuestions ||
      testData?.questions?.length ||
      totalQuestions ||
      derivedResultsList.length ||
      1;

    const derivedCorrect =
      derivedResultsList.length > 0
        ? derivedResultsList.filter((r: any) => Boolean(r?.isCorrect)).length
        : finalResult?.correctAnswers || 0;

    const derivedScore =
      derivedResultsList.length > 0
        ? derivedResultsList.reduce(
            (sum: number, r: any) =>
              sum +
              (typeof r?.score === "number" ? r.score : r?.isCorrect ? 10 : 0),
            0,
          )
        : finalResult?.totalScore || 0;

    const attemptedQuestionsCount = (testData?.questions || []).filter(
      (q: any, idx: number) => {
        const qId = String(q?.id ?? "");
        const res =
          results[q?.id] ||
          results[qId] ||
          finalResult?.results?.find?.(
            (r: any) =>
              String(r.questionId) === qId ||
              (r.questionNumber !== undefined &&
                r.questionNumber === (q?.questionNumber || idx + 1)),
          );
        const ans = String(
          answers[q?.id] || answers[qId] || res?.studentAnswer || "",
        ).trim();
        return ans.length > 0;
      },
    ).length;
    const unattemptedQuestionsCount = Math.max(
      0,
      derivedTotal - attemptedQuestionsCount,
    );

    const stats = {
      totalScore: derivedScore,
      correct: derivedCorrect,
      total: derivedTotal,
      maxScore: derivedTotal * 10,
      timeTakenSeconds: finalResult?.timeTakenSeconds || 0,
    };
    const percentage = Math.round(
      (stats.totalScore / (stats.maxScore || 1)) * 100,
    );
    const accuracyPercentage =
      attemptedQuestionsCount > 0
        ? Math.round((stats.correct / attemptedQuestionsCount) * 100)
        : 0;
    const performanceClasses = getPerformanceClasses(percentage);
    const formattedDate = new Date().toLocaleString(
      i18n.language?.startsWith("hi") ? "hi-IN" : "en-IN",
      {
        dateStyle: "medium",
        timeStyle: "short",
      },
    );
    const studentEmail = auth.currentUser?.email?.trim() || "";
    const subjectLabel = getSubjectLabel(
      testData?.test?.subject || testData?.test?.title,
      t,
    );

    const parseQuestionOptions = (rawOptions: any): string[] => {
      if (Array.isArray(rawOptions)) {
        return rawOptions.map((o) => getLocalizedText(o, i18n.language).trim()).filter(Boolean);
      }
      if (typeof rawOptions === "string" && rawOptions.trim()) {
        try {
          const parsed = JSON.parse(rawOptions);
          if (Array.isArray(parsed)) {
            return parsed.map((o) => getLocalizedText(o, i18n.language).trim()).filter(Boolean);
          }
        } catch {
          return rawOptions
            .split(/\r?\n|,/)
            .map((o) => o.trim())
            .filter(Boolean);
        }
      }
      return [];
    };

    const stripOptionPrefix = (text: string) =>
      text.replace(/^[A-Da-d][.)\s-]+\s*/, "").trim();

    const formatMcqOptionValue = (
      rawVal: string,
      optionsList: string[],
    ): { display: string; matchedIndex: number } => {
      const trimmed = rawVal.trim();
      if (!trimmed) return { display: "", matchedIndex: -1 };
      if (/^[A-Da-d]$/.test(trimmed)) {
        const idx = trimmed.toUpperCase().charCodeAt(0) - 65;
        const opt = optionsList[idx];
        if (opt) {
          return {
            display: `${trimmed.toUpperCase()}. ${stripOptionPrefix(opt)}`,
            matchedIndex: idx,
          };
        }
        return { display: trimmed.toUpperCase(), matchedIndex: idx };
      }

      const norm = stripOptionPrefix(trimmed).toLowerCase();
      const idx = optionsList.findIndex(
        (o) => stripOptionPrefix(o).toLowerCase() === norm,
      );
      if (idx >= 0) {
        const letter = String.fromCharCode(65 + idx);
        return {
          display: `${letter}. ${stripOptionPrefix(optionsList[idx])}`,
          matchedIndex: idx,
        };
      }
      return { display: trimmed, matchedIndex: -1 };
    };

    return (
      <div className="min-h-screen p-3 sm:p-6 bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="mx-auto max-w-5xl">
          <Card className="overflow-hidden border-0 bg-card/95 shadow-2xl">
            <div className="bg-gradient-to-br from-primary/15 via-background to-accent/10 p-4 sm:p-5 border-b border-border/60">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                {/* Left Side: Trophy + Title + Student Name & Email */}
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="inline-flex rounded-2xl bg-primary/10 p-3 shadow-inner shrink-0">
                    <Trophy className="h-8 w-8 text-primary sm:h-9 sm:w-9" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <h1 className="text-lg font-semibold sm:text-2xl leading-tight">
                      {t("test_completed")}
                    </h1>
                    <p className="text-xs sm:text-sm text-muted-foreground">
                      {testData?.test?.title ||
                        getSubjectTestTitle(
                          testData?.test?.subject || testData?.test?.title,
                          t,
                        )}
                    </p>
                    {(studentName || studentEmail) && (
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                        {studentName && (
                          <span className="font-semibold text-foreground">
                            {studentName}
                          </span>
                        )}
                        {studentName && studentEmail && (
                          <span aria-hidden="true">•</span>
                        )}
                        {studentEmail && (
                          <span className="break-all">{studentEmail}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Side: Subject, Language, Date & Time */}
                <div className="flex flex-wrap items-center gap-4 sm:gap-6 rounded-2xl border bg-background/85 backdrop-blur px-4 py-3 shrink-0">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {t("result_subject")}
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      {subjectLabel}
                    </p>
                  </div>
                  <div className="h-7 w-px bg-border hidden sm:block" />
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {t("result_language")}
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      {i18n.language?.startsWith("hi")
                        ? t("language_hindi")
                        : t("language_english")}
                    </p>
                  </div>
                  <div className="h-7 w-px bg-border hidden sm:block" />
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {t("result_date_time")}
                    </p>
                    <p className="text-sm font-semibold text-foreground whitespace-nowrap">
                      {formattedDate}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-4 sm:p-5">
              {/* Top 3 Metric Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <Card className="rounded-xl border border-primary/15 bg-primary/5 p-3.5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Target className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-muted-foreground">
                        {t("total_score")}
                      </p>
                      <p className="text-xl font-bold text-primary leading-tight">
                        {stats.totalScore}/{stats.maxScore}
                      </p>
                    </div>
                  </div>
                </Card>

                <Card className="rounded-xl border border-accent/15 bg-accent/5 p-3.5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-muted-foreground">
                        {t("accuracy")}
                      </p>
                      <p className="text-xl font-bold text-accent leading-tight">
                        {accuracyPercentage}%
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {stats.correct}/{attemptedQuestionsCount} {t("correct")}
                      </p>
                    </div>
                  </div>
                </Card>

                <Card className="rounded-xl border border-green-200/70 dark:border-green-900/50 bg-green-50/70 p-3.5 shadow-sm dark:bg-green-950/20">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-500/15 text-green-600 dark:text-green-400">
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-muted-foreground">
                        {t("correct")}
                      </p>
                      <p className="text-xl font-bold text-green-600 dark:text-green-400 leading-tight">
                        {stats.correct}/{stats.total}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {t("out_of_total")}
                      </p>
                    </div>
                  </div>
                </Card>
              </div>

              {/* 4-column Question Breakdown */}
              <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                <Card className="rounded-xl border bg-card px-3 py-2.5 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="h-5 w-5 text-primary flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground truncate">
                        {t("total_questions")}
                      </p>
                      <p className="text-lg font-bold">{stats.total}</p>
                    </div>
                  </div>
                </Card>

                <Card className="rounded-xl border border-blue-200/80 bg-blue-50/30 dark:border-blue-900/40 dark:bg-blue-950/10 px-3 py-2.5 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <HelpCircle className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground truncate">
                        {t("attempted_questions")}
                      </p>
                      <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
                        {attemptedQuestionsCount}
                      </p>
                    </div>
                  </div>
                </Card>

                <Card className="rounded-xl border border-green-200/80 bg-green-50/30 dark:border-green-900/40 dark:bg-green-950/10 px-3 py-2.5 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground truncate">
                        {t("correct_answers")}
                      </p>
                      <p className="text-lg font-bold text-green-600">
                        {stats.correct}
                      </p>
                    </div>
                  </div>
                </Card>

                <Card className="rounded-xl border border-amber-200/80 bg-amber-50/30 dark:border-amber-900/40 dark:bg-amber-950/10 px-3 py-2.5 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground truncate">
                        {t("unattempted_questions")}
                      </p>
                      <p className="text-lg font-bold text-amber-600 dark:text-amber-400">
                        {unattemptedQuestionsCount}
                      </p>
                    </div>
                  </div>
                </Card>
              </div>

              {/* Performance & Score Bar */}
              <div className="rounded-xl border bg-card px-4 py-3 shadow-sm">
                <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-baseline gap-2.5">
                    <p className="text-xs sm:text-sm text-muted-foreground">
                      {t("percentage")}:
                    </p>
                    <p className="text-xl sm:text-2xl font-bold">
                      {percentage}%
                    </p>
                  </div>
                  <span
                    className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${performanceClasses.badge}`}
                  >
                    {t("performance")}: {t(getPerformanceKey(percentage))}
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${performanceClasses.bar}`}
                    style={{
                      width: `${Math.min(100, Math.max(0, percentage))}%`,
                    }}
                  />
                </div>
              </div>

              {/* Detailed Question Review Section */}
              {(testData?.questions || []).length > 0 && (
                <div className="rounded-2xl border bg-card p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <ListChecks className="h-5 w-5 text-primary" />
                      <h3 className="text-base sm:text-lg font-semibold">
                        {t("question_review")}
                      </h3>
                      <Badge variant="secondary" className="text-xs">
                        {attemptedQuestionsCount} {t("attempted_of")}{" "}
                        {stats.total}
                      </Badge>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowQuestionReview((prev) => !prev)}
                      className="h-8 rounded-xl px-3 text-xs font-semibold"
                    >
                      {showQuestionReview
                        ? t("testUi.hideQuestions")
                        : t("testUi.viewQuestions")}
                    </Button>
                  </div>

                  {showQuestionReview && (
                    <div className="space-y-3 pt-1">
                      {testData?.questions.map((question: any, index: number) => {
                        const qId = String(question.id);
                        const result =
                          results[question.id] ||
                          results[qId] ||
                          finalResult?.results?.find?.(
                            (r: any) =>
                              String(r.questionId) === qId ||
                              (r.questionNumber !== undefined &&
                                r.questionNumber ===
                                  (question.questionNumber || index + 1)),
                          );
                        const optionsList = parseQuestionOptions(question.options);
                        const explanation = getLocalizedText(
                          result?.explanation || question?.explanation,
                        );
                        const rawStudentAns = String(
                          answers[question.id] ||
                            answers[qId] ||
                            result?.studentAnswer ||
                            "",
                        ).trim();
                        const rawCorrectAns = getLocalizedText(
                          result?.correctAnswer ||
                            result?.correctOption ||
                            question.correctAnswer ||
                            question.correctOption,
                          i18n.language,
                        );
                        const rawCorrectOpt = String(
                          result?.correctOption || question.correctOption || "",
                        )
                          .trim()
                          .toUpperCase();

                        const formattedStudent = formatMcqOptionValue(
                          rawStudentAns,
                          optionsList,
                        );
                        const formattedCorrect = formatMcqOptionValue(
                          rawCorrectOpt || rawCorrectAns,
                          optionsList,
                        );

                        const studentDisplay = formattedStudent.display || t("not_answered");
                        const correctDisplay =
                          formattedCorrect.display ||
                          (rawCorrectOpt && rawCorrectAns
                            ? `${rawCorrectOpt}. ${stripOptionPrefix(rawCorrectAns)}`
                            : rawCorrectAns);

                        const isCorrect = Boolean(result?.isCorrect);

                        return (
                          <div
                            key={question.id}
                            className={`rounded-xl border p-4 transition-colors ${
                              isCorrect
                                ? "border-green-200 bg-green-50/50 dark:border-green-900/60 dark:bg-green-950/20"
                                : "border-red-200 bg-red-50/50 dark:border-red-900/60 dark:bg-red-950/20"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-bold">
                                  {t("question")} {question.questionNumber || index + 1}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                    isCorrect
                                      ? "bg-green-100 text-green-700 dark:bg-green-900/60 dark:text-green-300"
                                      : "bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-300"
                                  }`}
                                >
                                  {isCorrect ? (
                                    <>
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      {t("correct")}
                                    </>
                                  ) : (
                                    <>
                                      <XCircle className="h-3.5 w-3.5" />
                                      {t("incorrect")}
                                    </>
                                  )}
                                </span>
                              </div>
                              <span className="text-xs font-semibold text-muted-foreground">
                                {isCorrect ? "+10" : "0"} {t("points")}
                              </span>
                            </div>

                            <p className="mt-2 text-sm font-medium text-foreground leading-relaxed">
                              {getLocalizedText(question.question, i18n.language)}
                            </p>

                            {optionsList.length > 0 && (
                              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                                {optionsList.map((opt, optIdx) => {
                                  const letter = String.fromCharCode(65 + optIdx);
                                  const isStudentChoice =
                                    formattedStudent.matchedIndex === optIdx;
                                  const isCorrectChoice =
                                    formattedCorrect.matchedIndex === optIdx;
                                  return (
                                    <div
                                      key={optIdx}
                                      className={`rounded-lg border px-3 py-2 flex items-start gap-2 ${
                                        isCorrectChoice
                                          ? "border-green-300 bg-green-50/80 text-green-900 dark:border-green-800 dark:bg-green-950/40 dark:text-green-200"
                                          : isStudentChoice
                                          ? "border-red-300 bg-red-50/80 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
                                          : "border-border bg-background/80 text-foreground"
                                      }`}
                                    >
                                      <span className="font-bold shrink-0">
                                        {letter}.
                                      </span>
                                      <span>{stripOptionPrefix(opt)}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                              <div className="rounded-lg border bg-background/80 p-2.5">
                                <span className="text-muted-foreground block text-[11px] mb-0.5">
                                  {t("your_answer")}:
                                </span>
                                <span
                                  className={`font-semibold ${
                                    isCorrect
                                      ? "text-green-700 dark:text-green-400"
                                      : "text-red-700 dark:text-red-400"
                                  }`}
                                >
                                  {studentDisplay}
                                </span>
                              </div>
                              {correctDisplay && (
                                <div className="rounded-lg border bg-background/80 p-2.5">
                                  <span className="text-muted-foreground block text-[11px] mb-0.5">
                                    {t("correct_answer")}:
                                  </span>
                                  <span className="font-semibold text-green-700 dark:text-green-400">
                                    {correctDisplay}
                                  </span>
                                </div>
                              )}
                            </div>

                            {explanation && (
                              <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs dark:border-amber-900/50 dark:bg-amber-950/20">
                                <span className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1 mb-0.5">
                                  <Lightbulb className="h-3.5 w-3.5" />
                                  {isCorrect ? t("why_correct") : t("why_wrong")}:
                                </span>
                                <p className="text-amber-950 dark:text-amber-50 leading-relaxed">
                                  {explanation}
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  onClick={downloadAnswerSheet}
                  variant="outline"
                  className="flex-1 rounded-xl px-4 py-6"
                  data-testid="button-download-answer-sheet"
                >
                  <Download className="h-4 w-4 mr-2" />
                  {t("download_answer_sheet")}
                </Button>
                <Button
                  onClick={() => {
                    clearStoredSession(shareCode);
                    window.location.reload();
                  }}
                  className="flex-1 rounded-xl px-4 py-6"
                >
                  {t("take_another_test")}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (!testData) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>{t("take_custom_test")}</CardTitle>
            <CardDescription>{t("enter_share_code_teacher")}</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin" />
          </CardContent>
        </Card>
      </div>
    );
  }

  const allQuestions = Array.isArray(testData?.questions) ? testData.questions : [];
  const answeredQuestionNumbers = new Set(
    allQuestions
      .map((q: any, idx: number) =>
        String(answers[q?.id] ?? "").trim().length > 0 ? idx + 1 : -1,
      )
      .filter((num: number) => num > 0),
  );
  const markedQuestionNumbers = new Set(markedQuestions);
  const activeQuestionNumber = currentQuestionIndex + 1;
  const progressPercent =
    totalQuestions > 0
      ? Math.min(100, Math.round((answeredQuestionNumbers.size / totalQuestions) * 100))
      : 0;
  const nextUnansweredIndex = allQuestions.findIndex(
    (_: any, idx: number) => !answeredQuestionNumbers.has(idx + 1),
  );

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
                shareCode={shareCode}
                studentName={studentName}
                classLabel={headerClassLabel}
                durationMinutes={activeDurationMinutes}
                onTick={(remainingSeconds) => setTimeRemaining(remainingSeconds)}
                onExpire={() => {
                  if (!testCompleted) {
                    void finalizeSubmission("auto");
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
                      testData?.test?.subject || testData?.test?.title,
                      t,
                    )}
                  </h1>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    {getSubjectLabel(testData?.test?.subject, t)} • {t("class")}{" "}
                    {headerClassLabel} • {activeDurationMinutes} {t("testUi.mins")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="text-right hidden sm:block mr-1">
                    <div className="text-xs text-muted-foreground">
                      {t("testUi.solved")}:{" "}
                      <span className="font-semibold text-foreground">
                        {answeredQuestionNumbers.size}/{totalQuestions}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={downloadQuestionPaper}
                    data-testid="button-download-question-paper"
                    className="h-9 rounded-xl px-3 text-xs sm:text-sm font-medium"
                  >
                    <Download className="h-3.5 w-3.5 mr-1.5" />
                    <span className="hidden sm:inline">{t("download_questions")}</span>
                    <span className="sm:hidden">PDF</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void handleExitTest();
                    }}
                    data-testid="button-exit-test"
                    className="h-9 rounded-xl px-3.5 text-xs sm:text-sm font-medium"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
                    {t("exit_test")}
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

            {/* Question Card */}
            <Card className="p-4 sm:p-5 shadow-lg border-2">
              <div className="space-y-3 sm:space-y-3.5">
                {/* Card Header */}
                <div className="flex items-center justify-between border-b flex-wrap gap-2 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs sm:text-sm">
                      {t("question")} {activeQuestionNumber} {t("of")} {totalQuestions}
                    </Badge>
                    {isMCQ && (
                      <Badge variant="outline" className="text-xs sm:text-sm">
                        <CheckCircle className="w-3 h-3 mr-1" />
                        {t("multiple_choice")}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant={markedQuestionNumbers.has(activeQuestionNumber) ? "default" : "outline"}
                      size="sm"
                      onClick={() => toggleMarkForReview(activeQuestionNumber)}
                      data-testid="button-mark-review"
                      className={`h-8 rounded-lg px-2.5 text-xs font-medium gap-1.5 ${
                        markedQuestionNumbers.has(activeQuestionNumber)
                          ? "bg-amber-500 text-white hover:bg-amber-600 border-amber-600"
                          : "text-muted-foreground hover:text-amber-600 hover:border-amber-400"
                      }`}
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${
                          markedQuestionNumbers.has(activeQuestionNumber) ? "fill-current" : ""
                        }`}
                      />
                      <span>
                        {markedQuestionNumbers.has(activeQuestionNumber)
                          ? t("testUi.marked")
                          : t("testUi.markForReview")}
                      </span>
                    </Button>

                    <div className="flex items-center gap-1 text-muted-foreground text-xs sm:text-sm">
                      <HelpCircle className="w-4 h-4" />
                      <span className="hidden sm:inline">{t("read_carefully")}</span>
                    </div>
                  </div>
                </div>

                {/* Question Text */}
                <div className="bg-gradient-to-br from-primary/5 to-primary/10 rounded-xl border border-primary/20 p-3 sm:p-4">
                  <div className="flex items-start gap-2 sm:gap-3">
                    <div className="mt-0.5">
                      <div className="min-w-7 h-7 px-1.5 text-sm rounded-full bg-primary/20 flex items-center justify-center">
                        <span className="text-primary font-bold">Q{currentQuestionIndex + 1}</span>
                      </div>
                    </div>
                    <div className="flex-1">
                      <p className="text-base sm:text-lg leading-snug font-medium">
                        {getLocalizedText(currentQuestion?.question, i18n.language)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Options / Answer Input */}
                {isMCQ && currentQuestion?.options ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-muted-foreground" />
                      <label className="text-sm font-semibold">
                        {t("select_answer")}
                      </label>
                    </div>

                    <RadioGroup
                      value={currentAnswer}
                      onValueChange={(value) => {
                        if (timeRemaining <= 0 || isFinalizing) return;
                        setAnswers((prev) => ({
                          ...prev,
                          [currentQuestion.id]: value,
                        }));
                      }}
                    >
                      <div className="space-y-2">
                        {currentQuestion.options.map((option: string, idx: number) => {
                          const optionKey = String.fromCharCode(65 + idx);
                          const isSelected = currentAnswer === optionKey;

                          return (
                            <div
                              key={idx}
                              onClick={() => {
                                if (timeRemaining <= 0 || isFinalizing) return;
                                setAnswers((prev) => ({
                                  ...prev,
                                  [currentQuestion.id]: optionKey,
                                }));
                              }}
                              className={`flex items-center space-x-3 rounded-xl border-2 cursor-pointer transition-all px-3.5 py-2.5 ${
                                isSelected
                                  ? "border-primary bg-primary/10 shadow-sm"
                                  : "border-border hover:border-primary/40 hover:bg-muted/30"
                              }`}
                            >
                              <RadioGroupItem
                                value={optionKey}
                                id={`option-${idx}`}
                                className="sr-only"
                                disabled={timeRemaining <= 0 || isFinalizing}
                              />
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold transition-colors ${
                                  isSelected
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-muted/50 text-muted-foreground"
                                }`}
                              >
                                {optionKey}
                              </span>
                              <Label
                                htmlFor={`option-${idx}`}
                                className="flex-1 cursor-pointer text-sm sm:text-base"
                              >
                                {getLocalizedText(option, i18n.language)}
                              </Label>
                            </div>
                          );
                        })}
                      </div>
                    </RadioGroup>
                  </div>
                ) : (
                  <Textarea
                    placeholder={t("type_answer_here")}
                    value={currentAnswer}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQuestion?.id]: e.target.value,
                      }))
                    }
                    rows={4}
                    data-testid="textarea-answer"
                    disabled={timeRemaining <= 0 || isFinalizing}
                  />
                )}

                {/* Navigation & Action Row */}
                <div className="flex items-center gap-2.5 pt-0.5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))
                    }
                    disabled={currentQuestionIndex === 0 || isFinalizing}
                    className="h-10 px-3.5 rounded-xl shrink-0"
                    data-testid="button-prev-question"
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    <span className="hidden sm:inline">{t("testUi.prev")}</span>
                  </Button>

                  <Button
                    onClick={handleSubmitAnswer}
                    disabled={
                      isSubmittingAnswer || isFinalizing || timeRemaining <= 0
                    }
                    className="flex-1 h-10 rounded-xl text-sm sm:text-base font-semibold"
                    data-testid="button-submit-answer"
                  >
                    {isSubmittingAnswer || isFinalizing ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        {t("evaluating")}
                      </>
                    ) : currentQuestionIndex < totalQuestions - 1 ? (
                      t("next_question")
                    ) : (
                      t("finish_test")
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setCurrentQuestionIndex((prev) =>
                        Math.min(totalQuestions - 1, prev + 1),
                      )
                    }
                    disabled={
                      currentQuestionIndex >= totalQuestions - 1 || isFinalizing
                    }
                    className="h-10 px-3.5 rounded-xl shrink-0"
                    data-testid="button-skip-next"
                  >
                    <span className="hidden sm:inline">{t("testUi.next")}</span>
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            </Card>
          </div>

          {/* QUESTION NAVIGATOR: Below Question on Mobile (order-3), Bottom-Right on Desktop */}
          <aside
            className={`order-3 w-full lg:col-start-2 ${
              endTime ? "lg:row-start-2" : "lg:row-start-1"
            }`}
          >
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
                  const isAnswered = answeredQuestionNumbers.has(num);
                  const isMarked = markedQuestionNumbers.has(num);
                  const isCurrent = activeQuestionNumber === num;

                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setCurrentQuestionIndex(idx)}
                      data-testid={`nav-question-${num}`}
                      title={`Question ${num}${isAnswered ? " (Answered)" : ""}${
                        isMarked ? " (Marked for Review)" : ""
                      }`}
                      className={`relative mx-auto flex h-10 w-10 items-center justify-center rounded-full border text-sm font-semibold transition-all ${
                        isAnswered
                          ? `bg-emerald-500 text-white border-emerald-600 shadow-sm hover:bg-emerald-600 ${
                              isCurrent ? "ring-2 ring-offset-2 ring-primary" : ""
                            }`
                          : isMarked
                            ? `bg-amber-500 text-white border-amber-600 shadow-sm hover:bg-amber-600 ${
                                isCurrent ? "ring-2 ring-offset-2 ring-primary" : ""
                              }`
                            : isCurrent
                              ? "bg-primary text-primary-foreground border-primary ring-2 ring-primary/30 shadow-sm"
                              : "bg-muted/40 text-foreground border-border hover:border-primary/60 hover:bg-primary/5"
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
                  {t("testUi.answered")} ({answeredQuestionNumbers.size})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  {t("testUi.marked")} ({markedQuestionNumbers.size})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                  {t("testUi.current")} (Q{activeQuestionNumber})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full border border-border bg-muted/50" />
                  {t("testUi.pending")} (
                  {Math.max(0, totalQuestions - answeredQuestionNumbers.size)})
                </span>
              </div>

              <div className="flex flex-col gap-2 pt-0.5">
                {nextUnansweredIndex !== -1 &&
                  nextUnansweredIndex !== currentQuestionIndex && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCurrentQuestionIndex(nextUnansweredIndex)}
                      className="w-full h-9 rounded-xl text-xs font-semibold"
                    >
                      {t("testUi.jumpNextUnanswered", {
                        num: nextUnansweredIndex + 1,
                      })}
                    </Button>
                  )}

                {answeredQuestionNumbers.size > 0 && (
                  <Button
                    type="button"
                    onClick={() => {
                      void finalizeSubmission("manual");
                    }}
                    disabled={isFinalizing || isSubmittingAnswer}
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
    </div>
  );
}
