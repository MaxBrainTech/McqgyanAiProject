import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  CreditCard,
  Download,
  FileText,
  Loader2,
  Receipt,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authFetch } from "@/lib/authSession";
import { useToast } from "@/hooks/use-toast";

export interface PaymentHistoryItem {
  id: string;
  plan_id: string;
  plan_name: string;
  amount_inr: number;
  amount_paise?: number | null;
  base_amount_paise?: number | null;
  gst_amount_paise?: number | null;
  invoice_number?: string | null;
  currency: string;
  razorpay_order_id: string;
  razorpay_payment_id?: string | null;
  status: string;
  valid_from?: string | null;
  valid_until?: string | null;
  created_at: string;
}

interface BillingHistoryCardProps {
  mode: "student" | "teacher";
  className?: string;
}

export default function BillingHistoryCard({
  mode,
  className = "",
}: BillingHistoryCardProps) {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isHi = i18n.language?.toLowerCase().startsWith("hi");
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState("free");
  const [planStatus, setPlanStatus] = useState("active");
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [payments, setPayments] = useState<PaymentHistoryItem[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadBilling = async () => {
      setLoading(true);
      try {
        const res =
          mode === "student"
            ? await authFetch("/api/payment/my-plan")
            : await fetch("/api/payment/my-plan", { credentials: "include" });

        if (!res.ok) {
          return;
        }
        const data = await res.json();
        if (cancelled) return;
        setPlan(data.plan || "free");
        setPlanStatus(data.planStatus || "active");
        setExpiresAt(data.expiresAt || null);
        setPayments(Array.isArray(data.payments) ? data.payments : []);
      } catch (err) {
        console.warn("Failed to load billing history", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadBilling();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const handleDownloadInvoice = async (payment: PaymentHistoryItem) => {
    setDownloadingId(payment.id);
    try {
      const targetId = payment.invoice_number || payment.id;
      const url = `/api/payment/invoice/${encodeURIComponent(targetId)}`;
      const res =
        mode === "student"
          ? await authFetch(url)
          : await fetch(url, { credentials: "include" });

      if (!res.ok) {
        throw new Error("Could not download invoice");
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
        title: isHi ? "डाउनलोड विफल" : "Download failed",
        description: isHi
          ? "इनवॉइस PDF डाउनलोड नहीं हो सकी। कृपया पुनः प्रयास करें।"
          : "Could not download the invoice PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const formatAmount = (p: PaymentHistoryItem) => {
    const rupees =
      p.amount_paise != null ? Number(p.amount_paise) / 100 : Number(p.amount_inr || 0);
    return `₹${rupees.toFixed(2)}`;
  };

  const formatDate = (iso?: string | null) => {
    if (!iso) return "-";
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <Card
      className={`rounded-2xl border border-slate-200/80 bg-white/95 shadow-sm dark:border-slate-800 dark:bg-slate-900/95 ${className}`}
    >
      <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
            <Receipt className="h-4.5 w-4.5" />
          </div>
          <div>
            <CardTitle className="text-base font-bold">
              {isHi ? "बिलिंग और इनवॉइस (Billing & Invoices)" : "Billing & Invoices"}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {isHi
                ? "आपका सक्रिय प्लान, भुगतान इतिहास और टैक्स इनवॉइस (HSN: 998313)"
                : "Your active plan, payment history and GST Tax Invoices (HSN: 998313)"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="secondary"
            className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold capitalize text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
          >
            <Sparkles className="mr-1 h-3 w-3" />
            {isHi ? "प्लान: " : "Plan: "}
            {plan}
            {plan !== "free" && expiresAt
              ? ` (${planStatus === "expired" ? (isHi ? "समाप्त" : "Expired") : `${isHi ? "वैध: " : "Valid till "}${formatDate(expiresAt)}`})`
              : ""}
          </Badge>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => navigate("/pricing")}
            className="h-8 rounded-xl text-xs font-semibold"
          >
            <CreditCard className="mr-1.5 h-3.5 w-3.5" />
            {isHi ? "प्लान देखें" : "View Plans"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="pt-4">
        {loading ? (
          <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {isHi ? "बिलिंग जानकारी लोड हो रही है..." : "Loading billing history..."}
          </div>
        ) : payments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center dark:border-slate-800 dark:bg-slate-800/30">
            <FileText className="mx-auto mb-2 h-7 w-7 text-muted-foreground/60" />
            <p className="text-sm font-medium text-foreground">
              {isHi ? "अभी तक कोई भुगतान नहीं किया गया है" : "No payments or invoices yet"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {isHi
                ? "जब भी आप Razorpay से कोई प्लान खरीदेंगे, उसका टैक्स इनवॉइस यहाँ और आपके ईमेल पर उपलब्ध होगा।"
                : "Whenever you purchase a plan via Razorpay, your GST Tax Invoice will appear here and be sent to your email."}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {payments.map((payment) => {
              const isPaid = payment.status === "paid";
              return (
                <div
                  key={payment.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {payment.plan_name}
                      </span>
                      <Badge
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          isPaid
                            ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {payment.status}
                      </Badge>
                      {payment.invoice_number && (
                        <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                          {payment.invoice_number}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        {isHi ? "तिथि: " : "Date: "}
                        {formatDate(payment.valid_from || payment.created_at)}
                      </span>
                      {payment.valid_until && (
                        <span>
                          {isHi ? "वैधता: " : "Valid till: "}
                          {formatDate(payment.valid_until)}
                        </span>
                      )}
                      {payment.razorpay_payment_id && (
                        <span className="font-mono text-[11px]">
                          ID: {payment.razorpay_payment_id}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-bold text-foreground">
                        {formatAmount(payment)}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {isHi ? "18% GST सहित · HSN 998313" : "Incl. 18% GST · HSN 998313"}
                      </p>
                    </div>

                    {isPaid && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={downloadingId === payment.id}
                        onClick={() => handleDownloadInvoice(payment)}
                        className="h-8 rounded-xl border-blue-200 bg-white text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:bg-slate-900 dark:text-blue-300"
                      >
                        {downloadingId === payment.id ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        {isHi ? "इनवॉइस" : "Invoice"}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
