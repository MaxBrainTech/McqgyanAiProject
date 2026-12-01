import syllabusCatalog from "./cbse-syllabus-2026-27.json";

export { syllabusCatalog };

export type SyllabusClass = (typeof syllabusCatalog.classes)[number];
export type SyllabusSubject = SyllabusClass["subjects"][number];
export type SyllabusChapter = SyllabusSubject["chapters"][number];

export interface CurriculumSelectedChapter {
  chapterNumber: number;
  chapterTitle: string;
  chapterTopics: string[];
  selectedTopics: string[];
}

export interface CurriculumSelection {
  board: string;
  classLevel: number;
  subject: string;
  selectedChapters: CurriculumSelectedChapter[];
}

export function getSubjectTextbook(subject: SyllabusSubject): string {
  if ("textbook" in subject && typeof subject.textbook === "string") {
    return subject.textbook;
  }

  if ("textbooks" in subject && Array.isArray(subject.textbooks)) {
    return subject.textbooks.join(", ");
  }

  return subject.subject;
}

export function getChapterTopics(chapter: SyllabusChapter): string[] {
  if ("subtopics" in chapter && Array.isArray(chapter.subtopics) && chapter.subtopics.length) {
    return chapter.subtopics;
  }

  const readings: string[] = [];
  if ("prose" in chapter && typeof chapter.prose === "string") {
    readings.push(chapter.prose);
  }
  if ("poem" in chapter && typeof chapter.poem === "string") {
    readings.push(chapter.poem);
  }

  return readings.length ? readings : [chapter.title];
}

export function findCurriculumClass(classLevel: number): SyllabusClass | undefined {
  return syllabusCatalog.classes.find((c) => c.class === Number(classLevel));
}

export function findCurriculumSubject(
  classLevel: number,
  subjectKey?: string | null,
): SyllabusSubject | undefined {
  const cls = findCurriculumClass(classLevel);
  if (!cls || !subjectKey) return undefined;

  const normalized = subjectKey.toString().trim().toLowerCase();

  return cls.subjects.find((sub) => {
    const subLower = sub.subject.toLowerCase();
    if (subLower === normalized) return true;
    if (
      (normalized === "maths" || normalized === "mathematics" || normalized === "school_mathematics") &&
      subLower.includes("mathematics")
    ) {
      return true;
    }
    if (
      (normalized === "science" ||
        normalized === "general" ||
        normalized === "physics" ||
        normalized === "chemistry" ||
        normalized === "biology" ||
        normalized === "school_science") &&
      subLower === "science"
    ) {
      return true;
    }
    if (
      (normalized === "social_science" ||
        normalized === "social science" ||
        normalized === "social_studies" ||
        normalized === "social studies" ||
        normalized === "school_social_science") &&
      subLower.includes("social science")
    ) {
      return true;
    }
    if (
      (normalized === "english" || normalized === "school_english") &&
      subLower.startsWith("english")
    ) {
      return true;
    }
    if (
      (normalized === "hindi" || normalized === "school_hindi") &&
      subLower.startsWith("hindi")
    ) {
      return true;
    }
    return false;
  });
}

export function validateCurriculumSelection(
  selection: unknown,
): { valid: true; data: CurriculumSelection } | { valid: false; error: string } {
  if (!selection || typeof selection !== "object") {
    return { valid: false, error: "Invalid curriculumSelection payload." };
  }

  const sel = selection as Partial<CurriculumSelection>;
  const board = typeof sel.board === "string" ? sel.board.trim() : "CBSE";
  const classLevel = Number(sel.classLevel);
  const subject = typeof sel.subject === "string" ? sel.subject.trim() : "";
  const selectedChapters = Array.isArray(sel.selectedChapters) ? sel.selectedChapters : [];

  if (!Number.isInteger(classLevel) || classLevel < 6 || classLevel > 10) {
    return { valid: false, error: "curriculumSelection classLevel must be between 6 and 10." };
  }
  if (!subject) {
    return { valid: false, error: "curriculumSelection subject is required." };
  }
  if (selectedChapters.length === 0) {
    return { valid: false, error: "At least one chapter must be selected." };
  }

  const chapterNumbers = selectedChapters.map((c) => Number(c?.chapterNumber));
  if (
    chapterNumbers.some((n) => !Number.isInteger(n) || n <= 0) ||
    new Set(chapterNumbers).size !== chapterNumbers.length
  ) {
    return { valid: false, error: "Duplicate or invalid chapter numbers in curriculumSelection." };
  }

  const normalizedChapters: CurriculumSelectedChapter[] = [];
  for (const ch of selectedChapters) {
    const chapterTopics = Array.isArray(ch.chapterTopics)
      ? ch.chapterTopics.map((t) => String(t).trim()).filter(Boolean)
      : [];
    const selectedTopics = Array.isArray(ch.selectedTopics)
      ? ch.selectedTopics.map((t) => String(t).trim()).filter(Boolean)
      : [];

    if (selectedTopics.length === 0) {
      return { valid: false, error: "Each selected chapter must have at least one selected topic." };
    }
    if (new Set(selectedTopics).size !== selectedTopics.length) {
      return { valid: false, error: "Duplicate topics found in selectedTopics." };
    }
    if (
      chapterTopics.length > 0 &&
      !selectedTopics.every((topic) => chapterTopics.includes(topic))
    ) {
      return { valid: false, error: "selectedTopics must be a subset of chapterTopics." };
    }

    normalizedChapters.push({
      chapterNumber: Number(ch.chapterNumber),
      chapterTitle: String(ch.chapterTitle || `Chapter ${ch.chapterNumber}`),
      chapterTopics: chapterTopics.length > 0 ? chapterTopics : selectedTopics,
      selectedTopics,
    });
  }

  return {
    valid: true,
    data: {
      board: board || "CBSE",
      classLevel,
      subject,
      selectedChapters: normalizedChapters,
    },
  };
}
