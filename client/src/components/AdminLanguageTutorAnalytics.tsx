import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  AudioLines,
  Clock3,
  Coins,
  Cpu,
  Gauge,
  Mic,
  RefreshCw,
  ShieldAlert,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAdminLanguageTutorAnalytics } from "@/lib/adminApi";

export default function AdminLanguageTutorAnalytics() {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [userId, setUserId] = useState("");
  const [modelId, setModelId] = useState("all");
  const [status, setStatus] = useState("all");

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: [
      "admin-language-tutor-analytics",
      startDate,
      endDate,
      userId,
      modelId,
      status,
    ],
    queryFn: () =>
      getAdminLanguageTutorAnalytics({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        userId: userId.trim() || undefined,
        modelId,
        status,
      }),
    refetchInterval: 30000,
  });

  const summary = data?.summary;

  return (
    <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Mic className="h-5 w-5 text-primary" />
              <CardTitle className="text-xl font-bold">
                AI Language Tutor — Realtime Cost, Cache &amp; Usage Monitoring
              </CardTitle>
            </div>
            <CardDescription>
              Tracks OpenAI Realtime sessions, prompt caching efficiency (80% target), token modalities, latency, and Mini vs Full A/B comparison.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1">
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
            className="h-9"
          />
          <Input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="End date"
            className="h-9"
          />
          <Input
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="Filter by User ID / Email / Name"
            className="h-9"
          />
          <select
            value={modelId}
            onChange={(e) => setModelId(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            aria-label="Filter by model"
          >
            <option value="all">All Models</option>
            <option value="gpt-realtime-2.1-mini">gpt-realtime-2.1-mini</option>
            <option value="gpt-realtime-2.1">gpt-realtime-2.1</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="abandoned">Abandoned</option>
            <option value="error">Error</option>
          </select>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {summary?.dailyCacheAlert && (
          <div
            className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 p-3.5 text-sm text-amber-900 dark:text-amber-200"
            role="alert"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <strong>Daily Cache Hit Alert:</strong> Latest day&apos;s prompt cache hit rate is below{" "}
              {summary.cacheAlertThresholdPct}%. Review prompt stability and session truncation.
            </div>
          </div>
        )}

        {isLoading || !summary ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
        ) : (
          <>
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Voice Sessions</span>
                  <AudioLines className="h-4 w-4 text-primary" />
                </div>
                <p className="text-2xl font-bold">{summary.totalSessions}</p>
                <p className="text-xs text-muted-foreground">
                  {summary.activeSessions} active · {summary.completedSessions} completed ({summary.completionRatePct}%)
                </p>
              </div>

              <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Voice Minutes</span>
                  <Clock3 className="h-4 w-4 text-blue-600" />
                </div>
                <p className="text-2xl font-bold">{summary.totalVoiceMinutes}m</p>
                <p className="text-xs text-muted-foreground">
                  Avg latency: {summary.avgLatencyMs} ms
                </p>
              </div>

              <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Estimated Cost</span>
                  <Coins className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-bold">₹{summary.totalCostInr.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">
                  ${summary.totalCostUsd.toFixed(4)} · Avg ₹{summary.avgCostPerSessionInr.toFixed(2)}/session
                </p>
              </div>

              <div className="rounded-xl border bg-muted/30 p-3.5 space-y-1">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Prompt Cache Hit</span>
                  <Gauge className="h-4 w-4 text-purple-600" />
                </div>
                <p className="text-2xl font-bold">{summary.overallCacheHitPct.toFixed(1)}%</p>
                <p className="text-xs text-muted-foreground">
                  {summary.cachedInputTokens.toLocaleString()} / {summary.totalInputTokens.toLocaleString()} cached input
                </p>
              </div>
            </div>

            {/* Token Modality & Failure Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border p-3 space-y-1">
                <span className="font-semibold text-muted-foreground">Audio Tokens</span>
                <p className="text-sm font-bold">
                  In: {summary.audioInputTokens.toLocaleString()} · Out: {summary.audioOutputTokens.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border p-3 space-y-1">
                <span className="font-semibold text-muted-foreground">Text Tokens</span>
                <p className="text-sm font-bold">
                  In: {summary.textInputTokens.toLocaleString()} · Out: {summary.textOutputTokens.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border p-3 space-y-1">
                <span className="font-semibold text-muted-foreground flex items-center gap-1">
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
                  Failures &amp; Abandoned
                </span>
                <p className="text-sm font-bold">
                  {summary.connectionFailures} errors · {summary.abandonedSessions} abandoned
                </p>
              </div>
            </div>

            {/* Model-wise Comparison (Mini vs Full) */}
            <div className="space-y-2">
              <h4 className="text-sm font-bold flex items-center gap-1.5">
                <Cpu className="h-4 w-4 text-primary" />
                Model Comparison (Mini vs Full)
              </h4>
              <div className="rounded-xl border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Model ID</TableHead>
                      <TableHead>Sessions</TableHead>
                      <TableHead>Minutes</TableHead>
                      <TableHead>Cache Hit %</TableHead>
                      <TableHead>Avg Latency</TableHead>
                      <TableHead>Avg Cost</TableHead>
                      <TableHead>Total Cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.modelComparison.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground py-4">
                          No voice sessions recorded yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.modelComparison.map((m) => (
                        <TableRow key={m.modelId}>
                          <TableCell className="font-mono text-xs font-semibold">
                            {m.modelId}
                          </TableCell>
                          <TableCell>
                            {m.sessions} ({m.completedSessions} done)
                          </TableCell>
                          <TableCell>{m.totalMinutes}m</TableCell>
                          <TableCell>
                            <Badge variant={m.cacheHitPct >= 80 ? "default" : "secondary"}>
                              {m.cacheHitPct.toFixed(1)}%
                            </Badge>
                          </TableCell>
                          <TableCell>{m.avgLatencyMs} ms</TableCell>
                          <TableCell>
                            ₹{m.avgCostInr.toFixed(2)} (${m.avgCostUsd.toFixed(4)})
                          </TableCell>
                          <TableCell className="font-semibold">
                            ₹{m.totalCostInr.toFixed(2)} (${m.totalCostUsd.toFixed(4)})
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* User-wise Usage */}
            {data.userUsage.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-bold flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-primary" />
                  Top Users by Voice Usage
                </h4>
                <div className="rounded-xl border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Sessions</TableHead>
                        <TableHead>Minutes</TableHead>
                        <TableHead>Cache Hit %</TableHead>
                        <TableHead>Cost (INR / USD)</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.userUsage.map((u) => (
                        <TableRow key={u.userId}>
                          <TableCell className="text-xs">
                            <div className="font-semibold">{u.userName || u.userId}</div>
                            {u.userEmail && (
                              <div className="text-muted-foreground">{u.userEmail}</div>
                            )}
                          </TableCell>
                          <TableCell>{u.sessions}</TableCell>
                          <TableCell>{u.totalMinutes}m</TableCell>
                          <TableCell>{u.cacheHitPct.toFixed(1)}%</TableCell>
                          <TableCell>
                            ₹{u.totalCostInr.toFixed(2)} (${u.totalCostUsd.toFixed(4)})
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
