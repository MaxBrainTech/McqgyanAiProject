import crypto from "crypto";
import { createRequire } from "module";
import type * as XLSXTypes from "xlsx";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx") as typeof XLSXTypes;

export type DifficultyLevel = "Easy" | "Medium" | "Hard";
export type CorrectOptionLetter = "A" | "B" | "C" | "D";

export interface ParsedQuestionRow {
  rowNumber: number;
  subject: string;
  subjectKey: string;
  chapterNo: string;
  chapterNoKey: string;
  chapterName: string;
  parentTopicName: string | null;
  parentTopicKey: string;
  topicName: string;
  topicKey: string;
  difficulty: DifficultyLevel;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: CorrectOptionLetter;
  correctAnswer: string;
  explanation: string | null;
  questionHash: string;
}

export interface ParseRowError {
  rowNumber: number;
  reason: string;
}

export interface QuestionBankParseResult {
  sheetName: string;
  totalRows: number;
  validRows: ParsedQuestionRow[];
  inFileDuplicateCount: number;
  errorCount: number;
  errors: ParseRowError[];
  breakdown: {
    subjects: string[];
    chapterCount: number;
    topicCount: number;
    byDifficulty: Record<DifficultyLevel, number>;
  };
}

export function normalizeDisplayText(value: unknown): string {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function normalizeLookupKey(value: unknown): string {
  return normalizeDisplayText(value).replace(/\s+/g, " ").toLowerCase();
}

export function normalizeChapterNo(value: unknown): {
  chapterNo: string;
  chapterNoKey: string;
} {
  const cleaned = normalizeDisplayText(value).replace(/\s+/g, " ");
  return {
    chapterNo: cleaned,
    chapterNoKey: cleaned.toUpperCase(),
  };
}

export function normalizeDifficulty(value: unknown): DifficultyLevel | null {
  const key = normalizeLookupKey(value);
  if (key === "easy") return "Easy";
  if (key === "medium" || key === "moderate") return "Medium";
  if (key === "hard" || key === "difficult") return "Hard";
  return null;
}

export function computeQuestionHash(input: {
  classLevel: number;
  subjectKey: string;
  chapterNoKey: string;
  parentTopicKey: string;
  topicKey: string;
  difficulty: DifficultyLevel;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
}): string {
  const canonical = [
    String(input.classLevel),
    input.subjectKey,
    input.chapterNoKey,
    input.parentTopicKey,
    input.topicKey,
    input.difficulty.toLowerCase(),
    normalizeLookupKey(input.questionText),
    normalizeLookupKey(input.optionA),
    normalizeLookupKey(input.optionB),
    normalizeLookupKey(input.optionC),
    normalizeLookupKey(input.optionD),
  ].join("\x1f");

  return crypto.createHash("sha256").update(canonical, "utf8").digest("hex");
}

function normalizeHeaderName(header: unknown): string {
  return String(header ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_/\\-]+/g, " ")
    .replace(/\s+/g, " ");
}

type CanonicalField =
  | "subject"
  | "chapterNo"
  | "chapterName"
  | "topicCombined"
  | "topic"
  | "subtopic"
  | "difficulty"
  | "questionText"
  | "optionA"
  | "optionB"
  | "optionC"
  | "optionD"
  | "correctOption"
  | "correctAnswer"
  | "explanation"
  | "ignored";

const HEADER_ALIAS_MAP: Record<string, CanonicalField> = {
  // Explicitly ignored Excel columns requested by user
  "q id": "ignored",
  qid: "ignored",
  "question id": "ignored",
  textbook: "ignored",
  "book name": "ignored",
  "key check": "ignored",
  keycheck: "ignored",

  // Kept & stored hierarchy + MCQ fields
  subject: "subject",
  "subject name": "subject",
  "chapter no": "chapterNo",
  "chapter number": "chapterNo",
  "ch no": "chapterNo",
  "chap no": "chapterNo",
  chapter: "chapterName",
  "chapter name": "chapterName",
  "topic sub topic": "topicCombined",
  "topic subtopic": "topicCombined",
  topic: "topic",
  "topic name": "topic",
  "sub topic": "subtopic",
  subtopic: "subtopic",
  "sub topic name": "subtopic",
  difficulty: "difficulty",
  "difficulty level": "difficulty",
  level: "difficulty",
  question: "questionText",
  "question text": "questionText",
  "option a": "optionA",
  a: "optionA",
  "option b": "optionB",
  b: "optionB",
  "option c": "optionC",
  c: "optionC",
  "option d": "optionD",
  d: "optionD",
  "correct option": "correctOption",
  "answer option": "correctOption",
  "ans option": "correctOption",
  "correct answer": "correctAnswer",
  answer: "correctAnswer",
  explanation: "explanation",
  solution: "explanation",
};

function mapHeaderColumns(headers: unknown[]): Map<number, CanonicalField> {
  const columnMap = new Map<number, CanonicalField>();
  headers.forEach((rawHeader, idx) => {
    const normalized = normalizeHeaderName(rawHeader);
    const mapped = HEADER_ALIAS_MAP[normalized];
    if (mapped && mapped !== "ignored") {
      columnMap.set(idx, mapped);
    }
  });
  return columnMap;
}

function selectQuestionSheet(workbook: XLSXTypes.WorkBook): {
  sheetName: string;
  rows: unknown[][];
  headerRowIndex: number;
  columnMap: Map<number, CanonicalField>;
} {
  const preferredOrder = [...workbook.SheetNames].sort((a, b) => {
    const aIsQb = a.trim().toLowerCase() === "question bank" ? 0 : 1;
    const bIsQb = b.trim().toLowerCase() === "question bank" ? 0 : 1;
    return aIsQb - bIsQb;
  });

  for (const sheetName of preferredOrder) {
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      defval: "",
      blankrows: false,
    });

    const scanLimit = Math.min(rows.length, 10);
    for (let r = 0; r < scanLimit; r++) {
      const colMap = mapHeaderColumns(rows[r] ?? []);
      const fields = new Set(colMap.values());
      if (
        fields.has("questionText") &&
        fields.has("optionA") &&
        fields.has("optionB") &&
        fields.has("subject")
      ) {
        return { sheetName, rows, headerRowIndex: r, columnMap: colMap };
      }
    }
  }

  throw new Error(
    "Could not find a worksheet with required Question Bank headers (Subject, Chapter No, Chapter, Topic / Sub-topic, Difficulty, Question, Option A-D, Correct Option / Correct Answer).",
  );
}

function resolveCorrectAnswer(
  rawCorrectOption: unknown,
  rawCorrectAnswer: unknown,
  options: Record<CorrectOptionLetter, string>,
): { correctOption: CorrectOptionLetter; correctAnswer: string } | { error: string } {
  const optText = normalizeDisplayText(rawCorrectOption).toUpperCase();
  const ansText = normalizeDisplayText(rawCorrectAnswer);

  let letter: CorrectOptionLetter | null = null;
  if (optText) {
    const cleaned = optText.replace(/^OPTION\s+/i, "").replace(/[().]/g, "").trim();
    if (cleaned === "A" || cleaned === "B" || cleaned === "C" || cleaned === "D") {
      letter = cleaned;
    } else {
      return { error: `Invalid Correct Option "${optText}" (expected A, B, C, or D)` };
    }
  }

  if (!letter && ansText) {
    const ansKey = normalizeLookupKey(ansText);
    const matchedEntry = (Object.entries(options) as Array<[CorrectOptionLetter, string]>).find(
      ([, text]) => normalizeLookupKey(text) === ansKey,
    );
    if (matchedEntry) {
      letter = matchedEntry[0];
    }
  }

  if (!letter) {
    return { error: "Missing or unrecognized Correct Option" };
  }

  const chosenOptionText = options[letter];
  if (!chosenOptionText) {
    return { error: `Option ${letter} is empty` };
  }

  if (ansText && normalizeLookupKey(ansText) !== normalizeLookupKey(chosenOptionText)) {
    return {
      error: `Correct Answer mismatch with Option ${letter}`,
    };
  }

  return {
    correctOption: letter,
    correctAnswer: ansText || chosenOptionText,
  };
}

export function parseQuestionBankWorkbook(
  buffer: Buffer,
  classLevel: number,
  options?: { maxErrorSamples?: number },
): QuestionBankParseResult {
  const maxErrors = options?.maxErrorSamples ?? 100;
  const workbook = XLSX.read(buffer, { type: "buffer", dense: false });
  const { sheetName, rows, headerRowIndex, columnMap } = selectQuestionSheet(workbook);

  const validRows: ParsedQuestionRow[] = [];
  const errors: ParseRowError[] = [];
  const seenHashes = new Set<string>();

  const subjectsSet = new Set<string>();
  const chaptersSet = new Set<string>();
  const topicsSet = new Set<string>();
  const byDifficulty: Record<DifficultyLevel, number> = {
    Easy: 0,
    Medium: 0,
    Hard: 0,
  };

  let totalRows = 0;
  let inFileDuplicateCount = 0;
  let errorCount = 0;

  const pushError = (rowNumber: number, reason: string) => {
    errorCount++;
    if (errors.length < maxErrors) {
      errors.push({ rowNumber, reason });
    }
  };

  for (let i = headerRowIndex + 1; i < rows.length; i++) {
    const rawRow = rows[i] ?? [];
    const excelRowNumber = i + 1;

    const record: Partial<Record<CanonicalField, unknown>> = {};
    let hasAnyValue = false;
    columnMap.forEach((field, colIdx) => {
      const val = rawRow[colIdx];
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        hasAnyValue = true;
      }
      record[field] = val;
    });

    if (!hasAnyValue) {
      continue;
    }

    totalRows++;

    const subject = normalizeDisplayText(record.subject);
    const subjectKey = normalizeLookupKey(subject);
    const { chapterNo, chapterNoKey } = normalizeChapterNo(record.chapterNo);
    const chapterName = normalizeDisplayText(record.chapterName);

    const separateTopic = normalizeDisplayText(record.topic);
    const separateSubtopic = normalizeDisplayText(record.subtopic);
    const combinedTopic = normalizeDisplayText(record.topicCombined);

    let parentTopicName: string | null = null;
    let parentTopicKey = "";
    let topicName = "";

    if (separateTopic && separateSubtopic) {
      parentTopicName = separateTopic;
      parentTopicKey = normalizeLookupKey(separateTopic);
      topicName = separateSubtopic;
    } else {
      topicName = combinedTopic || separateTopic || separateSubtopic;
    }
    const topicKey = normalizeLookupKey(topicName);

    const difficulty = normalizeDifficulty(record.difficulty);
    const questionText = normalizeDisplayText(record.questionText);
    const optionA = normalizeDisplayText(record.optionA);
    const optionB = normalizeDisplayText(record.optionB);
    const optionC = normalizeDisplayText(record.optionC);
    const optionD = normalizeDisplayText(record.optionD);
    const explanationRaw = normalizeDisplayText(record.explanation);
    const explanation = explanationRaw ? explanationRaw : null;

    if (!subject) {
      pushError(excelRowNumber, "Missing Subject");
      continue;
    }
    if (!chapterNo) {
      pushError(excelRowNumber, "Missing Chapter No");
      continue;
    }
    if (!chapterName) {
      pushError(excelRowNumber, "Missing Chapter Name");
      continue;
    }
    if (!topicName) {
      pushError(excelRowNumber, "Missing Topic / Sub-topic");
      continue;
    }
    if (!difficulty) {
      pushError(
        excelRowNumber,
        `Invalid Difficulty "${normalizeDisplayText(record.difficulty)}" (expected Easy, Medium, or Hard)`,
      );
      continue;
    }
    if (!questionText) {
      pushError(excelRowNumber, "Missing Question text");
      continue;
    }
    if (!optionA || !optionB || !optionC || !optionD) {
      pushError(excelRowNumber, "All 4 options (Option A, B, C, D) are required");
      continue;
    }

    const answerResult = resolveCorrectAnswer(record.correctOption, record.correctAnswer, {
      A: optionA,
      B: optionB,
      C: optionC,
      D: optionD,
    });
    if ("error" in answerResult) {
      pushError(excelRowNumber, answerResult.error);
      continue;
    }

    const questionHash = computeQuestionHash({
      classLevel,
      subjectKey,
      chapterNoKey,
      parentTopicKey,
      topicKey,
      difficulty,
      questionText,
      optionA,
      optionB,
      optionC,
      optionD,
    });

    if (seenHashes.has(questionHash)) {
      inFileDuplicateCount++;
      continue;
    }
    seenHashes.add(questionHash);

    subjectsSet.add(subject);
    chaptersSet.add(`${subjectKey}::${chapterNoKey}`);
    topicsSet.add(`${subjectKey}::${chapterNoKey}::${parentTopicKey}::${topicKey}`);
    byDifficulty[difficulty]++;

    validRows.push({
      rowNumber: excelRowNumber,
      subject,
      subjectKey,
      chapterNo,
      chapterNoKey,
      chapterName,
      parentTopicName,
      parentTopicKey,
      topicName,
      topicKey,
      difficulty,
      questionText,
      optionA,
      optionB,
      optionC,
      optionD,
      correctOption: answerResult.correctOption,
      correctAnswer: answerResult.correctAnswer,
      explanation,
      questionHash,
    });
  }

  return {
    sheetName,
    totalRows,
    validRows,
    inFileDuplicateCount,
    errorCount,
    errors,
    breakdown: {
      subjects: Array.from(subjectsSet),
      chapterCount: chaptersSet.size,
      topicCount: topicsSet.size,
      byDifficulty,
    },
  };
}
