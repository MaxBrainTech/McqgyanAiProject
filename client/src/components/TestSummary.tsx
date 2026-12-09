// import { Card } from "@/components/ui/card";
// import { Button } from "@/components/ui/button";
// import { Trophy, Target, TrendingUp, Home } from "lucide-react";
// import { motion } from "framer-motion";
// import { useEffect } from "react";
// import { useTranslation } from "react-i18next";

// interface TestSummaryProps {
//   totalScore: number;
//   totalQuestions: number;
//   correctAnswers: number;
//   subject: string;
//   onNewTest: () => void;
//   onHome: () => void;
// }

// export default function TestSummary({
//   totalScore,
//   totalQuestions,
//   correctAnswers,
//   subject,
//   onNewTest,
//   onHome,
// }: TestSummaryProps) {

//   const { t } = useTranslation();

//   const percentage =
//     totalQuestions > 0
//       ? ((totalScore / (totalQuestions * 10)) * 100).toFixed(0)
//       : "0";

//   const accuracy =
//     totalQuestions > 0
//       ? ((correctAnswers / totalQuestions) * 100).toFixed(0)
//       : "0";

//   useEffect(() => {

//     const savedScores = localStorage.getItem("langbuddy_scores");
//     const scores = savedScores ? JSON.parse(savedScores) : [];

//     const newEntry = {
//       language: subject
//         ? subject.charAt(0).toUpperCase() + subject.slice(1)
//         : "Unknown",
//       score: totalScore,
//       totalQuestions,
//       date: new Date().toLocaleString(),
//     };

//     scores.unshift(newEntry);
//     scores.sort((a: any, b: any) => b.score - a.score);

//     const topScores = scores.slice(0, 5);

//     localStorage.setItem("langbuddy_scores", JSON.stringify(topScores));

//   }, [totalScore, totalQuestions, subject]);

//   return (
//     <motion.div
//       initial={{ opacity: 0, scale: 0.95 }}
//       animate={{ opacity: 1, scale: 1 }}
//       transition={{ duration: 0.4 }}
//       className="max-w-2xl mx-auto"
//     >

//       <Card className="p-8">

//         <div className="text-center space-y-6">

//           <div className="inline-flex p-4 bg-primary/10 rounded-full">
//             <Trophy className="w-16 h-16 text-primary" />
//           </div>

//           <div>

//             <h1 className="text-3xl font-bold mb-2">
//               {t("test_complete")}
//             </h1>

//             <p className="text-lg text-muted-foreground">
//               {t("great_work")} {subject || t("quiz")}
//             </p>

//           </div>

//           <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-6">

//             <Card className="p-4 bg-primary/5">

//               <div className="flex flex-col items-center gap-2">

//                 <Target className="w-8 h-8 text-primary" />

//                 <p className="text-base text-muted-foreground">
//                   {t("total_score")}
//                 </p>

//                 <p className="text-3xl font-bold text-primary">
//                   {totalScore}/{totalQuestions * 10}
//                 </p>

//               </div>

//             </Card>

//             <Card className="p-4 bg-accent/5">

//               <div className="flex flex-col items-center gap-2">

//                 <TrendingUp className="w-8 h-8 text-accent" />

//                 <p className="text-base text-muted-foreground">
//                   {t("accuracy")}
//                 </p>

//                 <p className="text-3xl font-bold text-accent">
//                   {accuracy}%
//                 </p>

//               </div>

//             </Card>

//             <Card className="p-4 bg-green-50 dark:bg-green-950/20">

//               <div className="flex flex-col items-center gap-2">

//                 <Trophy className="w-8 h-8 text-green-600 dark:text-green-400" />

//                 <p className="text-base text-muted-foreground">
//                   {t("correct")}
//                 </p>

//                 <p className="text-3xl font-bold text-green-600 dark:text-green-400">
//                   {correctAnswers}/{totalQuestions}
//                 </p>

//               </div>

//             </Card>

//           </div>

//           <div className="bg-muted/50 p-6 rounded-xl">

//             <p className="text-lg font-medium">

//               {parseInt(percentage) >= 80
//                 ? t("outstanding")
//                 : parseInt(percentage) >= 60
//                 ? t("good_progress")
//                 : t("keep_practicing")}

//             </p>

//           </div>

//           <div className="flex flex-col sm:flex-row gap-3 pt-4">

//             <Button
//               onClick={onNewTest}
//               size="lg"
//               className="flex-1 text-base"
//             >
//               {t("try_another_test")}
//             </Button>

//             <Button
//               onClick={onHome}
//               variant="outline"
//               size="lg"
//               className="flex-1 text-base"
//             >
//               <Home className="w-4 h-4 mr-2" />
//               {t("back_home")}
//             </Button>

//           </div>

//         </div>

//       </Card>

//     </motion.div>
//   );
// }


import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  Home,
  ListChecks,
  RotateCcw,
  Target,
  TrendingUp,
  Trophy,
  XCircle,
} from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { getAuth } from "firebase/auth";
import { authFetch } from "@/lib/authSession";
import { getSubjectLabel, getSubjectTestTitle } from "@/lib/quizText";
import ScoreHistoryReportDialog from "@/components/ScoreHistoryReportDialog";
import {
  buildLearningInsights,
  buildSubjectBreakdown,
  loadScoreHistory,
  normalizeScoreEntry,
  saveScoreHistoryEntry,
  syncScoreHistoryEntry,
  type ScoreHistoryEntry,
  type ScoreQuestionPaperItem,
  type ScoreQuestionPaperSnapshot,
} from "@/lib/scoreHistory";

interface TestSummaryProps {
  totalScore: number;
  totalQuestions: number;
  correctAnswers: number;
  subject: string;
  classLevel?: number;
  difficulty?: string;
  mode?: string;
  language?: string;
  questionReview?: ScoreQuestionPaperItem[];
  scoreEntryId?: string;
  onRetest?: () => void;
  onNewTest: () => void;
  onHome: () => void;
}

export default function TestSummary({
  totalScore,
  totalQuestions,
  correctAnswers,
  subject,
  classLevel = 0,
  difficulty,
  mode,
  language,
  questionReview = [],
  scoreEntryId,
  onRetest,
  onNewTest,
  onHome,
}: TestSummaryProps) {
  const { t, i18n } = useTranslation();
  const didSaveResult = useRef(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [showQuestionReview, setShowQuestionReview] = useState(false);
  const [historyEntries, setHistoryEntries] = useState<ScoreHistoryEntry[]>(() => loadScoreHistory());
  const [studentName, setStudentName] = useState<string>(() => {
    const user = getAuth().currentUser;
    return user?.displayName?.trim() || user?.email?.split("@")[0] || "";
  });
  const [studentEmail, setStudentEmail] = useState<string>(() => {
    const user = getAuth().currentUser;
    return user?.email?.trim() || "";
  });

  useEffect(() => {
    const user = getAuth().currentUser;
    if (!user?.uid) return;

    let cancelled = false;
    const fallbackName = user.displayName?.trim() || user.email?.split("@")[0] || "";
    const fallbackEmail = user.email?.trim() || "";
    if (fallbackName) setStudentName((prev) => prev || fallbackName);
    if (fallbackEmail) setStudentEmail((prev) => prev || fallbackEmail);

    (async () => {
      try {
        const res = await authFetch(`/api/student-profile?userId=${encodeURIComponent(user.uid)}`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const profileName = String(data?.fullName ?? "").trim();
        const profileEmail = String(data?.email ?? "").trim();
        if (!cancelled) {
          if (profileName) setStudentName(profileName);
          if (profileEmail) setStudentEmail(profileEmail);
        }
      } catch {
        // Keep auth fallback values
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpenReport = () => {
    const list = loadScoreHistory();
    if (list && list.length > 0) {
      setHistoryEntries(list);
    }
    setReportOpen(true);
  };

  // Calculate attempted vs unattempted metrics
  const attemptedQuestions =
    questionReview.length > 0
      ? questionReview.length
      : Math.min(totalQuestions, Math.max(correctAnswers, Math.round(totalScore / 10)));
  const isEndedEarly = attemptedQuestions < totalQuestions;
  const unattemptedQuestions = Math.max(0, totalQuestions - attemptedQuestions);
  const incorrectAnswers = Math.max(0, attemptedQuestions - correctAnswers);

  const maxScore = totalQuestions * 10;
  const attemptedMaxScore = attemptedQuestions * 10;

  // Percentage on entire test
  const overallPercentage =
    totalQuestions > 0 ? ((totalScore / maxScore) * 100).toFixed(0) : "0";
  const overallPercentageNumber = parseInt(overallPercentage, 10);

  // Accuracy on attempted questions (what the student actually answered)
  const attemptedAccuracyNumber =
    attemptedQuestions > 0 ? Math.round((correctAnswers / attemptedQuestions) * 100) : 0;
  const attemptedAccuracy = attemptedAccuracyNumber.toString();

  const completionPercentage =
    totalQuestions > 0 ? Math.round((attemptedQuestions / totalQuestions) * 100) : 0;

  const displayAccuracy = isEndedEarly
    ? attemptedAccuracy
    : totalQuestions > 0
    ? ((correctAnswers / totalQuestions) * 100).toFixed(0)
    : "0";

  // When ended early, performance is evaluated fairly on attempted questions
  const performanceEvalNumber = isEndedEarly ? attemptedAccuracyNumber : overallPercentageNumber;

  const timestamp = new Date();
  const subjectLabel = getSubjectLabel(subject, t);
  const formattedDate = timestamp.toLocaleString(
    (language || i18n.language || "en").startsWith("hi") ? "hi-IN" : "en-IN",
    {
      dateStyle: "medium",
      timeStyle: "short",
    }
  );

  const performanceKey =
    performanceEvalNumber >= 85
      ? "performance_excellent"
      : performanceEvalNumber >= 60
      ? "performance_good"
      : performanceEvalNumber >= 40
      ? "performance_average"
      : "performance_needs_improvement";

  const performanceClass =
    performanceEvalNumber >= 85
      ? "bg-green-100 text-green-800 dark:bg-green-950/50 dark:text-green-300 border border-green-300 dark:border-green-800"
      : performanceEvalNumber >= 60
      ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-950/50 dark:text-yellow-300 border border-yellow-300 dark:border-yellow-800"
      : "bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300 border border-red-300 dark:border-red-800";

  const progressClass =
    performanceEvalNumber >= 85
      ? "bg-green-500"
      : performanceEvalNumber >= 60
      ? "bg-yellow-500"
      : "bg-red-500";

  const motivationalMessage = isEndedEarly
    ? attemptedAccuracyNumber >= 80
      ? t("early_completion_high_acc", { attempted: attemptedQuestions, total: totalQuestions })
      : attemptedAccuracyNumber >= 50
      ? t("early_completion_mid_acc", { attempted: attemptedQuestions, total: totalQuestions })
      : t("early_completion_low_acc", { attempted: attemptedQuestions, total: totalQuestions })
    : overallPercentageNumber >= 80
    ? t("outstanding")
    : overallPercentageNumber >= 60
    ? t("good_progress")
    : t("keep_practicing");

  const sortedQuestionReview = useMemo(
    () =>
      [...questionReview].sort(
        (a, b) => Number(a.questionNumber || 0) - Number(b.questionNumber || 0),
      ),
    [questionReview],
  );

  useEffect(() => {
    if (didSaveResult.current) return;
    didSaveResult.current = true;

    const questionPaper: ScoreQuestionPaperSnapshot = {
      title: getSubjectTestTitle(subject, t),
      subject: subject || "quiz",
      classLevel: classLevel || null,
      difficulty,
      language: language || i18n.language || "en",
      questions: sortedQuestionReview.map((item, index) => {
        let optionsList: string[] = [];
        if (Array.isArray(item.options)) {
          optionsList = item.options;
        } else if (typeof item.options === "string" && (item.options as string).trim().length > 0) {
          try {
            const parsed = JSON.parse(item.options);
            if (Array.isArray(parsed)) optionsList = parsed;
          } catch {}
        }

        return {
          questionNumber: item.questionNumber || index + 1,
          question: item.question,
          options: optionsList,
          userAnswer: item.userAnswer || "",
          correctAnswer: item.correctAnswer || (item as any).correctOption || "",
          isCorrect: Boolean(item.isCorrect),
          explanation: item.explanation || (item as any).feedback,
          questionType: item.questionType,
        };
      }),
    };

    const newEntry = normalizeScoreEntry({
      id: scoreEntryId || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      subject: subject || "quiz",
      score: totalScore,
      maxScore,
      percentage: overallPercentageNumber,
      totalQuestions,
      correctAnswers,
      language: language || i18n.language || "en",
      classLevel: classLevel || null,
      timestamp: timestamp.toISOString(),
      date: formattedDate,
      insights: {
        recommendations: [],
        weaknesses: [],
        subjectBreakdown: [],
        classLevel: classLevel || null,
        questionPaper,
      },
    });
    const existingHistory = loadScoreHistory();
    const combinedHistory = [newEntry, ...existingHistory];
    const insights = buildLearningInsights(newEntry, combinedHistory);
    const subjectBreakdown = buildSubjectBreakdown(combinedHistory);
    const snapshot = {
      recommendations: insights.recommendations,
      weaknesses: insights.weaknesses,
      subjectBreakdown,
      classLevel: classLevel || null,
      questionPaper,
      isEndedEarly,
      attemptedQuestions,
      unattemptedQuestions,
      attemptedAccuracy: attemptedAccuracyNumber,
    };

    const saved = saveScoreHistoryEntry({
      ...newEntry,
      insights: snapshot,
    });
    if (saved && saved.length > 0) {
      setHistoryEntries(saved);
    }

    const user = getAuth().currentUser;
    if (user) {
      void syncScoreHistoryEntry(
        {
          ...newEntry,
          insights: snapshot,
        },
        {
          userId: user.uid,
          userEmail: user.email,
        },
        snapshot
      ).catch((error) => {
        console.warn("Score history sync failed", error);
      });
    }
  }, [
    attemptedAccuracyNumber,
    attemptedQuestions,
    classLevel,
    correctAnswers,
    difficulty,
    formattedDate,
    i18n.language,
    isEndedEarly,
    language,
    maxScore,
    mode,
    overallPercentageNumber,
    questionReview,
    subject,
    subjectLabel,
    t,
    timestamp,
    totalQuestions,
    totalScore,
    unattemptedQuestions,
  ]);

  const currentEntryFallback = useMemo<ScoreHistoryEntry>(() => {
    return normalizeScoreEntry({
      subject: (subject || "quiz").toLowerCase(),
      score: totalScore,
      maxScore: isEndedEarly ? attemptedMaxScore : maxScore,
      percentage: performanceEvalNumber,
      correctAnswers,
      createdAt: timestamp.toISOString(),
      date: formattedDate,
      mode,
      classLevel: classLevel || undefined,
      difficulty,
      language: language || i18n.language || "en",
      attemptedQuestions,
      totalQuestions,
      isEndedEarly,
      unattemptedQuestions,
      attemptedAccuracy: attemptedAccuracyNumber,
      questionPaper: {
        title: getSubjectTestTitle(subject, t),
        subject: subject || "quiz",
        classLevel: classLevel || null,
        difficulty,
        language: language || i18n.language || "en",
        questions: questionReview,
      },
    });
  }, [
    subject,
    totalScore,
    isEndedEarly,
    attemptedMaxScore,
    maxScore,
    performanceEvalNumber,
    correctAnswers,
    timestamp,
    formattedDate,
    mode,
    classLevel,
    difficulty,
    language,
    i18n.language,
    attemptedQuestions,
    totalQuestions,
    unattemptedQuestions,
    attemptedAccuracyNumber,
    questionReview,
    t,
  ]);

  const dialogEntries = useMemo(() => {
    if (historyEntries.length > 0) return historyEntries;
    return [currentEntryFallback];
  }, [historyEntries, currentEntryFallback]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
      className="mx-auto max-w-5xl"
    >
      <Card className="overflow-hidden border-0 bg-card/95 shadow-2xl">
        <div className="bg-gradient-to-br from-primary/15 via-background to-accent/10 p-4 sm:p-5 border-b border-border/60">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            {/* Left Side: Trophy + Summary Title + View Full Report */}
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="inline-flex rounded-2xl bg-primary/10 p-3 shadow-inner shrink-0">
                <Trophy className="h-8 w-8 text-primary sm:h-9 sm:w-9" />
              </div>

              <div className="space-y-1.5 min-w-0">
                <div>
                  <h1 className="text-lg font-semibold sm:text-2xl leading-tight">
                    {isEndedEarly ? t("test_ended_early_header") : t("test_complete")}
                  </h1>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    {getSubjectTestTitle(subject, t)}
                  </p>
                  {(studentName || studentEmail) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                      {studentName && (
                        <span className="font-semibold text-foreground">{studentName}</span>
                      )}
                      {studentName && studentEmail && <span aria-hidden="true">•</span>}
                      {studentEmail && <span className="break-all">{studentEmail}</span>}
                    </div>
                  )}
                </div>

                <Button
                  onClick={handleOpenReport}
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-full border-blue-200 bg-white/90 px-3.5 text-xs font-semibold text-blue-700 shadow-sm transition-all hover:-translate-y-0.5 hover:bg-white hover:text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
                >
                  <FileText className="mr-1.5 h-3.5 w-3.5" />
                  {t("view_full_report")}
                  <ArrowRight className="ml-1.5 h-3 w-3" />
                </Button>
              </div>
            </div>

            {/* Right Side: Subject, Language, Date & Time */}
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 rounded-2xl border bg-background/85 backdrop-blur px-4 py-3 shrink-0">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{t("result_subject")}</p>
                <p className="text-sm font-semibold text-foreground">{subjectLabel}</p>
              </div>
              <div className="h-7 w-px bg-border hidden sm:block" />
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{t("result_language")}</p>
                <p className="text-sm font-semibold text-foreground">
                  {(language || i18n.language || "en").startsWith("hi")
                    ? t("language_hindi")
                    : t("language_english")}
                </p>
              </div>
              <div className="h-7 w-px bg-border hidden sm:block" />
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{t("result_date_time")}</p>
                <p className="text-sm font-semibold text-foreground whitespace-nowrap">{formattedDate}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {/* Test Ended Early Notice Banner */}
          {isEndedEarly && (
            <div className="rounded-xl border border-amber-300 bg-amber-50/80 px-3.5 py-2.5 text-amber-950 shadow-sm dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
              <div className="flex items-start gap-2.5">
                <div className="rounded-lg bg-amber-200/70 p-1.5 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 flex-shrink-0 mt-0.5">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div className="space-y-0.5 flex-1">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="font-bold text-sm text-amber-900 dark:text-amber-200">
                      {t("test_ended_early_title")}
                    </h3>
                    <Badge
                      variant="outline"
                      className="border-amber-400 bg-amber-100 font-semibold text-[11px] text-amber-800 dark:bg-amber-900/60 dark:text-amber-300"
                    >
                      {t("ended_at_question", { current: attemptedQuestions, total: totalQuestions })}
                    </Badge>
                  </div>
                  <p className="text-xs leading-snug text-amber-900/80 dark:text-amber-200/90">
                    {t("test_ended_early_notice", {
                      attempted: attemptedQuestions,
                      total: totalQuestions,
                      unattempted: unattemptedQuestions,
                    })}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Top 3 Metric Cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Card className="rounded-xl border border-primary/15 bg-primary/5 p-3.5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Target className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">{t("total_score")}</p>
                  <p className="text-xl font-bold text-primary leading-tight">
                    {totalScore}/{maxScore}
                  </p>
                  {isEndedEarly && (
                    <p className="text-[11px] text-muted-foreground">
                      {t("score_earned_early", { points: totalScore, max: attemptedMaxScore })}
                    </p>
                  )}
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
                    {isEndedEarly ? t("accuracy_attempted") : t("accuracy")}
                  </p>
                  <p className="text-xl font-bold text-accent leading-tight">{displayAccuracy}%</p>
                  <p className="text-[11px] text-muted-foreground">
                    {correctAnswers}/{attemptedQuestions} {t("correct")}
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
                  <p className="text-xs font-medium text-muted-foreground">{t("correct")}</p>
                  <p className="text-xl font-bold text-green-600 dark:text-green-400 leading-tight">
                    {correctAnswers}/{attemptedQuestions}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {isEndedEarly ? t("in_attempted_questions") : t("out_of_total")}
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* Detailed Question Breakdown Grid */}
          {isEndedEarly ? (
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
              <Card className="rounded-xl border bg-card px-3 py-2.5 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="h-5 w-5 text-primary flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground truncate">{t("total_questions")}</p>
                    <p className="text-lg font-bold">{totalQuestions}</p>
                  </div>
                </div>
              </Card>

              <Card className="rounded-xl border bg-card px-3 py-2.5 shadow-sm border-blue-200/80 bg-blue-50/30 dark:border-blue-900/40 dark:bg-blue-950/10">
                <div className="flex items-center gap-2.5">
                  <HelpCircle className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground truncate">{t("attempted_questions")}</p>
                    <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
                      {attemptedQuestions}
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="rounded-xl border bg-card px-3 py-2.5 shadow-sm border-green-200/80 bg-green-50/30 dark:border-green-900/40 dark:bg-green-950/10">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground truncate">{t("correct_answers")}</p>
                    <p className="text-lg font-bold text-green-600">
                      {correctAnswers}
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="rounded-xl border bg-card px-3 py-2.5 shadow-sm border-amber-200/80 bg-amber-50/30 dark:border-amber-900/40 dark:bg-amber-950/10">
                <div className="flex items-center gap-2.5">
                  <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground truncate">{t("unattempted_questions")}</p>
                    <p className="text-lg font-bold text-amber-600 dark:text-amber-400">
                      {unattemptedQuestions}
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Card className="rounded-xl border bg-card px-3.5 py-2.5 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-xs text-muted-foreground">{t("total_questions")}</p>
                    <p className="text-lg font-bold">{totalQuestions}</p>
                  </div>
                </div>
              </Card>
              <Card className="rounded-xl border bg-card px-3.5 py-2.5 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="text-xs text-muted-foreground">{t("correct_answers")}</p>
                    <p className="text-lg font-bold text-green-600">{correctAnswers}</p>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* Performance & Score Bar */}
          <div className="rounded-xl border bg-card px-4 py-3 shadow-sm">
            <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-baseline gap-2.5">
                <p className="text-xs sm:text-sm text-muted-foreground">
                  {isEndedEarly ? t("accuracy_on_attempted") : t("percentage")}:
                </p>
                <p className="text-xl sm:text-2xl font-bold">
                  {isEndedEarly ? attemptedAccuracy : overallPercentage}%
                </p>
              </div>
              <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${performanceClass}`}>
                {t("performance")}: {t(performanceKey)}{" "}
                {isEndedEarly ? `(${t("attempted_only")})` : ""}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full transition-all duration-700 ${progressClass}`}
                style={{ width: `${Math.min(100, Math.max(0, performanceEvalNumber))}%` }}
              />
            </div>
            {isEndedEarly && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs sm:text-sm text-muted-foreground">
                <span>
                  {t("test_completion")}:{" "}
                  <strong className="text-foreground">{completionPercentage}%</strong> (
                  {attemptedQuestions}/{totalQuestions} {t("questions")})
                </span>
                <span>
                  {t("unattempted_questions")}:{" "}
                  <strong className="text-amber-600 dark:text-amber-400 font-bold">
                    {unattemptedQuestions}
                  </strong>
                </span>
              </div>
            )}
          </div>

          {/* Motivational Message */}
          <div className="rounded-xl bg-muted/50 px-4 py-3">
            <p className="text-sm sm:text-base font-medium leading-snug">
              {motivationalMessage}
            </p>
          </div>

          {/* Detailed Question Review Section */}
          {questionReview.length > 0 && (
            <div className="rounded-2xl border bg-card p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="h-5 w-5 text-primary" />
                  <h3 className="text-base sm:text-lg font-semibold">{t("question_review")}</h3>
                  <Badge variant="secondary" className="text-xs">
                    {attemptedQuestions} {t("attempted_of")} {totalQuestions}
                  </Badge>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowQuestionReview((prev) => !prev)}
                  data-testid="button-toggle-question-review"
                  className="h-8 rounded-xl px-3 text-xs font-semibold"
                >
                  {showQuestionReview ? t("testUi.hideQuestions") : t("testUi.viewQuestions")}
                </Button>
              </div>

              {showQuestionReview && (
              <div className="space-y-3 pt-1">
                {sortedQuestionReview.map((item, index) => (
                  <div
                    key={index}
                    className={`rounded-xl border p-4 transition-colors ${
                      item.isCorrect
                        ? "border-green-200 bg-green-50/50 dark:border-green-900/60 dark:bg-green-950/20"
                        : "border-red-200 bg-red-50/50 dark:border-red-900/60 dark:bg-red-950/20"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold">
                          {t("question")} {item.questionNumber || index + 1}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            item.isCorrect
                              ? "bg-green-100 text-green-700 dark:bg-green-900/60 dark:text-green-300"
                              : "bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-300"
                          }`}
                        >
                          {item.isCorrect ? (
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
                        {item.isCorrect ? "+10" : "0"} {t("points")}
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-medium text-foreground leading-relaxed">
                      {item.question}
                    </p>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                      <div className="rounded-lg border bg-background/80 p-2.5">
                        <span className="text-muted-foreground block text-[11px] mb-0.5">
                          {t("your_answer")}:
                        </span>
                        <span
                          className={`font-semibold ${
                            item.isCorrect
                              ? "text-green-700 dark:text-green-400"
                              : "text-red-700 dark:text-red-400"
                          }`}
                        >
                          {item.userAnswer || t("not_answered")}
                        </span>
                      </div>
                      <div className="rounded-lg border bg-background/80 p-2.5">
                        <span className="text-muted-foreground block text-[11px] mb-0.5">
                          {t("correct_answer")}:
                        </span>
                        <span className="font-semibold text-green-700 dark:text-green-400">
                          {item.correctAnswer}
                        </span>
                      </div>
                    </div>

                    {item.explanation && (
                      <div className="mt-2.5 rounded-lg bg-muted/50 p-2.5 text-xs leading-relaxed text-muted-foreground">
                        <strong className="text-foreground">{t("explanation")} </strong>
                        {item.explanation}
                      </div>
                    )}
                  </div>
                ))}

                {/* Unattempted Questions Notice Card */}
                {unattemptedQuestions > 0 && (
                  <div className="rounded-xl border border-dashed border-amber-300/80 bg-amber-50/40 dark:border-amber-800/60 dark:bg-amber-950/10 p-4 text-center">
                    <div className="flex items-center justify-center gap-2 text-amber-800 dark:text-amber-300">
                      <Clock className="h-4 w-4" />
                      <p className="text-sm font-semibold">
                        {t("questions_unattempted_card", {
                          start: attemptedQuestions + 1,
                          end: totalQuestions,
                          count: unattemptedQuestions,
                        })}
                      </p>
                    </div>
                  </div>
                )}
              </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col gap-3 pt-1 sm:flex-row">
            <Button
              onClick={handleOpenReport}
              className="h-11 flex-1 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-primary px-5 text-sm sm:text-base font-semibold text-white shadow-sm transition-all hover:opacity-95 hover:shadow-md hover:-translate-y-0.5"
            >
              <FileText className="mr-2 h-4 w-4" />
              {t("view_full_report")}
            </Button>

            {onRetest ? (
              <Button
                onClick={onRetest}
                variant="outline"
                data-testid="button-retest"
                className="h-11 flex-1 rounded-xl px-5 text-sm sm:text-base font-semibold border-primary/40 text-primary hover:bg-primary/5"
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                {t("testUi.retest")}
              </Button>
            ) : (
              <Button
                onClick={onNewTest}
                variant="outline"
                className="h-11 flex-1 rounded-xl px-5 text-sm sm:text-base font-semibold"
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                {t("try_another_test")}
              </Button>
            )}

            <Button
              onClick={onHome}
              variant="outline"
              className="h-11 flex-1 rounded-xl px-5 text-sm sm:text-base font-semibold"
            >
              <Home className="mr-2 h-4 w-4" />
              {t("back_home")}
            </Button>
          </div>
        </div>
      </Card>

      <ScoreHistoryReportDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        entries={dialogEntries}
        activeClassLevel={classLevel || undefined}
        studentName={studentName}
        studentEmail={studentEmail}
      />
    </motion.div>
  );
}
