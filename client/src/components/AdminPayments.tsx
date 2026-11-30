import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock3,
  CreditCard,
  IndianRupee,
  Loader2,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAdminPayments, type AdminPaymentsResponse } from "@/lib/adminApi";

export default function AdminPayments() {
  const { data, isLoading, isError, refetch } = useQuery<AdminPaymentsResponse>({
    queryKey: ["admin", "payments"],
    queryFn: getAdminPayments,
  });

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

  const stats = data?.stats;
  const payments = data?.payments ?? [];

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
            ₹{stats?.total_revenue_inr ?? 0}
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

      {/* Transactions Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead className="text-xs font-bold text-slate-600">User</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Role</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Plan</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Amount</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Payment ID</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Status</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-32 text-center text-sm text-slate-500">
                  No Razorpay transactions recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              payments.map((p) => (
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
                    ₹{p.amount_inr}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-600">
                    {p.razorpay_payment_id || p.razorpay_order_id}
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
                  <TableCell className="text-xs text-slate-500">
                    {new Date(p.created_at).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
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
