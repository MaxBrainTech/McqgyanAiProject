import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { HelpCircle, Pencil, CheckCircle, Languages } from "lucide-react";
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

          <div className={`flex items-center gap-1 text-muted-foreground ${compact ? "text-xs sm:text-sm" : "text-base"}`}>
            <HelpCircle className="w-4 h-4" />
            <span className="hidden sm:inline">{t("read_carefully")}</span>
          </div>

        </div>


        {/* Question */}

        <div className={`bg-gradient-to-br from-primary/5 to-primary/10 rounded-xl border border-primary/20 ${compact ? "p-3 sm:p-4" : "p-4 sm:p-5 md:p-6"}`}>

          <div className="flex items-start gap-2 sm:gap-3">

            <div className="mt-0.5">

              <div className={`${compact ? "w-7 h-7 text-sm" : "w-8 h-8"} rounded-full bg-primary/20 flex items-center justify-center`}>
                <span className="text-primary font-bold">Q</span>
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

            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-muted-foreground" />
              <label className={compact ? "text-sm font-semibold" : "text-base font-semibold"}>
                {t("select_answer")}
              </label>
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
                      className={`flex items-center space-x-3 rounded-lg border-2 cursor-pointer transition-colors ${
                        compact ? "px-3.5 py-2.5" : "p-4"
                      } ${
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40"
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
                        className={compact ? "h-4 w-4" : "h-5 w-5"}
                        disabled={disabled}
                      />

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

        {/* Submit Button */}

        <Button
          onClick={handleSubmit}
          disabled={(isMcq ? !activeOption : !activeAnswer.trim()) || isSubmitting || disabled}
          className={compact ? "w-full h-10 text-base font-semibold" : "w-full text-lg"}
        >

          {isSubmitting ? t("evaluating") : t("submit_answer")}

        </Button>

      </div>

    </Card>
  );
}
