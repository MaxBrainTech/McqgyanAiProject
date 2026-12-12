import nodemailer from "nodemailer";
import { buildAppUrl } from "@shared/appUrl";
import { generateInvoicePdfBuffer, type InvoiceData } from "./invoiceGenerator";

/**
 * Configure Nodemailer Transporter.
 * Uses Gmail SMTP when EMAIL_USER/EMAIL_PASS are set.
 */

export const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

/**
 * Gets a clean, formatted sender address.
 * Ensures the EMAIL_USER address is used as the email mailbox to prevent SPF/DMARC alignment spoofing flags.
 */
export function getSenderAddress(): string {
  const userEmail = process.env.EMAIL_USER?.trim() || "";
  const fromEnv = process.env.EMAIL_FROM?.trim() || "";

  // If EMAIL_FROM is fully formatted with name and brackets (e.g. "MCQGyaan AI <user@gmail.com>")
  if (fromEnv.includes("<") && fromEnv.includes(">")) {
    return fromEnv;
  }

  // Ensure the From email matches the authenticated EMAIL_USER to prevent SPF/DMARC spoofing placement into Spam
  const activeEmail = userEmail || fromEnv;
  if (activeEmail) {
    return `"MCQGyaan AI" <${activeEmail}>`;
  }

  return `"MCQGyaan AI"`;
}

/**
 * Gets the Reply-To address.
 */
export function getReplyToAddress(): string {
  return process.env.EMAIL_USER?.trim() || process.env.EMAIL_FROM?.trim() || "";
}

/**
 * Standard email headers for deliverability.
 */
function getStandardHeaders() {
  return {
    "X-Mailer": "MCQGyaan-AI Mailer v1.0",
    "X-Priority": "3", // Normal Priority
  };
}

// ==========================
// Test Email
// ==========================

export async function sendTestEmail(to: string) {
  const from = getSenderAddress();
  const replyTo = getReplyToAddress();

  const textBody = `MCQGyaan AI Service Check\n\nYour email service is configured and operational.`;
  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width:600px; margin:auto; padding:24px; border:1px solid #e2e8f0; border-radius:12px; background-color:#ffffff;">
      <h2 style="color:#1e40af; margin-top:0; font-size:20px;">MCQGyaan AI</h2>
      <p style="color:#334155; font-size:14px; line-height:1.5;">Your email service is configured and operating successfully.</p>
      <hr style="border:none; border-top:1px solid #e2e8f0; margin:20px 0;" />
      <p style="color:#64748b; font-size:12px; margin:0;">© MCQGyaan AI</p>
    </div>
  `;

  await transporter.sendMail({
    from,
    to,
    replyTo,
    headers: getStandardHeaders(),
    subject: "MCQGyaan AI - Email Service Status",
    text: textBody,
    html: htmlBody,
  });
}

// ==========================
// Teacher Verification Email
// ==========================

export async function sendTeacherVerificationEmail(
  email: string,
  fullName: string,
  token: string,
  appUrl?: string,
) {
  const verificationUrl = buildAppUrl(
    appUrl ?? process.env.APP_URL ?? process.env.BASE_URL ?? "",
    `/api/teacher/email-verify?token=${token}`,
  );

  const from = getSenderAddress();
  const replyTo = getReplyToAddress();

  const textBody = `Hello ${fullName},\n\nThank you for registering as a teacher on MCQGyaan AI. Please verify your account using the following link:\n\n${verificationUrl}\n\nIf you did not create this account, please ignore this email.\n\n© MCQGyaan AI`;

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width:600px; margin:auto; padding:30px; border:1px solid #e5e7eb; border-radius:10px; background:#ffffff;">
      <h2 style="color:#2563eb; margin-top:0;">
        Welcome to MCQGyaan AI
      </h2>

      <p style="color:#334155;">Hello <strong>${fullName}</strong>,</p>

      <p style="color:#334155;">
        Thank you for registering as a teacher on <strong>MCQGyaan AI</strong>.
      </p>

      <p style="color:#334155;">
        Before accessing teacher features, please verify your account.
      </p>

      <p style="color:#334155;">
        By clicking the button below, you confirm that:
      </p>

      <ul style="color:#334155; line-height:1.6;">
        <li>You are a teacher or educator.</li>
        <li>The information provided is accurate.</li>
        <li>You agree to MCQGyaan AI Terms & Conditions.</li>
        <li>You understand that false information may lead to account suspension.</li>
      </ul>

      <br>

      <a href="${verificationUrl}"
        style="
          background:#2563eb;
          color:#ffffff;
          padding:14px 24px;
          text-decoration:none;
          border-radius:8px;
          display:inline-block;
          font-weight:bold;
        ">
        Verify Teacher Account
      </a>

      <br><br>

      <p style="color:#64748b; font-size:13px;">
        If the button doesn't work, copy and paste this link into your browser:
      </p>

      <p style="word-break:break-all; font-size:13px;">
        <a href="${verificationUrl}" style="color:#2563eb;">
          ${verificationUrl}
        </a>
      </p>

      <hr style="border:none; border-top:1px solid #e2e8f0; margin:24px 0 16px 0;">

      <p style="font-size:12px; color:#64748b; margin:0 0 4px 0;">
        If you did not create this account, you can safely ignore this email.
      </p>

      <p style="font-size:12px; color:#64748b; margin:0;">
        © MCQGyaan AI
      </p>
    </div>
  `;

  await transporter.sendMail({
    from,
    to: email,
    replyTo,
    headers: getStandardHeaders(),
    subject: "Verify your Teacher Account - MCQGyaan AI",
    text: textBody,
    html: htmlBody,
  });
}

function buildTeacherStatusEmailHtml({
  fullName,
  title,
  intro,
  buttonLabel,
  buttonUrl,
  buttonText,
  closingNote,
}: {
  fullName: string;
  title: string;
  intro: string;
  buttonLabel: string;
  buttonUrl: string;
  buttonText: string;
  closingNote: string;
}) {
  return `
    <div style="font-family: Arial, sans-serif; max-width:600px; margin:auto; padding:30px; border:1px solid #e5e7eb; border-radius:10px; background:#ffffff;">
      <h2 style="color:#2563eb; margin-top:0;">
        ${title}
      </h2>

      <p style="color:#334155;">Hello <strong>${fullName}</strong>,</p>

      <p style="color:#334155; line-height:1.6;">
        ${intro}
      </p>

      <div style="margin:28px 0;">
        <a href="${buttonUrl}"
          style="
            background:#2563eb;
            color:#ffffff;
            padding:14px 24px;
            text-decoration:none;
            border-radius:8px;
            display:inline-block;
            font-weight:bold;
          ">
          ${buttonLabel}
        </a>
      </div>

      <p style="margin-bottom:8px; color:#64748b; font-size:13px;">
        If the button doesn't work, copy and paste this link into your browser:
      </p>

      <p style="word-break:break-all; font-size:13px;">
        <a href="${buttonUrl}" style="color:#2563eb;">
          ${buttonText}
        </a>
      </p>

      <hr style="border:none; border-top:1px solid #e2e8f0; margin:24px 0 16px 0;">

      <p style="font-size:12px; color:#64748b; margin:0 0 4px 0;">
        ${closingNote}
      </p>

      <p style="font-size:12px; color:#64748b; margin:0;">
        © MCQGyaan AI
      </p>
    </div>
  `;
}

export async function sendTeacherApprovalEmail(
  email: string,
  fullName: string,
  appUrl?: string,
) {
  const loginUrl = buildAppUrl(
    appUrl ?? process.env.APP_URL ?? process.env.BASE_URL ?? "",
    "/teacher-auth",
  );

  const from = getSenderAddress();
  const replyTo = getReplyToAddress();

  const textBody = `Hello ${fullName},\n\nYour teacher account has been approved. The Teacher Dashboard is now active, and you can sign in to start using your teacher tools.\n\nLogin link: ${loginUrl}\n\n© MCQGyaan AI`;

  await transporter.sendMail({
    from,
    to: email,
    replyTo,
    headers: getStandardHeaders(),
    subject: "Your Teacher Account Has Been Approved | MCQGyaan AI",
    text: textBody,
    html: buildTeacherStatusEmailHtml({
      fullName,
      title: "Teacher Account Approved",
      intro:
        "Your teacher account has been approved. The Teacher Dashboard is now active, and you can sign in to start using your teacher tools.",
      buttonLabel: "Login to Teacher Dashboard",
      buttonUrl: loginUrl,
      buttonText: loginUrl,
      closingNote:
        "If you have trouble logging in, please contact the MCQGyaan AI support team.",
    }),
  });
}

export async function sendTeacherRejectionEmail(
  email: string,
  fullName: string,
  appUrl?: string,
) {
  const homepageUrl = buildAppUrl(
    appUrl ?? process.env.APP_URL ?? process.env.BASE_URL ?? "",
    "/",
  );

  const from = getSenderAddress();
  const replyTo = getReplyToAddress();

  const textBody = `Hello ${fullName},\n\nThank you for your interest in MCQGyaan AI. After review, we are unable to approve your application at this time.\n\n© MCQGyaan AI`;

  await transporter.sendMail({
    from,
    to: email,
    replyTo,
    headers: getStandardHeaders(),
    subject: "Teacher Account Review Update | MCQGyaan AI",
    text: textBody,
    html: buildTeacherStatusEmailHtml({
      fullName,
      title: "Teacher Account Review Update",
      intro:
        "Thank you for your interest in MCQGyaan AI. After review, we’re unable to approve your application at this time.",
      buttonLabel: "Visit MCQGyaan AI",
      buttonUrl: homepageUrl,
      buttonText: homepageUrl,
      closingNote:
        "Your Teacher Dashboard access remains unavailable unless your account is approved in the future.",
    }),
  });
}

export async function sendPasswordResetEmail(
  email: string,
  fullName: string,
  token: string,
  role: "teacher" | "student",
  appUrl?: string,
) {
  const resetUrl = buildAppUrl(
    appUrl ?? process.env.APP_URL ?? process.env.BASE_URL ?? "",
    `/${role}/reset-password?token=${token}`,
  );

  const from = getSenderAddress();
  const replyTo = getReplyToAddress();

  const textBody = `Hello ${fullName},\n\nWe received a request to reset your password. Use the link below to set a new password:\n\n${resetUrl}\n\nThis link is valid for 1 hour.\n\n© MCQGyaan AI`;

  await transporter.sendMail({
    from,
    to: email,
    replyTo,
    headers: getStandardHeaders(),
    subject: "Reset Your Password | MCQGyaan AI",
    text: textBody,
    html: buildTeacherStatusEmailHtml({
      fullName,
      title: "Reset Your Password",
      intro:
        "We received a request to reset your password. Click the button below to create a new password. This link is valid for 1 hour.",
      buttonLabel: "Reset Password",
      buttonUrl: resetUrl,
      buttonText: resetUrl,
      closingNote:
        "If you didn't request a password reset, you can safely ignore this email.",
    }),
  });
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function verifyTransporterConnection(): Promise<{
  ok: boolean;
  message: string;
}> {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return {
      ok: false,
      message:
        "SMTP credentials (EMAIL_USER / EMAIL_PASS) are missing in server environment.",
    };
  }

  try {
    await transporter.verify();
    return {
      ok: true,
      message: "SMTP server connection verified successfully.",
    };
  } catch (err: any) {
    console.error("[SMTP VERIFY ERROR]", err?.message || err);
    return {
      ok: false,
      message: `SMTP authentication/connection failed: ${err?.message || "Unable to connect to mail server"}`,
    };
  }
}

export async function sendAdminPersonalEmail({
  to,
  subject,
  message,
  recipientName,
}: {
  to: string;
  subject: string;
  message: string;
  recipientName: string;
}) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn(
      "[ADMIN EMAIL] Warning: EMAIL_USER or EMAIL_PASS environment variables are missing.",
    );
  }

  const safeName = escapeHtml(recipientName);
  const safeMessageHtml = message
    .split("\n\n")
    .map(
      (p) =>
        `<p style="margin-bottom:12px; line-height:1.6; color:#334155;">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`,
    )
    .join("");

  const from = getSenderAddress();
  const replyTo = getReplyToAddress();

  const html = `
    <div style="font-family: Arial, sans-serif; max-width:600px; margin:auto; padding:28px; border:1px solid #e2e8f0; border-radius:12px; background-color:#ffffff;">
      <div style="margin-bottom:20px; padding-bottom:12px; border-bottom:1px solid #f1f5f9;">
        <h2 style="color:#1e3a8a; margin:0 0 4px 0; font-size:20px; font-weight:700;">MCQGyaan AI</h2>
        <p style="color:#64748b; margin:0; font-size:12px;">Admin Communication</p>
      </div>

      <p style="color:#1e293b; font-size:14px; font-weight:600; margin-bottom:16px;">
        Hello ${safeName},
      </p>

      <div style="font-size:14px; color:#334155;">
        ${safeMessageHtml}
      </div>

      <hr style="border:none; border-top:1px solid #e2e8f0; margin:24px 0 16px 0;" />

      <p style="color:#94a3b8; font-size:12px; margin:0;">
        This message was sent from the MCQGyaan AI Admin Portal. If you have any questions, please reply directly to this email.
      </p>
    </div>
  `;

  console.log(
    `[ADMIN EMAIL SERVICE] Sending email to "${to}" with subject: "${subject.trim()}"`,
  );

  await transporter.sendMail({
    from,
    to,
    replyTo,
    headers: getStandardHeaders(),
    subject: subject.trim(),
    text: message.trim(),
    html,
  });

  console.log(
    `[ADMIN EMAIL SERVICE] Nodemailer sendMail completed for "${to}"`,
  );
}

//contact page form
export async function sendContactEmail({
  fullName,
  email,
  phoneNumber,
  category,
  subject,
  message,
}: {
  fullName: string;
  email: string;
  phoneNumber?: string;
  category: string;
  subject: string;
  message: string;
}) {
  const recipient = process.env.EMAIL_USER?.trim();

  if (!recipient) {
    throw new Error("EMAIL_USER is not configured");
  }

  const safeName = escapeHtml(fullName);
  const safeEmail = escapeHtml(email);
  const safePhone = escapeHtml(phoneNumber || "Not provided");
  const safeCategory = escapeHtml(category);
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message).replace(/\n/g, "<br/>");

  await transporter.sendMail({
    from: getSenderAddress(),
    to: recipient,
    replyTo: email,
    headers: getStandardHeaders(),
    subject: `Contact Form: ${subject.replace(/[\r\n]/g, " ")}`,
    text: `
Name: ${fullName}
Email: ${email}
Phone: ${phoneNumber || "Not provided"}
Category: ${category}

Subject: ${subject}

Message:
${message}
    `,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;">
        <h2>New Contact Form Message - MCQGyaan AI</h2>
        <p><strong>Name:</strong> ${safeName}</p>
        <p><strong>Email:</strong> ${safeEmail}</p>
        <p><strong>Phone:</strong> ${safePhone}</p>
        <p><strong>Category:</strong> ${safeCategory}</p>
        <p><strong>Subject:</strong> ${safeSubject}</p>
        <hr/>
        <p><strong>Message:</strong></p>
        <p>${safeMessage}</p>
      </div>
    `,
  });
}

export async function sendSchoolStudentInvitationEmail(
  email: string,
  fullName: string,
  schoolName: string,
  invitationUrl: string,
) {
  await transporter.sendMail({
    from: getSenderAddress(),
    to: email,
    replyTo: getReplyToAddress(),
    headers: getStandardHeaders(),
    subject: `Complete your student registration - ${schoolName}`,
    text: `Hello ${fullName},\n\n${schoolName} has added you to MCQGyaan. Complete your student registration using this secure invitation link:\n\n${invitationUrl}\n\nThis link expires in 48 hours and can only be used once.\n\nIf you were not expecting this invitation, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:28px;border:1px solid #e5e7eb;border-radius:12px"><h2>Student invitation</h2><p>Hello <strong>${fullName}</strong>,</p><p><strong>${schoolName}</strong> has added you to MCQGyaan. Complete your student registration using the secure link below.</p><p style="margin:24px 0"><a href="${invitationUrl}" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Complete Registration</a></p><p style="font-size:13px;color:#64748b">This link expires in 48 hours and can only be used once.</p></div>`,
  });
}

// ==========================
// Razorpay Payment Invoice Emails (User + Admin/Razorpay Owner)
// ==========================

const escapeInvoiceHtml = (value: string) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export async function sendInvoiceEmails(invoice: InvoiceData) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn("[INVOICE EMAIL] Skipping invoice email — EMAIL_USER / EMAIL_PASS not configured.");
    return;
  }

  const pdfBuffer = await generateInvoicePdfBuffer(invoice);
  const filename = `Invoice-${invoice.invoiceNumber}.pdf`;

  const formatRupees = (paise: number) => `₹${(Number(paise || 0) / 100).toFixed(2)}`;
  const baseStr = formatRupees(invoice.baseAmountPaise);
  const gstStr = formatRupees(invoice.gstAmountPaise);
  const totalStr = formatRupees(invoice.totalAmountPaise);
  const issueDateStr = invoice.issueDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  const profileUrl = buildAppUrl(
    process.env.APP_URL ?? process.env.BASE_URL ?? "",
    invoice.userRole === "teacher" ? "/teacher-dashboard" : "/profile",
  );

  const safeName = escapeInvoiceHtml(invoice.customerName || "MCQGyaan User");
  const safePlan = escapeInvoiceHtml(invoice.planName);
  const safeInv = escapeInvoiceHtml(invoice.invoiceNumber);
  const safeOrder = escapeInvoiceHtml(invoice.razorpayOrderId);
  const safePay = escapeInvoiceHtml(invoice.razorpayPaymentId || "-");

  const attachment = {
    filename,
    content: pdfBuffer,
    contentType: "application/pdf",
  };

  // 1. Email to Customer (User)
  if (invoice.customerEmail && invoice.customerEmail.includes("@")) {
    try {
      await transporter.sendMail({
        from: getSenderAddress(),
        to: invoice.customerEmail.trim(),
        replyTo: getReplyToAddress(),
        headers: getStandardHeaders(),
        subject: `Tax Invoice ${invoice.invoiceNumber} - ${invoice.planName} | MCQGyaan AI`,
        text: `Hello ${invoice.customerName || "User"},\n\nThank you for your payment on MCQGyaan AI.\n\nInvoice Number: ${invoice.invoiceNumber}\nPlan: ${invoice.planName}\nDate: ${issueDateStr}\nSubtotal: ${baseStr}\nGST (18%): ${gstStr}\nTotal Paid: ${totalStr}\nHSN Code: 998313\nPayment ID: ${invoice.razorpayPaymentId || "-"}\n\nYour Tax Invoice PDF is attached to this email. You can also view and download all your invoices anytime from your profile: ${profileUrl}\n\nRegards,\nMCQGyaan AI (MaxBrain Tech)`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;padding:28px;border:1px solid #e5e7eb;border-radius:14px;background:#ffffff;color:#111827;">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e5e7eb;padding-bottom:16px;margin-bottom:20px;">
              <div>
                <h2 style="margin:0;color:#1e3a8a;font-size:20px;">MCQGyaan AI</h2>
                <p style="margin:4px 0 0;font-size:12px;color:#6b7280;">Tax Invoice · HSN Code: 998313</p>
              </div>
              <div style="text-align:right;">
                <span style="display:inline-block;background:#dcfce7;color:#166534;font-weight:bold;font-size:12px;padding:4px 10px;border-radius:999px;">PAID</span>
              </div>
            </div>

            <p style="margin:0 0 12px;">Hello <strong>${safeName}</strong>,</p>
            <p style="margin:0 0 18px;color:#374151;line-height:1.6;">Thank you for your payment. Your plan <strong>${safePlan}</strong> is now active. Your official Tax Invoice PDF is attached with this email.</p>

            <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px;background:#f8fafc;border-radius:10px;overflow:hidden;">
              <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Invoice Number</td><td style="padding:10px 14px;font-weight:600;text-align:right;border-bottom:1px solid #e5e7eb;">${safeInv}</td></tr>
              <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Date of Issue</td><td style="padding:10px 14px;text-align:right;border-bottom:1px solid #e5e7eb;">${issueDateStr}</td></tr>
              <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Subtotal</td><td style="padding:10px 14px;text-align:right;border-bottom:1px solid #e5e7eb;">${baseStr}</td></tr>
              <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">GST - India (18%)</td><td style="padding:10px 14px;text-align:right;border-bottom:1px solid #e5e7eb;">${gstStr}</td></tr>
              <tr><td style="padding:10px 14px;font-weight:bold;color:#111827;">Total Paid</td><td style="padding:10px 14px;font-weight:bold;text-align:right;color:#1d4ed8;">${totalStr} INR</td></tr>
            </table>

            <p style="margin:0 0 18px;font-size:12px;color:#6b7280;">Payment ID: ${safePay} · Order ID: ${safeOrder} · HSN Code: 998313</p>

            <div style="text-align:center;margin:22px 0 8px;">
              <a href="${profileUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;padding:11px 22px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">View Billing &amp; Download Invoice</a>
            </div>

            <p style="margin:20px 0 0;font-size:12px;color:#9ca3af;text-align:center;">MCQGyaan AI · Operated by MaxBrain Tech · ${SUPPORT_EMAIL_FALLBACK}</p>
          </div>
        `,
        attachments: [attachment],
      });
    } catch (err) {
      console.error("[INVOICE EMAIL USER ERROR]", err);
    }
  }

  // 2. Email to Razorpay-connected / Admin Email(s)
  const adminRecipients = Array.from(
    new Set(
      [
        process.env.RAZORPAY_NOTIFICATION_EMAIL?.trim(),
        process.env.ADMIN_EMAIL?.trim(),
        process.env.EMAIL_USER?.trim(),
        "mcqgyaanai@gmail.com",
      ].filter((e): e is string => Boolean(e && e.includes("@"))),
    ),
  );

  for (const adminEmail of adminRecipients) {
    try {
      await transporter.sendMail({
        from: getSenderAddress(),
        to: adminEmail,
        replyTo: invoice.customerEmail || getReplyToAddress(),
        headers: getStandardHeaders(),
        subject: `[MCQGyaan AI] Payment Received ${totalStr} - ${invoice.invoiceNumber}`,
        text: `New Razorpay payment received on MCQGyaan AI.\n\nInvoice: ${invoice.invoiceNumber}\nCustomer: ${invoice.customerName} (${invoice.customerEmail})\nRole: ${invoice.userRole}\nPlan: ${invoice.planName}\nSubtotal: ${baseStr}\nGST (18%): ${gstStr}\nTotal Paid: ${totalStr}\nHSN Code: 998313\nPayment ID: ${invoice.razorpayPaymentId || "-"}\nOrder ID: ${invoice.razorpayOrderId}\n\nTax Invoice PDF is attached.`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;color:#111827;">
            <h2 style="margin:0 0 8px;color:#1e3a8a;">New Payment Received — MCQGyaan AI</h2>
            <p style="margin:0 0 16px;color:#4b5563;">A Razorpay payment has been verified and the Tax Invoice PDF is attached.</p>
            <table style="width:100%;border-collapse:collapse;font-size:14px;background:#f8fafc;">
              <tr><td style="padding:8px 12px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Invoice Number</td><td style="padding:8px 12px;font-weight:600;border-bottom:1px solid #e5e7eb;">${safeInv}</td></tr>
              <tr><td style="padding:8px 12px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Customer</td><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">${safeName} (${escapeInvoiceHtml(invoice.customerEmail)}) · ${escapeInvoiceHtml(invoice.userRole)}</td></tr>
              <tr><td style="padding:8px 12px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Plan</td><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">${safePlan}</td></tr>
              <tr><td style="padding:8px 12px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Amount (incl. 18% GST)</td><td style="padding:8px 12px;font-weight:bold;color:#166534;border-bottom:1px solid #e5e7eb;">${totalStr} (Base: ${baseStr} + GST: ${gstStr})</td></tr>
              <tr><td style="padding:8px 12px;color:#6b7280;border-bottom:1px solid #e5e7eb;">HSN Code</td><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">998313</td></tr>
              <tr><td style="padding:8px 12px;color:#6b7280;">Razorpay IDs</td><td style="padding:8px 12px;">Payment: ${safePay}<br/>Order: ${safeOrder}</td></tr>
            </table>
          </div>
        `,
        attachments: [attachment],
      });
    } catch (err) {
      console.error(`[INVOICE EMAIL ADMIN ERROR -> ${adminEmail}]`, err);
    }
  }
}

const SUPPORT_EMAIL_FALLBACK = "mcqgyaanai@gmail.com";
