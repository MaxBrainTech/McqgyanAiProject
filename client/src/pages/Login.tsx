import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import AuthBackground from "@/components/auth/AuthBackground";
import {
  Eye,
  EyeOff,
  GraduationCap,
  BookOpen,
  Pencil,
  Bot,
  Brain,
  FileText,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import { auth } from "@/pages/firebase";
import SignInWithGoogle from "@/pages/signInWithGoogle";
import {
  setStudentSession,
  ensureStudentToken,
  claimSchoolStudentByEmail,
} from "@/lib/authSession";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const invitationToken = searchParams.get("schoolInvite") || "";
  const { t, i18n } = useTranslation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isHindi = i18n.language.startsWith("hi");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const userCred = await signInWithEmailAndPassword(auth, email, password);
      await userCred.user.reload();
      if (invitationToken) {
        if (!userCred.user.emailVerified) {
          throw new Error(
            "Please verify your email before accepting the school invitation.",
          );
        }
        const idToken = await userCred.user.getIdToken(true);
        const claimResponse = await fetch(
          "/api/school/students/claim-invitation",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({ invitationToken }),
          },
        );
        const claimData = await claimResponse.json();
        if (!claimResponse.ok)
          throw new Error(
            claimData.error || "Could not claim school invitation.",
          );
      } else if (userCred.user.emailVerified) {
        // Existing school students may have created their account through normal signup.
        try {
          await claimSchoolStudentByEmail(await userCred.user.getIdToken(true));
        } catch (linkError) {
          // Do not block normal student login if no school link can be made.
          console.warn(
            "School student auto-link was not completed:",
            linkError,
          );
        }
      }
      setStudentSession(userCred.user.uid);
      await ensureStudentToken(
        userCred.user.uid,
        userCred.user.email,
        await userCred.user.getIdToken(),
      );
      const redirectTo = sessionStorage.getItem("postLoginRedirect");
      if (redirectTo) {
        sessionStorage.removeItem("postLoginRedirect");
        navigate(redirectTo, { replace: true });
      } else {
        navigate("/profile");
      }
    } catch (err: any) {
      console.error("Student login failed:", err);
      setError(
        err?.message && invitationToken
          ? err.message
          : t("loginPage.invalidCredentials"),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthBackground>
      <div className="relative z-10 mx-auto w-full max-w-md">
        <Card
          className="relative overflow-hidden rounded-2xl
        border border-blue-200/70
        bg-white/90
        backdrop-blur-xl
        shadow-[0_20px_60px_rgba(59,130,246,0.18)]
        dark:border-blue-900/30
        dark:bg-slate-950/80"
        >
          <CardHeader className="pt-4 pb-2 text-center">
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 shadow-md shadow-blue-500/25">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>
            <CardTitle
              className={`font-semibold text-slate-900 dark:text-slate-50 ${isHindi ? "text-xl" : "text-xl sm:text-2xl"}`}
            >
              {t("loginPage.title")}
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {t("loginPage.studentLoginDesc")}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-2.5 px-5 pb-4">
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <div className="space-y-1">
                <label className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t("loginPage.email")}
                </label>
                <Input
                  type="email"
                  placeholder={t("loginPage.emailPlaceholder")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-9 rounded-xl border-slate-200 bg-slate-50 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50 dark:placeholder:text-slate-400 dark:focus:bg-slate-950"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t("loginPage.password")}
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder={t("loginPage.passwordPlaceholder")}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="h-9 rounded-xl border-slate-200 bg-slate-50 pr-10 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50 dark:placeholder:text-slate-400 dark:focus:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => navigate("/student/forgot-password")}
                  className="text-xs text-blue-600 hover:underline"
                >
                  {t("forgot_password")}
                </button>
              </div>

              {error ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
                  {error}
                </div>
              ) : null}

              <Button
                type="submit"
                className="h-10 w-full rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 font-semibold text-white shadow-md shadow-blue-500/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
                disabled={loading}
              >
                {loading ? t("loginPage.loading") : t("loginPage.button")}
              </Button>

              <p className="text-center text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                {t("loginPage.noAccount")}{" "}
                <button
                  type="button"
                  onClick={() => navigate("/signup")}
                  className="font-semibold text-primary hover:underline"
                >
                  {t("loginPage.signup")}
                </button>
              </p>

              <SignInWithGoogle role="student" />
            </form>
          </CardContent>
        </Card>
      </div>
    </AuthBackground>
  );
}
