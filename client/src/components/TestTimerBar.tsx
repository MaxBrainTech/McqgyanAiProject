import { useEffect, useRef, useState } from "react";
import { Code2, GraduationCap, Clock3 } from "lucide-react";
import { useTranslation } from "react-i18next";

interface TestTimerBarProps {
  endTime: string | null;
  shareCode: string;
  studentName: string;
  classLabel: string | number;
  durationMinutes: number;
  variant?: "banner" | "sidebar";
  onTick?: (remainingSeconds: number) => void;
  onExpire?: () => void;
}

const formatCountdown = (seconds: number) => {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const remainder = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
};

export default function TestTimerBar({
  endTime,
  shareCode,
  studentName,
  classLabel,
  durationMinutes,
  variant = "banner",
  onTick,
  onExpire,
}: TestTimerBarProps) {

  const { t } = useTranslation();
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const hasExpiredRef = useRef(false);

  const totalSeconds = Math.max(1, Math.floor(durationMinutes * 60));
  const progressPercent = Math.max(
    0,
    Math.min(100, 100 - (remainingSeconds / totalSeconds) * 100)
  );

  useEffect(() => {
    if (!endTime) return;

    hasExpiredRef.current = false;

    const update = () => {
      const endMs = new Date(endTime).getTime();
      const nextRemaining = Math.max(
        0,
        Math.ceil((endMs - Date.now()) / 1000)
      );

      setRemainingSeconds(nextRemaining);
      onTick?.(nextRemaining);

      if (nextRemaining <= 0 && !hasExpiredRef.current) {
        hasExpiredRef.current = true;
        onExpire?.();
      }
    };

    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [endTime, onTick, onExpire]);

  const timeWarning = remainingSeconds <= 60;
  const isSidebar = variant === "sidebar";

  return (
    <div className={isSidebar ? "w-full" : "sticky top-0 z-30"}>
      <div className={isSidebar ? "w-full" : "max-w-5xl mx-auto px-4 py-3"}>

        {/* OUTER GRADIENT BORDER */}
        <div className="
          rounded-2xl p-[1.5px]
          bg-gradient-to-r from-indigo-400 via-blue-500 to-cyan-400
          shadow-[0_18px_40px_-18px_rgba(0,0,0,0.22)]
        ">

          {/* INNER GLASS CARD */}
          <div className={`
            rounded-2xl
            bg-white/90 dark:bg-zinc-900/90
            backdrop-blur-xl
            border border-white/30
            ${isSidebar ? "px-4 py-3" : "px-3.5 py-2.5 sm:px-5 sm:py-4 transition-transform duration-300 hover:scale-[1.01]"}
          `}>

            {/* TOP ROW */}
            <div className="flex items-center justify-between gap-3">

              {/* LEFT SIDE */}
             <div className={`flex items-center min-w-0 ${isSidebar ? "gap-2.5" : "gap-4"}`}>

            {/* Avatar */}
            <div className={`${isSidebar ? "w-10 h-10 text-sm" : "w-12 h-12"} shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center font-semibold shadow-lg`}>
              {(studentName || "S").trim().charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0">

              {/* CODE BADGE */}
              <div className={`flex items-center gap-1.5 mb-0.5 rounded-full bg-white/70 dark:bg-zinc-800/70 backdrop-blur border border-gray-200 dark:border-zinc-700 shadow-sm w-fit max-w-full ${isSidebar ? "px-2 py-0.5" : "px-3 py-1 mb-1"}`}>

                <Code2 className="w-3 h-3 text-indigo-500 shrink-0" />

                <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 tracking-wider truncate">
                  {shareCode}
                </span>
              </div>

              {/* NAME */}
              <h2 className={`${isSidebar ? "text-sm" : "text-lg"} font-semibold text-gray-900 dark:text-white truncate`}>
                {studentName}
              </h2>

              {/* CLASS + TIME */}
              <div className={`flex items-center gap-2 ${isSidebar ? "text-xs" : "text-sm gap-3"} text-gray-500 dark:text-zinc-400 mt-0.5`}>

                {/* Class */}
                <div className="flex items-center gap-1 whitespace-nowrap">
                  <GraduationCap className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span>{t("class")} {classLabel}</span>
                </div>

                <span className="opacity-40">•</span>

                {/* Duration */}
                <div className="flex items-center gap-1 whitespace-nowrap">
                  <Clock3 className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span>{durationMinutes} {t("testUi.mins")}</span>
                </div>

              </div>
            </div>
          </div>

              {/* TIMER */}
              <div className="flex flex-col items-end shrink-0">

                <div
                  className={`relative rounded-xl font-mono tracking-widest transition-all duration-300
                  ${isSidebar ? "px-3.5 py-1.5 text-lg" : "px-3.5 py-1.5 text-lg sm:px-5 sm:py-2 sm:text-2xl"}
                  ${
                    timeWarning
                      ? "bg-red-600 text-white shadow-[0_0_20px_rgba(255,0,0,0.5)]"
                      : "bg-black text-white shadow-[0_0_20px_rgba(0,0,0,0.4)]"
                  }`}
                >

                  {/* shine */}
                  <div className="absolute inset-0 rounded-xl bg-white/10 opacity-20"></div>

                  <span className="relative tabular-nums">
                    {formatCountdown(remainingSeconds)}
                  </span>
                </div>

                <span className={`${isSidebar ? "text-[11px]" : "text-[15px]"} mt-1 text-gray-400`}>
                  {t("testUi.timeRemaining")}
                </span>
              </div>
            </div>

            {/* PROGRESS BAR */}
            <div className={`${isSidebar ? "mt-2.5" : "mt-4"} h-[4px] w-full bg-gray-200/50 rounded-full overflow-hidden`}>
              <div
                className={`h-full rounded-full transition-all duration-1000 ease-linear
                ${
                  timeWarning
                    ? "bg-gradient-to-r from-red-500 via-orange-400 to-yellow-300"
                    : "bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-400"
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

          </div>
        </div>

        {/* WARNING TEXT */}
        {timeWarning && (
          <p className="mt-1.5 text-center text-xs font-medium text-red-500">
            {t("testUi.last60Warning")}
          </p>
        )}
      </div>
    </div>
  );
}