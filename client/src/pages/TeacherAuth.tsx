import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AuthBackground from "@/components/auth/AuthBackground";
import {
  validatePassword,
  getPasswordValidation,
} from "@/lib/passwordValidation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, GraduationCap } from "lucide-react";
import { useTranslation } from "react-i18next";

import SignInWithGoogle from "@/components/SignInWithGoogle";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  clearAuthSession,
  getStoredAuthRole,
  getStoredTeacherId,
  setTeacherSession,
} from "@/lib/authSession";

const usernamePattern = /^[a-zA-Z0-9_]{3,30}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, { message: "Please enter your username." })
    .max(100, { message: "Username is too long." }),

  // Existing passwords must remain valid even if they do not meet
  // today's registration password requirements.
  password: z
    .string()
    .min(1, { message: "Please enter your password." })
    .max(1024, { message: "Password is too long." }),
});

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, { message: "teacherAuth.usernameMin" })
    .max(30, { message: "Username must not exceed 30 characters." })
    .regex(usernamePattern, {
      message: "Username can contain only letters, numbers and underscores.",
    }),

  password: z
    .string()
    .min(8, { message: "teacherAuth.passwordMinLength" })
    .max(128, { message: "Password must not exceed 128 characters." })
    .refine((value) => /[!@#$%^&*(),.?":{}|<>]/.test(value), {
      message: "teacherAuth.passwordSpecial",
    }),

  fullName: z
    .string()
    .trim()
    .min(2, { message: "teacherAuth.fullNameMin" })
    .max(100, { message: "Name must not exceed 100 characters." }),

  email: z
    .string()
    .trim()
    .email({ message: "teacherAuth.invalidEmail" })
    .max(254, { message: "Email is too long." })
    .refine((value) => emailPattern.test(value), {
      message: "teacherAuth.invalidEmail",
    }),

  school: z
    .string()
    .trim()
    .max(120, { message: "School name must not exceed 120 characters." })
    .optional(),
});

type LoginForm = z.infer<typeof loginSchema>;
type RegisterForm = z.infer<typeof registerSchema>;

const toBoolean = (val: any): boolean =>
  val === true || val === "true" || val === 1 || val === "1";

const normalizeTeacherProfile = (teacher: any = {}) => ({
  ...teacher,
  fullName: teacher.fullName || teacher.full_name || teacher.name || "",
  verified: toBoolean(
    teacher.verified ?? teacher.isVerified ?? teacher.is_verified,
  ),
  approved: toBoolean(
    teacher.approved ?? teacher.isApproved ?? teacher.is_approved,
  ),
});

export default function TeacherAuth() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [isLogin, setIsLogin] = useState(true);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  useEffect(() => {
    const storedTeacherId = getStoredTeacherId();
    const storedRole = getStoredAuthRole();

    if (storedRole !== "teacher" && !storedTeacherId) return;

    if (!storedTeacherId) {
      clearAuthSession();
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/teacher/${storedTeacherId}`, {
          credentials: "include",
        });

        if (!res.ok) {
          throw new Error(t("teacher_profile_load_failed"));
        }

        const response = normalizeTeacherProfile(await res.json());

        if (cancelled) return;

        if (!response.verified) {
          navigate("/teacher-verification-pending", {
            state: { teacher: response },
            replace: true,
          });
          return;
        }

        if (!response.approved) {
          navigate("/teacher-approval-pending", {
            state: { teacher: response },
            replace: true,
          });
          return;
        }

        navigate("/teacher-dashboard", {
          state: { teacherData: response },
          replace: true,
        });
      } catch {
        if (!cancelled) clearAuthSession();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate, t]);

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const registerForm = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      password: "",
      fullName: "",
      email: "",
      school: "",
    },
  });

  const registerPassword = registerForm.watch("password");
  const passwordValidation = getPasswordValidation(registerPassword || "");

  async function handleLogin(data: LoginForm) {
    try {
      const payload = {
        username: data.username.trim(),
        password: data.password,
      };

      const res = await apiRequest("POST", "/api/teacher/login", payload);
      const rawData = await res.json();
      const response = normalizeTeacherProfile(rawData);

      if (response.verified) {
        setTeacherSession(response.id, rawData.token);

        if (!response.approved) {
          navigate("/teacher-approval-pending", {
            state: { teacher: response },
          });
          return;
        }

        navigate("/teacher-dashboard", {
          state: { teacherData: response },
        });
      } else {
        setTeacherSession(response.id, rawData.token);

        navigate("/teacher-verification-pending", {
          state: { teacher: response },
        });
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: t("teacherAuth.loginFailed"),
        description: error.message || t("teacherAuth.invalidCredentials"),
      });
    }
  }

  async function handleRegister(data: RegisterForm) {
    const validation = validatePassword(data.password);

    if (!validation.valid) {
      toast({
        variant: "destructive",
        title: t("teacherAuth.invalidPassword"),
        description: t("teacherAuth.passwordRequirements"),
      });
      return;
    }

    try {
      const payload = {
        ...data,
        fullName: data.fullName.trim(),
        username: data.username.trim(),
        email: data.email.trim().toLowerCase(),
        school: data.school?.trim() || "",
      };

      const res = await apiRequest("POST", "/api/teacher/register", payload);

      const rawData = await res.json();
      const response = normalizeTeacherProfile(rawData);

      if (rawData.token) {
        setTeacherSession(response.id, rawData.token);
      }

      toast({
        title: t("teacher_register_success_title"),
        description: t("teacher_register_success_desc"),
      });

      navigate("/teacher-verification-pending", {
        state: { teacher: response },
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: t("teacherAuth.registerFailed"),
        description: error.message || t("teacherAuth.couldNotCreate"),
      });
    }
  }

  return (
    <AuthBackground>
      <div
        className={`w-full transition-all duration-300 ${
          isLogin ? "max-w-md" : "max-w-lg"
        }`}
      >
        <Card className="rounded-2xl border border-blue-200/70 bg-white/90 backdrop-blur-xl shadow-[0_20px_60px_rgba(59,130,246,0.18)] dark:border-blue-900/30 dark:bg-slate-950/80">
          <CardHeader className="pt-4 pb-2 text-center">
            <div className="mb-2 flex justify-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 shadow-md shadow-blue-500/25">
                <GraduationCap className="h-5 w-5 text-white" />
              </div>
            </div>

            <CardTitle className="text-xl font-semibold text-slate-900 dark:text-slate-50 sm:text-2xl">
              {t("teacherAuth.portal")}
            </CardTitle>

            <CardDescription className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
              {isLogin
                ? t("teacherAuth.loginDescription")
                : t("teacherAuth.registerDescription")}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-2.5 px-5 pb-4">
            {isLogin && (
              <Form {...loginForm}>
                <form
                  onSubmit={loginForm.handleSubmit(handleLogin)}
                  className="space-y-2.5"
                >
                  <FormField
                    control={loginForm.control}
                    name="username"
                    render={({ field, fieldState }) => (
                      <FormItem className="space-y-1">
                        <FormLabel className="text-xs font-semibold sm:text-sm">
                          {t("teacherAuth.username")}
                        </FormLabel>

                        <FormControl>
                          <Input
                            placeholder={t("teacherAuth.enterUsername")}
                            autoComplete="username"
                            maxLength={100}
                            aria-invalid={!!fieldState.error}
                            className="h-9 rounded-xl"
                            {...field}
                          />
                        </FormControl>

                        <FormMessage>
                          {fieldState.error?.message &&
                            t(fieldState.error.message)}
                        </FormMessage>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={loginForm.control}
                    name="password"
                    render={({ field, fieldState }) => (
                      <FormItem className="space-y-1">
                        <FormLabel className="text-xs font-semibold sm:text-sm">
                          {t("teacherAuth.password")}
                        </FormLabel>

                        <FormControl>
                          <div className="relative">
                            <Input
                              type={showLoginPassword ? "text" : "password"}
                              placeholder={t("teacherAuth.enterPassword")}
                              autoComplete="current-password"
                              maxLength={1024}
                              aria-invalid={!!fieldState.error}
                              className="h-9 rounded-xl pr-10"
                              {...field}
                            />

                            <button
                              type="button"
                              aria-label={
                                showLoginPassword
                                  ? "Hide password"
                                  : "Show password"
                              }
                              onClick={() =>
                                setShowLoginPassword((value) => !value)
                              }
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                            >
                              {showLoginPassword ? (
                                <EyeOff size={16} />
                              ) : (
                                <Eye size={16} />
                              )}
                            </button>
                          </div>
                        </FormControl>

                        <FormMessage>
                          {fieldState.error?.message &&
                            t(fieldState.error.message)}
                        </FormMessage>
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => navigate("/teacher/forgot-password")}
                      className="text-xs text-blue-600 hover:underline"
                    >
                      {t("teacher_forgot_password")}
                    </button>
                  </div>

                  <Button
                    type="submit"
                    disabled={loginForm.formState.isSubmitting}
                    className="h-10 w-full rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 font-semibold text-white shadow-md shadow-blue-500/25"
                  >
                    {loginForm.formState.isSubmitting
                      ? "Signing in..."
                      : t("teacherAuth.login")}
                  </Button>

                  <SignInWithGoogle role="teacher" />
                </form>
              </Form>
            )}

            {!isLogin && (
              <Form {...registerForm}>
                <form
                  onSubmit={registerForm.handleSubmit(handleRegister)}
                  className="space-y-4"
                >
                  <FormField
                    control={registerForm.control}
                    name="fullName"
                    render={({ field, fieldState }) => (
                      <FormItem>
                        <FormLabel>{t("teacherAuth.fullName")}</FormLabel>
                        <FormControl>
                          <Input
                            placeholder={t("teacherAuth.fullNamePlaceholder")}
                            maxLength={100}
                            aria-invalid={!!fieldState.error}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage>
                          {fieldState.error?.message &&
                            t(fieldState.error.message)}
                        </FormMessage>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={registerForm.control}
                    name="email"
                    render={({ field, fieldState }) => (
                      <FormItem>
                        <FormLabel>{t("teacherAuth.email")}</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            autoComplete="email"
                            placeholder={t("teacherAuth.emailPlaceholder")}
                            maxLength={254}
                            aria-invalid={!!fieldState.error}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage>
                          {fieldState.error?.message &&
                            t(fieldState.error.message)}
                        </FormMessage>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={registerForm.control}
                    name="username"
                    render={({ field, fieldState }) => (
                      <FormItem>
                        <FormLabel>{t("teacherAuth.username")}</FormLabel>
                        <FormControl>
                          <Input
                            placeholder={t("teacherAuth.chooseUsername")}
                            autoComplete="username"
                            maxLength={30}
                            aria-invalid={!!fieldState.error}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage>
                          {fieldState.error?.message &&
                            t(fieldState.error.message)}
                        </FormMessage>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={registerForm.control}
                    name="password"
                    render={({ field, fieldState }) => (
                      <FormItem>
                        <FormLabel>{t("teacherAuth.password")}</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input
                              type={showRegisterPassword ? "text" : "password"}
                              placeholder={t("teacherAuth.passwordPlaceholder")}
                              autoComplete="new-password"
                              maxLength={128}
                              aria-invalid={!!fieldState.error}
                              {...field}
                            />

                            <button
                              type="button"
                              aria-label={
                                showRegisterPassword
                                  ? "Hide password"
                                  : "Show password"
                              }
                              onClick={() =>
                                setShowRegisterPassword((value) => !value)
                              }
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                            >
                              {showRegisterPassword ? (
                                <EyeOff size={18} />
                              ) : (
                                <Eye size={18} />
                              )}
                            </button>
                          </div>
                        </FormControl>

                        <FormMessage>
                          {fieldState.error?.message &&
                            t(fieldState.error.message)}
                        </FormMessage>

                        <div className="mt-2 space-y-1 text-xs">
                          <div
                            className={
                              passwordValidation.minLength
                                ? "text-green-600"
                                : "text-muted-foreground"
                            }
                          >
                            {passwordValidation.minLength ? "✓" : "○"}{" "}
                            {t("teacherAuth.passwordMinLength")}
                          </div>

                          <div
                            className={
                              passwordValidation.specialCharacter
                                ? "text-green-600"
                                : "text-muted-foreground"
                            }
                          >
                            {passwordValidation.specialCharacter ? "✓" : "○"}{" "}
                            {t("teacherAuth.passwordSpecial")}
                          </div>
                        </div>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={registerForm.control}
                    name="school"
                    render={({ field, fieldState }) => (
                      <FormItem>
                        <FormLabel>{t("teacherAuth.school")}</FormLabel>
                        <FormControl>
                          <Input
                            placeholder={t("teacherAuth.schoolPlaceholder")}
                            maxLength={120}
                            aria-invalid={!!fieldState.error}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button
                    type="submit"
                    disabled={registerForm.formState.isSubmitting}
                    className="w-full"
                  >
                    {registerForm.formState.isSubmitting
                      ? "Creating account..."
                      : t("teacherAuth.register")}
                  </Button>
                </form>
              </Form>
            )}

            <div className="mt-2 text-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsLogin((value) => !value);
                  loginForm.reset();
                  registerForm.reset();
                }}
                className="text-xs sm:text-sm"
              >
                {isLogin
                  ? t("teacherAuth.noAccount")
                  : t("teacherAuth.haveAccount")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </AuthBackground>
  );
}
