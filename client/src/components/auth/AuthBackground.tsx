import type { ReactNode } from "react";
import FloatingIcons from "./FloatingIcons";

interface AuthBackgroundProps {
  children: ReactNode;
}

export default function AuthBackground({
  children,
}: AuthBackgroundProps) {
  return (
    <div className="relative min-h-[calc(100vh-68px)] overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50 to-violet-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">

      {/* Floating Background */}
      <FloatingIcons />

      {/* Main Content */}
      <div className="relative z-10 flex min-h-[calc(100vh-68px)] items-start justify-center px-4 pt-5 pb-6">
        {children}
      </div>
    </div>
  );
}