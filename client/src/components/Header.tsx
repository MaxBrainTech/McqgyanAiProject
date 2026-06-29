import { Languages, LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { auth } from "@/pages/firebase";
import { useTranslation } from "react-i18next";
import LanguageToggle from "@/components/LanguageToggle";

export default function Header() {
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("theme") === "dark";
  });
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const navigate = useNavigate();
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
      setUser(currentUser);
    });

    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    await signOut(auth);
    setIsMenuOpen(false);
    navigate("/login");
  };

  const handleLogoClick = () => {
    setIsMenuOpen(false);
    navigate("/");
  };

  return (
    <header
      className="sticky top-0 z-50 border-b border-card-border bg-card/95 backdrop-blur"
      style={{ boxShadow: "0 4px 6px rgba(255, 165, 0, 0.35)" }}
    >
      <div className="container mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={handleLogoClick}
          className="flex min-w-0 items-center gap-2 transition-opacity hover:opacity-80 sm:gap-3"
        >
          <div className="rounded-xl bg-primary p-2 text-primary-foreground">
            <Languages className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <h1 className="truncate bg-gradient-to-r from-primary to-accent bg-clip-text text-lg font-bold text-transparent sm:text-2xl">
            MCQGyaan AI
          </h1>
        </button>

        <nav className="hidden items-center gap-8 text-sm font-medium lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="transition-colors hover:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {user ? (
            <div className="flex items-center gap-3">
              {user.photoURL && (
                <img
                  src={user.photoURL}
                  alt="profile"
                  className="h-9 w-9 rounded-full border"
                />
              )}
              <Button
                variant="destructive"
                size="sm"
                onClick={handleLogout}
                className="flex items-center gap-1"
              >
                <LogOut className="h-4 w-4" />
                {t("nav_logout")}
              </Button>
            </div>
          ) : (
            <Link to="/login">
              <Button size="sm">{t("nav_login")}</Button>
            </Link>
          )}

          <LanguageToggle />

          <Button
            variant="ghost"
            onClick={() => setIsDark((value) => !value)}
            className="h-11 w-11 p-0"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:hidden">
          <LanguageToggle />
          <Button
            variant="ghost"
            onClick={() => setIsDark((value) => !value)}
            className="h-10 w-10 p-0"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
          <Button
            variant="ghost"
            onClick={() => setIsMenuOpen((value) => !value)}
            className="h-10 w-10 p-0"
            aria-label="Toggle menu"
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {isMenuOpen && (
        <div className="border-t border-border bg-card px-4 py-4 shadow-lg lg:hidden">
          <nav className="grid gap-2">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setIsMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-muted"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-4 border-t border-border pt-4">
            {user ? (
              <Button
                variant="destructive"
                size="sm"
                onClick={handleLogout}
                className="w-full justify-center gap-2"
              >
                <LogOut className="h-4 w-4" />
                {t("nav_logout")}
              </Button>
            ) : (
              <Link to="/login" onClick={() => setIsMenuOpen(false)}>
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
