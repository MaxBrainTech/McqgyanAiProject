import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock3,
  CreditCard,
  Download,
  IndianRupee,
  Loader2,
  Search,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  getAdminPayments,
  type AdminPaymentItem,
  type AdminPaymentsResponse,
} from "@/lib/adminApi";

export default function AdminPayments() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "created" | "failed">("all");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<AdminPaymentsResponse>({
    queryKey: ["admin", "payments"],
    queryFn: getAdminPayments,
  });

  const stats = data?.stats;
  const payments = data?.payments ?? [];

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(p.user_name || "").toLowerCase().includes(q) ||
        String(p.user_email || "").toLowerCase().includes(q) ||
        String(p.invoice_number || "").toLowerCase().includes(q) ||
        String(p.razorpay_payment_id || "").toLowerCase().includes(q) ||
        String(p.razorpay_order_id || "").toLowerCase().includes(q) ||
        String(p.plan_name || "").toLowerCase().includes(q)
      );
    });
  }, [payments, searchQuery, statusFilter]);

  const handleDownloadInvoice = async (payment: AdminPaymentItem) => {
    setDownloadingId(payment.id);
    try {
      const targetId = payment.invoice_number || payment.id;
      const res = await fetch(
        `/api/admin/payments/${encodeURIComponent(targetId)}/invoice`,
        { credentials: "include" },
      );
      if (!res.ok) {
        throw new Error("Failed to download invoice PDF");
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `Invoice-${payment.invoice_number || payment.id.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      toast({
        title: "Download failed",
        description: "Could not download the invoice PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const formatAmount = (p: AdminPaymentItem) => {
    const rupees =
      p.amount_paise != null ? Number(p.amount_paise) / 100 : Number(p.amount_inr || 0);
    return `₹${rupees.toFixed(2)}`;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading Razorpay transactions...</span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
        <p className="text-sm font-medium text-rose-700">Failed to load payment records.</p>
        <Button onClick={() => refetch()} variant="outline" size="sm" className="mt-3">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Revenue Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-emerald-50/60 p-4">
          <div className="flex items-center justify-between text-emerald-700">
            <span className="text-xs font-bold uppercase tracking-wider">Total Revenue</span>
            <IndianRupee className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">
            ₹{Number(stats?.total_revenue_inr ?? 0).toFixed(2)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-blue-50/60 p-4">
          <div className="flex items-center justify-between text-blue-700">
            <span className="text-xs font-bold uppercase tracking-wider">Paid Orders</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">
            {stats?.paid_count ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-amber-50/60 p-4">
          <div className="flex items-center justify-between text-amber-700">
            <span className="text-xs font-bold uppercase tracking-wider">Pro / Premium</span>
            <CreditCard className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">
            {stats?.pro_count ?? 0} / {stats?.premium_count ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-rose-50/60 p-4">
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-xs font-bold uppercase tracking-wider">Failed / Cancelled</span>
            <XCircle className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">
            {stats?.failed_count ?? 0}
          </p>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, email, invoice #, or payment ID..."
            className="h-9 rounded-xl pl-9 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", "All"],
              ["paid", "Paid"],
              ["created", "Pending"],
              ["failed", "Failed"],
            ] as const
          ).map(([val, label]) => (
            <Button
              key={val}
              type="button"
              size="sm"
              variant={statusFilter === val ? "default" : "outline"}
              onClick={() => setStatusFilter(val)}
              className="h-8 rounded-lg px-3 text-xs font-semibold"
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      {/* Transactions Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead className="text-xs font-bold text-slate-600">User</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Role</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Plan</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Amount (incl. GST)</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Invoice / Payment ID</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Status</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Date &amp; Time</TableHead>
              <TableHead className="text-xs font-bold text-slate-600 text-right">Invoice PDF</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredPayments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-sm text-slate-500">
                  No Razorpay transactions found.
                </TableCell>
              </TableRow>
            ) : (
              filteredPayments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="text-sm font-semibold text-slate-900">
                      {p.user_name || "User"}
                    </div>
                    <div className="text-xs text-slate-500">{p.user_email || p.user_id}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize text-xs">
                      {p.user_role}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm font-medium text-slate-800">
                    {p.plan_name}
                  </TableCell>
                  <TableCell className="text-sm font-bold text-slate-900">
                    {formatAmount(p)}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-600">
                    {p.invoice_number && (
                      <div className="font-semibold text-slate-900">{p.invoice_number}</div>
                    )}
                    <div className="text-[11px] text-slate-500">
                      {p.razorpay_payment_id || p.razorpay_order_id}
                    </div>
                  </TableCell>
                  <TableCell>
                    {p.status === "paid" ? (
                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50">
                        Paid
                      </Badge>
                    ) : p.status === "failed" ? (
                      <Badge className="bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-50">
                        Failed
                      </Badge>
                    ) : (
                      <Badge className="bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-50">
                        <Clock3 className="h-3 w-3 mr-1" />
                        Pending
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                    {new Date(p.created_at).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </TableCell>
                  <TableCell className="text-right">
                    {p.status === "paid" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={downloadingId === p.id}
                        onClick={() => handleDownloadInvoice(p)}
                        className="h-8 rounded-lg border-blue-200 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                      >
                        {downloadingId === p.id ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        Download
                      </Button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
