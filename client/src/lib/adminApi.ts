import { getAdminAuthHeaders } from "./adminAuth";

export type AdminTeacher = {
  id: string;
  username: string;
  email: string;
  fullName: string;
  school: string;
  createdAt: string | null;
  verified: boolean;
  approved: boolean;
};

export type AdminTeacherProfile = AdminTeacher & {
  qualification: string | null;
  subjects: string | null;
  experience: string | null;
  board: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  lastLogin: string | null;
};

export type AdminTeacherDetailsResponse = {
  profile: AdminTeacherProfile;
  statistics: {
    totalTestsGenerated: number;
    publishedTests: number;
    draftTests: number;
    totalQuestionsGenerated: number;
    totalStudents: number;
    activeStudents: number;
    averageStudentScore: number | null;
  };
  recentTests: Array<{
    id: string;
    title: string;
    subject: string;
    classLevel: number | null;
    difficulty: string;
    status: string;
    totalQuestions: number;
    createdAt: string | null;
  }>;
  recentStudentActivity: Array<{
    id: string;
    studentName: string;
    studentId: string | null;
    score: number;
    totalQuestions: number;
    testTitle: string;
    createdAt: string | null;
  }>;
  activityTimeline: Array<{
    id: string;
    type: "test" | "student_activity";
    title: string;
    description: string;
    createdAt: string | null;
  }>;
};

export type AdminTeacherDeleteResponse = {
  message: string;
  summary: {
    teacherId: string;
    teacherName: string;
    teacherEmail: string;
    testsDeleted: number;
    questionsDeleted: number;
    submissionsDeleted: number;
  };
};

export type AdminStudent = {
  id: string;
  name: string;
  email: string;
  classLevel: number | null;
  board: string;
  createdAt: string | null;
};

export type AdminStudentProfile = {
  id: string;
  userId: string;
  name: string;
  fullName: string;
  displayName: string;
  email: string;
  classLevel: number | null;
  board: string;
  medium: string | null;
  school: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  lastLogin: string | null;
  isActive: boolean;
  activeStatus: "active" | "inactive";
};

export type AdminStudentDetailsResponse = {
  profile: AdminStudentProfile;
  statistics: {
    testsAttempted: number;
    averageScore: number | null;
    highestScore: number | null;
    lowestScore: number | null;
    totalQuestionsAttempted: number;
    timeSpentLearningMinutes: number | null;
    currentLearningStreak: number;
  };
  subjectPerformance: Array<{
    subject: string;
    attempts: number;
    averageScore: number | null;
    highestScore: number | null;
    lowestScore: number | null;
    totalQuestionsAttempted: number;
  }>;
  recentTestHistory: Array<{
    id: string;
    subject: string;
    mode: string | null;
    difficulty: string | null;
    score: number;
    maxScore: number;
    percentage: number;
    totalQuestions: number;
    correctAnswers: number;
    createdAt: string | null;
  }>;
  activityTimeline: Array<{
    id: string;
    type: "profile" | "test_attempt";
    title: string;
    description: string;
    createdAt: string | null;
  }>;
  strongSubjects: Array<{
    subject: string;
    attempts: number;
    averageScore: number | null;
  }>;
  weakSubjects: Array<{
    subject: string;
    attempts: number;
    averageScore: number | null;
  }>;
};

export type AdminStudentDeleteResponse = {
  message: string;
  summary: {
    studentId: string;
    userId: string;
    studentName: string;
    studentEmail: string;
    profileDeleted: number;
    scoreHistoryDeleted: number;
    linkedSubmissionsDeleted: number;
  };
};

export type AdminDashboardStats = {
  totalTeachers: number;
  pendingTeachers: number;
  approvedTeachers: number;
  rejectedTeachers: number;
  rejectedSupported: boolean;
  totalStudents: number;
  activeStudents: number;
  totalTestsGenerated: number;
};

export type AdminAnalyticsResponse = {
  overview: {
    totalStudents: number;
    activeStudents: number;
    totalTeachers: number;
    approvedTeachers: number;
    pendingTeachers: number;
    totalTestsGenerated: number;
    totalQuestionsGenerated: number;
    averageStudentScore: number | null;
  };
  charts: {
    studentRegistrations: Array<{ date: string; value: number }>;
    teacherRegistrations: Array<{ date: string; value: number }>;
    testsGeneratedPerDay: Array<{ date: string; value: number }>;
    testsAttemptedPerDay: Array<{ date: string; value: number }>;
    averageScoreTrend: Array<{ date: string; value: number }>;
  };
  teacherAnalytics: {
    topTeachersByTestsGenerated: Array<{
      id: string;
      fullName: string;
      email: string;
      school: string | null;
      totalTestsGenerated: number;
      activeStudents: number;
      createdAt: string | null;
      approved: boolean;
    }>;
    topTeachersByActiveStudents: Array<{
      id: string;
      fullName: string;
      email: string;
      school: string | null;
      totalTestsGenerated: number;
      activeStudents: number;
      createdAt: string | null;
      approved: boolean;
    }>;
  };
  studentAnalytics: {
    topPerformingStudents: Array<{
      id: string;
      userId: string;
      name: string;
      email: string;
      classLevel: number | null;
      attempts: number;
      averageScore: number | null;
      highestScore: number | null;
      lowestScore: number | null;
      lastActivity: string | null;
    }>;
    mostActiveStudents: Array<{
      id: string;
      userId: string;
      name: string;
      email: string;
      classLevel: number | null;
      attempts: number;
      averageScore: number | null;
      highestScore: number | null;
      lowestScore: number | null;
      lastActivity: string | null;
    }>;
  };
  subjectAnalytics: {
    mostAttemptedSubjects: Array<{
      subject: string;
      attempts: number;
      averageScore: number | null;
      highestScore: number | null;
      lowestScore: number | null;
    }>;
    averageScoreBySubject: Array<{
      subject: string;
      attempts: number;
      averageScore: number | null;
      highestScore: number | null;
      lowestScore: number | null;
    }>;
  };
  recentActivity: {
    latestStudentRegistrations: Array<{
      id: string;
      userId: string;
      name: string;
      email: string;
      classLevel: number | null;
      board: string | null;
      createdAt: string | null;
    }>;
    latestTeacherApprovals: Array<{
      id: string;
      fullName: string;
      email: string;
      school: string | null;
      approvedAt: string | null;
      approved: boolean;
    }>;
    latestGeneratedTests: Array<{
      id: string;
      title: string;
      subject: string;
      classLevel: number | null;
      difficulty: string | null;
      status: string | null;
      teacherName: string | null;
      createdAt: string | null;
    }>;
    latestTestAttempts: Array<{
      id: string;
      studentName: string;
      studentId: string | null;
      subject: string;
      score: number;
      totalQuestions: number;
      percentage: number;
      createdAt: string | null;
    }>;
  };
};

export type AdminTeachersResponse = {
  teachers: AdminTeacher[];
  count: number;
};

export type AdminStudentsResponse = {
  students: AdminStudent[];
  count: number;
};

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const authHeaders = getAdminAuthHeaders();
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  const res = await fetch(url, {
    credentials: "include",
    ...init,
    headers: {
      ...authHeaders,
      ...(init?.headers || {}),
      ...(init?.body && !isFormData ? { "Content-Type": "application/json" } : {}),
    },
  });

  if (!res.ok) {
    let serverMessage = res.statusText || "Request failed";
    try {
      const text = await res.text();
      if (text) {
        if (text.startsWith("{")) {
          const parsed = JSON.parse(text);
          serverMessage = parsed.error || parsed.message || text;
        } else if (
          text.includes("<!DOCTYPE") ||
          text.includes("<html") ||
          text.includes("<pre>")
        ) {
          // Extract text inside <pre> tag if present (e.g. Cannot POST /api/admin/send-email)
          const preMatch = text.match(/<pre>(.*?)<\/pre>/i);
          if (preMatch && preMatch[1]) {
            serverMessage = preMatch[1];
          } else {
            serverMessage = "HTML error page returned by server";
          }
        } else {
          serverMessage = text;
        }
      }
    } catch {
      // Fallback
    }

    throw new Error(`HTTP ${res.status}: ${serverMessage}`);
  }

  return (await res.json()) as T;
}

export const getAdminDashboard = () =>
  fetchJson<AdminDashboardStats>("/api/admin/dashboard");

export const getAdminAnalytics = () =>
  fetchJson<AdminAnalyticsResponse>("/api/admin/analytics");

export const getPendingTeachers = () =>
  fetchJson<AdminTeachersResponse>("/api/admin/teachers/pending");

export const getApprovedTeachers = () =>
  fetchJson<AdminTeachersResponse>("/api/admin/teachers/approved");

export const getAllTeachers = () =>
  fetchJson<AdminTeachersResponse>("/api/admin/teachers");

export const getAllStudents = () =>
  fetchJson<AdminStudentsResponse>("/api/admin/students");

export const getTeacherDetails = (teacherId: string) =>
  fetchJson<AdminTeacherDetailsResponse>(`/api/admin/teachers/${teacherId}`);

export const getStudentDetails = (studentId: string) =>
  fetchJson<AdminStudentDetailsResponse>(`/api/admin/students/${studentId}`);

export const approveTeacher = (teacherId: string) =>
  fetchJson<{ teacher: AdminTeacher; message: string }>(
    `/api/admin/teachers/${teacherId}/approve`,
    {
      method: "POST",
    },
  );

export const rejectTeacher = (teacherId: string) =>
  fetchJson<{ teacher: AdminTeacher; message: string }>(
    `/api/admin/teachers/${teacherId}/reject`,
    {
      method: "POST",
    },
  );

export const deleteTeacherAccount = (teacherId: string) =>
  fetchJson<AdminTeacherDeleteResponse>(`/api/admin/teachers/${teacherId}`, {
    method: "DELETE",
  });

export const deleteStudentAccount = (studentId: string) =>
  fetchJson<AdminStudentDeleteResponse>(`/api/admin/students/${studentId}`, {
    method: "DELETE",
  });

export type SendAdminEmailPayload = {
  recipientType: "teacher" | "student";
  recipientId: string;
  subject: string;
  message: string;
};

export const sendAdminEmail = (payload: SendAdminEmailPayload) =>
  fetchJson<{ success: boolean; message: string }>("/api/admin/send-email", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const checkAdminEmailHealth = () =>
  fetchJson<{
    success: boolean;
    service: string;
    timestamp: string;
    smtp: { ok: boolean; message: string };
  }>("/api/admin/email-health");

// Admin Generated Tests Types & API Helpers
export type AdminGeneratedTestItem = {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string | null;
  classLevel: number | null;
  subject: string;
  chapterTopic: string | null;
  medium: string | null;
  board: string | null;
  difficulty: string | null;
  testType: string | null;
  testMode: string | null;
  questionCount: number;
  createdAt: string;
};

export type AdminGeneratedQuestionItem = {
  id: string;
  generatedTestId: string;
  questionNumber: number;
  question: string;
  optionA: string | null;
  optionB: string | null;
  optionC: string | null;
  optionD: string | null;
  correctOption: string | null;
  correctAnswer: string;
  explanation: string | null;
  createdAt: string;
};

export type AdminGeneratedTestStats = {
  totalGeneratedTests: number;
  testsGeneratedToday: number;
  testsGeneratedThisWeek: number;
  totalQuestionsGenerated: number;
  mostUsedClass: number | null;
  mostUsedSubject: string | null;
  distinctClasses: number[];
  distinctSubjects: string[];
};

export type AdminGeneratedTestsResponse = {
  tests: AdminGeneratedTestItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stats: AdminGeneratedTestStats;
};

export type AdminGeneratedTestDetailsResponse = {
  test: AdminGeneratedTestItem;
  questions: AdminGeneratedQuestionItem[];
};

export const getAdminGeneratedTests = (params?: {
  classLevel?: number | string | null;
  subject?: string | null;
  difficulty?: string | null;
  medium?: string | null;
  search?: string | null;
  page?: number;
  limit?: number;
}) => {
  const query = new URLSearchParams();
  if (params?.classLevel && params.classLevel !== "all") query.set("classLevel", String(params.classLevel));
  if (params?.subject && params.subject !== "all") query.set("subject", params.subject);
  if (params?.difficulty && params.difficulty !== "all") query.set("difficulty", params.difficulty);
  if (params?.medium && params.medium !== "all") query.set("medium", params.medium);
  if (params?.search && params.search.trim()) query.set("search", params.search.trim());
  if (params?.page) query.set("page", String(params.page));
  if (params?.limit) query.set("limit", String(params.limit));

  const qs = query.toString();
  return fetchJson<AdminGeneratedTestsResponse>(`/api/admin/generated-tests${qs ? `?${qs}` : ""}`);
};

export const getAdminGeneratedTestDetails = (id: string) =>
  fetchJson<AdminGeneratedTestDetailsResponse>(`/api/admin/generated-tests/${id}`);

export const deleteAdminGeneratedTest = (id: string) =>
  fetchJson<{ success: boolean; message: string }>(`/api/admin/generated-tests/${id}`, {
    method: "DELETE",
  });

export type AdminPredefinedTopic = {
  id: number;
  title: {
    english: string;
    hindi: string;
  };
  description: {
    english: string;
    hindi: string;
  };
};

export type AdminSubjectTopicsGroup = {
  key: string;
  label: string;
  category: string;
  topics: AdminPredefinedTopic[];
};

export const getAdminTopics = () =>
  fetchJson<{ subjects: AdminSubjectTopicsGroup[] }>("/api/admin/topics");

export const createAdminTopic = (payload: {
  subjectKey: string;
  titleEn: string;
  titleHi?: string;
  descriptionEn?: string;
  descriptionHi?: string;
}) =>
  fetchJson<{ subjectKey: string; topic: AdminPredefinedTopic; message: string }>(
    "/api/admin/topics",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );

export const updateAdminTopic = (
  subjectKey: string,
  chapterId: number,
  payload: {
    titleEn: string;
    titleHi?: string;
    descriptionEn?: string;
    descriptionHi?: string;
  },
) =>
  fetchJson<{ subjectKey: string; topic: AdminPredefinedTopic; message: string }>(
    `/api/admin/topics/${encodeURIComponent(subjectKey)}/${chapterId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );

export const deleteAdminTopic = (subjectKey: string, chapterId: number) =>
  fetchJson<{ success: boolean; subjectKey: string; chapterId: number; message: string }>(
    `/api/admin/topics/${encodeURIComponent(subjectKey)}/${chapterId}`,
    {
      method: "DELETE",
    },
  );

export type AdminPaymentItem = {
  id: string;
  user_role: "student" | "teacher";
  user_id: string;
  user_email: string | null;
  user_name: string | null;
  plan_id: string;
  plan_name: string;
  amount_inr: number;
  amount_paise?: number | null;
  base_amount_paise?: number | null;
  gst_amount_paise?: number | null;
  invoice_number?: string | null;
  currency: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  status: "created" | "paid" | "failed";
  failure_reason: string | null;
  valid_from: string | null;
  valid_until: string | null;
  created_at: string;
};

export type AdminPaymentsResponse = {
  stats: {
    paid_count: number;
    pending_count: number;
    failed_count: number;
    total_revenue_inr: number;
    pro_count: number;
    premium_count: number;
  };
  payments: AdminPaymentItem[];
};

export const getAdminPayments = () =>
  fetchJson<AdminPaymentsResponse>("/api/admin/payments");

export type AdminLanguageTutorAnalyticsResponse = {
  summary: {
    totalSessions: number;
    activeSessions: number;
    completedSessions: number;
    abandonedSessions: number;
    failedSessions: number;
    totalVoiceMinutes: number;
    totalCostUsd: number;
    totalCostInr: number;
    avgCostPerSessionUsd: number;
    avgCostPerSessionInr: number;
    totalInputTokens: number;
    cachedInputTokens: number;
    uncachedInputTokens: number;
    outputTokens: number;
    audioInputTokens: number;
    audioOutputTokens: number;
    textInputTokens: number;
    textOutputTokens: number;
    overallCacheHitPct: number;
    avgLatencyMs: number;
    completionRatePct: number;
    connectionFailures: number;
    dailyCacheAlert: boolean;
    cacheAlertThresholdPct: number;
  };
  dailyBreakdown: Array<{
    day: string;
    sessions: number;
    costUsd: number;
    costInr: number;
    totalInputTokens: number;
    cachedInputTokens: number;
    cacheHitPct: number;
    belowThreshold: boolean;
  }>;
  modelComparison: Array<{
    modelId: string;
    sessions: number;
    completedSessions: number;
    totalMinutes: number;
    totalCostUsd: number;
    totalCostInr: number;
    avgCostUsd: number;
    avgCostInr: number;
    cacheHitPct: number;
    avgLatencyMs: number;
  }>;
  userUsage: Array<{
    userId: string;
    userName: string | null;
    userEmail: string | null;
    sessions: number;
    totalMinutes: number;
    totalCostUsd: number;
    totalCostInr: number;
    cacheHitPct: number;
  }>;
  recentSessions: Array<Record<string, any>>;
};

export const getAdminLanguageTutorAnalytics = (filters?: {
  startDate?: string;
  endDate?: string;
  userId?: string;
  modelId?: string;
  status?: string;
}) => {
  const params = new URLSearchParams();
  if (filters?.startDate) params.set("startDate", filters.startDate);
  if (filters?.endDate) params.set("endDate", filters.endDate);
  if (filters?.userId) params.set("userId", filters.userId);
  if (filters?.modelId && filters.modelId !== "all") params.set("modelId", filters.modelId);
  if (filters?.status && filters.status !== "all") params.set("status", filters.status);
  const qs = params.toString();
  return fetchJson<AdminLanguageTutorAnalyticsResponse>(
    `/api/admin/language-tutor/analytics${qs ? `?${qs}` : ""}`,
  );
};

// Question Bank API types and helpers
export type QuestionBankDifficulty = "Easy" | "Medium" | "Hard";

export type QuestionBankTreeResponse = {
  classes: Array<{
    id: string;
    classLevel: number;
    name: string;
    subjectCount: number;
    chapterCount: number;
    topicCount: number;
    questionCount: number;
  }>;
  selectedClassId: string | null;
  subjects: Array<{
    id: string;
    classId: string;
    name: string;
    questionCount: number;
  }>;
  chapters: Array<{
    id: string;
    subjectId: string;
    chapterNo: string;
    chapterName: string;
    questionCount: number;
  }>;
  topics: Array<{
    id: string;
    chapterId: string;
    parentTopicId: string | null;
    name: string;
    questionCount: number;
  }>;
  difficulties: Array<{
    id: string;
    topicId: string;
    level: QuestionBankDifficulty;
    questionCount: number;
  }>;
};

export type QuestionBankPreviewResponse = {
  fileName: string;
  classLevel: number;
  sheetName: string;
  totalRows: number;
  validRowCount: number;
  inFileDuplicateCount: number;
  errorCount: number;
  errors: Array<{ rowNumber: number; reason: string }>;
  breakdown: {
    subjects: string[];
    chapterCount: number;
    topicCount: number;
    byDifficulty: Record<QuestionBankDifficulty, number>;
  };
  excludedColumns: string[];
  sampleRows: Array<{
    rowNumber: number;
    subject: string;
    chapterNo: string;
    chapterName: string;
    topicName: string;
    difficulty: QuestionBankDifficulty;
    questionText: string;
    correctOption: string;
  }>;
};

export type QuestionBankUploadResponse = {
  batchId: string;
  classId: string;
  classLevel: number;
  fileName: string;
  sheetName: string;
  totalRows: number;
  validRowCount: number;
  insertedCount: number;
  skippedCount: number;
  inFileDuplicateCount: number;
  dbDuplicateCount: number;
  errorCount: number;
  errors: Array<{ rowNumber: number; reason: string }>;
  folderSummary: {
    subjectsTouched: number;
    chaptersTouched: number;
    topicsTouched: number;
    difficultiesTouched: number;
  };
};

export type QuestionBankQuestionItem = {
  id: string;
  classId: string;
  classLevel: number;
  className: string;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterNo: string;
  chapterName: string;
  topicId: string;
  parentTopicId: string | null;
  parentTopicName: string | null;
  topicName: string;
  difficultyId: string;
  difficulty: QuestionBankDifficulty;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: "A" | "B" | "C" | "D";
  correctAnswer: string;
  explanation: string | null;
  uploadBatchId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type QuestionBankQuestionsResponse = {
  questions: QuestionBankQuestionItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type QuestionBankBatchItem = {
  id: string;
  classId: string;
  classLevel: number;
  fileName: string;
  uploadedBy: string | null;
  totalRows: number;
  insertedCount: number;
  skippedCount: number;
  errorCount: number;
  activeQuestionsCount: number;
  createdAt: string;
};

export const getAdminQuestionBankTree = (classId?: string | null) => {
  const qs = classId && classId !== "all" ? `?classId=${encodeURIComponent(classId)}` : "";
  return fetchJson<QuestionBankTreeResponse>(`/api/admin/question-bank/tree${qs}`);
};

export const previewQuestionBankExcel = (file: File, classLevel: number) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("classLevel", String(classLevel));
  return fetchJson<QuestionBankPreviewResponse>("/api/admin/question-bank/preview", {
    method: "POST",
    body: formData,
  });
};

export const uploadQuestionBankExcel = (file: File, classLevel: number) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("classLevel", String(classLevel));
  return fetchJson<QuestionBankUploadResponse>("/api/admin/question-bank/upload", {
    method: "POST",
    body: formData,
  });
};

export const getAdminQuestionBankQuestions = (filters: {
  classId?: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  difficultyId?: string;
  difficulty?: string;
  search?: string;
  page?: number;
  limit?: number;
}) => {
  const params = new URLSearchParams();
  if (filters.classId && filters.classId !== "all") params.set("classId", filters.classId);
  if (filters.subjectId && filters.subjectId !== "all") params.set("subjectId", filters.subjectId);
  if (filters.chapterId && filters.chapterId !== "all") params.set("chapterId", filters.chapterId);
  if (filters.topicId && filters.topicId !== "all") params.set("topicId", filters.topicId);
  if (filters.difficultyId && filters.difficultyId !== "all") params.set("difficultyId", filters.difficultyId);
  if (filters.difficulty && filters.difficulty !== "all") params.set("difficulty", filters.difficulty);
  if (filters.search?.trim()) params.set("search", filters.search.trim());
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));
  const qs = params.toString();
  return fetchJson<QuestionBankQuestionsResponse>(
    `/api/admin/question-bank/questions${qs ? `?${qs}` : ""}`,
  );
};

export const updateAdminQuestionBankQuestion = (
  id: string,
  payload: Partial<{
    difficulty: QuestionBankDifficulty;
    questionText: string;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
    correctOption: "A" | "B" | "C" | "D";
    correctAnswer: string;
    explanation: string;
  }>,
) =>
  fetchJson<{ message: string; id: string }>(`/api/admin/question-bank/questions/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteAdminQuestionBankQuestion = (id: string) =>
  fetchJson<{ message: string; id: string }>(`/api/admin/question-bank/questions/${id}`, {
    method: "DELETE",
  });

export const getAdminQuestionBankBatches = () =>
  fetchJson<{ batches: QuestionBankBatchItem[] }>("/api/admin/question-bank/batches");

export const deleteAdminQuestionBankBatch = (batchId: string) =>
  fetchJson<{ message: string; batchId: string; deletedQuestions: number }>(
    `/api/admin/question-bank/batches/${batchId}`,
    { method: "DELETE" },
  );



