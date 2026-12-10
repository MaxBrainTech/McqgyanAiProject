import jsPDF from "jspdf";
import { getLocalizedText, type LocalizedValue } from "@/lib/quizText";

type PdfLabels = {
  appName: string;
  questionPaper: string;
  answerSheet: string;
  subject: string;
  class: string;
  difficulty: string;
  totalQuestions: string;
  shareCode: string;
  questions: string;
  question: string;
  options: string;
  correctAnswer: string;
  explanation: string;
  yourAnswer: string;
  notAnswered: string;
  page: string;
  of: string;
  generatedBy: string;
  company: string;
  website: string;
  correct: string;
  incorrect: string;
  score: string;
  percentage: string;
};

export type PdfQuestion = {
  question: LocalizedValue;
  options?: Array<LocalizedValue>;
  correctAnswer?: LocalizedValue;
  explanation?: LocalizedValue;
  userAnswer?: LocalizedValue;
  isCorrect?: boolean;
};

type GenerateQuizPdfOptions = {
  title: string;
  subject: string;
  classLevel: string | number;
  difficulty: string;
  language: string;
  shareCode?: string;
  studentName?: string;
  studentEmail?: string;
  submissionDate?: string;
  questions: PdfQuestion[];
  fileName: string;
  labels: PdfLabels;
  mode?: "questions" | "answers";
  scoreSummary?: {
    score: number;
    maxScore: number;
    percentage: number;
    correctAnswers: number;
  };
};

const APP_LOGO_URL = "/logo.png";
const HINDI_FONT_URL = "/NotoSansDevanagari-Regular.ttf";
let cachedHindiFont: string | null = null;
let cachedLogoDataUrl: string | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;

  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode.apply(
      null,
      bytes.subarray(index, index + chunkSize) as unknown as number[],
    );
  }

  return btoa(binary);
}

async function loadHindiFont(): Promise<string | null> {
  if (cachedHindiFont) return cachedHindiFont;

  try {
    const response = await fetch(HINDI_FONT_URL);
    if (!response.ok) return null;
    const buffer = await response.arrayBuffer();
    cachedHindiFont = arrayBufferToBase64(buffer);
    return cachedHindiFont;
  } catch {
    return null;
  }
}

async function loadLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;

  try {
    const response = await fetch(APP_LOGO_URL);
    if (!response.ok) return null;

    const blob = await response.blob();
    cachedLogoDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    return cachedLogoDataUrl;
  } catch {
    return null;
  }
}

function hasDevanagari(value?: LocalizedValue | LocalizedValue[]): boolean {
  if (!value) return false;
  if (Array.isArray(value)) return value.some((entry) => hasDevanagari(entry));
  const text =
    typeof value === "string" ? value : `${value.en || ""} ${value.hi || ""}`;

  return /[\u0900-\u097F]/.test(text);
}

export function buildSubmissionPdfQuestions(
  rawQuestions: any[],
  rawAnswers: unknown,
  language: string,
): PdfQuestion[] {
  let answers: Record<string, unknown> = {};
  if (typeof rawAnswers === "string") {
    try {
      const parsed = JSON.parse(rawAnswers);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
        answers = parsed;
    } catch {
      answers = {};
    }
  } else if (
    rawAnswers &&
    typeof rawAnswers === "object" &&
    !Array.isArray(rawAnswers)
  ) {
    answers = rawAnswers as Record<string, unknown>;
  }

  const normalize = (value: unknown) =>
    String(value ?? "")
      .normalize("NFKC")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

  return (rawQuestions || []).map((question: any) => {
    let options: any[] = [];
    if (Array.isArray(question.options)) options = question.options;
    else if (typeof question.options === "string") {
      try {
        const parsed = JSON.parse(question.options);
        if (Array.isArray(parsed)) options = parsed;
      } catch {
        options = question.options.split(/\r?\n|,/).filter(Boolean);
      }
    }

    const userAnswer =
      answers[String(question.id)] ??
      answers[String(question.questionId)] ??
      "";
    const correctOption = String(
      question.correctOption ?? question.correct_option ?? "",
    ).trim();
    const correctAnswer =
      question.correctAnswer ?? question.correct_answer ?? correctOption;
    const correctText = getLocalizedText(correctAnswer, language);
    const optionIndex = correctOption.toUpperCase().charCodeAt(0) - 65;
    const correctOptionText =
      optionIndex >= 0 && optionIndex < options.length
        ? getLocalizedText(options[optionIndex], language)
        : "";
    const answerValue = normalize(userAnswer);
    const matchesCorrectAnswer =
      Boolean(answerValue) &&
      [correctText, correctOption, correctOptionText].some(
        (candidate) => normalize(candidate) === answerValue,
      );
    const isMcq =
      question.questionType === "mcq" ||
      question.question_type === "mcq" ||
      options.length > 0;

    return {
      question: question.question,
      options,
      correctAnswer,
      explanation: question.explanation,
      userAnswer: String(userAnswer ?? ""),
      // Open-ended answers may receive partial/AI evaluation; do not label them incorrect
      // based only on a literal text comparison.
      isCorrect: isMcq
        ? Boolean(answerValue) && matchesCorrectAnswer
        : matchesCorrectAnswer
          ? true
          : undefined,
    };
  });
}

export async function generateQuizPdf({
  title,
  subject,
  classLevel,
  difficulty,
  language,
  shareCode,
  studentName,
  studentEmail,
  submissionDate,
  questions,
  fileName,
  labels,
  mode = "questions",
  scoreSummary,
}: GenerateQuizPdfOptions) {
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const headerHeight = 25;
  const footerHeight = 13;
  const topStart = headerHeight + 8;
  const bottomLimit = pageHeight - footerHeight - 5;
  const languageCode = language?.toLowerCase().startsWith("hi") ? "hi" : "en";
  const needsHindiFont =
    languageCode === "hi" ||
    hasDevanagari(subject) ||
    questions.some((item) =>
      [
        item.question,
        item.correctAnswer,
        item.explanation,
        item.userAnswer,
        item.options,
      ].some((value) =>
        hasDevanagari(value as LocalizedValue | LocalizedValue[]),
      ),
    );

  let bodyFont = "helvetica";
  if (needsHindiFont) {
    const fontData = await loadHindiFont();
    if (fontData) {
      pdf.addFileToVFS("NotoSansDevanagari-Regular.ttf", fontData);
      pdf.addFont(
        "NotoSansDevanagari-Regular.ttf",
        "NotoSansDevanagari",
        "normal",
      );
      pdf.addFont(
        "NotoSansDevanagari-Regular.ttf",
        "NotoSansDevanagari",
        "bold",
      );
      bodyFont = "NotoSansDevanagari";
    }
  }

  const logoDataUrl = await loadLogoDataUrl();
  const setFont = (style: "normal" | "bold" = "normal", size = 10) => {
    pdf.setFont(bodyFont, style);
    pdf.setFontSize(size);
  };
  const clean = (value: unknown, fallback = "") => {
    const text = String(value ?? "").trim();
    return !text ||
      text.includes("returned an object") ||
      text.toLowerCase().includes("difficulty (en)")
      ? fallback
      : text.replace(/[:\s]+$/, "");
  };
  const subjectName = (value: string) =>
    (value || "General")
      .replace(/^school[_-]/i, "")
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  const difficultyName = (value: string) =>
    clean(value, "General").replace(/^\w/, (c) => c.toUpperCase());
  const className =
    classLevel && classLevel !== "0" && classLevel !== 0
      ? String(classLevel)
      : "General";

  const drawHeader = () => {
    pdf.setFillColor(15, 23, 42);
    pdf.rect(0, 0, pageWidth, headerHeight, "F");
    pdf.setFillColor(37, 99, 235);
    pdf.rect(0, headerHeight, pageWidth, 1.3, "F");
    if (logoDataUrl) {
      try {
        pdf.addImage(logoDataUrl, "PNG", margin, 5, 13, 13, undefined, "FAST");
      } catch {}
    }
    const left = logoDataUrl ? margin + 17 : margin;
    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(13);
    pdf.text(labels.appName || "MCQGyaan AI", left, 11);
    setFont("bold", 9.5);
    pdf.setTextColor(203, 213, 225);
    pdf.text(
      mode === "answers"
        ? labels.answerSheet || "Answer Sheet & Explanations"
        : labels.questionPaper || "Question Paper",
      left,
      19,
    );
  };

  const drawWatermark = () => {
    pdf.saveGraphicsState();
    pdf.setTextColor(241, 245, 249);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(32);
    pdf.text(labels.appName || "MCQGyaan AI", pageWidth / 2, pageHeight / 2, {
      align: "center",
      angle: 25,
    });
    pdf.restoreGraphicsState();
  };
  const drawFooter = (page: number, total: number) => {
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.3);
    pdf.line(
      margin,
      pageHeight - footerHeight,
      pageWidth - margin,
      pageHeight - footerHeight,
    );
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(labels.company || "MCQGyaan AI", margin, pageHeight - 5);
    pdf.text(
      `${labels.page || "Page"} ${page} ${labels.of || "of"} ${total}`,
      pageWidth / 2,
      pageHeight - 5,
      { align: "center" },
    );
    pdf.text(
      labels.website || "mcqgyaan.ai",
      pageWidth - margin,
      pageHeight - 5,
      { align: "right" },
    );
  };

  let y = topStart;
  const newPage = () => {
    pdf.addPage();
    drawHeader();
    drawWatermark();
    y = topStart;
  };
  const ensureSpace = (height: number) => {
    if (y + height > bottomLimit) newPage();
  };
  const wrap = (
    value: string,
    width: number,
    style: "normal" | "bold",
    size: number,
  ) => {
    setFont(style, size);
    return pdf.splitTextToSize(value || "", Math.max(12, width)) as string[];
  };
  const drawTextBlock = (
    value: string,
    opts: {
      x: number;
      width: number;
      fontSize?: number;
      style?: "normal" | "bold";
      color?: [number, number, number];
      fill?: [number, number, number];
      border?: [number, number, number];
      indent?: number;
      lineHeight?: number;
      padding?: number;
      gapAfter?: number;
    },
  ) => {
    const size = opts.fontSize ?? 9.5;
    const style = opts.style ?? "normal";
    const pad = opts.padding ?? 3;
    const lineHeight = opts.lineHeight ?? 4.5;
    const lines = wrap(
      value,
      opts.width - pad * 2 - (opts.indent ?? 0),
      style,
      size,
    );
    // Split very long content across pages without allowing any card to exceed the printable area.
    let offset = 0;
    while (offset < lines.length) {
      const availableLines = Math.max(
        1,
        Math.floor((bottomLimit - y - pad * 2) / lineHeight),
      );
      if (availableLines < 1 || y + lineHeight + pad * 2 > bottomLimit)
        newPage();
      const count = Math.max(
        1,
        Math.min(
          lines.length - offset,
          Math.floor((bottomLimit - y - pad * 2) / lineHeight),
        ),
      );
      const chunk = lines.slice(offset, offset + count);
      const h = Math.max(8, chunk.length * lineHeight + pad * 2);
      if (opts.fill) {
        pdf.setFillColor(opts.fill[0], opts.fill[1], opts.fill[2]);
        const borderColor: [number, number, number] = opts.border || [
          226, 232, 240,
        ];
        pdf.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
        pdf.setLineWidth(0.25);
        pdf.roundedRect(opts.x, y, opts.width, h, 2, 2, "FD");
      }
      setFont(style, size);
      const textColor: [number, number, number] = opts.color || [30, 41, 59];
      pdf.setTextColor(textColor[0], textColor[1], textColor[2]);
      pdf.text(
        chunk,
        opts.x + pad + (opts.indent ?? 0),
        y + pad + lineHeight * 0.78,
        { lineHeightFactor: 1.15 },
      );
      y += h + (opts.gapAfter ?? 2);
      offset += count;
      if (offset < lines.length) newPage();
    }
  };

  drawHeader();
  drawWatermark();

  // Responsive test information: each field occupies its own wrapped line to avoid collisions.
  const metadata: string[] = [
    title || "Question Paper",
    `${clean(labels.subject, "Subject")}: ${subjectName(subject)}`,
    `${clean(labels.class, "Class")}: ${className}`,
    `${clean(labels.difficulty, "Difficulty")}: ${difficultyName(difficulty)}`,
  ];
  if (shareCode)
    metadata.push(`${clean(labels.shareCode, "Share Code")}: ${shareCode}`);
  if (studentName) metadata.push(`Student: ${studentName}`);
  if (studentEmail) metadata.push(`Email: ${studentEmail}`);
  if (submissionDate) metadata.push(`Submitted: ${submissionDate}`);

  const titleLines = wrap(metadata[0], contentWidth - 10, "bold", 12);
  const detailLines = metadata
    .slice(1)
    .flatMap((line) => wrap(line, contentWidth - 10, "normal", 8.8));
  const metaHeight = 8 + titleLines.length * 5.2 + detailLines.length * 4.2;
  ensureSpace(metaHeight + 5);
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(226, 232, 240);
  pdf.roundedRect(margin, y, contentWidth, metaHeight, 2.5, 2.5, "FD");
  setFont("bold", 12);
  pdf.setTextColor(15, 23, 42);
  pdf.text(titleLines, margin + 5, y + 7, { lineHeightFactor: 1.15 });
  let metaY = y + 7 + titleLines.length * 5.2;
  setFont("normal", 8.8);
  pdf.setTextColor(71, 85, 105);
  if (detailLines.length)
    pdf.text(detailLines, margin + 5, metaY, { lineHeightFactor: 1.15 });
  y += metaHeight + 5;

  if (scoreSummary && mode === "answers") {
    ensureSpace(17);
    pdf.setFillColor(239, 246, 255);
    pdf.setDrawColor(191, 219, 254);
    pdf.roundedRect(margin, y, contentWidth, 15, 2, 2, "FD");
    setFont("bold", 9.5);
    pdf.setTextColor(30, 58, 138);
    pdf.text(
      `${clean(labels.score, "Score")}: ${scoreSummary.score}/${scoreSummary.maxScore}`,
      margin + 4,
      y + 6,
    );
    pdf.text(
      `${clean(labels.correct, "Correct")}: ${scoreSummary.correctAnswers}/${questions.length}`,
      margin + 68,
      y + 6,
    );
    pdf.text(
      `${clean(labels.percentage, "Percentage")}: ${scoreSummary.percentage}%`,
      pageWidth - margin - 4,
      y + 6,
      { align: "right" },
    );
    y += 19;
  }

  questions.forEach((item, index) => {
    const question = getLocalizedText(item.question, languageCode);
    const options = (item.options || []).map((option) =>
      getLocalizedText(option, languageCode)
        .replace(/^[A-Da-d][.)\s-]+\s*/, "")
        .trim(),
    );
    const qLines = wrap(question, contentWidth - 23, "bold", 10.2);
    const qHeight = Math.max(9, qLines.length * 4.7 + 5);
    ensureSpace(qHeight + 4);
    pdf.setFillColor(239, 246, 255);
    pdf.setDrawColor(191, 219, 254);
    pdf.roundedRect(margin, y, 13, 7, 2, 2, "FD");
    setFont("bold", 9);
    pdf.setTextColor(30, 58, 138);
    pdf.text(`Q${index + 1}`, margin + 6.5, y + 4.8, { align: "center" });
    y += 1;
    drawTextBlock(question, {
      x: margin + 17,
      width: contentWidth - 17,
      fontSize: 10.2,
      style: "bold",
      color: [15, 23, 42],
      padding: 1,
      gapAfter: 3,
      lineHeight: 4.7,
    });

    options.forEach((option, optionIndex) => {
      const optionText = `${String.fromCharCode(65 + optionIndex)}. ${option}`;
      drawTextBlock(optionText, {
        x: margin + 7,
        width: contentWidth - 7,
        fontSize: 9.3,
        color: [30, 41, 59],
        fill: [255, 255, 255],
        border: [226, 232, 240],
        padding: 3,
        gapAfter: 1.8,
        lineHeight: 4.3,
      });
    });

    if (mode === "answers") {
      const answer =
        getLocalizedText(item.userAnswer, languageCode) ||
        labels.notAnswered ||
        "Not Answered";
      const correct = getLocalizedText(item.correctAnswer, languageCode);
      const explanation = getLocalizedText(item.explanation, languageCode);
      if (typeof item.isCorrect === "boolean") {
        const resultLabel = item.isCorrect
          ? clean(labels.correct, "Correct")
          : clean(labels.incorrect, "Incorrect");
        drawTextBlock(`Result: ${resultLabel}`, {
          x: margin + 7,
          width: contentWidth - 7,
          fontSize: 9,
          style: "bold",
          color: item.isCorrect ? [22, 101, 52] : [153, 27, 27],
          fill: item.isCorrect ? [240, 253, 244] : [254, 242, 242],
          border: item.isCorrect ? [187, 247, 208] : [254, 202, 202],
          padding: 3,
          lineHeight: 4.2,
        });
      }
      drawTextBlock(`${clean(labels.yourAnswer, "Your Answer")}: ${answer}`, {
        x: margin + 7,
        width: contentWidth - 7,
        fontSize: 9,
        style: "normal",
        color: [30, 64, 175],
        fill: [239, 246, 255],
        border: [191, 219, 254],
        padding: 3,
        lineHeight: 4.2,
      });
      if (correct)
        drawTextBlock(
          `${clean(labels.correctAnswer, "Correct Answer")}: ${correct}`,
          {
            x: margin + 7,
            width: contentWidth - 7,
            fontSize: 9,
            style: "bold",
            color: [22, 101, 52],
            fill: [240, 253, 244],
            border: [187, 247, 208],
            padding: 3,
            lineHeight: 4.2,
          },
        );
      if (explanation)
        drawTextBlock(
          `${clean(labels.explanation, "Explanation")}: ${explanation}`,
          {
            x: margin + 7,
            width: contentWidth - 7,
            fontSize: 9,
            style: "normal",
            color: [120, 53, 15],
            fill: [254, 252, 232],
            border: [253, 230, 138],
            padding: 3,
            lineHeight: 4.2,
          },
        );
    }
    y += 3;
  });

  const totalPages = pdf.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    pdf.setPage(page);
    drawFooter(page, totalPages);
  }
  pdf.save(fileName);
}
