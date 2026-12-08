import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, serial, json, boolean, doublePrecision, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { index } from "drizzle-orm/pg-core";

export const tests = pgTable("tests", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  title: text("title").notNull(),
  mcqs: json("mcqs").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});


export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Test session schema for tracking current tests
export const testSessions = pgTable("test_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  mode: text("mode").notNull().default("language"), // 'language' or 'science'
  language: text("language"), // Selected test language for output/evaluation
  subjectLanguage: text("subject_language"), // Language subject for language mode
  scienceCategory: text("science_category"), // For science mode: physics, chemistry, biology, general
  classLevel: integer("class_level").notNull(),
  difficulty: text("difficulty").notNull(),
  testType: text("test_type").notNull().default("mixed"),
  chapter: integer("chapter").notNull(),
  testLength: integer("test_length").notNull().default(10),
  currentQuestion: integer("current_question").notNull().default(0),
  totalScore: integer("total_score").notNull().default(0),
  correctAnswers: integer("correct_answers").notNull().default(0),
  conversationHistory: text("conversation_history").notNull().default("[]"),
  createdAt: timestamp("created_at").notNull().default(sql`timezone('Asia/Kolkata', now())`),

   mcqTestId: integer("mcq_test_id"),
   promptTokens: integer("prompt_tokens").default(0),
   completionTokens: integer("completion_tokens").default(0),
   totalTokens: integer("total_tokens").default(0),
   generationTimeMs: integer("generation_time_ms").default(0),
   modelUsed: text("model_used"),
});

export const insertTestSessionSchema = createInsertSchema(testSessions).omit({
  id: true,
  createdAt: true,
});

export type InsertTestSession = z.infer<typeof insertTestSessionSchema>;
export type TestSession = typeof testSessions.$inferSelect;

// Teachers table for custom MCQ creation
export const teachers = pgTable("teachers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull().unique(),
  school: text("school"),

  createdAt: timestamp("created_at").notNull().defaultNow(),

  isVerified: text("is_verified").default("false").notNull(),
  isApproved: text("is_approved").default("false").notNull(),
  verifiedAt: timestamp("verified_at"),
  verificationToken: text("verification_token"),
});

export const insertTeacherSchema = createInsertSchema(teachers).omit({
  id: true,
  createdAt: true,
});

export type InsertTeacher = z.infer<typeof insertTeacherSchema>;
export type Teacher = typeof teachers.$inferSelect;

export const studentProfiles = pgTable("student_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().unique(),
  fullName: text("full_name"),
  displayName: text("display_name"),
  emailAddress: text("email_address"),
  classLevel: integer("class_level"),
  school: text("school"),
  medium: text("medium"),
  board: text("board"),
  country: text("country"),
  state: text("state"),
  city: text("city"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertStudentProfileSchema = createInsertSchema(studentProfiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertStudentProfile = z.infer<typeof insertStudentProfileSchema>;
export type StudentProfile = typeof studentProfiles.$inferSelect;

// Custom tests created by teachers
export const customTests = pgTable("custom_tests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teacherId: varchar("teacher_id").notNull().references(() => teachers.id),
  title: text("title").notNull(),
  subject: text("subject").notNull(), // Physics, Chemistry, Biology, Hindi, etc.
  classLevel: integer("class_level").notNull(),
  difficulty: text("difficulty").notNull(), // easy, medium, hard
  durationMinutes: integer("duration_minutes").notNull().default(30),
  syllabus: text("syllabus").notNull(), // CBSE topic/chapter
  numQuestions: integer("num_questions").notNull(),
  language: text("language").default("english"),
  testType: text("test_type").notNull().default("mcq"), // mcq, open-ended, mixed
  gptModel: text("gpt_model").notNull().default("gpt-4o-mini"), // GPT model selection
  shareCode: text("share_code").notNull().unique(), // For students to access
  instructions: text("instructions"),
  status: text("status").notNull().default("draft"), // draft, published
  createdAt: timestamp("created_at").notNull().default(sql`timezone('Asia/Kolkata', now())`),
});

export const insertCustomTestSchema = createInsertSchema(customTests).omit({
  id: true,
  createdAt: true,
  shareCode: true,
});

export type InsertCustomTest = z.infer<typeof insertCustomTestSchema>;
export type CustomTest = typeof customTests.$inferSelect;

export const customTestSubmissions = pgTable("custom_test_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  testId: varchar("test_id").notNull().references(() => customTests.id),
  studentName: text("student_name").notNull(),
  studentId: text("student_id"),
  score: integer("score").notNull().default(0),
  totalQuestions: integer("total_questions").default(0),
  timeTakenSeconds: integer("time_taken_seconds").notNull().default(0),
  submissionType: text("submission_type"),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time"),
  answers: text("answers").notNull().default("{}"),
  createdAt: timestamp("created_at").notNull().default(sql`timezone('Asia/Kolkata', now())`),
});

export const insertCustomTestSubmissionSchema = createInsertSchema(customTestSubmissions).omit({
  id: true,
  createdAt: true,
});

export type InsertCustomTestSubmission = z.infer<typeof insertCustomTestSubmissionSchema>;
export type CustomTestSubmission = typeof customTestSubmissions.$inferSelect;

// Custom questions generated for each test
export const customQuestions = pgTable("custom_questions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  testId: varchar("test_id").notNull().references(() => customTests.id),
  questionNumber: integer("question_number").notNull(),
  question: text("question").notNull(),
  questionType: text("question_type").notNull(), // mcq, open-ended
  options: text("options"), // JSON array for MCQ options
  correctOption: text("correct_option"), // A, B, C, or D for MCQ
  correctAnswer: text("correct_answer").notNull(),
  explanation: text("explanation").notNull(),
  createdAt: timestamp("created_at").notNull().default(sql`timezone('Asia/Kolkata', now())`),
});

export const insertCustomQuestionSchema = createInsertSchema(customQuestions).omit({
  id: true,
  createdAt: true,
});

export type InsertCustomQuestion = z.infer<typeof insertCustomQuestionSchema>;
export type CustomQuestion = typeof customQuestions.$inferSelect;

// Answer sheet evaluations - for students/teachers/parents to upload answer sheets
export const answerSheetEvaluations = pgTable("answer_sheet_evaluations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  studentName: text("student_name"),
  classLevel: integer("class_level"),
  subject: text("subject"),
  totalImages: integer("total_images").notNull(),
  evaluationSummary: text("evaluation_summary").notNull(), // JSON with overall feedback
  gptModel: text("gpt_model").notNull().default("gpt-4o"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAnswerSheetEvaluationSchema = createInsertSchema(answerSheetEvaluations).omit({
  id: true,
  createdAt: true,
});

export const studentScoreHistory = pgTable("student_score_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),

  userId: text("user_id").notNull(),

  userEmail: text("user_email"),
  subject: text("subject").notNull(),
  mode: text("mode"),
  difficulty: text("difficulty"),
  language: text("language").notNull().default("english"),
  classLevel: integer("class_level"),
  score: integer("score").notNull().default(0),
  maxScore: integer("max_score").notNull().default(0),
  percentage: integer("percentage").notNull().default(0),
  totalQuestions: integer("total_questions").notNull().default(0),
  correctAnswers: integer("correct_answers").notNull().default(0),
  insights: json("insights").notNull().default("{}"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertStudentScoreHistorySchema = createInsertSchema(studentScoreHistory).omit({
  id: true,
  createdAt: true,
});

export type InsertStudentScoreHistory = z.infer<typeof insertStudentScoreHistorySchema>;
export type StudentScoreHistory = typeof studentScoreHistory.$inferSelect;

export const mcqTests = pgTable("mcq_tests", {
  id: serial("id").primaryKey(),
  classLevel: integer("class_level"),
  subject: text("subject"),
  totalQuestions: integer("total_questions"),
  difficulty: text("difficulty"),
  medium: varchar("medium", { length: 20 }),
  generatedBy: text("generated_by"),
  createdAt: timestamp("created_at").default(sql`timezone('Asia/Kolkata', now())`),
});

// export const mcqs = pgTable("mcqs", {
//   id: serial("id").primaryKey(),
//   question: text("question").notNull(),
//   options: json("options").notNull(),
//   correctAnswer: text("correct_answer").notNull(),
//   testId: integer("test_id"),
//   createdAt: timestamp("created_at").defaultNow(),
// });

export const mcqs = pgTable(
  "mcqs",
  {
    id: serial("id").primaryKey(),
    question: text("question").notNull(),
    options: json("options").$type<string[] | null>(),
    correctAnswer: text("correct_answer").notNull(),
    testId: integer("test_id").references(() => mcqTests.id),
    createdAt: timestamp("created_at").default(sql`timezone('Asia/Kolkata', now())`),
  },
  (table) => ({
    testIndex: index("mcq_test_idx").on(table.testId),
  })
);

export type InsertAnswerSheetEvaluation = z.infer<typeof insertAnswerSheetEvaluationSchema>;
export type AnswerSheetEvaluation = typeof answerSheetEvaluations.$inferSelect;

// Centralized Admin Generated Tests schema
export const generatedTests = pgTable(
  "generated_tests",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    studentId: text("student_id").notNull(),
    studentName: text("student_name"),
    studentEmail: text("student_email"),
    classLevel: integer("class_level"),
    subject: text("subject").notNull(),
    chapterTopic: text("chapter_topic"),
    medium: text("medium"),
    board: text("board"),
    difficulty: text("difficulty"),
    testType: text("test_type"),
    testMode: text("test_mode"),
    questionCount: integer("question_count").notNull().default(0),
    promptTokens: integer("prompt_tokens").default(0),
    completionTokens: integer("completion_tokens").default(0),
    totalTokens: integer("total_tokens").default(0),
    generationTimeMs: integer("generation_time_ms").default(0),
    modelUsed: text("model_used"),
    createdAt: timestamp("created_at").notNull().default(sql`timezone('Asia/Kolkata', now())`),
  },
  (table) => ({
    studentIdx: index("idx_generated_tests_student_id").on(table.studentId),
    classIdx: index("idx_generated_tests_class_level").on(table.classLevel),
    subjectIdx: index("idx_generated_tests_subject").on(table.subject),
    createdAtIdx: index("idx_generated_tests_created_at").on(table.createdAt),
  })
);

export const insertGeneratedTestSchema = createInsertSchema(generatedTests).omit({
  id: true,
  createdAt: true,
});

export type InsertGeneratedTest = z.infer<typeof insertGeneratedTestSchema>;
export type GeneratedTest = typeof generatedTests.$inferSelect;

export const generatedTestQuestions = pgTable(
  "generated_test_questions",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    generatedTestId: varchar("generated_test_id")
      .notNull()
      .references(() => generatedTests.id, { onDelete: "cascade" }),
    questionNumber: integer("question_number").notNull(),
    question: text("question").notNull(),
    optionA: text("option_a"),
    optionB: text("option_b"),
    optionC: text("option_c"),
    optionD: text("option_d"),
    correctOption: text("correct_option"),
    correctAnswer: text("correct_answer").notNull(),
    explanation: text("explanation"),
    createdAt: timestamp("created_at").notNull().default(sql`timezone('Asia/Kolkata', now())`),
  },
  (table) => ({
    testIdx: index("idx_generated_test_questions_test_id").on(table.generatedTestId),
  })
);

export const insertGeneratedTestQuestionSchema = createInsertSchema(generatedTestQuestions).omit({
  id: true,
  createdAt: true,
});

export type InsertGeneratedTestQuestion = z.infer<typeof insertGeneratedTestQuestionSchema>;
export type GeneratedTestQuestion = typeof generatedTestQuestions.$inferSelect;

export const languageTutorSessions = pgTable(
  "language_tutor_sessions",
  {
    id: varchar("id", { length: 64 }).primaryKey().default(sql`gen_random_uuid()::text`),
    userId: text("user_id").notNull(),
    userEmail: text("user_email"),
    userName: text("user_name"),
    language: varchar("language", { length: 32 }).notNull(),
    modelId: varchar("model_id", { length: 64 }).notNull(),
    abTestGroup: varchar("ab_test_group", { length: 32 }).notNull().default("default"),
    promptVersion: varchar("prompt_version", { length: 64 }).notNull(),
    pricingVersion: varchar("pricing_version", { length: 64 }).notNull(),
    usdToInrRate: doublePrecision("usd_to_inr_rate").notNull().default(85.0),
    plannedMinutes: integer("planned_minutes").notNull(),
    startedAt: timestamp("started_at").notNull().defaultNow(),
    endedAt: timestamp("ended_at"),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    totalInputTokens: integer("total_input_tokens").notNull().default(0),
    cachedInputTokens: integer("cached_input_tokens").notNull().default(0),
    uncachedInputTokens: integer("uncached_input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    audioInputTokens: integer("audio_input_tokens").notNull().default(0),
    cachedAudioInputTokens: integer("cached_audio_input_tokens").notNull().default(0),
    audioOutputTokens: integer("audio_output_tokens").notNull().default(0),
    textInputTokens: integer("text_input_tokens").notNull().default(0),
    cachedTextInputTokens: integer("cached_text_input_tokens").notNull().default(0),
    textOutputTokens: integer("text_output_tokens").notNull().default(0),
    cacheHitPct: doublePrecision("cache_hit_pct").notNull().default(0),
    estimatedCostUsd: doublePrecision("estimated_cost_usd").notNull().default(0),
    estimatedCostInr: doublePrecision("estimated_cost_inr").notNull().default(0),
    avgLatencyMs: integer("avg_latency_ms").notNull().default(0),
    responseCount: integer("response_count").notNull().default(0),
    status: varchar("status", { length: 32 }).notNull().default("active"),
    disconnectReason: text("disconnect_reason"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    userStartedIdx: index("idx_lt_sessions_user_started").on(table.userId, table.startedAt),
    modelIdx: index("idx_lt_sessions_model").on(table.modelId),
    statusIdx: index("idx_lt_sessions_status").on(table.status),
  }),
);

export type LanguageTutorSession = typeof languageTutorSessions.$inferSelect;

export const languageTutorUsageEvents = pgTable(
  "language_tutor_usage_events",
  {
    id: varchar("id", { length: 64 }).primaryKey().default(sql`gen_random_uuid()::text`),
    sessionId: varchar("session_id", { length: 64 })
      .notNull()
      .references(() => languageTutorSessions.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    responseId: varchar("response_id", { length: 128 }).notNull(),
    modelId: varchar("model_id", { length: 64 }).notNull(),
    turnIndex: integer("turn_index").notNull().default(1),
    latencyMs: integer("latency_ms").notNull().default(0),
    totalInputTokens: integer("total_input_tokens").notNull().default(0),
    cachedInputTokens: integer("cached_input_tokens").notNull().default(0),
    uncachedInputTokens: integer("uncached_input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    audioInputTokens: integer("audio_input_tokens").notNull().default(0),
    cachedAudioInputTokens: integer("cached_audio_input_tokens").notNull().default(0),
    audioOutputTokens: integer("audio_output_tokens").notNull().default(0),
    textInputTokens: integer("text_input_tokens").notNull().default(0),
    cachedTextInputTokens: integer("cached_text_input_tokens").notNull().default(0),
    textOutputTokens: integer("text_output_tokens").notNull().default(0),
    cacheHitPct: doublePrecision("cache_hit_pct").notNull().default(0),
    estimatedCostUsd: doublePrecision("estimated_cost_usd").notNull().default(0),
    estimatedCostInr: doublePrecision("estimated_cost_inr").notNull().default(0),
    rawUsageJson: json("raw_usage_json"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    sessionResponseUq: uniqueIndex("uq_lt_usage_session_response").on(
      table.sessionId,
      table.responseId,
    ),
    sessionIdx: index("idx_lt_usage_session").on(table.sessionId),
    createdIdx: index("idx_lt_usage_created").on(table.createdAt),
  }),
);

export type LanguageTutorUsageEvent = typeof languageTutorUsageEvents.$inferSelect;

// Question Bank normalized folder-ID hierarchy (Class -> Subject -> Chapter -> Topic/Sub-topic -> Difficulty -> Questions)
export const questionBankClasses = pgTable(
  "question_bank_classes",
  {
    id: varchar("id", { length: 64 }).primaryKey().default(sql`gen_random_uuid()::text`),
    classLevel: integer("class_level").notNull(),
    name: varchar("name", { length: 64 }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    classLevelUq: uniqueIndex("uq_qb_classes_level").on(table.classLevel),
  }),
);

export const questionBankSubjects = pgTable(
  "question_bank_subjects",
  {
    id: varchar("id", { length: 64 }).primaryKey().default(sql`gen_random_uuid()::text`),
    classId: varchar("class_id", { length: 64 })
      .notNull()
      .references(() => questionBankClasses.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 128 }).notNull(),
    subjectKey: varchar("subject_key", { length: 128 }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    classSubjectUq: uniqueIndex("uq_qb_subjects_class_key").on(table.classId, table.subjectKey),
    classIdx: index("idx_qb_subjects_class").on(table.classId),
  }),
);

export const questionBankChapters = pgTable(
  "question_bank_chapters",
  {
    id: varchar("id", { length: 64 }).primaryKey().default(sql`gen_random_uuid()::text`),
    subjectId: varchar("subject_id", { length: 64 })
      .notNull()
      .references(() => questionBankSubjects.id, { onDelete: "cascade" }),
    chapterNo: varchar("chapter_no", { length: 32 }).notNull(),
    chapterNoKey: varchar("chapter_no_key", { length: 32 }).notNull(),
    chapterName: text("chapter_name").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    subjectChapterUq: uniqueIndex("uq_qb_chapters_subject_no").on(table.subjectId, table.chapterNoKey),
    subjectIdx: index("idx_qb_chapters_subject").on(table.subjectId),
  }),
);

export const questionBankTopics = pgTable(
  "question_bank_topics",
  {
    id: varchar("id", { length: 64 }).primaryKey().default(sql`gen_random_uuid()::text`),
    chapterId: varchar("chapter_id", { length: 64 })
      .notNull()
      .references(() => questionBankChapters.id, { onDelete: "cascade" }),
    parentTopicId: varchar("parent_topic_id", { length: 64 }),
    parentTopicKey: text("parent_topic_key").notNull().default(""),
    name: text("name").notNull(),
    topicKey: text("topic_key").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    chapterTopicUq: uniqueIndex("uq_qb_topics_chapter_parent_key").on(
      table.chapterId,
      table.parentTopicKey,
      table.topicKey,
    ),
    chapterIdx: index("idx_qb_topics_chapter").on(table.chapterId),
    parentIdx: index("idx_qb_topics_parent").on(table.parentTopicId),
  }),
);

export const questionBankDifficulties = pgTable(
  "question_bank_difficulties",
  {
    id: varchar("id", { length: 64 }).primaryKey().default(sql`gen_random_uuid()::text`),
    topicId: varchar("topic_id", { length: 64 })
      .notNull()
      .references(() => questionBankTopics.id, { onDelete: "cascade" }),
    level: varchar("level", { length: 16 }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    topicLevelUq: uniqueIndex("uq_qb_difficulties_topic_level").on(table.topicId, table.level),
    topicIdx: index("idx_qb_difficulties_topic").on(table.topicId),
  }),
);

export const questionBankUploadBatches = pgTable(
  "question_bank_upload_batches",
  {
    id: varchar("id", { length: 64 }).primaryKey().default(sql`gen_random_uuid()::text`),
    classId: varchar("class_id", { length: 64 })
      .notNull()
      .references(() => questionBankClasses.id, { onDelete: "cascade" }),
    classLevel: integer("class_level").notNull(),
    fileName: text("file_name").notNull(),
    uploadedBy: text("uploaded_by"),
    totalRows: integer("total_rows").notNull().default(0),
    insertedCount: integer("inserted_count").notNull().default(0),
    skippedCount: integer("skipped_count").notNull().default(0),
    errorCount: integer("error_count").notNull().default(0),
    errorsJson: json("errors_json"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    classIdx: index("idx_qb_batches_class").on(table.classId),
    createdIdx: index("idx_qb_batches_created").on(table.createdAt),
  }),
);

export const questionBankQuestions = pgTable(
  "question_bank_questions",
  {
    id: varchar("id", { length: 64 }).primaryKey().default(sql`gen_random_uuid()::text`),
    classId: varchar("class_id", { length: 64 })
      .notNull()
      .references(() => questionBankClasses.id, { onDelete: "cascade" }),
    subjectId: varchar("subject_id", { length: 64 })
      .notNull()
      .references(() => questionBankSubjects.id, { onDelete: "cascade" }),
    chapterId: varchar("chapter_id", { length: 64 })
      .notNull()
      .references(() => questionBankChapters.id, { onDelete: "cascade" }),
    topicId: varchar("topic_id", { length: 64 })
      .notNull()
      .references(() => questionBankTopics.id, { onDelete: "cascade" }),
    difficultyId: varchar("difficulty_id", { length: 64 })
      .notNull()
      .references(() => questionBankDifficulties.id, { onDelete: "cascade" }),
    difficulty: varchar("difficulty", { length: 16 }).notNull(),
    questionText: text("question_text").notNull(),
    optionA: text("option_a").notNull(),
    optionB: text("option_b").notNull(),
    optionC: text("option_c").notNull(),
    optionD: text("option_d").notNull(),
    correctOption: varchar("correct_option", { length: 1 }).notNull(),
    correctAnswer: text("correct_answer").notNull(),
    explanation: text("explanation"),
    questionHash: varchar("question_hash", { length: 64 }).notNull(),
    uploadBatchId: varchar("upload_batch_id", { length: 64 }).references(
      () => questionBankUploadBatches.id,
      { onDelete: "set null" },
    ),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    difficultyHashUq: uniqueIndex("uq_qb_questions_diff_hash").on(
      table.difficultyId,
      table.questionHash,
    ),
    hierarchyIdx: index("idx_qb_questions_hierarchy").on(
      table.classId,
      table.subjectId,
      table.chapterId,
      table.topicId,
      table.difficultyId,
    ),
    batchIdx: index("idx_qb_questions_batch").on(table.uploadBatchId),
  }),
);


