import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import AuthBackground from "@/components/auth/AuthBackground";
import { Eye, EyeOff, GraduationCap } from "lucide-react";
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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 1024;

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
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const isHindi = i18n.language.startsWith("hi");

  const validateForm = () => {
    const normalizedEmail = email.trim().toLowerCase();

    let valid = true;

    if (!normalizedEmail) {
      setEmailError("Please enter your email address.");
      valid = false;
    } else if (normalizedEmail.length > MAX_EMAIL_LENGTH) {
      setEmailError("Email address is too long.");
      valid = false;
    } else if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setEmailError("Please enter a valid email address.");
      valid = false;
    } else {
      setEmailError("");
    }

    if (!password) {
      setPasswordError("Please enter your password.");
      valid = false;
    } else if (password.length > MAX_PASSWORD_LENGTH) {
      setPasswordError("Password is too long.");
      valid = false;
    } else {
      setPasswordError("");
    }

    return valid;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (loading || !validateForm()) return;

    setError("");
    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      const userCred = await signInWithEmailAndPassword(
        auth,
        normalizedEmail,
        password,
      );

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

        if (!claimResponse.ok) {
          throw new Error(
            claimData.error || "Could not claim school invitation.",
          );
        }
      } else if (userCred.user.emailVerified) {
        try {
          await claimSchoolStudentByEmail(await userCred.user.getIdToken(true));
        } catch (linkError) {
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

      if (invitationToken && err?.message?.includes("verify your email")) {
        setError(err.message);
      } else if (err?.code === "auth/invalid-email") {
        setEmailError("Please enter a valid email address.");
      } else if (
        err?.code === "auth/invalid-credential" ||
        err?.code === "auth/wrong-password" ||
        err?.code === "auth/user-not-found"
      ) {
        setError(t("loginPage.invalidCredentials"));
      } else if (err?.code === "auth/too-many-requests") {
        setError("Too many attempts. Please try again later.");
      } else if (err?.code === "auth/network-request-failed") {
        setError("Network error. Please check your internet connection.");
      } else {
        setError(
          invitationToken
            ? err?.message || "Unable to complete school invitation."
            : t("loginPage.invalidCredentials"),
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthBackground>
      <div className="relative z-10 mx-auto w-full max-w-md">
        <Card className="relative overflow-hidden rounded-2xl border border-blue-200/70 bg-white/90 backdrop-blur-xl shadow-[0_20px_60px_rgba(59,130,246,0.18)] dark:border-blue-900/30 dark:bg-slate-950/80">
          <CardHeader className="pt-4 pb-2 text-center">
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 shadow-md shadow-blue-500/25">
              <GraduationCap className="h-5 w-5 text-white" />
            </div>

            <CardTitle
              className={`font-semibold text-slate-900 dark:text-slate-50 ${
                isHindi ? "text-xl" : "text-xl sm:text-2xl"
              }`}
            >
              {t("loginPage.title")}
            </CardTitle>

            <CardDescription className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
              {t("loginPage.studentLoginDesc")}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-2.5 px-5 pb-4">
            <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-900 dark:text-slate-100 sm:text-sm">
                  {t("loginPage.email")}
                </label>

                <Input
                  type="email"
                  placeholder={t("loginPage.emailPlaceholder")}
                  value={email}
                  maxLength={MAX_EMAIL_LENGTH}
                  autoComplete="email"
                  disabled={loading}
                  aria-invalid={!!emailError}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailError("");
                    setError("");
                  }}
                  className="h-9 rounded-xl border-slate-200 bg-slate-50 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                />

                {emailError && (
                  <p className="text-xs text-red-600" role="alert">
                    {emailError}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-900 dark:text-slate-100 sm:text-sm">
                  {t("loginPage.password")}
                </label>

                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder={t("loginPage.passwordPlaceholder")}
                    value={password}
                    maxLength={MAX_PASSWORD_LENGTH}
                    autoComplete="current-password"
                    disabled={loading}
                    aria-invalid={!!passwordError}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setPasswordError("");
                      setError("");
                    }}
                    className="h-9 rounded-xl border-slate-200 bg-slate-50 pr-10 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
                  />

                  <button
                    type="button"
                    disabled={loading}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {passwordError && (
                  <p className="text-xs text-red-600" role="alert">
                    {passwordError}
                  </p>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => navigate("/student/forgot-password")}
                  className="text-xs text-blue-600 hover:underline"
                >
                  {t("forgot_password")}
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200"
                >
                  {error}
                </div>
              )}

              <Button
                type="submit"
                disabled={loading}
                className="h-10 w-full rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 font-semibold text-white shadow-md shadow-blue-500/25"
              >
                {loading ? t("loginPage.loading") : t("loginPage.button")}
              </Button>

              <p className="text-center text-xs text-slate-700 dark:text-slate-300 sm:text-sm">
                {t("loginPage.noAccount")}{" "}
                <button
                  type="button"
                  disabled={loading}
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
