import { type FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CircleAlert,
  Clock3,
  Languages,
  Loader2,
  Lock,
  Pencil,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import PreTestDisclaimerModal from "@/components/PreTestDisclaimerModal";
import { usePlanQuota } from "@/hooks/usePlanQuota";
import { useTranslation } from "react-i18next";

interface ChapterOption {
  id: string;
  title: string;
  description?: string;
}

function extractTopicText(
  value: unknown,
  medium: "english" | "hindi",
): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    const obj = value as Record<string, string | undefined>;
    const preferred =
      medium === "hindi" ? obj.hindi ?? obj.hi : obj.english ?? obj.en;
    return preferred || obj.english || obj.en || obj.hindi || obj.hi || "";
  }
  return "";
}

interface LanguageMcqSetupProps {
  initialClassLevel?: number;
  profileBoard?: string | null;
  profileMedium?: string | null;
  availableLanguages?: string[];
  onEditProfile?: () => void;
  onBack: () => void;
}

const LANGUAGE_LABELS: Record<string, string> = {
  english: "English",
  french: "French",
  german: "German",
  italian: "Italian",
};

export default function LanguageMcqSetup({
  initialClassLevel = 6,
  profileBoard,
  profileMedium,
  availableLanguages = ["english", "french", "german", "italian"],
  onEditProfile,
  onBack,
}: LanguageMcqSetupProps) {
  const navigate = useNavigate();

  const resolvedClass = Number(initialClassLevel) > 0 ? Number(initialClassLevel) : 6;
  const resolvedBoard = (profileBoard || "CBSE").trim().toUpperCase();
  const resolvedMedium: "english" | "hindi" =
    (profileMedium || "").trim().toLowerCase().includes("hindi")
      ? "hindi"
      : "english";

  const languageList = useMemo(
    () =>
      availableLanguages.length > 0
        ? availableLanguages
        : ["english", "french", "german", "italian"],
    [availableLanguages],
  );

  const [selectedLanguage, setSelectedLanguage] = useState<string>(languageList[0]);
  const [chapters, setChapters] = useState<ChapterOption[]>([]);
  const [isLoadingChapters, setIsLoadingChapters] = useState<boolean>(false);
  const [selectedChapterId, setSelectedChapterId] = useState<string>("");
  const [topicSearch, setTopicSearch] = useState<string>("");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard" | "mixed">("medium");
  const [questionCount, setQuestionCount] = useState<10 | 20 | 30>(10);
  const [localError, setLocalError] = useState<string>("");
  const [pendingTestConfig, setPendingTestConfig] = useState<any>(null);
  const [isStartingTest, setIsStartingTest] = useState(false);
  const { i18n } = useTranslation();
  const isHi = i18n.language?.toLowerCase().startsWith("hi");
  const {
    isAuthenticated: hasPlanAuth,
    plan: activePlan,
    limits: planLimits,
    remaining: planRemaining,
    isDifficultyLocked,
    isDifficultyExhausted,
  } = usePlanQuota();

  useEffect(() => {
    if (!hasPlanAuth) return;
    if (isDifficultyLocked(difficulty) || isDifficultyExhausted(difficulty, 10)) {
      if (!isDifficultyLocked("easy") && !isDifficultyExhausted("easy", 10)) {
        setDifficulty("easy");
      } else if (!isDifficultyLocked("medium") && !isDifficultyExhausted("medium", 10)) {
        setDifficulty("medium");
      }
    }
  }, [hasPlanAuth, activePlan, difficulty, planRemaining.easy, planRemaining.medium, planRemaining.total]);

  useEffect(() => {
    if (!hasPlanAuth) return;
    const maxAllowed = Math.min(planRemaining[difficulty], planRemaining.total);
    if (questionCount > maxAllowed) {
      if (maxAllowed >= 20) setQuestionCount(20);
      else if (maxAllowed >= 10) setQuestionCount(10);
    }
  }, [hasPlanAuth, difficulty, questionCount, planRemaining.easy, planRemaining.medium, planRemaining.hard, planRemaining.mixed, planRemaining.total]);

  useEffect(() => {
    if (!languageList.includes(selectedLanguage)) {
      setSelectedLanguage(languageList[0]);
    }
  }, [languageList, selectedLanguage]);

  useEffect(() => {
    if (!selectedLanguage) return;

    let cancelled = false;
    setIsLoadingChapters(true);
    setLocalError("");

    const params = new URLSearchParams();
    params.set("classLevel", String(resolvedClass));
    params.set("board", resolvedBoard);

    fetch(`/api/chapters/${encodeURIComponent(selectedLanguage)}?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (!Array.isArray(data)) {
          setChapters([]);
          setSelectedChapterId("");
          return;
        }
        const mapped: ChapterOption[] = data.map((ch: any) => ({
          id: String(ch.id),
          title: extractTopicText(ch.title, resolvedMedium),
          description: extractTopicText(ch.description, resolvedMedium) || undefined,
        }));
        setChapters(mapped);
        setSelectedChapterId((prev) =>
          mapped.some((c) => c.id === prev) ? prev : mapped[0]?.id || "",
        );
      })
      .catch((err) => {
        if (!cancelled) {
          console.error("Failed to fetch language chapters:", err);
          setChapters([]);
          setSelectedChapterId("");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingChapters(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLanguage, resolvedClass, resolvedBoard]);

  const filteredChapters = useMemo(() => {
    const query = topicSearch.trim().toLowerCase();
    if (!query) return chapters;
    return chapters.filter(
      (ch) =>
        ch.title.toLowerCase().includes(query) ||
        (ch.description && ch.description.toLowerCase().includes(query)),
    );
  }, [chapters, topicSearch]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLocalError("");

    if (!selectedLanguage) {
      setLocalError("Please choose a language to practice.");
      return;
    }

    if (!selectedChapterId) {
      setLocalError("Please select a predefined topic to start your practice test.");
      return;
    }

    if (
      hasPlanAuth &&
      (isDifficultyLocked(difficulty) || isDifficultyExhausted(difficulty, questionCount))
    ) {
      setLocalError(
        isDifficultyLocked(difficulty)
          ? isHi
            ? `आपके ${activePlan.toUpperCase()} प्लान में ${difficulty.toUpperCase()} प्रश्न बंद हैं। कृपया Standard प्लान चुनें।`
            : `${difficulty.toUpperCase()} questions are locked on your ${activePlan.toUpperCase()} plan. Please upgrade to Standard.`
          : isHi
            ? `आपके ${activePlan.toUpperCase()} प्लान में ${difficulty} के केवल ${planRemaining[difficulty]} प्रश्न शेष हैं (${questionCount} नहीं बना सकते)। कृपया कम प्रश्न चुनें या प्लान अपग्रेड करें।`
            : `Only ${planRemaining[difficulty]} ${difficulty} questions remaining on your ${activePlan.toUpperCase()} plan (cannot generate ${questionCount}). Select fewer questions or upgrade your plan.`,
      );
      return;
    }

    const parsedChapterId = Number(selectedChapterId);
    setPendingTestConfig({
      mode: "language",
      language: resolvedMedium,
      testLanguage: resolvedMedium,
      subjectLanguage: selectedLanguage,
      class: resolvedClass,
      difficulty,
      testType: "mcq",
      testLength: questionCount,
      chapter: Number.isFinite(parsedChapterId)
        ? parsedChapterId
        : selectedChapterId,
    });
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="outline"
          type="button"
          onClick={onBack}
          className="
            group flex items-center gap-2
            rounded-full px-4 py-2
            bg-white dark:bg-gray-900
            border border-gray-300 dark:border-gray-700
            shadow-md transition-all duration-200
            hover:shadow-xl hover:scale-[1.03] active:scale-[0.96]
          "
          data-testid="button-language-mcq-back"
        >
          <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1" />
          <span>Back</span>
        </Button>

        <Badge variant="secondary" className="gap-1.5 px-3 py-1 text-xs font-semibold">
          <Languages className="h-3.5 w-3.5 text-primary" />
          Language MCQ Practice
        </Badge>
      </div>

      <Card className="overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-lg bg-white dark:bg-slate-900">
        <form onSubmit={handleSubmit} className="p-5 sm:p-8 space-y-6">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                <Sparkles className="h-3.5 w-3.5" />
                Language MCQ Setup
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                Build Your Language Practice Test
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Select a language, pick a predefined topic, and start your MCQ quiz.
              </p>
            </div>
            <Badge variant="outline" className="font-mono text-xs px-2.5 py-1">
              01 / 01
            </Badge>
          </div>

          {/* Academic Profile (Left) + Language Selector (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8 rounded-2xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/25 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400">
                    <UserCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      Your Academic Profile
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Board, Class & Medium are loaded from your profile
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (onEditProfile) {
                      onEditProfile();
                    } else {
                      navigate("/profile");
                    }
                  }}
                  data-testid="button-language-edit-profile"
                  className="h-9 rounded-xl border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 gap-1.5 font-semibold"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Profile
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Board
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {resolvedBoard}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Class
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    Class {resolvedClass}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Medium
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {resolvedMedium === "hindi" ? "Hindi (हिंदी)" : "English"}
                  </span>
                </div>
              </div>
            </div>

            {/* Language Selector */}
            <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 flex flex-col justify-between gap-2">
              <label className="space-y-2 block">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                  Language
                </span>
                <select
                  className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  data-testid="select-language-subject"
                >
                  {languageList.map((lang) => (
                    <option key={lang} value={lang}>
                      {LANGUAGE_LABELS[lang] || lang}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Predefined topics update automatically for {LANGUAGE_LABELS[selectedLanguage] || selectedLanguage}.
              </p>
            </div>
          </div>

          {/* Predefined Topics */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600/10 text-indigo-600 dark:text-indigo-400">
                  <BookOpen className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Predefined Topics ({LANGUAGE_LABELS[selectedLanguage] || selectedLanguage})
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Choose a topic tailored to Class {resolvedClass} ({resolvedBoard})
                  </p>
                </div>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  placeholder="Search predefined topics..."
                  className="pl-9 h-9 rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-sm"
                  data-testid="input-search-language-topics"
                />
              </div>
            </div>

            {isLoadingChapters ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                Loading {LANGUAGE_LABELS[selectedLanguage] || selectedLanguage} topics...
              </div>
            ) : filteredChapters.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No predefined topics matched your search.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {filteredChapters.map((chapter) => {
                  const selected = selectedChapterId === chapter.id;
                  return (
                    <button
                      type="button"
                      key={chapter.id}
                      onClick={() => setSelectedChapterId(chapter.id)}
                      data-testid={`language-topic-${chapter.id}`}
                      className={`text-left rounded-xl border p-3 transition-all flex items-start justify-between gap-2 ${
                        selected
                          ? "border-blue-600 bg-blue-50/80 dark:bg-blue-950/40 ring-1 ring-blue-600"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300"
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {chapter.title}
                        </p>
                        {chapter.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {chapter.description}
                          </p>
                        )}
                      </div>
                      {selected && (
                        <span className="h-5 w-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Difficulty & Question Count (10, 20, 30 only) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                Difficulty
              </span>
              <div
                className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                role="group"
                aria-label="Choose difficulty"
              >
                {(["easy", "medium", "hard", "mixed"] as const).map((level) => {
                  const locked = hasPlanAuth && isDifficultyLocked(level);
                  const exhausted = hasPlanAuth && !locked && isDifficultyExhausted(level, 10);
                  const disabled = locked || exhausted;
                  return (
                    <button
                      type="button"
                      key={level}
                      disabled={disabled}
                      aria-pressed={difficulty === level}
                      onClick={() => {
                        if (!disabled) setDifficulty(level);
                      }}
                      data-testid={`select-language-difficulty-${level}`}
                      className={`h-10 rounded-xl border text-sm font-semibold capitalize transition-all flex items-center justify-center gap-1.5 ${
                        locked
                          ? "border-dashed border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/40 text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-65"
                          : exhausted
                            ? "border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20 text-amber-500 cursor-not-allowed opacity-70"
                            : difficulty === level
                              ? "border-blue-600 bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-sm"
                              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-300"
                      }`}
                    >
                      {locked && <Lock className="h-3.5 w-3.5 shrink-0" />}
                      <span>{level}</span>
                      {hasPlanAuth && !locked && (
                        <span className="text-[10px] opacity-80 font-medium">
                          ({planRemaining[level]})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {hasPlanAuth && (isDifficultyLocked("hard") || isDifficultyExhausted(difficulty, questionCount)) && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  <span>
                    {isDifficultyExhausted(difficulty, questionCount)
                      ? isHi
                        ? `आपके ${activePlan.toUpperCase()} प्लान में ${difficulty} प्रश्नों का मासिक कोटा: ${planRemaining[difficulty]}/${planLimits[difficulty]} शेष।`
                        : `Remaining ${difficulty} quota on ${activePlan.toUpperCase()} plan: ${planRemaining[difficulty]}/${planLimits[difficulty]} left this month.`
                      : isHi
                        ? `आपके ${activePlan.toUpperCase()} प्लान में Hard/Mixed प्रश्न बंद हैं। आप Standard प्लान से Hard प्रश्न शुरू कर सकते हैं।`
                        : `Hard & Mixed questions are locked on your ${activePlan.toUpperCase()} plan. Start Hard questions with the Standard plan.`}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate("/pricing")}
                    className="font-bold text-blue-700 underline underline-offset-2 dark:text-blue-300"
                  >
                    {isHi ? "प्लान अपग्रेड करें" : "Upgrade Plan"}
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                Number of questions
              </span>
              <div
                className="grid grid-cols-3 gap-2"
                role="group"
                aria-label="Choose number of questions"
              >
                {([10, 20, 30] as const).map((count) => {
                  const countDisabled =
                    hasPlanAuth && isDifficultyExhausted(difficulty, count);
                  return (
                    <button
                      type="button"
                      key={count}
                      disabled={countDisabled}
                      aria-pressed={questionCount === count}
                      onClick={() => {
                        if (!countDisabled) setQuestionCount(count);
                      }}
                      data-testid={`select-language-count-${count}`}
                      className={`h-10 rounded-xl border text-xs sm:text-sm font-semibold transition-all ${
                        countDisabled
                          ? "border-dashed border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/40 text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-65"
                          : questionCount === count
                            ? "border-blue-600 bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-sm"
                            : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-300"
                      }`}
                    >
                      {count} Qs
                    </button>
                  );
                })}
              </div>
              <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Clock3 size={13} aria-hidden="true" />
                {questionCount} minutes total · 1 minute per question
              </p>
            </div>
          </div>

          {/* Error Banner */}
          {localError && (
            <div
              className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30 p-3.5 text-sm text-rose-700 dark:text-rose-300"
              role="alert"
            >
              <div className="flex items-center gap-2">
                <CircleAlert size={18} className="shrink-0" />
                <span>{localError}</span>
              </div>
              <button
                type="button"
                onClick={() => setLocalError("")}
                className="text-xs font-semibold underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Footer Action */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800 pt-5">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck size={16} className="text-blue-600 shrink-0" />
              <span>
                Generates on the next screen with live timer & instant AI feedback.
              </span>
            </div>

            <Button
              type="submit"
              disabled={
                hasPlanAuth &&
                (isDifficultyLocked(difficulty) || isDifficultyExhausted(difficulty, questionCount))
              }
              data-testid="button-language-generate-test"
              className="h-11 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Build my practice test
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </form>
      </Card>

      <PreTestDisclaimerModal
        open={Boolean(pendingTestConfig)}
        onOpenChange={(open) => {
          if (!open && !isStartingTest) setPendingTestConfig(null);
        }}
        isSubmitting={isStartingTest}
        testInfo={{
          paperTitle: `Class ${resolvedClass} · ${selectedLanguage}`,
          questions: questionCount,
          minutes: questionCount,
          marks: questionCount * 10,
          negativeMarking: false,
        }}
        onConfirm={() => {
          if (!pendingTestConfig || isStartingTest) return;
          const configToStart = pendingTestConfig;
          setIsStartingTest(true);
          navigate("/test", { state: { config: configToStart } });
        }}
      />
    </div>
  );
}
