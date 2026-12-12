import { motion } from "framer-motion";
import {
  BookOpen,
  Bot,
  Brain,
  FileText,
  GraduationCap,
  Pencil,
} from "lucide-react";

const FLOATING_ITEMS = [
  { label: "A", className: "left-[22%] top-[18%] text-7xl sm:text-8xl font-black text-blue-500/20", delay: 0, dy: -14 },
  { label: "B", className: "right-[12%] top-[18%] text-7xl sm:text-8xl font-black text-indigo-500/20", delay: 0.4, dy: 14 },
  { label: "C", className: "left-[18%] bottom-[16%] text-7xl sm:text-8xl font-black text-sky-500/20", delay: 0.8, dy: -12 },
  { label: "D", className: "right-[20%] bottom-[14%] text-7xl sm:text-8xl font-black text-blue-500/20", delay: 1.2, dy: 12 },
  { label: "1", className: "left-[10%] top-[32%] text-5xl sm:text-6xl font-black text-purple-500/20", delay: 0.2, dy: -10 },
  { label: "2", className: "right-[24%] top-[34%] text-5xl sm:text-6xl font-black text-blue-500/20", delay: 0.7, dy: 10 },
  { label: "3", className: "left-[32%] bottom-[12%] text-5xl sm:text-6xl font-black text-indigo-500/20", delay: 1.0, dy: -10 },
  { label: "4", className: "right-[8%] bottom-[38%] text-5xl sm:text-6xl font-black text-sky-500/20", delay: 1.4, dy: 10 },
  { label: "?", className: "left-[5%] top-[46%] text-5xl sm:text-6xl font-bold text-indigo-500/40", delay: 0.5, dy: -8 },
  { label: "?", className: "right-[14%] bottom-[32%] text-5xl sm:text-6xl font-bold text-indigo-500/40", delay: 0.9, dy: 8 },
];

export default function AnimatedExamBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Background Blur Orbs */}
      <div className="absolute -left-40 -top-40 h-96 w-96 rounded-full bg-blue-400/15 blur-3xl" />
      <div className="absolute -right-40 bottom-0 h-[430px] w-[430px] rounded-full bg-indigo-400/15 blur-3xl" />
      <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-300/10 blur-3xl" />

      {/* Floating Education Icons */}
      <BookOpen className="absolute left-[7%] top-[14%] h-9 w-9 sm:h-10 sm:w-10 text-blue-500/60 animate-pulse" />
      <GraduationCap className="absolute right-[28%] top-[11%] h-9 w-9 sm:h-10 sm:w-10 text-indigo-500/60 animate-pulse" />
      <Pencil className="absolute left-[5%] bottom-[14%] h-9 w-9 sm:h-10 sm:w-10 text-sky-500/60 animate-pulse" />
      <Bot className="absolute right-[6%] bottom-[20%] h-10 w-10 sm:h-11 sm:w-11 text-indigo-500/60 animate-pulse" />
      <Brain className="absolute left-[14%] top-[52%] h-9 w-9 sm:h-10 sm:w-10 text-blue-500/60 animate-pulse" />
      <FileText className="absolute right-[26%] top-[48%] h-9 w-9 sm:h-10 sm:w-10 text-sky-500/60 animate-pulse" />

      {/* Animated MCQ Alphabets & Numbers */}
      {FLOATING_ITEMS.map((item, idx) => (
        <motion.span
          key={`${item.label}-${idx}`}
          className={`absolute select-none ${item.className}`}
          animate={{
            y: [0, item.dy, 0],
            opacity: [0.55, 1, 0.55],
            scale: [1, 1.06, 1],
          }}
          transition={{
            duration: 4.5 + (idx % 3) * 0.8,
            repeat: Infinity,
            ease: "easeInOut",
            delay: item.delay,
          }}
        >
          {item.label}
        </motion.span>
      ))}
    </div>
  );
}
