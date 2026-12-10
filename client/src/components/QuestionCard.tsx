import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";
import {
  HelpCircle,
  Pencil,
  CheckCircle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useTranslation } from "react-i18next";

interface QuestionCardProps {
  questionNumber: number;
  totalQuestions: number;
  question: string;
  questionType?: string;
  options?: string[];
  language?: string;
  onSubmit: (answer: string) => void;
  isSubmitting?: boolean;
  value?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  compact?: boolean;
  isMarkedForReview?: boolean;
  onToggleMarkForReview?: () => void;
  canGoPrev?: boolean;
  canGoNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
}

export default function QuestionCard({
  questionNumber,
  totalQuestions,
  question,
  questionType = "open-ended",
  options = [],
  language = "English",
  onSubmit,
  isSubmitting = false,
  value,
  onValueChange,
  disabled = false,
  compact = false,
  isMarkedForReview = false,
  onToggleMarkForReview,
  canGoPrev = false,
  canGoNext = false,
  onPrev,
  onNext,
}: QuestionCardProps) {

  const { t } = useTranslation();

  const [answer, setAnswer] = useState("");
  const [selectedOption, setSelectedOption] = useState("");

  const hasValidOptions =
    Array.isArray(options) && options.length >= 2;

  const isMcq =
    ((questionType || "").toLowerCase() === "mcq" || hasValidOptions) &&
    hasValidOptions;
  const activeAnswer = value ?? answer;
  const activeOption = value ?? selectedOption;

  const handleSubmit = () => {
    const finalAnswer = isMcq ? activeOption : activeAnswer;
    if (finalAnswer.trim()) {
      onSubmit(finalAnswer);
      if (!value) {
        setAnswer("");
        setSelectedOption("");
      }
    }
  };

  useEffect(() => {
    if (!isMcq || disabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = (e.key || "").toUpperCase();
      let mappedIndex = -1;
      if (key >= "1" && key <= "4") {
        mappedIndex = Number(key) - 1;
      } else if (key >= "A" && key <= "D") {
        mappedIndex = key.charCodeAt(0) - 65;
      }

      if (mappedIndex >= 0 && mappedIndex < options.length) {
        const optionKey = String.fromCharCode(65 + mappedIndex);
        if (onValueChange) onValueChange(optionKey);
        setSelectedOption(optionKey);
      } else if (e.key === "Enter" && activeOption.trim() && !isSubmitting) {
        e.preventDefault();
        onSubmit(activeOption);
        if (!value) {
          setAnswer("");
          setSelectedOption("");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMcq, disabled, options.length, activeOption, isSubmitting, onSubmit, onValueChange, value]);

  return (
    <Card className={compact ? "p-4 sm:p-5 shadow-lg border-2" : "p-4 sm:p-6 md:p-8 shadow-xl border-2"}>

      <div className={compact ? "space-y-3 sm:space-y-3.5" : "space-y-4 sm:space-y-6"}>

        {/* Header */}

        <div className={`flex items-center justify-between border-b flex-wrap gap-2 ${compact ? "pb-2.5" : "pb-3 sm:pb-4"}`}>

          <div className="flex items-center gap-2">

            <Badge variant="secondary" className={compact ? "text-xs sm:text-sm" : "text-base"}>
              {t("question")} {questionNumber} {t("of")} {totalQuestions}
            </Badge>

            {isMcq && (
              <Badge variant="outline" className={compact ? "text-xs sm:text-sm" : "text-base"}>
                <CheckCircle className="w-3 h-3 mr-1" />
                {t("multiple_choice")}
              </Badge>
            )}

          </div>

          <div className="flex items-center gap-2">
            {onToggleMarkForReview && (
              <Button
                type="button"
                variant={isMarkedForReview ? "default" : "outline"}
                size="sm"
                onClick={onToggleMarkForReview}
                data-testid="button-mark-review"
                className={`h-8 rounded-lg px-2.5 text-xs font-medium gap-1.5 ${
                  isMarkedForReview
                    ? "bg-amber-500 text-white hover:bg-amber-600 border-amber-600"
                    : "text-muted-foreground hover:text-amber-600 hover:border-amber-400"
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isMarkedForReview ? "fill-current" : ""}`} />
                <span>{isMarkedForReview ? t("testUi.marked") : t("testUi.markForReview")}</span>
              </Button>
            )}

            <div className={`flex items-center gap-1 text-muted-foreground ${compact ? "text-xs sm:text-sm" : "text-base"}`}>
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">{t("read_carefully")}</span>
            </div>
          </div>

        </div>


        {/* Question */}

        <div className={`bg-gradient-to-br from-primary/5 to-primary/10 rounded-xl border border-primary/20 ${compact ? "p-3 sm:p-4" : "p-4 sm:p-5 md:p-6"}`}>

          <div className="flex items-start gap-2 sm:gap-3">

            <div className="mt-0.5">

              <div className={`${compact ? "min-w-7 h-7 px-1.5 text-sm" : "min-w-8 h-8 px-2"} rounded-full bg-primary/20 flex items-center justify-center`}>
                <span className="text-primary font-bold">Q{questionNumber}</span>
              </div>

            </div>

            <div className="flex-1">
              <p className={`${compact ? "text-base sm:text-lg leading-snug" : "text-xl leading-relaxed"} font-medium`}>
                {question}
              </p>
            </div>

          </div>

        </div>


        {/* MCQ Section */}

        {isMcq ? (

          <div className={compact ? "space-y-2.5" : "space-y-4"}>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-muted-foreground" />
                <label className={compact ? "text-sm font-semibold" : "text-base font-semibold"}>
                  {t("select_answer")}
                </label>
              </div>
              {compact && (
                <span className="hidden sm:inline text-[11px] text-muted-foreground">
                  {t("testUi.shortcutTip")}
                </span>
              )}
            </div>

              <RadioGroup value={activeOption} onValueChange={(nextValue) => {
                if (disabled) return;
                if (onValueChange) onValueChange(nextValue);
                setSelectedOption(nextValue);
              }}>

              <div className={compact ? "space-y-2" : "space-y-3"}>

                {options.map((option, index) => {
                  const optionKey = String.fromCharCode(65 + index); // Map to A/B/C/D for backend
                  const isSelected = activeOption === optionKey;

                  return (
                    <div
                      key={index}
                      className={`flex items-center space-x-3 rounded-xl border-2 cursor-pointer transition-all ${
                        compact ? "px-3.5 py-2.5" : "p-4"
                      } ${
                        isSelected
                          ? "border-primary bg-primary/10 shadow-sm"
                          : "border-border hover:border-primary/40 hover:bg-muted/30"
                      }`}
                      onClick={() => {
                        if (!disabled) {
                          if (onValueChange) onValueChange(optionKey);
                          setSelectedOption(optionKey);
                        }
                      }}
                    >
                      <RadioGroupItem
                        value={optionKey}
                        id={`option-${index}`}
                        className="sr-only"
                        disabled={disabled}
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

                      <Label htmlFor={`option-${index}`} className={`flex-1 cursor-pointer ${compact ? "text-sm sm:text-base" : "text-lg"}`}>
                        {option}
                      </Label>
                    </div>
                  );
                })}

              </div>

            </RadioGroup>

            {!compact && (
              <p className="text-base text-muted-foreground">
                {t("tip_select_best")}
              </p>
            )}

          </div>

        ) : (

          <div className="space-y-3">

            <div className="flex items-center gap-2">
              <Pencil className="w-4 h-4 text-muted-foreground" />
              <label className="text-base font-semibold">
                {t("your_answer")}
              </label>
            </div>

            <Textarea
              placeholder={t("type_answer")}
              value={activeAnswer}
              onChange={(e) => {
                if (onValueChange) onValueChange(e.target.value);
                setAnswer(e.target.value);
              }}
              className={compact ? "min-h-24 text-base" : "min-h-32 text-lg"}
              disabled={disabled}
            />

            {!compact && (
              <p className="text-base text-muted-foreground">
                {t("tip_check_spelling")}
              </p>
            )}

          </div>

        )}

        {/* Action & Navigation Row */}

        <div className="flex items-center gap-2.5 pt-0.5">
          {onPrev && (
            <Button
              type="button"
              variant="outline"
              onClick={onPrev}
              disabled={!canGoPrev}
              className={compact ? "h-10 px-3.5 rounded-xl shrink-0" : "h-11 px-4 rounded-xl shrink-0"}
              data-testid="button-prev-question"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              <span className="hidden sm:inline">{t("testUi.prev")}</span>
            </Button>
          )}

          <Button
            onClick={handleSubmit}
            disabled={(isMcq ? !activeOption : !activeAnswer.trim()) || isSubmitting || disabled}
            className={compact ? "flex-1 h-10 rounded-xl text-sm sm:text-base font-semibold" : "flex-1 text-lg"}
          >
            {isSubmitting ? t("evaluating") : t("submit_answer")}
          </Button>

          {onNext && (
            <Button
              type="button"
              variant="outline"
              onClick={onNext}
              disabled={!canGoNext}
              className={compact ? "h-10 px-3.5 rounded-xl shrink-0" : "h-11 px-4 rounded-xl shrink-0"}
              data-testid="button-skip-next"
            >
              <span className="hidden sm:inline">{t("testUi.next")}</span>
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          )}
        </div>

      </div>

    </Card>
  );
}
