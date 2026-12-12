import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";

export interface InvoiceData {
  invoiceNumber: string;
  issueDate: Date;
  validFrom?: Date | null;
  validUntil?: Date | null;
  razorpayOrderId: string;
  razorpayPaymentId?: string | null;
  planName: string;
  userRole: "student" | "teacher";
  customerName: string;
  customerEmail: string;
  customerCity?: string | null;
  customerState?: string | null;
  customerCountry?: string | null;
  baseAmountPaise: number;
  gstAmountPaise: number;
  totalAmountPaise: number;
  currency?: string;
}

const formatInr = (paise: number): string => {
  const rupees = (Number(paise || 0) / 100).toFixed(2);
  return `Rs. ${rupees}`;
};

const formatDateLong = (date: Date): string => {
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
};

const formatDateShort = (date: Date): string => {
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
};

export async function generateInvoicePdfBuffer(data: InvoiceData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: "A4",
        margin: 48,
        info: {
          Title: `Tax Invoice ${data.invoiceNumber} - MCQGyaan AI`,
          Author: "MaxBrain Tech (MCQGyaan AI)",
          Subject: `Invoice for ${data.planName}`,
        },
      });

      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", (err: Error) => reject(err));

      const left = 48;
      const right = 547;
      const pageWidth = right - left;
      const currency = (data.currency || "INR").toUpperCase();
      const issueDateStr = formatDateLong(data.issueDate);

      // Header: Title on left, Brand/Logo on right
      doc.fillColor("#111827").font("Helvetica-Bold").fontSize(22).text("Invoice", left, 48);

      const logoPath = path.resolve(process.cwd(), "server", "logo.png");
      if (fs.existsSync(logoPath)) {
        try {
          doc.image(logoPath, right - 38, 44, { width: 38, height: 38 });
        } catch {
          doc.fillColor("#1d4ed8").font("Helvetica-Bold").fontSize(14).text("MCQGyaan AI", right - 120, 50, {
            width: 120,
            align: "right",
          });
        }
      } else {
        doc.fillColor("#1d4ed8").font("Helvetica-Bold").fontSize(14).text("MCQGyaan AI", right - 120, 50, {
          width: 120,
          align: "right",
        });
      }

      // Invoice metadata block
      let y = 92;
      const metaRows: Array<[string, string]> = [
        ["Invoice number", data.invoiceNumber],
        ["Date of issue", issueDateStr],
        ["Payment status", "Paid"],
      ];
      if (data.razorpayPaymentId) {
        metaRows.push(["Payment ID", data.razorpayPaymentId]);
      }
      metaRows.push(["Order ID", data.razorpayOrderId]);
      const gstin = String(process.env.COMPANY_GSTIN ?? "").trim();
      if (gstin) {
        metaRows.push(["India GSTIN", gstin]);
      }

      for (const [label, value] of metaRows) {
        doc.fillColor("#111827").font("Helvetica-Bold").fontSize(9.5).text(label, left, y, { width: 105 });
        doc.fillColor("#374151").font("Helvetica").fontSize(9.5).text(value, left + 110, y, { width: 220 });
        y += 15;
      }

      // Two-column Seller & Bill To
      y += 14;
      const colLeftX = left;
      const colRightX = left + 250;
      const colStartY = y;

      // Seller (Left)
      doc.fillColor("#111827").font("Helvetica-Bold").fontSize(10).text("MCQGyaan AI (MaxBrain Tech)", colLeftX, colStartY);
      let sellerY = colStartY + 15;
      const sellerLines = [
        "Jaipur, Rajasthan",
        "India",
        "mcqgyaanai@gmail.com",
        "https://mcqgyaanai.maxbraintech.com",
      ];
      doc.fillColor("#374151").font("Helvetica").fontSize(9.5);
      for (const line of sellerLines) {
        doc.text(line, colLeftX, sellerY, { width: 220 });
        sellerY += 14;
      }

      // Bill To (Right)
      doc.fillColor("#111827").font("Helvetica-Bold").fontSize(10).text("Bill to", colRightX, colStartY);
      let billY = colStartY + 15;
      const locationParts = [data.customerCity, data.customerState, data.customerCountry]
        .map((v) => String(v ?? "").trim())
        .filter(Boolean);
      const billLines = [
        data.customerName || "MCQGyaan User",
        ...(locationParts.length > 0 ? [locationParts.join(", ")] : []),
        `Account type: ${data.userRole === "teacher" ? "Teacher" : "Student"}`,
        data.customerEmail || "",
      ].filter(Boolean);

      doc.fillColor("#374151").font("Helvetica").fontSize(9.5);
      for (const line of billLines) {
        doc.text(line, colRightX, billY, { width: 245 });
        billY += 14;
      }

      y = Math.max(sellerY, billY) + 22;

      // Headline amount summary
      doc
        .fillColor("#111827")
        .font("Helvetica-Bold")
        .fontSize(15)
        .text(`${formatInr(data.totalAmountPaise)} ${currency} paid on ${issueDateStr}`, left, y);
      y += 28;

      // Table Header
      const descX = left;
      const qtyX = left + 265;
      const unitX = left + 315;
      const taxX = left + 405;
      const amtX = left + 450;

      doc.fillColor("#4b5563").font("Helvetica").fontSize(9);
      doc.text("Description", descX, y);
      doc.text("Qty", qtyX, y, { width: 40, align: "right" });
      doc.text("Unit price", unitX, y, { width: 75, align: "right" });
      doc.text("Tax", taxX, y, { width: 40, align: "right" });
      doc.text("Amount", amtX, y, { width: right - amtX, align: "right" });

      y += 14;
      doc.moveTo(left, y).lineTo(right, y).strokeColor("#111827").lineWidth(0.8).stroke();
      y += 10;

      // Line Item Row
      const periodText =
        data.validFrom && data.validUntil
          ? `${formatDateShort(data.validFrom)} - ${formatDateShort(data.validUntil)}`
          : `Valid for 30 days from ${formatDateShort(data.issueDate)}`;

      doc.fillColor("#111827").font("Helvetica-Bold").fontSize(9.5).text(data.planName, descX, y, { width: 255 });
      doc.fillColor("#111827").font("Helvetica").fontSize(9.5);
      doc.text("1", qtyX, y, { width: 40, align: "right" });
      doc.text(formatInr(data.baseAmountPaise), unitX, y, { width: 75, align: "right" });
      doc.text("18%", taxX, y, { width: 40, align: "right" });
      doc.text(formatInr(data.baseAmountPaise), amtX, y, { width: right - amtX, align: "right" });

      y += 14;
      doc.fillColor("#6b7280").font("Helvetica").fontSize(8.5).text(periodText, descX, y, { width: 255 });
      y += 22;

      // Totals Section (right-aligned)
      const totalsLabelX = left + 250;
      const totalsValX = left + 425;
      const totalsValW = right - totalsValX;

      const drawTotalRow = (label: string, val: string, bold = false) => {
        doc.moveTo(totalsLabelX, y).lineTo(right, y).strokeColor("#e5e7eb").lineWidth(0.6).stroke();
        y += 8;
        doc
          .fillColor("#111827")
          .font(bold ? "Helvetica-Bold" : "Helvetica")
          .fontSize(9.5)
          .text(label, totalsLabelX, y, { width: 170 });
        doc
          .fillColor("#111827")
          .font(bold ? "Helvetica-Bold" : "Helvetica")
          .fontSize(9.5)
          .text(val, totalsValX, y, { width: totalsValW, align: "right" });
        y += 16;
      };

      drawTotalRow("Subtotal", formatInr(data.baseAmountPaise));
      drawTotalRow("Total excluding tax", formatInr(data.baseAmountPaise));
      drawTotalRow(`GST - India (18% on ${formatInr(data.baseAmountPaise)})`, formatInr(data.gstAmountPaise));
      drawTotalRow("Total", formatInr(data.totalAmountPaise));
      drawTotalRow("Amount paid", `${formatInr(data.totalAmountPaise)} ${currency}`, true);

      // HSN Code & Tax Invoice note
      y += 14;
      doc.fillColor("#111827").font("Helvetica-Bold").fontSize(9.5).text("HSN Code: 998313", left, y);
      y += 14;
      doc.fillColor("#4b5563").font("Helvetica").fontSize(9).text("Tax Invoice", left, y);

      // Footer
      const footerY = 765;
      doc.moveTo(left, footerY - 10).lineTo(right, footerY - 10).strokeColor("#e5e7eb").lineWidth(0.6).stroke();
      doc
        .fillColor("#6b7280")
        .font("Helvetica")
        .fontSize(8.5)
        .text(
          `${data.invoiceNumber} · ${formatInr(data.totalAmountPaise)} ${currency} paid on ${issueDateStr}`,
          left,
          footerY,
          { width: pageWidth - 70 },
        );
      doc.text("Page 1 of 1", right - 65, footerY, { width: 65, align: "right" });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
