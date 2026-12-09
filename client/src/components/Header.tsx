import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import {
  Languages,
  LogOut,
  Menu,
  Moon,
  Sun,
  User as UserIcon,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { auth } from "@/pages/firebase";
import LanguageToggle from "@/components/LanguageToggle";
import { useTranslation } from "react-i18next";
import {
  clearAuthSession,
  getStoredAuthRole,
  getStoredTeacherId,
  type AuthRole,
} from "@/lib/authSession";
import { getEncryptedStorageItem } from "@/lib/localCrypto";

type TeacherProfile = {
  id?: string;
  username?: string;
  email?: string;
  fullName?: string;
  school?: string;
};

const normalizeTeacherProfile = (teacher: any = {}): TeacherProfile => ({
  id: teacher.id,
  username: teacher.username,
  email: teacher.email,
  fullName: teacher.fullName || teacher.full_name || teacher.name || "",
  school: teacher.school || "",
});

const getUserLabel = (user: User | null, fallback = "User") => {
  if (!user) return fallback;
  return user.displayName || user.email || fallback;
};

export default function Header() {
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("theme") === "dark";
  });
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authRole, setAuthRole] = useState<AuthRole | null>(() =>
    getStoredAuthRole() ?? (getStoredTeacherId() ? "teacher" : null),
  );
  const [teacherProfile, setTeacherProfile] = useState<TeacherProfile | null>(null);
  const [teacherLoading, setTeacherLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  const navItems = [
    { label: t("home"), to: "/" },
    { label: t("features"), to: "/features" },
    { label: t("pricing"), to: "/pricing" },
    { label: t("contact"), to: "/contact" },
  ];

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", isDark);
    localStorage.setItem("theme", isDark ? "dark" : "light");
  }, [isDark]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setFirebaseUser(currentUser);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const storedRole = getStoredAuthRole();
    const storedTeacherId = getStoredTeacherId();

    if (storedRole) {
      setAuthRole(storedRole);
      return;
    }

    if (storedTeacherId) {
      setAuthRole("teacher");
      return;
    }

    if (firebaseUser) {
      setAuthRole("student");
      return;
    }

    setAuthRole(null);
  }, [firebaseUser, location.pathname]);

  useEffect(() => {
    const teacherId = getStoredTeacherId();

    if (authRole !== "teacher" || !teacherId) {
      setTeacherProfile(null);
      return;
    }

    let cancelled = false;
    setTeacherLoading(true);

    (async () => {
      try {
        const res = await fetch(`/api/teacher/${teacherId}`, {
          credentials: "include",
        });

        if (!res.ok) {
          throw new Error(t("teacher_profile_load_failed"));
        }

        const data = normalizeTeacherProfile(await res.json());
        if (!cancelled) {
          setTeacherProfile(data);
        }
      } catch {
        if (!cancelled) {
          setTeacherProfile({ id: teacherId });
        }
      } finally {
        if (!cancelled) {
          setTeacherLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authRole, location.pathname]);

  const isTeacherSession = authRole === "teacher";
  const isStudentSession = authRole === "student" || (!isTeacherSession && !!firebaseUser);

  const profileRoute = isTeacherSession ? "/teacher-dashboard" : "/profile";
  const profileLabel = isTeacherSession ? t("teacher_dashboard") : t("my_profile");

  const displayName = useMemo(() => {
    if (isTeacherSession) {
      return teacherProfile?.fullName || firebaseUser?.displayName || t("teacher_account");
    }

    return getUserLabel(firebaseUser, t("student_account"));
  }, [firebaseUser, isTeacherSession, teacherProfile?.fullName, t]);

  const displayEmail = useMemo(() => {
    if (isTeacherSession) {
      return teacherProfile?.email || firebaseUser?.email || t("teacher_account");
    }

    return firebaseUser?.email || t("student_account");
  }, [firebaseUser, isTeacherSession, teacherProfile?.email, t]);

  const displayPhoto = useMemo(() => {
    if (isTeacherSession) {
      return firebaseUser?.photoURL || null;
    }

    return firebaseUser?.photoURL || null;
  }, [firebaseUser, isTeacherSession]);

  const [avatarError, setAvatarError] = useState(false);
  useEffect(() => {
    setAvatarError(false);
  }, [displayPhoto]);

  const handleLogout = async () => {
    clearAuthSession();
    setIsMenuOpen(false);
    setTeacherProfile(null);
    setAuthRole(null);
    setFirebaseUser(null);

    try {
      await signOut(auth);
    } catch {
      // Ignore sign-out failures so local session cleanup still completes.
    }

    navigate("/login");
  };

  const cachedCustomTestRef = useRef<any>(null);
  const cachedActiveTestRef = useRef<any>(null);

  useEffect(() => {
    let cancelled = false;

    const refreshCachedTestSessions = async () => {
      const activeCode = localStorage.getItem("mcqgyaan_custom_test_active_code");
      if (activeCode) {
        const parsedCustom = await getEncryptedStorageItem<any>(
          `mcqgyaan_custom_test:${activeCode}`,
        );
        if (!cancelled) {
          cachedCustomTestRef.current = parsedCustom;
        }
      } else if (!cancelled) {
        cachedCustomTestRef.current = null;
      }

      const parsedActiveTest = await getEncryptedStorageItem<any>(
        "mcqgyaan_active_test_session",
      );
      if (!cancelled) {
        cachedActiveTestRef.current = parsedActiveTest;
      }
    };

    void refreshCachedTestSessions();

    const handleTestStateChange = () => {
      void refreshCachedTestSessions();
    };
    window.addEventListener("mcqgyaan:test-state-change", handleTestStateChange);
    return () => {
      cancelled = true;
      window.removeEventListener(
        "mcqgyaan:test-state-change",
        handleTestStateChange,
      );
    };
  }, [location.pathname]);

  const readSyncOrCachedSession = (key: string, cachedValue: any) => {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    if (raw.startsWith("enc1.")) return cachedValue;
    try {
      return JSON.parse(raw);
    } catch {
      return cachedValue;
    }
  };

  const isTestInProgress = () => {
    if (typeof window === "undefined") return false;

    if (location.pathname === "/custom-test") {
      const activeCode = localStorage.getItem("mcqgyaan_custom_test_active_code");
      if (!activeCode) return false;
      const key = `mcqgyaan_custom_test:${activeCode}`;
      const raw = localStorage.getItem(key);
      if (!raw) return false;
      const parsed = readSyncOrCachedSession(key, cachedCustomTestRef.current);
      if (!parsed && raw.startsWith("enc1.")) {
        // Encrypted session exists on /custom-test even if cache hasn't resolved yet
        return true;
      }
      return Boolean(parsed?.testStarted && !parsed?.testCompleted);
    }

    if (location.pathname === "/test") {
      const key = "mcqgyaan_active_test_session";
      const raw = localStorage.getItem(key);
      if (!raw) return false;
      const parsed = readSyncOrCachedSession(key, cachedActiveTestRef.current);
      if (!parsed && raw.startsWith("enc1.")) return true;
      return Boolean(!parsed?.showSummary);
    }

    return false;
  };

  const confirmLeaveActiveTest = () => {
    if (!isTestInProgress()) return true;
    const confirmed = window.confirm(t("confirm_exit_test"));
    if (!confirmed) return false;

    if (location.pathname === "/custom-test") {
      const activeCode = localStorage.getItem("mcqgyaan_custom_test_active_code");
      if (activeCode) {
        const key = `mcqgyaan_custom_test:${activeCode}`;
        const saved = readSyncOrCachedSession(key, cachedCustomTestRef.current);
        if (saved?.testStarted && !saved?.testCompleted && saved?.testData?.test?.id) {
          void fetch("/api/custom-test/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            keepalive: true,
            body: JSON.stringify({
              submissionId: saved.submissionId,
              testId: saved.testData.test.id,
              studentName: saved.studentName,
              answers: saved.answers || {},
              submissionType: "manual",
              startTime: saved.startTime,
              endTime: new Date().toISOString(),
            }),
          }).catch(() => {});
        }
        localStorage.removeItem(key);
        localStorage.removeItem("mcqgyaan_custom_test_active_code");
        cachedCustomTestRef.current = null;
      }
    }

    if (location.pathname === "/test") {
      localStorage.removeItem("mcqgyaan_active_test_session");
      cachedActiveTestRef.current = null;
    }

    return true;
  };

  const handleLogoClick = () => {
    if (!confirmLeaveActiveTest()) return;
    setIsMenuOpen(false);
    navigate("/");
  };

  const renderAvatar = (sizeClass = "h-10 w-10") => {
    const initial = (displayName || "U").trim().charAt(0).toUpperCase();
    return (
      <div
        className={`flex items-center justify-center overflow-hidden rounded-full border bg-card text-slate-900 dark:text-slate-100 transition hover:border-primary ${sizeClass}`}
      >
        {displayPhoto && !avatarError ? (
          <img
            src={displayPhoto}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setAvatarError(true)}
            className="h-full w-full rounded-full object-cover"
          />
        ) : initial ? (
          <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-bold text-white">
            {initial}
          </div>
        ) : (
          <UserIcon className="h-5 w-5" />
        )}
      </div>
    );
  };

  return (
    <header
      className="sticky top-0 z-50 border-b border-card-border bg-card/95 backdrop-blur"
      style={{ boxShadow: "0 4px 6px rgba(255, 165, 0, 0.35)" }}
    >
      <div className="w-full max-w-[1440px] mx-auto flex items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-4">
        <button
          type="button"
          onClick={handleLogoClick}
          className="flex flex-none items-center gap-2 transition-opacity hover:opacity-80 sm:gap-3"
        >
          <div className="shrink-0 rounded-xl bg-primary p-2 text-primary-foreground">
            <Languages className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <span className="overflow-hidden whitespace-nowrap bg-gradient-to-r from-primary to-accent bg-clip-text text-lg font-bold leading-tight text-transparent sm:text-xl xl:text-2xl">
            MCQGyaan AI
          </span>
        </button>

        <nav className="hidden items-center gap-8 text-sm font-medium lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={(e) => {
                if (!confirmLeaveActiveTest()) e.preventDefault();
              }}
              className="transition-colors hover:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {/* 1st: Dark / Light Mode Toggle */}
          <Button
            variant="ghost"
            onClick={() => setIsDark((value) => !value)}
            className="h-10 w-10 p-0 rounded-full"
            aria-label={t("toggle_theme")}
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>

          {/* 2nd: Hindi / English Switch */}
          <LanguageToggle />

          {/* Last: Profile Avatar / Login Button */}
          {isTeacherSession || isStudentSession ? (
            <div className="flex items-center">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border bg-card text-slate-900 transition hover:border-primary"
                    aria-label={displayName}
                  >
                    {renderAvatar()}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuLabel className="space-y-1">
                    <div className="flex items-center gap-3">
                      {renderAvatar("h-10 w-10")}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {displayName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {displayEmail}
                        </p>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      if (confirmLeaveActiveTest()) navigate(profileRoute);
                    }}
                    className="cursor-pointer"
                  >
                    {profileLabel}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => {
                      if (confirmLeaveActiveTest()) void handleLogout();
                    }}
                    className="cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    {t("nav_logout")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <Link
              to="/login"
              onClick={(e) => {
                if (!confirmLeaveActiveTest()) e.preventDefault();
              }}
            >
              <Button size="sm">{t("nav_login")}</Button>
            </Link>
          )}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 lg:hidden">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              onClick={() => setIsDark((value) => !value)}
              className="h-10 w-10 shrink-0 p-0"
              aria-label={t("toggle_theme")}
            >
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
            <LanguageToggle className="flex" />
          </div>
          <Button
            variant="ghost"
            onClick={() => setIsMenuOpen((value) => !value)}
            className="h-10 w-10 shrink-0 p-0"
            aria-label={t("toggle_menu")}
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {isMenuOpen && (
        <div className="border-t border-border bg-card px-4 py-4 shadow-lg lg:hidden">
          <nav className="divide-y divide-border/70 rounded-xl border border-border/70 bg-background/60 overflow-hidden">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={(e) => {
                  if (!confirmLeaveActiveTest()) {
                    e.preventDefault();
                    return;
                  }
                  setIsMenuOpen(false);
                }}
                className="block px-3.5 py-2.5 text-sm font-semibold transition-colors hover:bg-muted"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-3.5 border-t border-border pt-3.5">
            {isTeacherSession || isStudentSession ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-2xl border border-border bg-background px-3 py-2.5">
                  {renderAvatar("h-11 w-11")}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {displayName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {displayEmail}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to={profileRoute}
                    onClick={(e) => {
                      if (!confirmLeaveActiveTest()) {
                        e.preventDefault();
                        return;
                      }
                      setIsMenuOpen(false);
                    }}
                    className="w-full"
                  >
                    <Button size="sm" className="h-9 w-full justify-center rounded-xl">
                      {profileLabel}
                    </Button>
                  </Link>

                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      if (confirmLeaveActiveTest()) void handleLogout();
                    }}
                    className="h-9 w-full justify-center gap-1.5 rounded-xl"
                  >
                    <LogOut className="h-4 w-4" />
                    {t("nav_logout")}
                  </Button>
                </div>
              </div>
            ) : (
              <Link
                to="/login"
                onClick={(e) => {
                  if (!confirmLeaveActiveTest()) {
                    e.preventDefault();
                    return;
                  }
                  setIsMenuOpen(false);
                }}
              >
                <Button size="sm" className="w-full">
                  {t("nav_login")}
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
