import { type FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PreTestDisclaimerModal from "@/components/PreTestDisclaimerModal";
import { usePlanQuota } from "@/hooks/usePlanQuota";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  CircleAlert,
  Clock3,
  Database,
  Lightbulb,
  Lock,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";

import {
  syllabusCatalog,
  getChapterTopics,
  getSubjectTextbook,
  type CurriculumSelection,
} from "@shared/curriculum";
import { getTopicValidationMessage } from "@/lib/topicValidation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

interface SmartMockTestSetupProps {
  initialClassLevel?: number;
  profileBoard?: string | null;
  profileMedium?: string | null;
  onEditProfile?: () => void;
  onBack: () => void;
}

function getSubjectFamily(name: string): string {
  const normalized = name.toLowerCase();
  if (normalized.includes("social science")) return "social-science";
  if (normalized.includes("math")) return "mathematics";
  if (normalized.includes("science")) return "science";
  if (normalized.includes("english")) return "english";
  if (
    normalized.includes("hindi") ||
    normalized.includes("मल्हार") ||
    normalized.includes("गंगा")
  ) {
    return "hindi";
  }
  return normalized;
}

export default function SmartMockTestSetup({
  initialClassLevel = 6,
  profileBoard,
  profileMedium,
  onEditProfile,
  onBack,
}: SmartMockTestSetupProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const supportedDefaultClass =
    syllabusCatalog.classes.find((c) => c.class === initialClassLevel)?.class ?? 6;

  const resolvedBoard = (profileBoard || "CBSE").trim().toUpperCase();
  const resolvedMedium: "english" | "hindi" =
    (profileMedium || "").trim().toLowerCase().includes("hindi")
      ? "hindi"
      : "english";

  const [classLevel, setClassLevel] = useState<number>(supportedDefaultClass);
  const [subject, setSubject] = useState<string>("Mathematics");
  const [selectedTopicsByChapter, setSelectedTopicsByChapter] = useState<
    Record<number, string[]>
  >({});
  const [expandedChapters, setExpandedChapters] = useState<number[]>([]);
  const [chapterSearch, setChapterSearch] = useState("");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard" | "mixed">("medium");
  const [questionCount, setQuestionCount] = useState<10 | 20 | 30>(10);
  const [questionSource, setQuestionSource] = useState<"question_bank" | "ai">("question_bank");
  const [qbAvailability, setQbAvailability] = useState<{
    availableCount: number;
    hasSubjectInBank: boolean;
    byDifficulty: { Easy: number; Medium: number; Hard: number };
  } | null>(null);
  const [qbLoading, setQbLoading] = useState(false);
  const [customTopicInput, setCustomTopicInput] = useState("");
  const [customTopics, setCustomTopics] = useState<string[]>([]);
  const [localError, setLocalError] = useState("");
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
    if (hasPlanAuth && (isDifficultyLocked(difficulty) || isDifficultyExhausted(difficulty, 1))) {
      if (!isDifficultyLocked("easy") && !isDifficultyExhausted("easy", 1)) {
        setDifficulty("easy");
      } else if (!isDifficultyLocked("medium") && !isDifficultyExhausted("medium", 1)) {
        setDifficulty("medium");
      }
    }
  }, [hasPlanAuth, activePlan, difficulty]);

  useEffect(() => {
    const nextClass =
      syllabusCatalog.classes.find((c) => c.class === initialClassLevel)?.class ?? 6;
    if (nextClass !== classLevel) {
      const nextEntry =
        syllabusCatalog.classes.find((entry) => entry.class === nextClass) ??
        syllabusCatalog.classes[0];
      const nextSubject =
        nextEntry.subjects.find((entry) => entry.subject === subject) ??
        nextEntry.subjects.find(
          (entry) => getSubjectFamily(entry.subject) === getSubjectFamily(subject),
        ) ??
        nextEntry.subjects[0];
      setClassLevel(nextClass);
      setSubject(nextSubject.subject);
      setSelectedTopicsByChapter({});
      setExpandedChapters([]);
      setChapterSearch("");
    }
  }, [initialClassLevel, classLevel, subject]);

  const selectedClass =
    syllabusCatalog.classes.find((entry) => entry.class === classLevel) ??
    syllabusCatalog.classes[0];
  const selectedSubject =
    selectedClass.subjects.find((entry) => entry.subject === subject) ??
    selectedClass.subjects[0];
  const textbook = getSubjectTextbook(selectedSubject);

  const selectedCoverage = selectedSubject.chapters.flatMap((chapter) => {
    const selectedTopics = selectedTopicsByChapter[chapter.chapter_no] ?? [];
    return selectedTopics.length ? [{ chapter, selectedTopics }] : [];
  });

  const selectedTopicCount = selectedCoverage.reduce(
    (total, selection) => total + selection.selectedTopics.length,
    0,
  );
  const selectedChapterCount = selectedCoverage.length;

  const filteredChapters = selectedSubject.chapters.filter((chapter) =>
    `chapter ${chapter.chapter_no} ${chapter.title}`
      .toLowerCase()
      .includes(chapterSearch.trim().toLowerCase()),
  );

  function chooseSubject(value: string) {
    const nextSubject = selectedClass.subjects.find(
      (entry) => entry.subject === value,
    );
    if (!nextSubject) return;

    setSubject(nextSubject.subject);
    setSelectedTopicsByChapter({});
    setExpandedChapters([]);
    setChapterSearch("");
    setLocalError("");
  }

  function toggleChapterSelection(
    chapter: (typeof selectedSubject.chapters)[number],
  ) {
    const allTopics = getChapterTopics(chapter);
    const existingTopics = selectedTopicsByChapter[chapter.chapter_no] ?? [];

    setSelectedTopicsByChapter((previous) => {
      const nextTopics = previous[chapter.chapter_no] ?? [];
      if (nextTopics.length === allTopics.length) {
        const next = { ...previous };
        delete next[chapter.chapter_no];
        return next;
      }
      return { ...previous, [chapter.chapter_no]: allTopics };
    });

    if (existingTopics.length !== allTopics.length) {
      setLocalError("");
    }
  }

  function setChapterTopics(chapterNumber: number, topics: string[]) {
    setSelectedTopicsByChapter((previous) => {
      if (!topics.length) {
        const next = { ...previous };
        delete next[chapterNumber];
        return next;
      }
      return { ...previous, [chapterNumber]: topics };
    });
    setLocalError("");
  }

  function toggleTopic(chapterNumber: number, topicOption: string) {
    setSelectedTopicsByChapter((previous) => {
      const currentTopics = previous[chapterNumber] ?? [];
      const nextTopics = currentTopics.includes(topicOption)
        ? currentTopics.filter((entry) => entry !== topicOption)
        : [...currentTopics, topicOption];

      if (!nextTopics.length) {
        const next = { ...previous };
        delete next[chapterNumber];
        return next;
      }
      return { ...previous, [chapterNumber]: nextTopics };
    });
    setLocalError("");
  }

  function toggleChapterExpansion(chapterNumber: number) {
    setExpandedChapters((previous) =>
      previous.includes(chapterNumber)
        ? previous.filter((entry) => entry !== chapterNumber)
        : [...previous, chapterNumber],
    );
  }

  async function handleAddCustomTopic() {
    const trimmed = customTopicInput.trim();
    if (!trimmed) return;

    if (customTopics.length >= 6) {
      setLocalError(t("smartSetup.errMaxTopics"));
      return;
    }

    if (customTopics.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      setCustomTopicInput("");
      return;
    }

    const validationError = await getTopicValidationMessage({
      classLevel: selectedClass.class,
      subject: selectedSubject.subject,
      topics: [trimmed],
    });
    if (validationError) {
      setLocalError(validationError);
      return;
    }

    setCustomTopics((prev) => [...prev, trimmed]);
    setCustomTopicInput("");
    setLocalError("");
  }

  function handleRemoveCustomTopic(topicToRemove: string) {
    setCustomTopics((prev) => prev.filter((t) => t !== topicToRemove));
    setLocalError("");
  }

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setQbLoading(true);
        const curriculumSelectionPayload: CurriculumSelection | undefined =
          selectedCoverage.length > 0
            ? {
                board: "CBSE",
                classLevel: selectedClass.class,
                subject: selectedSubject.subject,
                selectedChapters: selectedCoverage.map(({ chapter, selectedTopics }) => ({
                  chapterNumber: chapter.chapter_no,
                  chapterTitle: chapter.title,
                  chapterTopics: getChapterTopics(chapter),
                  selectedTopics,
                })),
              }
            : undefined;

        const res = await fetch("/api/question-bank/availability", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          signal: controller.signal,
          body: JSON.stringify({
            classLevel: selectedClass.class,
            subject: selectedSubject.subject,
            curriculumSelection: curriculumSelectionPayload,
            customTopics,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setQbAvailability({
            availableCount: Number(data.availableCount || 0),
            hasSubjectInBank: Boolean(data.hasSubjectInBank),
            byDifficulty: {
              Easy: Number(data.byDifficulty?.Easy || 0),
              Medium: Number(data.byDifficulty?.Medium || 0),
              Hard: Number(data.byDifficulty?.Hard || 0),
            },
          });
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          setQbAvailability(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setQbLoading(false);
        }
      }
    }, 250);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [selectedClass.class, selectedSubject.subject, selectedCoverage, customTopics]);

  async function handleStartTest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError("");

    const pendingTyped = customTopicInput.trim();
    const finalCustomTopics = [...customTopics];
    if (
      pendingTyped &&
      !finalCustomTopics.some((t) => t.toLowerCase() === pendingTyped.toLowerCase()) &&
      finalCustomTopics.length < 6
    ) {
      finalCustomTopics.push(pendingTyped);
    }

    if (finalCustomTopics.length > 0) {
      const validationError = await getTopicValidationMessage({
        classLevel: selectedClass.class,
        subject: selectedSubject.subject,
        topics: finalCustomTopics,
      });
      if (validationError) {
        setLocalError(validationError);
        return;
      }
    }

    if (!selectedCoverage.length && finalCustomTopics.length === 0) {
      setLocalError(t("smartSetup.errNoSelection"));
      return;
    }

    const curriculumSelection: CurriculumSelection | undefined =
      selectedCoverage.length > 0
        ? {
            board: "CBSE",
            classLevel: selectedClass.class,
            subject: selectedSubject.subject,
            selectedChapters: selectedCoverage.map(({ chapter, selectedTopics }) => ({
              chapterNumber: chapter.chapter_no,
              chapterTitle: chapter.title,
              chapterTopics: getChapterTopics(chapter),
              selectedTopics,
            })),
          }
        : undefined;

    const customTopicsText =
      finalCustomTopics.length > 0 ? finalCustomTopics.join(", ") : undefined;

    setPendingTestConfig({
      mode: "science",
      board: resolvedBoard,
      language: resolvedMedium,
      testLanguage: resolvedMedium,
      scienceCategory: selectedSubject.subject,
      class: selectedClass.class,
      difficulty,
      testType: "mcq-only",
      testLength: questionCount,
      questionSource,
      chapter: selectedCoverage[0]?.chapter.chapter_no ?? 1,
      ...(curriculumSelection ? { curriculumSelection } : {}),
      ...(customTopicsText
        ? {
            topic: customTopicsText,
            syllabus: customTopicsText,
            supplementarySyllabusNotes: customTopicsText,
          }
        : {}),
    });
  }

  return (
    <div className="space-y-6">
      {/* Top Back + Intro */}
      <div className="space-y-4">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onBack}
          className="rounded-xl border-slate-200 dark:border-slate-700"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {t("smartSetup.backToModes")}
        </Button>

        <div className="space-y-2">
          <Badge
            variant="secondary"
            className="bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800 font-semibold"
          >
            {t("smartSetup.cbseSyllabus")} · {syllabusCatalog.academic_session}
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t("smartSetup.heroTitle")}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
            {t("smartSetup.heroSubtitle")}
          </p>
        </div>
      </div>

      {/* Top Info Row: A simple rhythm (Left) + Progress over pressure (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch" aria-label="How practice works">
        <Card className="lg:col-span-8 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {t("smartSetup.rhythmTitle")}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-950 text-xs font-bold text-blue-700 dark:text-blue-300">
                01
              </span>
              <div>
                <strong className="text-sm font-semibold text-slate-900 dark:text-white block">
                  {t("smartSetup.step1Title")}
                </strong>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t("smartSetup.step1Desc")}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-purple-100 dark:bg-purple-950 text-xs font-bold text-purple-700 dark:text-purple-300">
                02
              </span>
              <div>
                <strong className="text-sm font-semibold text-slate-900 dark:text-white block">
                  {t("smartSetup.step2Title")}
                </strong>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t("smartSetup.step2Desc")}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-950 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                03
              </span>
              <div>
                <strong className="text-sm font-semibold text-slate-900 dark:text-white block">
                  {t("smartSetup.step3Title")}
                </strong>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t("smartSetup.step3Desc")}
                </span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-4 p-5 rounded-2xl border border-indigo-200/80 dark:border-indigo-900 bg-gradient-to-br from-blue-50/80 to-purple-50/80 dark:from-blue-950/30 dark:to-purple-950/30 flex flex-col justify-center space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-indigo-800 dark:text-indigo-300">
            <Lightbulb size={16} />
            {t("smartSetup.progressTitle")}
          </div>
          <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t("smartSetup.progressDesc")}
          </p>
        </Card>
      </div>

      {/* Full-Width Setup Card */}
      <div className="w-full">
        <Card className="w-full p-5 sm:p-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg">
          <form onSubmit={handleStartTest} className="space-y-6" data-testid="form-practice-setup">
            {/* Section Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {t("smartSetup.setupTitle")}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {t("smartSetup.setupSubtitle")}
                </p>
              </div>
              <Badge variant="outline" className="font-mono text-xs px-2.5 py-1">
                01 / 01
              </Badge>
            </div>

            {/* Student Profile Details (Left) + Subject (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-8 rounded-2xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/25 p-4 space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400">
                      <UserCheck className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        {t("smartSetup.profileTitle")}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t("smartSetup.profileSubtitle")}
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
                    data-testid="button-edit-profile"
                    className="h-9 rounded-xl border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 gap-1.5 font-semibold"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {t("smartSetup.editProfile")}
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      {t("smartSetup.board")}
                    </span>
                    <span
                      className="text-sm font-bold text-slate-900 dark:text-white"
                      data-testid="text-profile-board"
                    >
                      {resolvedBoard}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      {t("smartSetup.classLabel")}
                    </span>
                    <span
                      className="text-sm font-bold text-slate-900 dark:text-white"
                      data-testid="text-profile-class"
                    >
                      {t("smartSetup.classLabel")} {selectedClass.class}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      {t("smartSetup.medium")}
                    </span>
                    <span
                      className="text-sm font-bold text-slate-900 dark:text-white"
                      data-testid="text-profile-medium"
                    >
                      {resolvedMedium === "hindi" ? t("language_hindi") : t("language_english")}
                    </span>
                  </div>
                </div>
              </div>

              {/* Subject (Right Side of Academic Profile) */}
              <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 flex flex-col justify-between gap-2">
                <label className="space-y-2 block">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                    {t("smartSetup.subject")}
                  </span>
                  <select
                    className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={selectedSubject.subject}
                    onChange={(event) => chooseSubject(event.target.value)}
                    data-testid="select-subject"
                  >
                    {selectedClass.subjects.map((subjectEntry) => (
                      <option key={subjectEntry.subject} value={subjectEntry.subject}>
                        {subjectEntry.subject}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                  {t("smartSetup.textbook")}: {textbook}
                </p>
              </div>
            </div>

            {/* Choose chapters and topics */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {t("smartSetup.chooseChapters")}
                </span>
                <Badge
                  variant="secondary"
                  className="bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800 font-semibold"
                  data-testid="text-selected-coverage"
                >
                  {selectedChapterCount}{" "}
                  {selectedChapterCount === 1 ? t("smartSetup.chapter") : t("smartSetup.chapters")} ·{" "}
                  {selectedTopicCount}{" "}
                  {selectedTopicCount === 1 ? t("smartSetup.topic") : t("smartSetup.topics")}
                </Badge>
              </div>

              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={chapterSearch}
                  onChange={(event) => setChapterSearch(event.target.value)}
                  placeholder={t("smartSetup.searchChapters")}
                  aria-label={t("smartSetup.searchChapters")}
                  data-testid="input-chapter-search"
                  className="pl-9 rounded-xl border-slate-200 dark:border-slate-700"
                />
              </div>

              <div
                className="max-h-[420px] overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3 pr-1 items-start"
                role="group"
                aria-label="Choose chapters and topics"
              >
                {filteredChapters.map((chapter) => {
                  const chapterTopics = getChapterTopics(chapter);
                  const selectedTopics =
                    selectedTopicsByChapter[chapter.chapter_no] ?? [];
                  const allSelected =
                    selectedTopics.length === chapterTopics.length;
                  const partiallySelected =
                    selectedTopics.length > 0 && !allSelected;
                  const isExpanded = expandedChapters.includes(
                    chapter.chapter_no,
                  );
                  const hasSubtopics =
                    "subtopics" in chapter &&
                    Array.isArray(chapter.subtopics) &&
                    chapter.subtopics.length > 0;
                  const hasReadings = "prose" in chapter || "poem" in chapter;
                  const detailsId = `chapter-topics-${chapter.chapter_no}`;

                  return (
                    <article
                      key={`${chapter.chapter_no}-${chapter.title}`}
                      data-testid={`chapter-picker-${chapter.chapter_no}`}
                      className={`rounded-xl border transition-all ${
                        selectedTopics.length
                          ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/20"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 p-3.5">
                        <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={allSelected}
                            aria-checked={partiallySelected ? "mixed" : allSelected}
                            onChange={() => toggleChapterSelection(chapter)}
                            data-testid={`select-chapter-${chapter.chapter_no}`}
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="flex flex-col min-w-0">
                            <strong className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {t("smartSetup.chapter")} {chapter.chapter_no} · {chapter.title}
                            </strong>
                            <small className="text-xs text-slate-500 dark:text-slate-400">
                              {allSelected
                                ? `${chapterTopics.length}/${chapterTopics.length} ${t("smartSetup.selected")}`
                                : partiallySelected
                                  ? `${selectedTopics.length}/${chapterTopics.length} ${t("smartSetup.selected")}`
                                  : `${chapterTopics.length} ${chapterTopics.length === 1 ? t("smartSetup.topic") : t("smartSetup.topics")}`}
                            </small>
                          </span>
                        </label>

                        <button
                          type="button"
                          onClick={() =>
                            toggleChapterExpansion(chapter.chapter_no)
                          }
                          aria-expanded={isExpanded}
                          aria-controls={detailsId}
                          data-testid={`toggle-chapter-topics-${chapter.chapter_no}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 shrink-0"
                        >
                          {isExpanded ? t("smartSetup.hideTopics") : t("smartSetup.chooseTopics")}
                          <ChevronDown
                            size={14}
                            className={`transition-transform ${isExpanded ? "rotate-180" : ""}`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      {isExpanded && (
                        <div
                          className="border-t border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 space-y-2.5"
                          id={detailsId}
                        >
                          <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-blue-700 dark:text-blue-300 pb-1 border-b border-slate-200/70 dark:border-slate-800">
                            <input
                              type="checkbox"
                              checked={allSelected}
                              aria-checked={
                                partiallySelected ? "mixed" : allSelected
                              }
                              onChange={() =>
                                setChapterTopics(
                                  chapter.chapter_no,
                                  allSelected ? [] : chapterTopics,
                                )
                              }
                              data-testid={`select-all-topics-${chapter.chapter_no}`}
                              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span>{t("smartSetup.selectAllTopics")}</span>
                          </label>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {chapterTopics.map((topicOption, index) => (
                              <label
                                key={topicOption}
                                className="flex items-start gap-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 cursor-pointer hover:border-blue-300"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedTopics.includes(topicOption)}
                                  onChange={() =>
                                    toggleTopic(chapter.chapter_no, topicOption)
                                  }
                                  data-testid={`select-topic-${chapter.chapter_no}-${index}`}
                                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                />
                                <span className="flex flex-col min-w-0">
                                  <strong className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                                    {topicOption}
                                  </strong>
                                  <small className="text-[11px] text-slate-400">
                                    {hasSubtopics
                                      ? `${t("smartSetup.subtopic")} ${index + 1}`
                                      : hasReadings
                                        ? `${t("smartSetup.reading")} ${index + 1}`
                                        : t("smartSetup.topic")}
                                  </small>
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}

                {!filteredChapters.length && (
                  <p className="text-center py-6 text-sm text-slate-500 md:col-span-2">
                    {t("smartSetup.noChaptersMatch")}
                  </p>
                )}
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t("smartSetup.chaptersHint")}
              </p>
            </div>

            {/* Custom Topics (Optional) */}
            <div className="space-y-3 rounded-2xl border border-purple-200/80 dark:border-purple-900/60 bg-purple-50/40 dark:bg-purple-950/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    {t("smartSetup.customTopicsTitle")}
                  </span>
                </div>
                {customTopics.length > 0 && (
                  <Badge
                    variant="secondary"
                    className="bg-purple-100 text-purple-800 border border-purple-200 dark:bg-purple-900/40 dark:text-purple-200 dark:border-purple-800 text-xs font-semibold"
                  >
                    {customTopics.length} {customTopics.length === 1 ? t("smartSetup.topic") : t("smartSetup.topics")}
                  </Badge>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  type="text"
                  value={customTopicInput}
                  onChange={(e) => setCustomTopicInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddCustomTopic();
                    }
                  }}
                  placeholder={t("smartSetup.customTopicPlaceholder")}
                  data-testid="input-custom-topic"
                  className="rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAddCustomTopic}
                  disabled={!customTopicInput.trim() || customTopics.length >= 6}
                  data-testid="button-add-custom-topic"
                  className="rounded-xl border-purple-300 dark:border-purple-700 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 shrink-0 font-semibold"
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  {t("smartSetup.addTopic")}
                </Button>
              </div>

              {customTopics.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {customTopics.map((topic) => (
                    <Badge
                      key={topic}
                      variant="secondary"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-2xs"
                    >
                      <span>{topic}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomTopic(topic)}
                        className="text-slate-400 hover:text-rose-600 transition-colors"
                        aria-label={`Remove ${topic}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t("smartSetup.customTopicsHint")}
              </p>
            </div>

            {/* Difficulty & Question Count */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                  {t("smartSetup.difficulty")}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Choose difficulty">
                  {(["easy", "medium", "hard", "mixed"] as const).map((level) => {
                    const locked = hasPlanAuth && isDifficultyLocked(level);
                    const exhausted = hasPlanAuth && !locked && isDifficultyExhausted(level, questionCount);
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
                        data-testid={`select-difficulty-${level}`}
                        title={
                          locked
                            ? isHi
                              ? "Standard प्लान से अनलॉक होता है"
                              : "Unlocks on Standard plan"
                            : undefined
                        }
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
                        <span>{t(level)}</span>
                      </button>
                    );
                  })}
                </div>
                {hasPlanAuth && (isDifficultyLocked("hard") || isDifficultyExhausted(difficulty, questionCount)) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                    <span>
                      {isDifficultyLocked("hard")
                        ? isHi
                          ? `आपके ${activePlan.toUpperCase()} प्लान में Hard/Mixed प्रश्न बंद हैं। आप Standard प्लान से Hard प्रश्न शुरू कर सकते हैं।`
                          : `Hard & Mixed questions are locked on your ${activePlan.toUpperCase()} plan. Start Hard questions with the Standard plan.`
                        : isHi
                          ? `आपके ${activePlan.toUpperCase()} प्लान में ${difficulty} प्रश्नों का मासिक कोटा कम है (${planRemaining[difficulty]}/${planLimits[difficulty]} शेष)।`
                          : `Remaining ${difficulty} quota on ${activePlan.toUpperCase()} plan: ${planRemaining[difficulty]}/${planLimits[difficulty]}.`}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate("/pricing")}
                      className="font-bold text-blue-700 underline underline-offset-2 dark:text-blue-300"
                    >
                      {isHi ? "Standard प्लान देखें" : "Upgrade to Standard"}
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                  {t("smartSetup.numQuestions")}
                </span>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Choose number of questions">
                  {([10, 20, 30] as const).map((count) => (
                    <button
                      type="button"
                      key={count}
                      aria-pressed={questionCount === count}
                      onClick={() => setQuestionCount(count)}
                      data-testid={`select-question-count-${count}`}
                      className={`h-10 rounded-xl border text-xs sm:text-sm font-semibold transition-all ${
                        questionCount === count
                          ? "border-blue-600 bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-sm"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-300"
                      }`}
                    >
                      {count} {t("smartSetup.qsSuffix")}
                    </button>
                  ))}
                </div>
                <p
                  className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
                  data-testid="text-test-duration"
                >
                  <Clock3 size={13} aria-hidden="true" />
                  {t("smartSetup.timerHint", { count: questionCount })}
                </p>
              </div>
            </div>

            {/* Question Source Option: Question Generate by Question Bank vs AI */}
            <div className="space-y-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
                Question Source
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="group" aria-label="Choose question source">
                <button
                  type="button"
                  aria-pressed={questionSource === "question_bank"}
                  onClick={() => setQuestionSource("question_bank")}
                  data-testid="select-source-question-bank"
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                    questionSource === "question_bank"
                      ? "border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/30 shadow-sm ring-1 ring-indigo-600/30"
                      : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-300"
                  }`}
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600/10 text-indigo-600 dark:text-indigo-400">
                    <Database size={16} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Question Generate by Question Bank
                      </span>
                      <Badge variant="secondary" className="text-[10px]">
                        Randomized + AI Fallback
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {qbLoading
                        ? "Checking Question Bank availability..."
                        : qbAvailability?.hasSubjectInBank && qbAvailability.availableCount > 0
                          ? `${qbAvailability.availableCount.toLocaleString()} MCQs ready in Question Bank (Easy: ${qbAvailability.byDifficulty.Easy}, Medium: ${qbAvailability.byDifficulty.Medium}, Hard: ${qbAvailability.byDifficulty.Hard}).`
                          : "No matching Question Bank MCQs for this selection yet — Automatic AI Fallback will generate questions."}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  aria-pressed={questionSource === "ai"}
                  onClick={() => setQuestionSource("ai")}
                  data-testid="select-source-ai"
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                    questionSource === "ai"
                      ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 shadow-sm ring-1 ring-blue-600/30"
                      : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-300"
                  }`}
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400">
                    <Sparkles size={16} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 block">
                      AI Question Generator
                    </span>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Generate fresh custom questions directly using AI for selected chapters & topics.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {localError && (
              <div
                className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30 p-3.5 text-sm text-rose-700 dark:text-rose-300"
                role="alert"
                data-testid="status-generation-error"
              >
                <div className="flex items-center gap-2">
                  <CircleAlert size={18} className="shrink-0" />
                  <span>{localError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLocalError("")}
                  className="text-xs font-semibold underline"
                  data-testid="button-dismiss-error"
                >
                  {t("smartSetup.dismiss")}
                </button>
              </div>
            )}

            {/* Footer Action */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800 pt-5">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <ShieldCheck size={16} className="text-blue-600 shrink-0" />
                <span>
                  {t("smartSetup.footerNote")}
                </span>
              </div>

              <Button
                type="submit"
                data-testid="button-generate-test"
                className="h-11 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold shadow-md"
              >
                {t("smartSetup.buildTest")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </form>
        </Card>
      </div>

      <PreTestDisclaimerModal
        open={Boolean(pendingTestConfig)}
        onOpenChange={(open) => {
          if (!open && !isStartingTest) setPendingTestConfig(null);
        }}
        isSubmitting={isStartingTest}
        testInfo={{
          paperTitle: `Class ${selectedClass.class} · ${selectedSubject.subject}`,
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
