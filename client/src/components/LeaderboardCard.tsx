import { useMemo, useState } from "react";
import { Trophy, TrendingUp, Target, BookOpen, ArrowRight, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import ScoreHistoryReportDialog from "@/components/ScoreHistoryReportDialog";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  buildScoreSummary,
  normalizeScoreEntry,
  type ScoreHistoryEntry,
} from "@/lib/scoreHistory";

interface LeaderboardCardProps {
  entries: ScoreHistoryEntry[];
  onResetScores: () => void;
}

const formatSubject = (subject: string, t: any) => {
  const normalized = subject.toString().trim().toLowerCase().replace(/\s+/g, "_");
  const translated = t(`subjects.${normalized}`);
  return translated === `subjects.${normalized}` ? subject : translated;
};

export default function LeaderboardCard({ entries, onResetScores }: LeaderboardCardProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const normalizedEntries = useMemo(
    () =>
      [...entries]
        .map(normalizeScoreEntry)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [entries]
  );

  const summary = useMemo(() => buildScoreSummary(normalizedEntries), [normalizedEntries]);
  const latest = normalizedEntries[0] || null;
  const trendData = useMemo(
    () =>
      [...normalizedEntries]
        .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
        .slice(-8)
        .map((entry, index) => ({
          attempt: index + 1,
          label: `#${index + 1}`,
          percentage: entry.percentage,
        })),
    [normalizedEntries]
  );

  return (
    <>
      <Card className="overflow-hidden border border-slate-200/80 bg-white/95 p-5 shadow-lg backdrop-blur sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary/70">
              {t("score_history")}
            </p>
            <h3 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">{t("best_scores")}</h3>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
              {t("score_history_desc")}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="rounded-full px-5" onClick={() => setOpen(true)}>
              {t("view_full_report")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button variant="secondary" className="rounded-full px-5" onClick={onResetScores}>
              {t("reset_scores")}
            </Button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="rounded-2xl border border-primary/10 bg-slate-50/90 p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-primary/10 p-3 text-primary">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("attempts")}</p>
                <p className="text-2xl font-black">{summary.attempts}</p>
              </div>
            </div>
          </Card>

          <Card className="rounded-2xl border border-primary/10 bg-slate-50/90 p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-sky-500/10 p-3 text-sky-600">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("average_score")}</p>
                <p className="text-2xl font-black">{summary.averagePercentage}%</p>
              </div>
            </div>
          </Card>

          <Card className="rounded-2xl border border-primary/10 bg-slate-50/90 p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-emerald-500/10 p-3 text-emerald-600">
                <Target className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("best_score")}</p>
                <p className="text-2xl font-black">{summary.bestPercentage}%</p>
              </div>
            </div>
          </Card>

          <Card className="rounded-2xl border border-primary/10 bg-slate-50/90 p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-violet-500/10 p-3 text-violet-600">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("latest_score")}</p>
                <p className="text-2xl font-black">
                  {latest ? `${latest.score}/${latest.maxScore}` : "0/0"}
                </p>
                {summary.latestClassLevel ? (
                  <p className="mt-1 text-xs uppercase tracking-wide text-muted-foreground">
                    {t("class")} {summary.latestClassLevel}
                  </p>
                ) : null}
              </div>
            </div>
          </Card>
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(260px,0.75fr)]">
          <Card className="rounded-3xl border border-primary/10 bg-gradient-to-br from-primary/5 via-white to-sky-50 p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold">{t("performance_graph")}</p>
                <p className="max-w-xl text-sm leading-6 text-muted-foreground">{summary.trendLabel}</p>
              </div>
              <div className="flex flex-wrap gap-2 sm:justify-end">
                <Badge variant="secondary" className="rounded-full px-4 py-2">
                  {summary.attempts} {t("attempts")}
                </Badge>
                <Badge variant="outline" className="rounded-full px-4 py-2">
                  {summary.latestPercentage}%
                </Badge>
              </div>
            </div>

            {trendData.length > 0 ? (
              <ChartContainer
                config={{ percentage: { label: t("latest_score"), color: "hsl(221 83% 53%)" } }}
                className="mt-5 h-56 w-full sm:h-64"
              >
                <AreaChart data={trendData} margin={{ top: 16, right: 20, left: 0, bottom: 8 }}>
                  <defs>
                    <linearGradient id="leaderboardTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(221 83% 53%)" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="hsl(221 83% 53%)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} strokeOpacity={0.22} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={10}
                    interval="preserveStartEnd"
                    tick={{ fontSize: 12, fill: "hsl(215 20% 45%)" }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    domain={[0, 100]}
                    tickMargin={10}
                    width={42}
                    tick={{ fontSize: 12, fill: "hsl(215 20% 45%)" }}
                    tickFormatter={(value) => `${value}%`}
                  />
                  <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
                  <Area
                    type="monotone"
                    dataKey="percentage"
                    stroke="var(--color-percentage)"
                    strokeWidth={3.5}
                    fill="url(#leaderboardTrendFill)"
                    activeDot={{ r: 5, strokeWidth: 2 }}
                    dot={{ r: 3, fill: "#fff", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ChartContainer>
            ) : (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-white/80 p-6 text-sm text-muted-foreground">
                {t("score_history_empty_hint")}
              </div>
            )}
          </Card>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <Card className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="shrink-0 rounded-2xl bg-amber-500/10 p-3 text-amber-600">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">{t("trend")}</p>
                  <p className="break-words font-semibold leading-6">{summary.trendLabel}</p>
                </div>
              </div>
            </Card>
            <Card className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="shrink-0 rounded-2xl bg-rose-500/10 p-3 text-rose-600">
                  <Target className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">{t("weakest_subject")}</p>
                  <p className="break-words font-semibold capitalize leading-6">
                    {summary.weakestSubject ? formatSubject(summary.weakestSubject, t) : t("quiz")}
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </Card>

      <ScoreHistoryReportDialog
        open={open}
        onOpenChange={setOpen}
        entries={normalizedEntries}
        onReset={onResetScores}
      />
    </>
  );
}
