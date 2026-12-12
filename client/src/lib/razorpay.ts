import { authFetch } from "./authSession";

export interface MyPlanResponse {
  role: "student" | "teacher";
  userId: string;
  userName: string | null;
  userEmail: string | null;
  plan: "free" | "trial" | "standard" | "pro" | "premium";
  planStatus: "active" | "expired";
  expiresAt: string | null;
  payments: Array<{
    id: string;
    plan_id: string;
    plan_name: string;
    amount_inr: number;
    currency: string;
    razorpay_order_id: string;
    razorpay_payment_id: string | null;
    status: string;
    valid_from: string | null;
    valid_until: string | null;
    created_at: string;
  }>;
}

declare global {
  interface Window {
    Razorpay?: new (options: any) => {
      open: () => void;
      on: (event: string, callback: (resp: any) => void) => void;
    };
  }
}

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function fetchMySubscriptionPlan(): Promise<MyPlanResponse | null> {
  try {
    const res = await authFetch("/api/payment/my-plan");
    if (!res.ok) return null;
    return (await res.json()) as MyPlanResponse;
  } catch {
    return null;
  }
}

export async function startRazorpayCheckout(options: {
  planId: string;
  preferredMethod?: "upi" | "all";
  onSuccess: (result: {
    plan: string;
    planName: string;
    paymentId: string;
    validUntil: string;
    message: string;
  }) => void;
  onError: (message: string) => void;
  onCancel?: () => void;
}) {
  const loaded = await loadRazorpayCheckoutScript();
  if (!loaded || !window.Razorpay) {
    options.onError("Unable to load Razorpay Checkout. Please check your internet connection.");
    return;
  }

  const orderRes = await authFetch("/api/payment/create-order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ planId: options.planId }),
  });

  if (!orderRes.ok) {
    const errData = await orderRes.json().catch(() => ({}));
    options.onError(errData?.error || "Failed to initiate payment order.");
    return;
  }

  const orderData = await orderRes.json();

  const planInfo = orderData.plan;
  const descriptionText = planInfo
    ? `${planInfo.name} | Base: ₹${Number(planInfo.baseInr).toFixed(2)} + 18% GST: ₹${Number(planInfo.gstInr).toFixed(2)} = Total: ₹${Number(planInfo.amountInr).toFixed(2)}`
    : options.planId.toUpperCase();

  const rzp = new window.Razorpay({
    key: orderData.keyId,
    amount: orderData.amount,
    currency: orderData.currency || "INR",
    name: "MCQGyaan AI",
    description: descriptionText,
    order_id: orderData.orderId,
    prefill: {
      name: orderData.prefill?.name || "",
      email: orderData.prefill?.email || "",
      ...(options.preferredMethod === "upi" ? { method: "upi" } : {}),
    },
    config: {
      display: {
        blocks: {
          upi: {
            name: "Pay via UPI / QR (GPay, PhonePe, Paytm)",
            instruments: [{ method: "upi" }],
          },
        },
        sequence: ["block.upi"],
        preferences: {
          show_default_blocks: true,
        },
      },
    },
    theme: {
      color: "#2563eb",
    },
    modal: {
      ondismiss: () => {
        authFetch("/api/payment/mark-failed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            razorpay_order_id: orderData.orderId,
            reason: "Checkout closed by user",
          }),
        }).catch(() => {});
        options.onCancel?.();
      },
    },
    handler: async (response: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }) => {
      try {
        const verifyRes = await authFetch("/api/payment/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(response),
        });

        const verifyData = await verifyRes.json().catch(() => ({}));
        if (!verifyRes.ok || !verifyData.success) {
          options.onError(verifyData?.error || "Payment signature verification failed.");
          return;
        }

        options.onSuccess(verifyData);
      } catch (err: any) {
        options.onError(err?.message || "Payment verification error.");
      }
    },
  });

  rzp.on("payment.failed", (resp: any) => {
    const reason = resp?.error?.description || "Payment failed";
    authFetch("/api/payment/mark-failed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        razorpay_order_id: orderData.orderId,
        reason,
      }),
    }).catch(() => {});
    options.onError(reason);
  });

  rzp.open();
}
