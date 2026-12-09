import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, Lightbulb, Sparkles, Volume2, VolumeX } from "lucide-react";
import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { getLocalizedText } from "@/lib/quizText";

interface FeedbackSectionProps {
  score: number;
  maxScore: number;
  feedback: string;
  correctAnswer: string;
  isCorrect: boolean;
  encouragement: string;
  question?: string;
  questionNumber?: number;
  language?: string;
  isLastQuestion?: boolean;
  compact?: boolean;
  onNext: () => void;
  onEndTest: () => void;
}

export default function FeedbackSection({
  score,
  maxScore,
  feedback,
  correctAnswer,
  isCorrect,
  encouragement,
  question,
  questionNumber,
  language = 'french',
  isLastQuestion = false,
  compact = false,
  onNext,
  onEndTest,
}: FeedbackSectionProps) {

  const { t } = useTranslation();

  const percentage = (score / maxScore) * 100;
  const explanationText =
    getLocalizedText(feedback) ||
    (isCorrect
      ? t("answer_correct_explanation_fallback")
      : t("answer_wrong_explanation_fallback"));
  const encouragementText =
    getLocalizedText(encouragement) ||
    (isCorrect ? t("excellent_work") : t("keep_learning"));
  const [isPlaying, setIsPlaying] = useState(false);
  const [voicesLoaded, setVoicesLoaded] = useState(false);

  useEffect(() => {
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setVoicesLoaded(true);
      }
    };

    loadVoices();

    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  const getLanguageCode = (lang: string) => {
    const languageMap: Record<string, string> = {
      'hindi': 'hi-IN',
      'french': 'fr-FR',
      'german': 'de-DE',
      'spanish': 'es-ES',
      'english': 'en-US'
    };
    return languageMap[lang.toLowerCase()] || 'en-US';
  };

  const speakAnswer = () => {

    if (!('speechSynthesis' in window)) {
      alert(t("speech_not_supported"));
      return;
    }

    try {

      window.speechSynthesis.cancel();

      setTimeout(() => {

        setIsPlaying(true);

        const utterance = new SpeechSynthesisUtterance(correctAnswer);

        const langCode = getLanguageCode(language);

        utterance.lang = langCode;
        utterance.rate = 0.85;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        const voices = window.speechSynthesis.getVoices();
        const matchingVoice = voices.find(voice => voice.lang.startsWith(langCode.split('-')[0]));

        if (matchingVoice) {
          utterance.voice = matchingVoice;
        }

        utterance.onstart = () => {
          setIsPlaying(true);
        };

        utterance.onend = () => {
          setIsPlaying(false);
        };

        utterance.onerror = () => {
          setIsPlaying(false);
        };

        window.speechSynthesis.speak(utterance);

      }, 100);

    } catch {
      setIsPlaying(false);
    }
  };

  const stopSpeech = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >

      <Card
        className={`overflow-hidden border-2 shadow-xl ${
          isCorrect
            ? "bg-green-50/80 dark:bg-green-950/20 border-green-200 dark:border-green-800"
            : score === 5
            ? "bg-yellow-50/80 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-800"
            : "bg-red-50/80 dark:bg-red-950/20 border-red-200 dark:border-red-800"
        }`}
      >

        <div className={compact ? "space-y-3 p-4 sm:p-5" : "space-y-4 p-4 sm:p-5 md:p-6"}>

          <div className="flex items-center justify-between flex-wrap gap-2 sm:gap-3">

            <div className="flex items-center gap-2 sm:gap-3">

              {isCorrect ? (
                <CheckCircle className={`${compact ? "w-6 h-6" : "w-7 h-7 sm:w-8 sm:h-8"} text-green-600 dark:text-green-400 flex-shrink-0`} />
              ) : (
                <XCircle className={`${compact ? "w-6 h-6" : "w-7 h-7 sm:w-8 sm:h-8"} text-red-600 dark:text-red-400 flex-shrink-0`} />
              )}

              <div>

                <div className="flex items-center gap-2">
                  <Badge
                    variant={isCorrect ? "default" : "destructive"}
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide"
                  >
                    {isCorrect
                      ? t("correct")
                      : score === 5
                      ? t("partial_credit")
                      : t("incorrect")}
                  </Badge>
                  <span className={`${compact ? "text-lg" : "text-2xl sm:text-3xl"} font-bold text-primary`}>
                    {score}/{maxScore}
                  </span>
                </div>

                {!compact && (
                  <h3 className="text-lg sm:text-xl font-bold mt-1">
                    {isCorrect
                      ? t("correct")
                      : score === 5
                      ? t("partial_credit")
                      : t("incorrect")}
                  </h3>
                )}

              </div>

            </div>

            <Badge
              variant="outline"
              className={compact ? "text-sm px-3 py-1 bg-background/80" : "text-base sm:text-lg px-3 sm:px-4 py-1.5 sm:py-2 bg-background/80"}
            >
              {percentage.toFixed(0)}%
            </Badge>

          </div>

          {question && (
            <div className="rounded-xl border border-primary/20 bg-background/80 px-3.5 py-2.5">
              <p className={`${compact ? "text-sm sm:text-base leading-snug" : "text-base sm:text-lg leading-relaxed"} font-medium text-foreground`}>
                {questionNumber ? (
                  <span className="font-bold text-primary mr-1.5">Q{questionNumber}.</span>
                ) : null}
                {question}
              </p>
            </div>
          )}

          <div className={`rounded-xl border border-amber-200 bg-amber-50 shadow-sm dark:border-amber-900/60 dark:bg-amber-950/25 ${compact ? "p-3" : "p-4 rounded-2xl"}`}>
            <div className="mb-1 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-600 dark:text-amber-300" />
              <p className={`font-bold text-amber-900 dark:text-amber-100 ${compact ? "text-sm" : ""}`}>
                {t("explanation")}
              </p>
              <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
                • {isCorrect ? t("why_correct") : t("why_wrong")}
              </span>
            </div>
            <p className={`${compact ? "text-sm leading-snug" : "text-base leading-relaxed"} text-amber-950 dark:text-amber-50`}>
              {explanationText}
            </p>
          </div>

          <div className={`bg-primary/10 rounded-lg border-l-4 border-primary ${compact ? "p-3" : "p-3 sm:p-4"}`}>

            <div className="flex items-start gap-2">

              <Lightbulb className="w-4 h-4 sm:w-5 sm:h-5 text-primary mt-0.5 flex-shrink-0" />

              <div className="flex-1 min-w-0">

                <div className="flex items-center justify-between gap-2 sm:gap-3 mb-1 flex-wrap">

                  <p className={`font-semibold ${compact ? "text-sm" : "text-base"}`}>
                    {t("correct_answer")}
                  </p>

                  <Button
                    variant={isPlaying ? "secondary" : "outline"}
                    size={compact ? "sm" : "default"}
                    onClick={isPlaying ? stopSpeech : speakAnswer}
                    className={`gap-1.5 flex-shrink-0 rounded-xl ${compact ? "h-8 px-3 text-xs" : "h-11 px-4 text-base"}`}
                    data-testid="button-pronunciation"
                  >

                    {isPlaying ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5" />
                        <span>{t("stop")}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{t("listen")}</span>
                      </>
                    )}

                  </Button>

                </div>

                <p className={`${compact ? "text-sm sm:text-base" : "text-base"} font-medium break-words`}>
                  {correctAnswer}
                </p>

                {!compact && (
                  <p className="text-base text-muted-foreground mt-1.5 sm:mt-2">
                    {t("listen_pronunciation")}
                  </p>
                )}

              </div>

            </div>

          </div>

          {!compact && (
            <div className="bg-card p-3 sm:p-4 rounded-lg">

              <div className="flex items-start gap-2">

                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-accent mt-0.5 flex-shrink-0" />

                <p className="text-base font-medium italic">
                  {encouragementText}
                </p>

              </div>

            </div>
          )}

          <div className={`flex flex-col sm:flex-row gap-2 sm:gap-3 ${compact ? "pt-1" : "pt-2"}`}>
            {!isLastQuestion ? (
              <>
                <Button
                  onClick={onNext}
                  size={compact ? "default" : "lg"}
                  className={`w-full sm:flex-1 rounded-xl ${compact ? "h-10 text-sm sm:text-base font-semibold" : "px-5 py-6 text-base"}`}
                  data-testid="button-next-question"
                >
                  {t("next_question")}
                </Button>

                <Button
                  onClick={onEndTest}
                  variant="outline"
                  size={compact ? "default" : "lg"}
                  className={`w-full sm:flex-1 rounded-xl ${compact ? "h-10 text-sm sm:text-base" : "px-5 py-6 text-base"}`}
                  data-testid="button-end-test"
                >
                  {t("end_test")}
                </Button>
              </>
            ) : (
              <Button
                onClick={onEndTest}
                size={compact ? "default" : "lg"}
                className={`w-full rounded-xl ${compact ? "h-10 text-sm sm:text-base font-semibold" : "px-5 py-6 text-base"}`}
                data-testid="button-end-test"
              >
                {t("end_test")}
              </Button>
            )}
          </div>

        </div>

      </Card>

    </motion.div>
  );
}
