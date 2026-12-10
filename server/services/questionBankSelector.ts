import crypto from "crypto";
import pool, { ensureBaseTables } from "../db";
import type { CurriculumSelection } from "@shared/curriculum";
import {
  normalizeLookupKey,
  type CorrectOptionLetter,
  type DifficultyLevel,
} from "../lib/questionBankParser";
import { generateTestQuestionsBatch } from "../openai";

export type TestDifficultyOption = "easy" | "medium" | "hard" | "mixed";

export interface QuestionBankCandidate {
  id: string;
  topicId: string;
  chapterId: string;
  chapterNo: string;
  chapterName: string;
  topicName: string;
  difficulty: DifficultyLevel;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: CorrectOptionLetter;
  correctAnswer: string;
  explanation: string | null;
}

export interface FormattedTestQuestion {
  question: string;
  questionType: "mcq";
  options: string[];
  correctOption: CorrectOptionLetter;
  correctAnswer: string;
  explanation: string;
  difficulty: string;
  source: "question_bank" | "ai";
}

export interface QuestionBankAvailabilityResult {
  classLevel: number;
  subjectKey: string;
  hasSubjectInBank: boolean;
  availableCount: number;
  byDifficulty: Record<DifficultyLevel, number>;
}

export function resolveQuestionBankSubjectKey(subject: string): string {
  const raw = normalizeLookupKey(subject);
  if (!raw) return "";
  if (raw.includes("social science") || raw.includes("social studies")) return "social science";
  if (raw.includes("math")) return "mathematics";
  if (
    raw === "science" ||
    raw === "school_science" ||
    raw === "general" ||
    raw.includes("science (")
  ) {
    return "science";
  }
  if (raw === "english" || raw === "school_english" || raw.startsWith("english (")) {
    return "english";
  }
  if (
    raw === "hindi" ||
    raw === "school_hindi" ||
    raw.startsWith("hindi (") ||
    raw.includes("malhar")
  ) {
    return "hindi";
  }
  return raw;
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const OPTION_LETTERS: CorrectOptionLetter[] = ["A", "B", "C", "D"];

export function shuffleMcqOptions(candidate: QuestionBankCandidate): FormattedTestQuestion {
  const labeled = [
    { originalLetter: "A" as const, text: candidate.optionA },
    { originalLetter: "B" as const, text: candidate.optionB },
    { originalLetter: "C" as const, text: candidate.optionC },
    { originalLetter: "D" as const, text: candidate.optionD },
  ];

  const shuffled = shuffleArray(labeled);
  const newCorrectIdx = shuffled.findIndex(
    (entry) => entry.originalLetter === candidate.correctOption,
  );
  const safeIdx = newCorrectIdx >= 0 ? newCorrectIdx : 0;

  return {
    question: candidate.questionText,
    questionType: "mcq",
    options: shuffled.map((item) => item.text),
    correctOption: OPTION_LETTERS[safeIdx],
    correctAnswer: shuffled[safeIdx]?.text || candidate.correctAnswer,
    explanation: candidate.explanation || "",
    difficulty: candidate.difficulty.toLowerCase(),
    source: "question_bank",
  };
}

/**
 * Picks up to `count` candidates spread across topics (round-robin over shuffled topic buckets)
 * so one topic/chapter never dominates the test.
 */
function roundRobinTopicPick(
  candidates: QuestionBankCandidate[],
  count: number,
): QuestionBankCandidate[] {
  if (count <= 0 || candidates.length === 0) return [];

  const byTopic = new Map<string, QuestionBankCandidate[]>();
  for (const item of candidates) {
    const bucket = byTopic.get(item.topicId) ?? [];
    bucket.push(item);
    byTopic.set(item.topicId, bucket);
  }

  const topicQueues = shuffleArray(Array.from(byTopic.values())).map((bucket) =>
    shuffleArray(bucket),
  );

  const picked: QuestionBankCandidate[] = [];
  let exhausted = false;
  while (picked.length < count && !exhausted) {
    exhausted = true;
    for (const queue of topicQueues) {
      if (picked.length >= count) break;
      const next = queue.shift();
      if (next) {
        picked.push(next);
        exhausted = false;
      }
    }
  }

  return picked;
}

function allocateMixedCounts(
  total: number,
  availableByDiff: Record<DifficultyLevel, number>,
): Record<DifficultyLevel, number> {
  const weights: Record<DifficultyLevel, number> = {
    Easy: 0.3,
    Medium: 0.4,
    Hard: 0.3,
  };
  const levels: DifficultyLevel[] = ["Easy", "Medium", "Hard"];
  const picked: Record<DifficultyLevel, number> = { Easy: 0, Medium: 0, Hard: 0 };

  let remaining = total;
  for (const lvl of levels) {
    const desired = Math.floor(total * weights[lvl]);
    const take = Math.min(desired, availableByDiff[lvl], remaining);
    picked[lvl] = take;
    remaining -= take;
  }

  // Distribute leftover slots across difficulties that still have capacity
  while (remaining > 0) {
    let addedAny = false;
    for (const lvl of shuffleArray(levels)) {
      if (remaining <= 0) break;
      if (picked[lvl] < availableByDiff[lvl]) {
        picked[lvl]++;
        remaining--;
        addedAny = true;
      }
    }
    if (!addedAny) break;
  }

  return picked;
}

export function stratifiedSelectQuestions(
  candidates: QuestionBankCandidate[],
  targetCount: number,
  difficultyMode: TestDifficultyOption,
  seenNormalizedQuestions?: Set<string>,
): QuestionBankCandidate[] {
  if (targetCount <= 0 || candidates.length === 0) return [];

  const seenSet = seenNormalizedQuestions ?? new Set<string>();
  const fresh: QuestionBankCandidate[] = [];
  const seen: QuestionBankCandidate[] = [];

  for (const c of candidates) {
    if (seenSet.has(normalizeLookupKey(c.questionText))) {
      seen.push(c);
    } else {
      fresh.push(c);
    }
  }

  const pickFromPool = (
    poolItems: QuestionBankCandidate[],
    needed: number,
  ): QuestionBankCandidate[] => {
    if (needed <= 0 || poolItems.length === 0) return [];

    if (difficultyMode !== "mixed") {
      return roundRobinTopicPick(poolItems, needed);
    }

    const byDiff: Record<DifficultyLevel, QuestionBankCandidate[]> = {
      Easy: [],
      Medium: [],
      Hard: [],
    };
    for (const item of poolItems) {
      byDiff[item.difficulty].push(item);
    }

    const quotas = allocateMixedCounts(needed, {
      Easy: byDiff.Easy.length,
      Medium: byDiff.Medium.length,
      Hard: byDiff.Hard.length,
    });

    return [
      ...roundRobinTopicPick(byDiff.Easy, quotas.Easy),
      ...roundRobinTopicPick(byDiff.Medium, quotas.Medium),
      ...roundRobinTopicPick(byDiff.Hard, quotas.Hard),
    ];
  };

  const selectedFresh = pickFromPool(fresh, targetCount);
  if (selectedFresh.length >= targetCount || seen.length === 0) {
    return shuffleArray(selectedFresh);
  }

  const remaining = targetCount - selectedFresh.length;
  const selectedSeen = pickFromPool(seen, remaining);
  return shuffleArray([...selectedFresh, ...selectedSeen]);
}

function toDbDifficulty(difficultyMode: TestDifficultyOption): DifficultyLevel | null {
  if (difficultyMode === "easy") return "Easy";
  if (difficultyMode === "medium") return "Medium";
  if (difficultyMode === "hard") return "Hard";
  return null;
}

async function fetchCandidatesFromQuestionBank(params: {
  classLevel: number;
  subject: string;
  difficulty: TestDifficultyOption;
  curriculumSelection?: CurriculumSelection | null;
  customTopics?: string[];
}): Promise<{ subjectKey: string; hasSubjectInBank: boolean; candidates: QuestionBankCandidate[] }> {
  await ensureBaseTables();

  const subjectKey = resolveQuestionBankSubjectKey(params.subject);
  if (!subjectKey) {
    return { subjectKey: "", hasSubjectInBank: false, candidates: [] };
  }

  const subjectCheck = await pool.query<{ id: string }>(
    `SELECT s.id
     FROM "question_bank_subjects" s
     INNER JOIN "question_bank_classes" c ON c.id = s.class_id
     WHERE c.class_level = $1 AND s.subject_key = $2
     LIMIT 1`,
    [params.classLevel, subjectKey],
  );

  if (subjectCheck.rowCount === 0) {
    return { subjectKey, hasSubjectInBank: false, candidates: [] };
  }

  const subjectId = subjectCheck.rows[0].id;
  const targetDiff = toDbDifficulty(params.difficulty);
  const selectedChapters = params.curriculumSelection?.selectedChapters ?? [];

  const requestedTopics = new Set<string>();
  for (const ch of selectedChapters) {
    for (const t of ch.selectedTopics ?? []) {
      const norm = normalizeLookupKey(t);
      if (norm) requestedTopics.add(norm);
    }
  }
  for (const ct of params.customTopics ?? []) {
    const norm = normalizeLookupKey(ct);
    if (norm) requestedTopics.add(norm);
  }

  const queryRows = async (withTopicFilter: boolean, withChapterFilter: boolean) => {
    const qParams: any[] = [subjectId];
    let qDiffSql = "";
    if (targetDiff) {
      qParams.push(targetDiff);
      qDiffSql = `AND q.difficulty = $${qParams.length}`;
    }

    let qChapterSql = "";
    if (withChapterFilter && selectedChapters.length > 0) {
      const chNos = selectedChapters.map((c) => String(c.chapterNumber).trim().toUpperCase());
      const chTitles = selectedChapters.map((c) => normalizeLookupKey(c.chapterTitle));
      qParams.push(chNos, chTitles);
      const chNoIdx = qParams.length - 1;
      const chTitleIdx = qParams.length;
      qChapterSql = `AND (ch.chapter_no_key = ANY($${chNoIdx}::text[]) OR lower(trim(ch.chapter_name)) = ANY($${chTitleIdx}::text[]))`;
    }

    let topicSql = "";
    if (withTopicFilter && requestedTopics.size > 0) {
      qParams.push(Array.from(requestedTopics));
      const tIdx = qParams.length;
      topicSql = `AND (t.topic_key = ANY($${tIdx}::text[]) OR t.parent_topic_key = ANY($${tIdx}::text[]))`;
    }

    const res = await pool.query<{
      id: string;
      topic_id: string;
      chapter_id: string;
      chapter_no: string;
      chapter_name: string;
      topic_name: string;
      difficulty: DifficultyLevel;
      question_text: string;
      option_a: string;
      option_b: string;
      option_c: string;
      option_d: string;
      correct_option: CorrectOptionLetter;
      correct_answer: string;
      explanation: string | null;
    }>(
      `SELECT
         q.id,
         q.topic_id,
         q.chapter_id,
         ch.chapter_no,
         ch.chapter_name,
         t.name AS topic_name,
         q.difficulty,
         q.question_text,
         q.option_a,
         q.option_b,
         q.option_c,
         q.option_d,
         q.correct_option,
         q.correct_answer,
         q.explanation
       FROM "question_bank_questions" q
       INNER JOIN "question_bank_chapters" ch ON ch.id = q.chapter_id
       INNER JOIN "question_bank_topics" t ON t.id = q.topic_id
       WHERE q.subject_id = $1
         AND q.is_active = true
         ${qDiffSql}
         ${qChapterSql}
         ${topicSql}`,
      qParams,
    );

    return res.rows.map((r) => ({
      id: r.id,
      topicId: r.topic_id,
      chapterId: r.chapter_id,
      chapterNo: r.chapter_no,
      chapterName: r.chapter_name,
      topicName: r.topic_name,
      difficulty: r.difficulty,
      questionText: r.question_text,
      optionA: r.option_a,
      optionB: r.option_b,
      optionC: r.option_c,
      optionD: r.option_d,
      correctOption: r.correct_option,
      correctAnswer: r.correct_answer,
      explanation: r.explanation,
    }));
  };

  let candidates = await queryRows(true, true);

  // If topic labels differ slightly from syllabus JSON, broaden to matched chapters
  if (candidates.length === 0 && requestedTopics.size > 0 && selectedChapters.length > 0) {
    candidates = await queryRows(false, true);
  }

  // If chapter numbers/names differ (e.g. English/Hindi letter chapter codes), match requested topics across the subject
  if (candidates.length === 0 && requestedTopics.size > 0 && selectedChapters.length > 0) {
    candidates = await queryRows(true, false);
  }

  return { subjectKey, hasSubjectInBank: true, candidates };
}

async function getRecentlySeenQuestions(studentId?: string | null): Promise<Set<string>> {
  const seen = new Set<string>();
  if (!studentId || studentId === "student-anonymous") return seen;

  try {
    const res = await pool.query<{ question: string }>(
      `SELECT gtq.question
       FROM "generated_test_questions" gtq
       INNER JOIN "generated_tests" gt ON gt.id = gtq.generated_test_id
       WHERE gt.student_id = $1
       ORDER BY gtq.created_at DESC
       LIMIT 300`,
      [studentId],
    );
    for (const r of res.rows) {
      const key = normalizeLookupKey(r.question);
      if (key) seen.add(key);
    }
  } catch {
    // Non-fatal; proceed without history exclusion
  }
  return seen;
}

export async function getQuestionBankAvailability(params: {
  classLevel: number;
  subject: string;
  curriculumSelection?: CurriculumSelection | null;
  customTopics?: string[];
}): Promise<QuestionBankAvailabilityResult> {
  const { subjectKey, hasSubjectInBank, candidates } = await fetchCandidatesFromQuestionBank({
    classLevel: params.classLevel,
    subject: params.subject,
    difficulty: "mixed",
    curriculumSelection: params.curriculumSelection,
    customTopics: params.customTopics,
  });

  const byDifficulty: Record<DifficultyLevel, number> = {
    Easy: 0,
    Medium: 0,
    Hard: 0,
  };
  for (const c of candidates) {
    byDifficulty[c.difficulty]++;
  }

  return {
    classLevel: params.classLevel,
    subjectKey,
    hasSubjectInBank,
    availableCount: candidates.length,
    byDifficulty,
  };
}

export async function selectQuestionsWithAiFallback(params: {
  subject: string;
  scienceCategory?: string;
  language: string;
  classLevel: number;
  difficulty: TestDifficultyOption;
  chapterTitle?: string;
  testLength: number;
  gptModel: string;
  curriculumSelection?: CurriculumSelection | null;
  supplementarySyllabusNotes?: string | null;
  studentId?: string | null;
}): Promise<{
  questions: FormattedTestQuestion[];
  source: "question_bank" | "hybrid_qb_ai" | "ai_fallback";
  fromQuestionBank: number;
  fromAiFallback: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  generationTimeMs: number;
  modelUsed: string;
}> {
  const startMs = Date.now();
  const customTopics = params.supplementarySyllabusNotes
    ? params.supplementarySyllabusNotes
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const [lookup, seenSet] = await Promise.all([
    fetchCandidatesFromQuestionBank({
      classLevel: params.classLevel,
      subject: params.subject,
      difficulty: params.difficulty,
      curriculumSelection: params.curriculumSelection,
      customTopics,
    }),
    getRecentlySeenQuestions(params.studentId),
  ]);

  const selectedCandidates = stratifiedSelectQuestions(
    lookup.candidates,
    params.testLength,
    params.difficulty,
    seenSet,
  );

  const qbFormatted = selectedCandidates.map(shuffleMcqOptions);

  if (qbFormatted.length >= params.testLength) {
    return {
      questions: qbFormatted.slice(0, params.testLength),
      source: "question_bank",
      fromQuestionBank: params.testLength,
      fromAiFallback: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      generationTimeMs: Date.now() - startMs,
      modelUsed: "question-bank-randomizer",
    };
  }

  // Automatic AI fallback for missing/remaining questions
  const remaining = params.testLength - qbFormatted.length;
  const aiBatch = await generateTestQuestionsBatch({
    scienceCategory: params.scienceCategory,
    subject: params.subject,
    language: params.language,
    classLevel: params.classLevel,
    difficulty: params.difficulty,
    chapterTitle: params.chapterTitle,
    testLength: remaining,
    gptModel: params.gptModel,
    curriculumSelection: params.curriculumSelection,
    supplementarySyllabusNotes: params.supplementarySyllabusNotes,
    avoidDuplicateQuestions: qbFormatted.map((q) => q.question),
    logSource: "student-batch",
  });

  const aiRawQuestions = Array.isArray(aiBatch) ? aiBatch : aiBatch?.questions || [];
  const aiFormatted: FormattedTestQuestion[] = aiRawQuestions.map((q: any) => ({
    ...q,
    questionType: "mcq",
    source: "ai" as const,
  }));

  const combined = shuffleArray([...qbFormatted, ...aiFormatted]);
  const promptTokens = aiBatch?.promptTokens || 0;
  const completionTokens = aiBatch?.completionTokens || 0;
  const totalTokens = aiBatch?.totalTokens || promptTokens + completionTokens;

  return {
    questions: combined,
    source: qbFormatted.length > 0 ? "hybrid_qb_ai" : "ai_fallback",
    fromQuestionBank: qbFormatted.length,
    fromAiFallback: aiFormatted.length,
    promptTokens,
    completionTokens,
    totalTokens,
    generationTimeMs: Date.now() - startMs,
    modelUsed:
      qbFormatted.length > 0
        ? `question-bank+${aiBatch?.modelUsed || params.gptModel}`
        : aiBatch?.modelUsed || params.gptModel,
  };
}
