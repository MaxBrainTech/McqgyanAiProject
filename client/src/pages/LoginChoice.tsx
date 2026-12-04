import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Building2,
  GraduationCap,
  UserPen,
} from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function LoginChoice() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <div className="min-h-[calc(100vh-68px)] bg-gradient-to-br from-slate-50 via-blue-50 to-violet-50 px-4 py-5 flex items-center justify-center dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="mx-auto w-full max-w-6xl">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl md:text-4xl">
            {t("loginChoice.title")}
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-300 sm:text-base">
            {t("loginChoice.subtitle")}
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <Card className="flex flex-col justify-between overflow-hidden rounded-2xl border border-blue-200/70 bg-white/95 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:border-blue-900/40 dark:bg-slate-950/85">
            <CardHeader className="pt-6 pb-3 text-center">
              <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 shadow-md shadow-blue-500/25">
                <UserPen className="h-6 w-6 text-white" />
              </div>
              <CardTitle className="text-xl font-semibold text-slate-900 dark:text-slate-50 sm:text-2xl">
                {t("loginChoice.studentTitle")}
              </CardTitle>
              <CardDescription className="mx-auto mt-1.5 max-w-sm text-sm text-slate-600 dark:text-slate-300">
                {t("loginChoice.studentDesc")}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3.5 px-5 pb-6">
              <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 dark:border-blue-900/40 dark:bg-blue-950/20">
                <div className="flex items-center gap-2.5">
                  <div className="rounded-lg bg-white p-1.5 text-blue-600 shadow-sm dark:bg-slate-900 shrink-0">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    {t("loginChoice.studentNote")}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                onClick={() => navigate("/student-login")}
                className="h-11 w-full rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 font-semibold text-white shadow-md shadow-blue-500/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
              >
                {t("loginChoice.studentAction")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between overflow-hidden rounded-2xl border border-amber-200/70 bg-white/95 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:border-amber-900/40 dark:bg-slate-950/85">
            <CardHeader className="pt-6 pb-3 text-center">
              <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-violet-600 shadow-md shadow-amber-500/25">
                <GraduationCap className="h-6 w-6 text-white" />
              </div>
              <CardTitle className="text-xl font-semibold text-slate-900 dark:text-slate-50 sm:text-2xl">
                {t("loginChoice.teacherTitle")}
              </CardTitle>
              <CardDescription className="mx-auto mt-1.5 max-w-sm text-sm text-slate-600 dark:text-slate-300">
                {t("loginChoice.teacherDesc")}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3.5 px-5 pb-6">
              <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3 dark:border-amber-900/40 dark:bg-amber-950/20">
                <div className="flex items-center gap-2.5">
                  <div className="rounded-lg bg-white p-1.5 text-amber-600 shadow-sm dark:bg-slate-900 shrink-0">
                    <GraduationCap className="h-4 w-4" />
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    {t("loginChoice.teacherNote")}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                onClick={() => navigate("/teacher-auth")}
                className="h-11 w-full rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-violet-600 font-semibold text-white shadow-md shadow-amber-500/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
              >
                {t("loginChoice.teacherAction")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between overflow-hidden rounded-2xl border border-emerald-200/70 bg-white/95 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:border-emerald-900/40 dark:bg-slate-950/85">
            <CardHeader className="pt-6 pb-3 text-center">
              <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-md shadow-emerald-500/25">
                <Building2 className="h-6 w-6 text-white" />
              </div>
              <CardTitle className="text-xl font-semibold text-slate-900 dark:text-slate-50 sm:text-2xl">
                {t("loginChoice.schoolTitle")}
              </CardTitle>
              <CardDescription className="mx-auto mt-1.5 max-w-sm text-sm text-slate-600 dark:text-slate-300">
                {t("loginChoice.schoolDesc")}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3.5 px-5 pb-6">
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                <div className="flex items-center gap-2.5">
                  <div className="shrink-0 rounded-lg bg-white p-1.5 text-emerald-600 shadow-sm dark:bg-slate-900">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-200 sm:text-sm">
                    {t("loginChoice.schoolNote")}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                onClick={() => navigate("/school-login")}
                className="h-11 w-full rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 font-semibold text-white shadow-md shadow-emerald-500/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
              >
                {t("loginChoice.schoolAction")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
