import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { BookOpen, ChevronDown, ChevronRight, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getChapterTopics, type SyllabusChapter } from "@shared/curriculum";

interface LocalizedText {
  english: string;
  hindi: string;
}

interface Chapter {
  id: number;
  title: LocalizedText | string;
  description: LocalizedText | string;
}

interface ChapterListProps {
  chapters: Chapter[];
  onSelect: (chapterId: number, selectedTopics?: string[]) => void;
  selectedMedium: string;
  syllabusChapters?: SyllabusChapter[];
}

const chapterColors = [
  "bg-red-200",
  "bg-green-200",
  "bg-blue-200",
  "bg-yellow-200",
  "bg-purple-200",
  "bg-pink-200",
  "bg-orange-200",
];

export default function ChapterList({
  chapters,
  onSelect,
  selectedMedium,
  syllabusChapters,
}: ChapterListProps) {
  const { t } = useTranslation();
  const isHindi = selectedMedium === "hindi";
  const [expandedChapterId, setExpandedChapterId] = useState<number | null>(null);
  const [selectedTopicsByChapter, setSelectedTopicsByChapter] = useState<
    Record<number, string[]>
  >({});

  const normalizeText = (field: Chapter["title"]) => {
    if (typeof field === "string") {
      return {
        english: field,
        hindi: field,
      };
    }

    return {
      english: field.english || field.hindi || "",
      hindi: field.hindi || field.english || "",
    };
  };

  const getText = (field: Chapter["title"]) => {
    const normalized = normalizeText(field);
    return isHindi ? normalized.hindi : normalized.english;
  };

  return (
    <Card className="p-4 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white sm:text-xl">
        <BookOpen className="h-5 w-5 text-white" />
        {t("select_chapter")}
      </h2>

      <div className="space-y-3">
        {chapters.map((chapter, index) => {
          const colorClass = chapterColors[index % chapterColors.length];
          const title = getText(chapter.title);
          const description = getText(chapter.description);
          const matchedSyllabus = syllabusChapters?.find(
            (s) => s.chapter_no === chapter.id,
          );
          const availableTopics = matchedSyllabus
            ? getChapterTopics(matchedSyllabus)
            : [];
          const hasSubtopics = availableTopics.length > 0;
          const isExpanded = expandedChapterId === chapter.id;
          const selectedTopics =
            selectedTopicsByChapter[chapter.id] ?? availableTopics;

          const toggleTopic = (topic: string) => {
            setSelectedTopicsByChapter((prev) => {
              const current = prev[chapter.id] ?? availableTopics;
              const next = current.includes(topic)
                ? current.filter((t) => t !== topic)
                : [...current, topic];
              return { ...prev, [chapter.id]: next };
            });
          };

          const toggleAllTopics = () => {
            setSelectedTopicsByChapter((prev) => {
              const current = prev[chapter.id] ?? availableTopics;
              const allSelected = current.length === availableTopics.length;
              return {
                ...prev,
                [chapter.id]: allSelected ? [] : [...availableTopics],
              };
            });
          };

          return (
            <Card
              key={chapter.id}
              className={`p-4 transition-all ${colorClass} text-slate-900 ${
                !hasSubtopics ? "cursor-pointer hover:shadow-lg hover:scale-[1.02]" : ""
              }`}
              onClick={() => {
                if (!hasSubtopics) {
                  onSelect(chapter.id);
                } else {
                  setExpandedChapterId((prev) =>
                    prev === chapter.id ? null : chapter.id,
                  );
                }
              }}
            >
              <div className="flex items-center justify-between gap-4 cursor-pointer">
                <div className="min-w-0">
                  <h3 className="font-semibold text-slate-900">{title}</h3>
                  <p className="mt-1 break-words text-slate-800">
                    {description}
                  </p>
                  {hasSubtopics && (
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      {availableTopics.length} subtopics • Click to select topics
                    </p>
                  )}
                </div>

                {hasSubtopics ? (
                  isExpanded ? (
                    <ChevronDown className="h-5 w-5 flex-shrink-0 text-slate-700" />
                  ) : (
                    <ChevronRight className="h-5 w-5 flex-shrink-0 text-slate-700" />
                  )
                ) : (
                  <ChevronRight className="h-5 w-5 flex-shrink-0 text-slate-700" />
                )}
              </div>

              {hasSubtopics && isExpanded && (
                <div
                  className="mt-4 space-y-3 border-t border-slate-900/15 pt-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-800">
                      Select Subtopics ({selectedTopics.length}/{availableTopics.length})
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 border-slate-700 bg-white/80 text-xs text-slate-900 hover:bg-white"
                      onClick={toggleAllTopics}
                    >
                      {selectedTopics.length === availableTopics.length
                        ? "Clear All"
                        : "Select All"}
                    </Button>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {availableTopics.map((topic) => {
                      const checked = selectedTopics.includes(topic);
                      return (
                        <label
                          key={topic}
                          className="flex cursor-pointer items-start gap-2 rounded-lg bg-white/75 p-2 text-xs text-slate-900 hover:bg-white"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => toggleTopic(topic)}
                            className="mt-0.5 border-slate-700"
                          />
                          <span className="leading-snug">{topic}</span>
                        </label>
                      );
                    })}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    disabled={selectedTopics.length === 0}
                    className="w-full gap-2 bg-slate-900 text-white hover:bg-slate-800"
                    onClick={() => onSelect(chapter.id, selectedTopics)}
                  >
                    <Play className="h-4 w-4" />
                    Start Test ({selectedTopics.length} Topic{selectedTopics.length === 1 ? "" : "s"})
                  </Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </Card>
  );
}
