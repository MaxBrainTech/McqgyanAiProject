import crypto from "crypto";
import type { Express, Request, Response, NextFunction } from "express";
import Razorpay from "razorpay";
import pool, { ensureBaseTables } from "./db";
import {
  extractAuthToken,
  verifyToken,
  type StudentTokenPayload,
  type TeacherTokenPayload,
} from "./lib/authTokens";
import { requireAdminSession } from "./adminAuth";
import { generateInvoicePdfBuffer } from "./services/invoiceGenerator";
import { sendInvoiceEmails } from "./services/emailService";
import { getUserPlanQuotaSummary } from "./lib/planQuota";

export interface PlanDefinition {
  id: string;
  tier: "trial" | "standard" | "pro" | "premium" | "payg";
  name: string;
  baseInr: number;
  gstInr: number;
  amountInr: number;
  amountPaise: number;
  durationDays: number;
  isPayg?: boolean;
}

const buildPlan = (
  id: string,
  tier: PlanDefinition["tier"],
  name: string,
  baseInr: number,
  durationDays: number,
  isPayg = false,
): PlanDefinition => {
  const amountPaise = Math.round(baseInr * 1.18 * 100);
  const amountInr = Number((amountPaise / 100).toFixed(2));
  const gstInr = Number((amountInr - baseInr).toFixed(2));
  return {
    id,
    tier,
    name,
    baseInr,
    gstInr,
    amountInr,
    amountPaise,
    durationDays,
    isPayg,
  };
};

export const SUBSCRIPTION_PLANS: Record<string, PlanDefinition> = {
  TRIAL_1M: buildPlan("TRIAL_1M", "trial", "Trial (30 Days)", 49, 30),
  STD_1M: buildPlan("STD_1M", "standard", "Standard (Monthly)", 99, 30),
  STD_3M: buildPlan("STD_3M", "standard", "Standard (3 Months)", 269, 90),
  STD_12M: buildPlan("STD_12M", "standard", "Standard (Yearly)", 999, 365),
  PRO_1M: buildPlan("PRO_1M", "pro", "Pro (Monthly)", 149, 30),
  PRO_3M: buildPlan("PRO_3M", "pro", "Pro (3 Months)", 399, 90),
  PRO_12M: buildPlan("PRO_12M", "pro", "Pro (Yearly)", 1499, 365),
  PREM_1M: buildPlan("PREM_1M", "premium", "Premium (Monthly)", 199, 30),
  PREM_3M: buildPlan("PREM_3M", "premium", "Premium (3 Months)", 539, 90),
  PREM_12M: buildPlan("PREM_12M", "premium", "Premium (Yearly)", 1999, 365),
  // Pay-as-you-go single papers (10, 20, 30 Qs only)
  PAYG_10_EASY: buildPlan("PAYG_10_EASY", "payg", "Pay-as-you-go (10 Qs · Easy)", 6, 30, true),
  PAYG_10_MEDIUM: buildPlan("PAYG_10_MEDIUM", "payg", "Pay-as-you-go (10 Qs · Medium)", 9, 30, true),
  PAYG_10_HARD: buildPlan("PAYG_10_HARD", "payg", "Pay-as-you-go (10 Qs · Hard)", 14, 30, true),
  PAYG_10_MIXED: buildPlan("PAYG_10_MIXED", "payg", "Pay-as-you-go (10 Qs · Mixed)", 9, 30, true),
  PAYG_20_EASY: buildPlan("PAYG_20_EASY", "payg", "Pay-as-you-go (20 Qs · Easy)", 10, 30, true),
  PAYG_20_MEDIUM: buildPlan("PAYG_20_MEDIUM", "payg", "Pay-as-you-go (20 Qs · Medium)", 15, 30, true),
  PAYG_20_HARD: buildPlan("PAYG_20_HARD", "payg", "Pay-as-you-go (20 Qs · Hard)", 25, 30, true),
  PAYG_20_MIXED: buildPlan("PAYG_20_MIXED", "payg", "Pay-as-you-go (20 Qs · Mixed)", 15, 30, true),
  PAYG_30_EASY: buildPlan("PAYG_30_EASY", "payg", "Pay-as-you-go (30 Qs · Easy)", 15, 30, true),
  PAYG_30_MEDIUM: buildPlan("PAYG_30_MEDIUM", "payg", "Pay-as-you-go (30 Qs · Medium)", 22, 30, true),
  PAYG_30_HARD: buildPlan("PAYG_30_HARD", "payg", "Pay-as-you-go (30 Qs · Hard)", 35, 30, true),
  PAYG_30_MIXED: buildPlan("PAYG_30_MIXED", "payg", "Pay-as-you-go (30 Qs · Mixed)", 22, 30, true),
};

const resolvePlanDefinition = (rawPlanId: string): PlanDefinition | null => {
  const key = rawPlanId.trim().toUpperCase();
  if (SUBSCRIPTION_PLANS[key]) return SUBSCRIPTION_PLANS[key];
  if (key === "PRO") return SUBSCRIPTION_PLANS.PRO_1M;
  if (key === "PREMIUM") return SUBSCRIPTION_PLANS.PREM_1M;
  if (key === "STANDARD" || key === "STD") return SUBSCRIPTION_PLANS.STD_1M;
  if (key === "TRIAL") return SUBSCRIPTION_PLANS.TRIAL_1M;
  return null;
};

interface AuthenticatedUser {
  role: "student" | "teacher";
  userId: string;
  email?: string;
  name?: string;
}

const getRazorpayCredentials = () => {
  const keyId = String(process.env.RAZORPAY_KEY_ID ?? "").trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET ?? "").trim();
  return { keyId, keySecret, configured: Boolean(keyId && keySecret) };
};

const createRazorpayClient = () => {
  const { keyId, keySecret, configured } = getRazorpayCredentials();
  if (!configured) {
    return null;
  }
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
};

/**
 * Middleware allowing either an authenticated Student OR Teacher (via HttpOnly Cookie or Bearer token).
 */
function requireAuthenticatedUser(req: Request, res: Response, next: NextFunction) {
  const token = extractAuthToken(req);
  if (!token) {
    return res.status(401).json({
      error: "Please login as a student or teacher to continue with payment.",
    });
  }

  const decoded = verifyToken<StudentTokenPayload | TeacherTokenPayload>(token);
  if (!decoded || (decoded.role !== "student" && decoded.role !== "teacher")) {
    return res.status(401).json({
      error: "Invalid or expired session. Please login again.",
    });
  }

  if (decoded.role === "teacher") {
    (req as any).authUser = {
      role: "teacher",
      userId: String(decoded.id),
      email: decoded.email,
      name: decoded.fullName || decoded.username,
    } satisfies AuthenticatedUser;
  } else {
    (req as any).authUser = {
      role: "student",
      userId: String(decoded.userId),
      email: decoded.email,
    } satisfies AuthenticatedUser;
  }

  next();
}

const generateInvoiceNumber = async (): Promise<string> => {
  const year = new Date().getFullYear();
  const countRes = await pool.query(
    `SELECT COUNT(*)::int AS cnt FROM payments WHERE status = 'paid' AND invoice_number IS NOT NULL`,
  );
  const seq = Number(countRes.rows[0]?.cnt || 0) + 1;
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `MCQG-${year}-${String(seq).padStart(4, "0")}-${suffix}`;
};

const resolveCustomerBillingDetails = async (
  role: "student" | "teacher",
  userId: string,
  fallbackName?: string | null,
  fallbackEmail?: string | null,
) => {
  let name = String(fallbackName ?? "").trim();
  let email = String(fallbackEmail ?? "").trim();
  let city: string | null = null;
  let state: string | null = null;
  let country: string | null = null;

  if (role === "student") {
    const res = await pool.query(
      `SELECT full_name, display_name, email_address, city, state, country
       FROM student_profiles WHERE user_id = $1 LIMIT 1`,
      [userId],
    );
    const row = res.rows[0];
    if (row) {
      name = row.full_name || row.display_name || name;
      email = row.email_address || email;
      city = row.city || null;
      state = row.state || null;
      country = row.country || null;
    }
  } else {
    const res = await pool.query(
      `SELECT full_name, email FROM teachers WHERE id = $1 LIMIT 1`,
      [userId],
    );
    const row = res.rows[0];
    if (row) {
      name = row.full_name || name;
      email = row.email || email;
    }
  }

  return {
    name: name || "MCQGyaan User",
    email: email || "",
    city,
    state,
    country,
  };
};

export function registerRazorpayRoutes(app: Express) {
  // 1. Public payment config check (never exposes key_secret)
  app.get("/api/payment/config", (_req, res) => {
    const { keyId, configured } = getRazorpayCredentials();
    return res.json({
      configured,
      keyId: configured ? keyId : null,
      plans: Object.values(SUBSCRIPTION_PLANS),
    });
  });

  // 2. Get current user's active subscription plan & payment history
  app.get("/api/payment/my-plan", requireAuthenticatedUser, async (req, res) => {
    try {
      await ensureBaseTables();
      const authUser = (req as any).authUser as AuthenticatedUser;

      let plan = "free";
      let planStatus = "active";
      let expiresAt: string | null = null;
      let userName = authUser.name || null;
      let userEmail = authUser.email || null;

      if (authUser.role === "student") {
        const profileRes = await pool.query(
          `SELECT full_name, display_name, email_address, subscription_plan, plan_status, plan_expires_at
           FROM student_profiles WHERE user_id = $1 LIMIT 1`,
          [authUser.userId],
        );
        const row = profileRes.rows[0];
        if (row) {
          plan = row.subscription_plan || "free";
          planStatus = row.plan_status || "active";
          expiresAt = row.plan_expires_at ? new Date(row.plan_expires_at).toISOString() : null;
          userName = row.full_name || row.display_name || userName;
          userEmail = row.email_address || userEmail;
        }
      } else {
        const teacherRes = await pool.query(
          `SELECT full_name, email, subscription_plan, plan_status, plan_expires_at
           FROM teachers WHERE id = $1 LIMIT 1`,
          [authUser.userId],
        );
        const row = teacherRes.rows[0];
        if (row) {
          plan = row.subscription_plan || "free";
          planStatus = row.plan_status || "active";
          expiresAt = row.plan_expires_at ? new Date(row.plan_expires_at).toISOString() : null;
          userName = row.full_name || userName;
          userEmail = row.email || userEmail;
        }
      }

      // Check expiration
      if (plan !== "free" && expiresAt && new Date(expiresAt).getTime() < Date.now()) {
        plan = "free";
        planStatus = "expired";
      }

      const historyRes = await pool.query(
        `SELECT id, plan_id, plan_name, amount_inr, amount_paise, base_amount_paise, gst_amount_paise, invoice_number, currency, razorpay_order_id, razorpay_payment_id, status, valid_from, valid_until, created_at
         FROM payments
         WHERE user_role = $1 AND user_id = $2
         ORDER BY created_at DESC
         LIMIT 50`,
        [authUser.role, authUser.userId],
      );

      const quota = await getUserPlanQuotaSummary(authUser.role, authUser.userId);

      return res.json({
        role: authUser.role,
        userId: authUser.userId,
        userName,
        userEmail,
        plan,
        planStatus,
        expiresAt,
        quota,
        payments: historyRes.rows,
      });
    } catch (error: any) {
      console.error("[RAZORPAY MY-PLAN ERROR]", error);
      return res.status(500).json({ error: "Failed to load subscription status" });
    }
  });

  // 3. Create Razorpay Order
  app.post("/api/payment/create-order", requireAuthenticatedUser, async (req, res) => {
    try {
      await ensureBaseTables();
      const authUser = (req as any).authUser as AuthenticatedUser;
      const plan = resolvePlanDefinition(String(req.body?.planId ?? ""));
      if (!plan) {
        return res.status(400).json({ error: "Invalid plan selected." });
      }

      if (plan.id === "TRIAL_1M") {
        const prevTrial = await pool.query(
          `SELECT 1 FROM payments WHERE user_role = $1 AND user_id = $2 AND plan_id = 'TRIAL_1M' AND status = 'paid' LIMIT 1`,
          [authUser.role, authUser.userId],
        );
        if (prevTrial.rows.length > 0) {
          return res.status(400).json({
            error: "Trial plan can only be purchased once per account.",
          });
        }
      }

      const { keyId, configured } = getRazorpayCredentials();
      const client = createRazorpayClient();
      if (!configured || !client) {
        return res.status(503).json({
          error: "Razorpay keys are not configured yet. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.",
        });
      }

      let resolvedName = authUser.name || "";
      let resolvedEmail = authUser.email || "";

      if (authUser.role === "student") {
        const profileRes = await pool.query(
          `SELECT full_name, display_name, email_address FROM student_profiles WHERE user_id = $1 LIMIT 1`,
          [authUser.userId],
        );
        const row = profileRes.rows[0];
        if (row) {
          resolvedName = row.full_name || row.display_name || resolvedName;
          resolvedEmail = row.email_address || resolvedEmail;
        }
      } else {
        const teacherRes = await pool.query(
          `SELECT full_name, email FROM teachers WHERE id = $1 LIMIT 1`,
          [authUser.userId],
        );
        const row = teacherRes.rows[0];
        if (row) {
          resolvedName = row.full_name || resolvedName;
          resolvedEmail = row.email || resolvedEmail;
        }
      }

      const receipt = `mcq_${authUser.role.slice(0, 3)}_${Date.now()}`.slice(0, 40);

      const order = await client.orders.create({
        amount: plan.amountPaise,
        currency: "INR",
        receipt,
        notes: {
          userRole: authUser.role,
          userId: authUser.userId,
          planId: plan.id,
          planName: plan.name,
        },
      });

      await pool.query(
        `INSERT INTO payments (
          user_role, user_id, user_email, user_name,
          plan_id, plan_name, amount_inr, amount_paise, currency,
          razorpay_order_id, status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'created')`,
        [
          authUser.role,
          authUser.userId,
          resolvedEmail || null,
          resolvedName || null,
          plan.id,
          plan.name,
          Math.round(plan.amountInr),
          plan.amountPaise,
          "INR",
          order.id,
        ],
      );

      return res.json({
        orderId: order.id,
        amount: plan.amountPaise,
        amountInr: plan.amountInr,
        currency: "INR",
        keyId,
        plan,
        prefill: {
          name: resolvedName || "MCQGyaan User",
          email: resolvedEmail || "",
        },
      });
    } catch (error: any) {
      console.error("[RAZORPAY CREATE-ORDER ERROR]", error);
      return res.status(500).json({
        error: error?.error?.description || error?.message || "Failed to create Razorpay order",
      });
    }
  });

  // 4. Verify Payment Signature & Activate Plan
  app.post("/api/payment/verify", requireAuthenticatedUser, async (req, res) => {
    try {
      await ensureBaseTables();
      const authUser = (req as any).authUser as AuthenticatedUser;
      const razorpayOrderId = String(req.body?.razorpay_order_id ?? "").trim();
      const razorpayPaymentId = String(req.body?.razorpay_payment_id ?? "").trim();
      const razorpaySignature = String(req.body?.razorpay_signature ?? "").trim();

      if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        return res.status(400).json({ error: "Missing Razorpay payment verification parameters" });
      }

      const { keySecret } = getRazorpayCredentials();
      if (!keySecret) {
        return res.status(503).json({ error: "Razorpay secret is not configured on server" });
      }

      // Look up order & verify ownership
      const orderRes = await pool.query(
        `SELECT * FROM payments WHERE razorpay_order_id = $1 LIMIT 1`,
        [razorpayOrderId],
      );
      const paymentRow = orderRes.rows[0];
      if (!paymentRow) {
        return res.status(404).json({ error: "Payment order not found" });
      }
      if (paymentRow.user_id !== authUser.userId || paymentRow.user_role !== authUser.role) {
        return res.status(403).json({ error: "Order does not belong to the authenticated user" });
      }

      // Cryptographic HMAC-SHA256 verification
      const expectedSignature = crypto
        .createHmac("sha256", keySecret)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest("hex");

      const sigBuf = Buffer.from(razorpaySignature, "utf8");
      const expectedBuf = Buffer.from(expectedSignature, "utf8");
      const isValidSignature =
        sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);

      if (!isValidSignature) {
        await pool.query(
          `UPDATE payments
           SET status = 'failed', failure_reason = 'Invalid payment signature', updated_at = NOW()
           WHERE razorpay_order_id = $1`,
          [razorpayOrderId],
        );
        return res.status(400).json({ error: "Payment verification failed: Invalid signature" });
      }

      const planDef = resolvePlanDefinition(String(paymentRow.plan_id)) || SUBSCRIPTION_PLANS.STD_1M;

      const validFrom = new Date();
      const validUntil = new Date(validFrom.getTime() + planDef.durationDays * 24 * 60 * 60 * 1000);
      const totalAmountPaise = Number(paymentRow.amount_paise || planDef.amountPaise);
      const baseAmountPaise = Math.round(planDef.baseInr * 100);
      const gstAmountPaise = Math.max(0, totalAmountPaise - baseAmountPaise);
      const invoiceNumber = paymentRow.invoice_number || (await generateInvoiceNumber());

      await pool.query(
        `UPDATE payments
         SET razorpay_payment_id = $1,
             razorpay_signature = $2,
             status = 'paid',
             valid_from = $3,
             valid_until = $4,
             invoice_number = $5,
             base_amount_paise = $6,
             gst_amount_paise = $7,
             updated_at = NOW()
         WHERE razorpay_order_id = $8`,
        [
          razorpayPaymentId,
          razorpaySignature,
          validFrom,
          validUntil,
          invoiceNumber,
          baseAmountPaise,
          gstAmountPaise,
          razorpayOrderId,
        ],
      );

      if (!planDef.isPayg) {
        if (authUser.role === "student") {
          await pool.query(
            `INSERT INTO student_profiles (user_id, email_address, full_name, display_name, subscription_plan, plan_status, plan_expires_at)
             VALUES ($1, $2, $3, $3, $4, 'active', $5)
             ON CONFLICT (user_id) DO UPDATE SET
               subscription_plan = EXCLUDED.subscription_plan,
               plan_status = 'active',
               plan_expires_at = EXCLUDED.plan_expires_at,
               updated_at = NOW()`,
            [
              authUser.userId,
              authUser.email || null,
              authUser.name || "Student",
              planDef.tier,
              validUntil,
            ],
          );
        } else {
          await pool.query(
            `UPDATE teachers
             SET subscription_plan = $1,
                 plan_status = 'active',
                 plan_expires_at = $2
             WHERE id = $3`,
            [planDef.tier, validUntil, authUser.userId],
          );
        }
      }

      // Send Tax Invoice PDF emails to both User and Razorpay/Admin email asynchronously
      void (async () => {
        try {
          const customer = await resolveCustomerBillingDetails(
            authUser.role,
            authUser.userId,
            paymentRow.user_name || authUser.name,
            paymentRow.user_email || authUser.email,
          );
          await sendInvoiceEmails({
            invoiceNumber,
            issueDate: validFrom,
            validFrom,
            validUntil,
            razorpayOrderId,
            razorpayPaymentId,
            planName: planDef.name,
            userRole: authUser.role,
            customerName: customer.name,
            customerEmail: customer.email,
            customerCity: customer.city,
            customerState: customer.state,
            customerCountry: customer.country,
            baseAmountPaise,
            gstAmountPaise,
            totalAmountPaise,
            currency: paymentRow.currency || "INR",
          });
        } catch (emailErr) {
          console.error("[RAZORPAY INVOICE EMAIL ERROR]", emailErr);
        }
      })();

      return res.json({
        success: true,
        plan: planDef.tier,
        planId: planDef.id,
        planName: planDef.name,
        paymentId: razorpayPaymentId,
        invoiceNumber,
        validUntil: validUntil.toISOString(),
        message: `${planDef.name} activated successfully!`,
      });
    } catch (error: any) {
      console.error("[RAZORPAY VERIFY ERROR]", error);
      return res.status(500).json({ error: "Failed to verify payment" });
    }
  });

  // 5. Mark failed/cancelled checkout attempt
  app.post("/api/payment/mark-failed", requireAuthenticatedUser, async (req, res) => {
    try {
      const authUser = (req as any).authUser as AuthenticatedUser;
      const razorpayOrderId = String(req.body?.razorpay_order_id ?? "").trim();
      const reason = String(req.body?.reason ?? "Payment cancelled or failed").trim();

      if (!razorpayOrderId) {
        return res.status(400).json({ error: "razorpay_order_id is required" });
      }

      await pool.query(
        `UPDATE payments
         SET status = CASE WHEN status = 'paid' THEN 'paid' ELSE 'failed' END,
             failure_reason = CASE WHEN status = 'paid' THEN failure_reason ELSE $1 END,
             updated_at = NOW()
         WHERE razorpay_order_id = $2 AND user_id = $3 AND user_role = $4`,
        [reason, razorpayOrderId, authUser.userId, authUser.role],
      );

      return res.json({ success: true });
    } catch (error: any) {
      console.error("[RAZORPAY MARK-FAILED ERROR]", error);
      return res.status(500).json({ error: "Failed to update payment status" });
    }
  });

  // 5b. Download Tax Invoice PDF for a paid transaction
  app.get("/api/payment/invoice/:paymentId", requireAuthenticatedUser, async (req, res) => {
    try {
      await ensureBaseTables();
      const authUser = (req as any).authUser as AuthenticatedUser;
      const lookupId = String(req.params.paymentId ?? "").trim();
      if (!lookupId) {
        return res.status(400).json({ error: "Payment ID is required" });
      }

      const rowRes = await pool.query(
        `SELECT * FROM payments
         WHERE (id = $1 OR razorpay_payment_id = $1 OR invoice_number = $1)
           AND user_role = $2
           AND user_id = $3
           AND status = 'paid'
         LIMIT 1`,
        [lookupId, authUser.role, authUser.userId],
      );

      const payment = rowRes.rows[0];
      if (!payment) {
        return res.status(404).json({ error: "Paid invoice not found" });
      }

      const planDef = resolvePlanDefinition(String(payment.plan_id));
      const totalAmountPaise = Number(payment.amount_paise || Number(payment.amount_inr || 0) * 100);
      const baseAmountPaise =
        payment.base_amount_paise != null
          ? Number(payment.base_amount_paise)
          : planDef
            ? Math.round(planDef.baseInr * 100)
            : Math.round(totalAmountPaise / 1.18);
      const gstAmountPaise =
        payment.gst_amount_paise != null
          ? Number(payment.gst_amount_paise)
          : Math.max(0, totalAmountPaise - baseAmountPaise);

      const invoiceNumber =
        payment.invoice_number ||
        `MCQG-${new Date(payment.created_at).getFullYear()}-${String(payment.id).slice(0, 6).toUpperCase()}`;

      const customer = await resolveCustomerBillingDetails(
        authUser.role,
        authUser.userId,
        payment.user_name || authUser.name,
        payment.user_email || authUser.email,
      );

      const pdfBuffer = await generateInvoicePdfBuffer({
        invoiceNumber,
        issueDate: new Date(payment.valid_from || payment.created_at),
        validFrom: payment.valid_from ? new Date(payment.valid_from) : null,
        validUntil: payment.valid_until ? new Date(payment.valid_until) : null,
        razorpayOrderId: payment.razorpay_order_id,
        razorpayPaymentId: payment.razorpay_payment_id,
        planName: payment.plan_name || planDef?.name || "MCQGyaan AI Plan",
        userRole: authUser.role,
        customerName: customer.name,
        customerEmail: customer.email,
        customerCity: customer.city,
        customerState: customer.state,
        customerCountry: customer.country,
        baseAmountPaise,
        gstAmountPaise,
        totalAmountPaise,
        currency: payment.currency || "INR",
      });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="Invoice-${invoiceNumber}.pdf"`,
      );
      return res.send(pdfBuffer);
    } catch (error: any) {
      console.error("[INVOICE DOWNLOAD ERROR]", error);
      return res.status(500).json({ error: "Failed to generate invoice PDF" });
    }
  });

  // 6. Admin Payments & Revenue Overview
  app.get("/api/admin/payments", requireAdminSession, async (_req, res) => {
    try {
      await ensureBaseTables();

      const statsRes = await pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE status = 'paid')::int AS paid_count,
          COUNT(*) FILTER (WHERE status = 'created')::int AS pending_count,
          COUNT(*) FILTER (WHERE status = 'failed')::int AS failed_count,
          ROUND(COALESCE(SUM(COALESCE(amount_paise, amount_inr * 100)) FILTER (WHERE status = 'paid'), 0) / 100.0, 2)::float AS total_revenue_inr,
          COUNT(*) FILTER (WHERE status = 'paid' AND UPPER(plan_id) LIKE 'PRO%')::int AS pro_count,
          COUNT(*) FILTER (WHERE status = 'paid' AND UPPER(plan_id) LIKE 'PREM%')::int AS premium_count
        FROM payments
      `);

      const listRes = await pool.query(`
        SELECT
          id, user_role, user_id, user_email, user_name,
          plan_id, plan_name, amount_inr, amount_paise, base_amount_paise, gst_amount_paise, invoice_number, currency,
          razorpay_order_id, razorpay_payment_id, status,
          failure_reason, valid_from, valid_until, created_at
        FROM payments
        ORDER BY created_at DESC
        LIMIT 500
      `);

      return res.json({
        stats: statsRes.rows[0] || {
          paid_count: 0,
          pending_count: 0,
          failed_count: 0,
          total_revenue_inr: 0,
          pro_count: 0,
          premium_count: 0,
        },
        payments: listRes.rows,
      });
    } catch (error: any) {
      console.error("[ADMIN PAYMENTS ERROR]", error);
      return res.status(500).json({ error: "Failed to fetch admin payments" });
    }
  });

  // 7. Admin Download Tax Invoice PDF for any paid transaction
  app.get("/api/admin/payments/:paymentId/invoice", requireAdminSession, async (req, res) => {
    try {
      await ensureBaseTables();
      const lookupId = String(req.params.paymentId ?? "").trim();
      if (!lookupId) {
        return res.status(400).json({ error: "Payment ID is required" });
      }

      const rowRes = await pool.query(
        `SELECT * FROM payments
         WHERE (id = $1 OR razorpay_payment_id = $1 OR invoice_number = $1)
           AND status = 'paid'
         LIMIT 1`,
        [lookupId],
      );

      const payment = rowRes.rows[0];
      if (!payment) {
        return res.status(404).json({ error: "Paid invoice not found" });
      }

      const planDef = resolvePlanDefinition(String(payment.plan_id));
      const totalAmountPaise = Number(payment.amount_paise || Number(payment.amount_inr || 0) * 100);
      const baseAmountPaise =
        payment.base_amount_paise != null
          ? Number(payment.base_amount_paise)
          : planDef
            ? Math.round(planDef.baseInr * 100)
            : Math.round(totalAmountPaise / 1.18);
      const gstAmountPaise =
        payment.gst_amount_paise != null
          ? Number(payment.gst_amount_paise)
          : Math.max(0, totalAmountPaise - baseAmountPaise);

      const invoiceNumber =
        payment.invoice_number ||
        `MCQG-${new Date(payment.created_at).getFullYear()}-${String(payment.id).slice(0, 6).toUpperCase()}`;

      const customerRole: "student" | "teacher" =
        payment.user_role === "teacher" ? "teacher" : "student";
      const customer = await resolveCustomerBillingDetails(
        customerRole,
        String(payment.user_id),
        payment.user_name,
        payment.user_email,
      );

      const pdfBuffer = await generateInvoicePdfBuffer({
        invoiceNumber,
        issueDate: new Date(payment.valid_from || payment.created_at),
        validFrom: payment.valid_from ? new Date(payment.valid_from) : null,
        validUntil: payment.valid_until ? new Date(payment.valid_until) : null,
        razorpayOrderId: payment.razorpay_order_id,
        razorpayPaymentId: payment.razorpay_payment_id,
        planName: payment.plan_name || planDef?.name || "MCQGyaan AI Plan",
        userRole: customerRole,
        customerName: customer.name,
        customerEmail: customer.email,
        customerCity: customer.city,
        customerState: customer.state,
        customerCountry: customer.country,
        baseAmountPaise,
        gstAmountPaise,
        totalAmountPaise,
        currency: payment.currency || "INR",
      });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="Invoice-${invoiceNumber}.pdf"`,
      );
      return res.send(pdfBuffer);
    } catch (error: any) {
      console.error("[ADMIN INVOICE DOWNLOAD ERROR]", error);
      return res.status(500).json({ error: "Failed to generate invoice PDF" });
    }
  });
}
