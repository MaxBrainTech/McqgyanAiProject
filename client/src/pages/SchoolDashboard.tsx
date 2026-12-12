import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import * as XLSX from "xlsx";
import PreTestDisclaimerModal from "@/components/PreTestDisclaimerModal";
import {
  Building2,
  Users,
  GraduationCap,
  Sparkles,
  Settings,
  LogOut,
  Plus,
  Search,
  BookOpen,
  Clock3,
  Eye,
  Download,
  Copy,
  Check,
  MessageCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
  Save,
  UserPlus,
  Upload,
  FileSpreadsheet,
  Pencil,
  Power,
  Trash2,
  RotateCcw,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { authFetch, clearAuthSession } from "@/lib/authSession";
import { queryClient } from "@/lib/queryClient";
import {
  buildSubmissionPdfQuestions,
  generateQuizPdf,
} from "@/lib/pdfGenerator";
import { getLocalizedText, getSubjectLabel } from "@/lib/quizText";
import { getClientAppUrl } from "@/lib/appUrl";
import {
  findCurriculumSubject,
  getChapterTopics,
  getSubjectTextbook,
  type CurriculumSelection,
} from "@shared/curriculum";

const SUBJECTS = [
  { value: "Mathematics", label: "Mathematics" },
  { value: "Science", label: "Science" },
  { value: "Social_Studies", label: "Social Science" },
  { value: "English", label: "English" },
  { value: "Hindi", label: "Hindi" },
];

const testSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  subject: z.string().min(1, "Subject is required"),
  teacherId: z.string().min(1, "Teacher is required"),
  language: z.enum(["english", "hindi"]),
  classLevel: z.number().min(6).max(10),
  difficulty: z.enum(["easy", "medium", "hard", "custom"]),
  durationMinutes: z.coerce
    .number()
    .refine((v) => [10, 15, 30, 60, 90].includes(v), {
      message: "Select a valid duration",
    }),
  topic1: z.string().optional(),
  topic2: z.string().optional(),
  numQuestions: z.number().min(5).max(50),
  testType: z.enum(["mcq", "open-ended", "mixed"]),
  gptModel: z.enum(["gpt-4o", "gpt-4o-mini", "gpt-6.1-sol"]),
  instructions: z.string().optional(),
});

type TestForm = z.infer<typeof testSchema>;

function normalizeSheetRow(raw: Record<string, any>): Record<string, any> {
  const normalized: Record<string, any> = {};
  for (const [key, val] of Object.entries(raw)) {
    const cleanKey = String(key)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_");
    normalized[cleanKey] =
      val === null || val === undefined ? "" : String(val).trim();
  }
  return normalized;
}

async function parseExcelRows(file: File): Promise<Record<string, any>[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const worksheet = workbook.Sheets[firstSheetName];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, {
    defval: "",
  });

  return jsonRows
    .map(normalizeSheetRow)
    .filter((row) => Object.values(row).some((v) => String(v).trim() !== ""));
}

function downloadExcelTemplate(
  filename: string,
  sheetName: string,
  rows: Record<string, string | number>[],
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, filename);
}

export default function SchoolDashboard() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<
    "tests" | "teachers" | "students" | "trash" | "settings"
  >("tests");
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    type: "student" | "teacher";
    id: string;
    fullName: string;
  } | null>(null);

  // --- SCHOOL PROFILE ---
  const {
    data: profile,
    isLoading: isProfileLoading,
    isError: isProfileError,
  } = useQuery<any>({
    queryKey: ["/api/school/profile"],
    retry: false,
    queryFn: async () => {
      const res = await authFetch("/api/school/profile");
      if (!res.ok) throw new Error("Failed to load school profile");
      return res.json();
    },
  });

  useEffect(() => {
    if (isProfileError) {
      clearAuthSession();
      navigate("/school-login", { replace: true });
    }
  }, [isProfileError, navigate]);

  const [profileForm, setProfileForm] = useState({
    schoolName: "",
    board: "CBSE",
    phone: "",
    address: "",
    city: "",
    state: "",
    country: "India",
    principalName: "",
    defaultLanguage: "english",
  });

  useEffect(() => {
    if (profile) {
      setProfileForm({
        schoolName: profile.school_name || "",
        board: profile.board || "CBSE",
        phone: profile.phone || "",
        address: profile.address || "",
        city: profile.city || "",
        state: profile.state || "",
        country: profile.country || "India",
        principalName: profile.principal_name || "",
        defaultLanguage: profile.default_language || "english",
      });
    }
  }, [profile]);

  const updateProfileMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch("/api/school/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to save profile");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/school/profile"] });
      toast({
        title: "School Profile Saved",
        description: "School settings have been updated.",
      });
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: err?.message || "Could not update profile",
      });
    },
  });

  // --- TEACHERS (ADD, BULK EXCEL, FILTER, EDIT & PERMANENT DELETE) ---
  const { data: teachers = [], isLoading: isTeachersLoading } = useQuery<any[]>(
    {
      queryKey: ["/api/school/teachers"],
      queryFn: async () => {
        const res = await authFetch("/api/school/teachers");
        if (!res.ok) throw new Error("Failed to fetch teachers");
        return res.json();
      },
    },
  );

  const activeTeachers = useMemo(
    () =>
      teachers.filter((teacher) => (teacher.status || "active") === "active"),
    [teachers],
  );

  const [teacherSearch, setTeacherSearch] = useState("");
  const [teacherSubjectFilter, setTeacherSubjectFilter] = useState("all");
  const [teacherStatusFilter, setTeacherStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [editingTeacher, setEditingTeacher] = useState<any | null>(null);
  const [newTeacher, setNewTeacher] = useState({
    fullName: "",
    username: "",
    subject: "",
    phone: "",
  });

  const addTeacherMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch("/api/school/teachers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newTeacher),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to add teacher");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/school/teachers"] });
      setNewTeacher({
        fullName: "",
        username: "",
        subject: "",
        phone: "",
      });
      toast({
        title: "Teacher Added",
        description: "Teacher has been added to your school roster.",
      });
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Could Not Add Teacher",
        description: err?.message || "Error adding teacher",
      });
    },
  });

  const updateTeacherMutation = useMutation({
    mutationFn: async (payload: {
      id: string;
      fullName: string;
      subject?: string;
      phone?: string;
      status: "active" | "inactive";
    }) => {
      const res = await authFetch(`/api/school/teachers/${payload.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to update teacher");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/school/teachers"] });
      setEditingTeacher(null);
      toast({
        title: "Teacher Updated",
        description: "Teacher details have been updated.",
      });
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: err?.message || "Could not update teacher",
      });
    },
  });

  const deleteTeacherMutation = useMutation({
    mutationFn: async (teacher: { id: string; fullName: string }) => {
      const res = await authFetch(`/api/school/teachers/${teacher.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to delete teacher");
      return data;
    },
    onSuccess: (_data, teacher) => {
      queryClient.setQueryData<any[]>(
        ["/api/school/teachers"],
        (current = []) =>
          current.filter((item) => String(item.id) !== String(teacher.id)),
      );
      queryClient.invalidateQueries({ queryKey: ["/api/school/teachers"] });
      toast({ title: "Teacher deleted successfully." });
    },
    onError: (_err: any) => {
      toast({
        variant: "destructive",
        title: "Unable to delete teacher. Please try again.",
      });
    },
  });

  const bulkTeachersMutation = useMutation({
    mutationFn: async (rows: Record<string, any>[]) => {
      const res = await authFetch("/api/school/teachers/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teachers: rows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Bulk import failed");
      return data;
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/school/teachers"] });
      toast({
        title: "Teacher Excel Import Complete",
        description: `Imported ${data.imported} teacher(s)${data.skipped ? `, skipped ${data.skipped}` : ""}.`,
      });
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Bulk Import Failed",
        description: err?.message || "Could not import teacher Excel file",
      });
    },
  });

  // --- STUDENTS (ADD, BULK EXCEL, CLASS/SECTION/STATUS FILTERS, EDIT & TRASH) ---
  const { data: students = [], isLoading: isStudentsLoading } = useQuery<any[]>(
    {
      queryKey: ["/api/school/students"],
      queryFn: async () => {
        const res = await authFetch("/api/school/students");
        if (!res.ok) throw new Error("Failed to fetch students");
        return res.json();
      },
    },
  );

  const [studentSearch, setStudentSearch] = useState("");
  const [studentClassFilter, setStudentClassFilter] = useState("all");
  const [studentSectionFilter, setStudentSectionFilter] = useState("all");
  const [studentStatusFilter, setStudentStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [newStudent, setNewStudent] = useState({
    fullName: "",
    email: "",
    contactNo: "",
    rollNumber: "",
    classLevel: "9",
    section: "A",
    medium: "english",
  });

  const addStudentMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch("/api/school/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newStudent,
          classLevel: Number(newStudent.classLevel) || 9,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to add student");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/school/students"] });
      setNewStudent({
        fullName: "",
        email: "",
        contactNo: "",
        rollNumber: "",
        classLevel: "9",
        section: "A",
        medium: "english",
      });
      toast({
        title: "Student Added",
        description:
          "Student added. A registration invitation has been emailed.",
      });
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Could Not Add Student",
        description: err?.message || "Error adding student",
      });
    },
  });

  const updateStudentMutation = useMutation({
    mutationFn: async (payload: {
      id: string;
      fullName: string;
      email: string;
      contactNo?: string;
      rollNumber: string;
      classLevel: number;
      section: string;
      medium: string;
      status: "active" | "inactive";
    }) => {
      const res = await authFetch(`/api/school/students/${payload.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to update student");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/school/students"] });
      setEditingStudent(null);
      toast({
        title: "Student Updated",
        description: "Student record has been updated.",
      });
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: err?.message || "Could not update student",
      });
    },
  });

  const { data: trashedStudents = [], isLoading: isTrashLoading } = useQuery<
    any[]
  >({
    queryKey: ["/api/school/students/trash"],
    queryFn: async () => {
      const res = await authFetch("/api/school/students/trash");
      if (!res.ok) throw new Error("Failed to load student trash");
      return res.json();
    },
  });

  const restoreStudentMutation = useMutation({
    mutationFn: async (student: { id: string }) => {
      const res = await authFetch(
        `/api/school/students/${student.id}/restore`,
        { method: "POST" },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to restore student");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/school/students"] });
      queryClient.invalidateQueries({
        queryKey: ["/api/school/students/trash"],
      });
      toast({ title: "Student restored successfully." });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Unable to restore student. Please try again.",
      });
    },
  });

  const deleteStudentMutation = useMutation({
    mutationFn: async (student: { id: string; fullName: string }) => {
      const res = await authFetch(`/api/school/students/${student.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to delete student");
      return data;
    },
    onSuccess: (_data, student) => {
      queryClient.setQueryData<any[]>(
        ["/api/school/students"],
        (current = []) =>
          current.filter((item) => String(item.id) !== String(student.id)),
      );
      queryClient.invalidateQueries({ queryKey: ["/api/school/students"] });
      queryClient.invalidateQueries({
        queryKey: ["/api/school/students/trash"],
      });
      toast({ title: "Student moved to Trash." });
    },
    onError: (_err: any) => {
      toast({
        variant: "destructive",
        title: "Unable to delete student. Please try again.",
      });
    },
  });

  const bulkStudentsMutation = useMutation({
    mutationFn: async (rows: Record<string, any>[]) => {
      const res = await authFetch("/api/school/students/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ students: rows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Bulk import failed");
      return data;
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/school/students"] });
      toast({
        title: "Student Excel Import Complete",
        description: `Imported ${data.imported} student(s)${data.skipped ? `, skipped ${data.skipped}` : ""}.`,
      });
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Bulk Import Failed",
        description: err?.message || "Could not import student Excel file",
      });
    },
  });

  // --- TESTS ---
  const [showTestForm, setShowTestForm] = useState(false);
  const [pendingGenerateData, setPendingGenerateData] = useState<any>(null);
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);
  const [showQuestionsDialog, setShowQuestionsDialog] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<any | null>(null);
  const [showManualEditDialog, setShowManualEditDialog] = useState(false);
  const [showAIEditDialog, setShowAIEditDialog] = useState(false);
  const [aiEditFeedback, setAIEditFeedback] = useState("");
  const [showReuseDialog, setShowReuseDialog] = useState(false);
  const [reuseSearch, setReuseSearch] = useState("");
  const [selectedReuseTestId, setSelectedReuseTestId] = useState<string | null>(
    null,
  );
  const [reuseTitle, setReuseTitle] = useState("");
  const [isReusingTest, setIsReusingTest] = useState(false);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const getTestShareUrl = (code: string) =>
    `${window.location.origin}/custom-test?code=${encodeURIComponent(code)}`;
  const [openResultsId, setOpenResultsId] = useState<string | null>(null);
  const [testSearch, setTestSearch] = useState("");

  const { data: tests = [], isLoading: isTestsLoading } = useQuery<any[]>({
    queryKey: ["/api/school/tests"],
    queryFn: async () => {
      const res = await authFetch("/api/school/tests");
      if (!res.ok) throw new Error("Failed to fetch school tests");
      return res.json();
    },
  });

  const { data: testDetails } = useQuery<any>({
    queryKey: [`/api/school/tests/${selectedTestId}`],
    enabled: Boolean(selectedTestId),
    queryFn: async () => {
      const res = await authFetch(`/api/school/tests/${selectedTestId}`);
      if (!res.ok) throw new Error("Failed to fetch test details");
      return res.json();
    },
  });

  const manualEditMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await authFetch(
        `/api/school/tests/${data.testId}/question/${data.questionId}/edit`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(payload.error || "Could not update question");
      return payload;
    },
    onSuccess: () => {
      toast({
        title: "Question Updated!",
        description: "Your changes have been saved successfully.",
      });
      queryClient.invalidateQueries({
        queryKey: [`/api/school/tests/${selectedTestId}`],
      });
      setShowManualEditDialog(false);
      setEditingQuestion(null);
    },
    onError: (error: any) =>
      toast({
        variant: "destructive",
        title: "Update failed",
        description: error.message || "Could not update question",
      }),
  });

  const aiEditMutation = useMutation({
    mutationFn: async (data: {
      testId: string;
      questionId: string;
      feedback: string;
    }) => {
      const response = await authFetch(
        `/api/school/tests/${data.testId}/question/${data.questionId}/ai-edit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ feedback: data.feedback }),
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(payload.error || "Could not improve question with AI");
      return payload;
    },
    onSuccess: () => {
      toast({
        title: "Question Improved!",
        description: "AI has updated the question based on your feedback.",
      });
      queryClient.invalidateQueries({
        queryKey: [`/api/school/tests/${selectedTestId}`],
      });
      setShowAIEditDialog(false);
      setEditingQuestion(null);
      setAIEditFeedback("");
    },
    onError: (error: any) =>
      toast({
        variant: "destructive",
        title: "AI Edit failed",
        description: error.message || "Could not improve question with AI",
      }),
  });

  const selectedReuseTest = tests.find(
    (test: any) => test.id === selectedReuseTestId,
  );
  const filteredReuseTests = tests.filter((test: any) => {
    const query = reuseSearch.trim().toLowerCase();
    if (!query) return true;
    return [test.title, test.subject, test.shareCode, test.teacherName].some(
      (value) =>
        String(value || "")
          .toLowerCase()
          .includes(query),
    );
  });

  const reuseSchoolTest = async () => {
    const test = selectedReuseTest;
    const newTitle = reuseTitle.trim();
    if (!test) return;
    if (newTitle.length < 3) {
      toast({
        variant: "destructive",
        title: "Test title required",
        description: "Enter a title with at least 3 characters.",
      });
      return;
    }
    if (!test.teacherId) {
      toast({
        variant: "destructive",
        title: "Teacher required",
        description:
          "This test has no assigned teacher. Assign an active teacher before reusing it.",
      });
      return;
    }
    setIsReusingTest(true);
    try {
      const res = await authFetch(`/api/school/tests/${test.id}/reuse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle, teacherId: test.teacherId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Could not reuse test");
      queryClient.invalidateQueries({ queryKey: ["/api/school/tests"] });
      setShowReuseDialog(false);
      setSelectedReuseTestId(null);
      setReuseSearch("");
      toast({
        title: "Test reused successfully",
        description: `Copied ${data.questionsCopied} questions. New share code: ${data.test.shareCode}`,
      });
      setSelectedTestId(data.test.id);
      setShowQuestionsDialog(true);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Reuse failed",
        description: error?.message || "Could not reuse test",
      });
    } finally {
      setIsReusingTest(false);
    }
  };

  const preferredLanguage =
    profile?.default_language === "hindi" ||
    (i18n.language && i18n.language.toLowerCase().startsWith("hi"))
      ? "hindi"
      : "english";

  const form = useForm<TestForm>({
    resolver: zodResolver(testSchema),
    defaultValues: {
      title: "",
      subject: "",
      teacherId: "",
      language: preferredLanguage,
      classLevel: 9,
      difficulty: "medium",
      durationMinutes: 30,
      topic1: "",
      topic2: "",
      numQuestions: 10,
      testType: "mcq",
      gptModel: "gpt-4o",
      instructions: "",
    },
  });

  const formPreview = useWatch({ control: form.control });
  const [selectedTopicsByChapter, setSelectedTopicsByChapter] = useState<
    Record<number, string[]>
  >({});
  const [expandedChapters, setExpandedChapters] = useState<number[]>([]);
  const [chapterSearch, setChapterSearch] = useState("");
  const [customEasyPct, setCustomEasyPct] = useState<number>(30);
  const [customMediumPct, setCustomMediumPct] = useState<number>(40);
  const [customHardPct, setCustomHardPct] = useState<number>(30);

  const previewClassLevel = formPreview?.classLevel ?? 9;
  const curriculumSubject = useMemo(
    () => findCurriculumSubject(previewClassLevel, formPreview?.subject),
    [previewClassLevel, formPreview?.subject],
  );

  const selectedCurriculumTopics = useMemo(() => {
    if (!curriculumSubject) return [];
    return curriculumSubject.chapters.flatMap(
      (ch) => selectedTopicsByChapter[ch.chapter_no] ?? [],
    );
  }, [curriculumSubject, selectedTopicsByChapter]);

  useEffect(() => {
    setSelectedTopicsByChapter({});
    setExpandedChapters([]);
    setChapterSearch("");
  }, [previewClassLevel, formPreview?.subject]);

  const generateTestMutation = useMutation({
    mutationFn: async (data: TestForm) => {
      if (data.difficulty === "custom") {
        const totalPct = Math.round(
          Number(customEasyPct) +
            Number(customMediumPct) +
            Number(customHardPct),
        );
        if (totalPct !== 100) {
          throw new Error(
            `Custom difficulty percentages must total 100% (currently ${totalPct}%).`,
          );
        }
      }

      if (!curriculumSubject) {
        throw new Error("Please select a valid Class (6–10) and Subject.");
      }

      const selectedCoverage = curriculumSubject.chapters.flatMap((chapter) => {
        const selectedTopics =
          selectedTopicsByChapter[chapter.chapter_no] ?? [];
        return selectedTopics.length ? [{ chapter, selectedTopics }] : [];
      });

      if (selectedCoverage.length === 0) {
        throw new Error("Please select at least one chapter or subtopic.");
      }

      const curriculumSelection: CurriculumSelection = {
        board: "CBSE",
        classLevel: data.classLevel,
        subject: curriculumSubject.subject,
        selectedChapters: selectedCoverage.map(
          ({ chapter, selectedTopics }) => ({
            chapterNumber: chapter.chapter_no,
            chapterTitle: chapter.title,
            chapterTopics: getChapterTopics(chapter),
            selectedTopics,
          }),
        ),
      };

      const optionalTopics = [data.topic1, data.topic2]
        .map((tp) => tp?.trim() || "")
        .filter(Boolean);

      const topics = [
        ...selectedCoverage.flatMap(({ selectedTopics }) => selectedTopics),
        ...optionalTopics,
      ].join(", ");

      const payload = {
        title: data.title,
        subject: data.subject,
        teacherId: data.teacherId,
        language: data.language,
        classLevel: data.classLevel,
        difficulty: data.difficulty,
        ...(data.difficulty === "custom"
          ? {
              customDifficultyPercentages: {
                easy: Number(customEasyPct),
                medium: Number(customMediumPct),
                hard: Number(customHardPct),
              },
            }
          : {}),
        durationMinutes: data.durationMinutes,
        syllabus: topics,
        optionalTopics,
        curriculumSelection,
        numQuestions: data.numQuestions,
        testType: data.testType,
        gptModel: data.gptModel,
        instructions: data.instructions,
      };

      const res = await authFetch("/api/school/generate-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!res.ok) {
        throw new Error(result?.error || "Failed to generate school test");
      }
      return result;
    },
    onSuccess: (result: any) => {
      toast({
        title: "School Test Generated!",
        description: `Created ${result.questionsGenerated} questions. Share code: ${result.test.shareCode}`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/school/tests"] });
      form.reset();
      setSelectedTopicsByChapter({});
      setShowTestForm(false);
      setSelectedTestId(result.test.id);
      setShowQuestionsDialog(true);
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Generation Failed",
        description: err?.message || "Could not generate test",
      });
    },
  });

  async function downloadQuestionPaper(testId: string) {
    try {
      const res = await authFetch(`/api/school/tests/${testId}`);
      if (!res.ok) throw new Error("Failed to fetch test data");
      const data = await res.json();
      const lang = (
        data.test.language ||
        preferredLanguage ||
        "english"
      ).toLowerCase();
      const normalizeOptions = (value: any) => {
        if (Array.isArray(value)) return value;
        if (typeof value === "string") {
          try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) return parsed;
          } catch {
            return value
              .split(/\r?\n|,/)
              .map((entry) => entry.trim())
              .filter(Boolean);
          }
        }
        return [];
      };

      await generateQuizPdf({
        title: data.test.title || "Question Paper",
        subject: getSubjectLabel(data.test.subject, t),
        classLevel: data.test.classLevel || "—",
        difficulty: String(
          t(`difficulty.${data.test.difficulty}`, data.test.difficulty),
        ),
        language: lang,
        shareCode: data.test.shareCode || "NA",
        fileName: `${(data.test.title || "school-test").replace(/[\\/:*?"<>|]+/g, "-")}.pdf`,
        labels: {
          appName: "MCQGyaan AI",
          questionPaper: t("question_paper_title"),
          answerSheet: t("download_answer_sheet"),
          subject: t("result_subject"),
          class: t("class"),
          difficulty: t("difficulty_label"),
          totalQuestions: t("total_questions"),
          shareCode: t("share_code"),
          questions: t("questions"),
          question: t("question"),
          options: t("teacherDashboard.options"),
          correctAnswer: t("correct_answer"),
          explanation: t("explanation"),
          yourAnswer: t("your_answer"),
          notAnswered: t("not_answered"),
          page: t("page"),
          of: t("of"),
          generatedBy: t("generated_by"),
          company: "MCQGyaan AI",
          website: getClientAppUrl(),
          correct: t("correct"),
          incorrect: t("incorrect"),
          score: t("score"),
          percentage: t("percentage"),
        },
        questions: (data.questions || []).map((q: any) => ({
          question: q.question,
          options: normalizeOptions(q.options),
          correctAnswer: getLocalizedText(
            q.correctAnswer || q.correctOption,
            lang,
          ),
          explanation: q.explanation,
        })),
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "PDF Error",
        description: err?.message || "Failed to generate PDF",
      });
    }
  }

  async function downloadStudentSubmissionPdf(testId: string, submission: any) {
    try {
      const response = await authFetch(`/api/school/tests/${testId}`);
      if (!response.ok) throw new Error("Unable to load this test submission");
      const schoolData = await response.json();
      const test = schoolData.test || {};
      const submissionList = schoolData.submissions || [];
      const fullSubmission =
        submissionList.find(
          (item: any) => String(item.id) === String(submission.id),
        ) || submission;
      const language = String(
        test.language || preferredLanguage || "english",
      ).toLowerCase();
      const questions = buildSubmissionPdfQuestions(
        schoolData.questions || [],
        fullSubmission.answers,
        language,
      );
      const totalQuestions =
        Number(
          fullSubmission.totalQuestions ??
            fullSubmission.total_questions ??
            questions.length,
        ) || questions.length;
      const score = Number(fullSubmission.score || 0) / 10;
      const percentage =
        totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
      const submittedAt =
        fullSubmission.endTime ||
        fullSubmission.end_time ||
        fullSubmission.createdAt ||
        fullSubmission.created_at;
      const submittedDate =
        submittedAt && !Number.isNaN(new Date(submittedAt).getTime())
          ? new Date(submittedAt).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            })
          : "Not available";
      const studentName =
        fullSubmission.studentName || fullSubmission.student_name || "Student";
      const safeTitle = String(test.title || "Student Submission").replace(
        /[\\/:*?"<>|]+/g,
        "-",
      );
      const safeStudent = String(studentName).replace(/[\\/:*?"<>|]+/g, "-");
      const correctCount = questions.filter(
        (question) => question.isCorrect,
      ).length;

      await generateQuizPdf({
        title: test.title || "Student Submission",
        subject: getSubjectLabel(test.subject, t),
        classLevel: test.classLevel || test.class_level || "—",
        difficulty: String(
          t(`difficulty.${test.difficulty}`, test.difficulty || "General"),
        ),
        language,
        shareCode: test.shareCode || test.share_code || "NA",
        studentName,
        submissionDate: submittedDate,
        mode: "answers",
        scoreSummary: {
          score,
          maxScore: totalQuestions,
          percentage,
          correctAnswers: correctCount,
        },
        fileName: `${safeTitle}-${safeStudent}-submission.pdf`,
        labels: {
          appName: "MCQGyaan AI",
          questionPaper: t("question_paper_title"),
          answerSheet: t("download_answer_sheet"),
          subject: t("result_subject"),
          class: t("class"),
          difficulty: t("difficulty_label"),
          totalQuestions: t("total_questions"),
          shareCode: t("share_code"),
          questions: t("questions"),
          question: t("question"),
          options: t("teacherDashboard.options"),
          correctAnswer: t("correct_answer"),
          explanation: t("explanation"),
          yourAnswer: t("your_answer"),
          notAnswered: t("not_answered"),
          page: t("page"),
          of: t("of"),
          generatedBy: t("generated_by"),
          company: "MCQGyaan AI",
          website: getClientAppUrl(),
          correct: t("correct"),
          incorrect: t("incorrect"),
          score: t("score"),
          percentage: t("percentage"),
        },
        questions,
      });
      toast({
        title: "Submission PDF downloaded",
        description: `${studentName}'s answer report is ready.`,
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "PDF Error",
        description: error?.message || "Failed to download submission PDF",
      });
    }
  }

  function handleLogout() {
    clearAuthSession();
    navigate("/school-login", { replace: true });
  }

  // Exclude soft-deleted accounts from all dashboard totals, filters, and management lists.
  const visibleTeachers = teachers.filter(
    (teacher) => teacher.status !== "deleted",
  );
  const visibleStudents = students.filter(
    (student) => student.status !== "deleted",
  );

  const teacherSubjects = useMemo(() => {
    const set = new Set<string>();
    visibleTeachers.forEach((t) => {
      if (t.subject?.trim()) set.add(t.subject.trim());
    });
    return Array.from(set).sort();
  }, [teachers]);

  const studentSections = useMemo(() => {
    const set = new Set<string>();
    visibleStudents.forEach((s) => {
      if (s.section?.trim()) set.add(s.section.trim().toUpperCase());
    });
    return Array.from(set).sort();
  }, [students]);

  const filteredTeachers = visibleTeachers.filter((tch) => {
    const matchesText =
      (tch.full_name || "")
        .toLowerCase()
        .includes(teacherSearch.toLowerCase()) ||
      (tch.subject || "").toLowerCase().includes(teacherSearch.toLowerCase());
    const matchesSubject =
      teacherSubjectFilter === "all" ||
      (tch.subject || "").trim().toLowerCase() ===
        teacherSubjectFilter.toLowerCase();
    const statusVal = tch.status === "inactive" ? "inactive" : "active";
    const matchesStatus =
      teacherStatusFilter === "all" || statusVal === teacherStatusFilter;
    return matchesText && matchesSubject && matchesStatus;
  });

  const filteredStudents = visibleStudents.filter((stu) => {
    const matchesText =
      (stu.full_name || "")
        .toLowerCase()
        .includes(studentSearch.toLowerCase()) ||
      (stu.roll_number || "")
        .toLowerCase()
        .includes(studentSearch.toLowerCase()) ||
      (stu.email || "").toLowerCase().includes(studentSearch.toLowerCase());
    const matchesClass =
      studentClassFilter === "all" ||
      String(stu.class_level) === studentClassFilter;
    const matchesSection =
      studentSectionFilter === "all" ||
      (stu.section || "").trim().toUpperCase() === studentSectionFilter;
    const statusVal = stu.status === "inactive" ? "inactive" : "active";
    const matchesStatus =
      studentStatusFilter === "all" || statusVal === studentStatusFilter;
    return matchesText && matchesClass && matchesSection && matchesStatus;
  });

  const filteredTests = tests.filter(
    (tst) =>
      (tst.title || "").toLowerCase().includes(testSearch.toLowerCase()) ||
      (tst.subject || "").toLowerCase().includes(testSearch.toLowerCase()) ||
      (tst.shareCode || "").toLowerCase().includes(testSearch.toLowerCase()),
  );

  if (isProfileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-white/85 dark:bg-slate-900/85 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base sm:text-lg tracking-tight">
                  {profile?.school_name || "School Admin Panel"}
                </span>
                <Badge className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] uppercase">
                  {profile?.board || "CBSE"}
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Isolated School Workspace • {profile?.email}
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-xl"
          >
            <LogOut className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Logout</span>
          </Button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Summary Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="rounded-2xl border-slate-200 dark:border-slate-800">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-slate-400">
                  School Tests
                </p>
                <p className="text-3xl font-black mt-1">{tests.length}</p>
              </div>
              <div className="p-3 rounded-2xl bg-blue-50 text-blue-600">
                <Sparkles className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-slate-200 dark:border-slate-800">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-slate-400">
                  Teachers
                </p>
                <p className="text-3xl font-black mt-1">
                  {visibleTeachers.length}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-indigo-50 text-indigo-600">
                <GraduationCap className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-slate-200 dark:border-slate-800">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-slate-400">
                  Students
                </p>
                <p className="text-3xl font-black mt-1">
                  {visibleStudents.length}
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-600">
                <Users className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <Button
            variant={activeTab === "tests" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("tests")}
            className="rounded-xl font-bold text-xs"
          >
            <BookOpen className="h-4 w-4 mr-1.5" />
            Test Generation ({tests.length})
          </Button>
          <Button
            variant={activeTab === "teachers" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("teachers")}
            className="rounded-xl font-bold text-xs"
          >
            <GraduationCap className="h-4 w-4 mr-1.5" />
            Teachers ({visibleTeachers.length})
          </Button>
          <Button
            variant={activeTab === "students" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("students")}
            className="rounded-xl font-bold text-xs"
          >
            <Users className="h-4 w-4 mr-1.5" />
            Students ({visibleStudents.length})
          </Button>
          <Button
            variant={activeTab === "trash" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("trash")}
            className="rounded-xl font-bold text-xs"
          >
            <Trash2 className="h-4 w-4 mr-1.5" />
            Trash ({trashedStudents.length})
          </Button>
          <Button
            variant={activeTab === "settings" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("settings")}
            className="rounded-xl font-bold text-xs"
          >
            <Settings className="h-4 w-4 mr-1.5" />
            School Profile & Settings
          </Button>
        </div>

        {/* --- TAB 1: TEST GENERATION --- */}
        {activeTab === "tests" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-extrabold">School Custom Tests</h2>
                <p className="text-xs text-slate-500">
                  Generate CBSE curriculum assessments saved exclusively to your
                  school&apos;s database tables.
                </p>
              </div>
              {!showTestForm && (
                <Button
                  onClick={() => setShowTestForm(true)}
                  className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-bold"
                >
                  <Plus className="h-4 w-4 mr-1.5" />
                  Create School Test
                </Button>
              )}
            </div>

            {showTestForm && (
              <Card className="rounded-3xl border-blue-100 dark:border-slate-800 shadow-lg">
                <CardHeader className="border-b border-slate-100 dark:border-slate-800">
                  <CardTitle className="text-lg font-extrabold">
                    Create Custom School Test
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Select Class (6–10), Subject, Difficulty mix, and CBSE
                    chapters/subtopics.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <Form {...form}>
                    <form
                      onSubmit={form.handleSubmit((data) =>
                        setPendingGenerateData(data),
                      )}
                      className="space-y-5"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <FormField
                          control={form.control}
                          name="title"
                          render={({ field }) => (
                            <FormItem className="lg:col-span-2">
                              <FormLabel className="text-xs font-bold">
                                Test Title
                              </FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="e.g., Mid-Term Mathematics Assessment"
                                  className="rounded-xl"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="subject"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">
                                Subject
                              </FormLabel>
                              <Select
                                onValueChange={field.onChange}
                                value={field.value}
                              >
                                <FormControl>
                                  <SelectTrigger className="rounded-xl">
                                    <SelectValue placeholder="Select Subject" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {SUBJECTS.map((s) => (
                                    <SelectItem key={s.value} value={s.value}>
                                      {s.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="teacherId"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">
                                Teacher
                              </FormLabel>
                              <Select
                                onValueChange={field.onChange}
                                value={field.value}
                                disabled={
                                  isTeachersLoading ||
                                  activeTeachers.length === 0
                                }
                              >
                                <FormControl>
                                  <SelectTrigger className="rounded-xl">
                                    <SelectValue
                                      placeholder={
                                        isTeachersLoading
                                          ? "Loading teachers..."
                                          : activeTeachers.length === 0
                                            ? "No active teachers available"
                                            : "Select Teacher"
                                      }
                                    />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {activeTeachers.map((teacher) => (
                                    <SelectItem
                                      key={teacher.id}
                                      value={teacher.id}
                                    >
                                      {teacher.full_name || teacher.fullName}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="classLevel"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">
                                Class Standard
                              </FormLabel>
                              <Select
                                onValueChange={(v) =>
                                  field.onChange(parseInt(v, 10))
                                }
                                value={field.value.toString()}
                              >
                                <FormControl>
                                  <SelectTrigger className="rounded-xl">
                                    <SelectValue />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {[6, 7, 8, 9, 10].map((cls) => (
                                    <SelectItem
                                      key={cls}
                                      value={cls.toString()}
                                    >
                                      Class {cls}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="difficulty"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">
                                Difficulty
                              </FormLabel>
                              <Select
                                onValueChange={field.onChange}
                                value={field.value}
                              >
                                <FormControl>
                                  <SelectTrigger className="rounded-xl">
                                    <SelectValue />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="easy">
                                    Easy (80% E / 10% M / 10% H)
                                  </SelectItem>
                                  <SelectItem value="medium">
                                    Medium (35% E / 50% M / 15% H)
                                  </SelectItem>
                                  <SelectItem value="hard">
                                    Hard (35% E / 15% M / 50% H)
                                  </SelectItem>
                                  <SelectItem value="custom">
                                    Custom (Set % Mix)
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="durationMinutes"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">
                                Duration
                              </FormLabel>
                              <Select
                                onValueChange={(v) =>
                                  field.onChange(parseInt(v, 10))
                                }
                                value={field.value.toString()}
                              >
                                <FormControl>
                                  <SelectTrigger className="rounded-xl">
                                    <SelectValue />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {[10, 15, 30, 60, 90].map((m) => (
                                    <SelectItem key={m} value={m.toString()}>
                                      {m} mins
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="numQuestions"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">
                                Questions (5–50)
                              </FormLabel>
                              <FormControl>
                                <Input
                                  type="number"
                                  min={5}
                                  max={50}
                                  className="rounded-xl"
                                  {...field}
                                  onChange={(e) =>
                                    field.onChange(
                                      parseInt(e.target.value, 10) || 10,
                                    )
                                  }
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="language"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-bold">
                                Language
                              </FormLabel>
                              <Select
                                onValueChange={field.onChange}
                                value={field.value}
                              >
                                <FormControl>
                                  <SelectTrigger className="rounded-xl">
                                    <SelectValue />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="english">
                                    English
                                  </SelectItem>
                                  <SelectItem value="hindi">Hindi</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      {formPreview?.difficulty === "custom" && (
                        <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase text-indigo-900 dark:text-indigo-200">
                              Custom Difficulty Percentage Mix
                            </span>
                            <Badge
                              variant={
                                Math.round(
                                  customEasyPct +
                                    customMediumPct +
                                    customHardPct,
                                ) === 100
                                  ? "default"
                                  : "destructive"
                              }
                            >
                              Total:{" "}
                              {Math.round(
                                customEasyPct + customMediumPct + customHardPct,
                              )}
                              %
                            </Badge>
                          </div>
                          <div className="grid grid-cols-3 gap-3">
                            {[
                              {
                                label: "Easy (%)",
                                val: customEasyPct,
                                set: setCustomEasyPct,
                              },
                              {
                                label: "Medium (%)",
                                val: customMediumPct,
                                set: setCustomMediumPct,
                              },
                              {
                                label: "Hard (%)",
                                val: customHardPct,
                                set: setCustomHardPct,
                              },
                            ].map((item) => (
                              <div key={item.label}>
                                <label className="text-xs font-semibold block mb-1">
                                  {item.label}
                                </label>
                                <Select
                                  value={item.val.toString()}
                                  onValueChange={(v) => item.set(Number(v))}
                                >
                                  <SelectTrigger className="rounded-xl bg-white dark:bg-slate-900">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {[
                                      0, 10, 20, 30, 40, 50, 60, 70, 80, 90,
                                      100,
                                    ].map((pct) => (
                                      <SelectItem
                                        key={pct}
                                        value={pct.toString()}
                                      >
                                        {pct}%
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Chapters & Subtopics */}
                      <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold">
                              CBSE Chapters & Subtopics (
                              {selectedCurriculumTopics.length} selected)
                            </p>
                            <p className="text-xs text-slate-500">
                              {curriculumSubject
                                ? `NCERT Textbook: ${getSubjectTextbook(curriculumSubject)}`
                                : "Select Class (6–10) and Subject above."}
                            </p>
                          </div>
                          {curriculumSubject && (
                            <Input
                              value={chapterSearch}
                              onChange={(e) => setChapterSearch(e.target.value)}
                              placeholder="Search chapters..."
                              className="w-full sm:w-56 h-8 text-xs rounded-xl bg-white dark:bg-slate-900"
                            />
                          )}
                        </div>

                        {curriculumSubject && (
                          <div className="max-h-72 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-2.5 pr-1">
                            {curriculumSubject.chapters
                              .filter((ch) => {
                                const q = chapterSearch.trim().toLowerCase();
                                if (!q) return true;
                                return (
                                  ch.title.toLowerCase().includes(q) ||
                                  getChapterTopics(ch).some((tp) =>
                                    tp.toLowerCase().includes(q),
                                  )
                                );
                              })
                              .map((chapter) => {
                                const chTopics = getChapterTopics(chapter);
                                const selectedList =
                                  selectedTopicsByChapter[chapter.chapter_no] ??
                                  [];
                                const allSelected =
                                  chTopics.length > 0 &&
                                  selectedList.length === chTopics.length;
                                const isExpanded = expandedChapters.includes(
                                  chapter.chapter_no,
                                );

                                return (
                                  <div
                                    key={chapter.chapter_no}
                                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedChapters((prev) =>
                                            prev.includes(chapter.chapter_no)
                                              ? prev.filter(
                                                  (id) =>
                                                    id !== chapter.chapter_no,
                                                )
                                              : [...prev, chapter.chapter_no],
                                          )
                                        }
                                        className="flex items-start gap-2 text-left flex-1"
                                      >
                                        {isExpanded ? (
                                          <ChevronUp className="h-4 w-4 mt-0.5 shrink-0" />
                                        ) : (
                                          <ChevronDown className="h-4 w-4 mt-0.5 shrink-0" />
                                        )}
                                        <div>
                                          <span className="text-[10px] font-bold uppercase text-slate-400">
                                            Ch {chapter.chapter_no}
                                          </span>
                                          <p className="text-xs font-bold">
                                            {chapter.title}
                                          </p>
                                        </div>
                                      </button>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant={
                                          allSelected ? "default" : "outline"
                                        }
                                        className="h-7 text-[11px] px-2 rounded-lg"
                                        onClick={() =>
                                          setSelectedTopicsByChapter(
                                            (prev) => ({
                                              ...prev,
                                              [chapter.chapter_no]: allSelected
                                                ? []
                                                : [...chTopics],
                                            }),
                                          )
                                        }
                                      >
                                        {allSelected ? "Clear" : "Select All"}
                                      </Button>
                                    </div>

                                    {isExpanded && (
                                      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                                        {chTopics.map((topicName) => {
                                          const checked =
                                            selectedList.includes(topicName);
                                          return (
                                            <label
                                              key={topicName}
                                              className="flex items-start gap-2 text-xs py-1 cursor-pointer"
                                            >
                                              <Checkbox
                                                checked={checked}
                                                onCheckedChange={() =>
                                                  setSelectedTopicsByChapter(
                                                    (prev) => {
                                                      const curr =
                                                        prev[
                                                          chapter.chapter_no
                                                        ] ?? [];
                                                      const next =
                                                        curr.includes(topicName)
                                                          ? curr.filter(
                                                              (x) =>
                                                                x !== topicName,
                                                            )
                                                          : [
                                                              ...curr,
                                                              topicName,
                                                            ];
                                                      return {
                                                        ...prev,
                                                        [chapter.chapter_no]:
                                                          next,
                                                      };
                                                    },
                                                  )
                                                }
                                              />
                                              <span>{topicName}</span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                          <FormField
                            control={form.control}
                            name="topic1"
                            render={({ field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input
                                    placeholder="Optional Focus Topic 1"
                                    className="rounded-xl bg-white dark:bg-slate-900"
                                    {...field}
                                  />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="topic2"
                            render={({ field }) => (
                              <FormItem>
                                <FormControl>
                                  <Input
                                    placeholder="Optional Focus Topic 2"
                                    className="rounded-xl bg-white dark:bg-slate-900"
                                    {...field}
                                  />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                        </div>
                      </div>

                      <FormField
                        control={form.control}
                        name="instructions"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-bold">
                              Instructions (Optional)
                            </FormLabel>
                            <FormControl>
                              <Textarea
                                placeholder="Any special instructions for question generation..."
                                className="rounded-xl"
                                {...field}
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />

                      <div className="flex items-center gap-3">
                        <Button
                          type="submit"
                          disabled={generateTestMutation.isPending}
                          className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold"
                        >
                          {generateTestMutation.isPending ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              Generating Test...
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-4 w-4 mr-2" />
                              Generate Test
                            </>
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setShowTestForm(false)}
                          className="rounded-xl"
                        >
                          Cancel
                        </Button>
                      </div>
                    </form>
                  </Form>
                </CardContent>
              </Card>
            )}

            {/* Generated Tests List */}
            <div className="flex items-center justify-between gap-3">
              <div className="relative w-full sm:w-72">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={testSearch}
                  onChange={(e) => setTestSearch(e.target.value)}
                  placeholder="Search tests or share code..."
                  className="pl-9 rounded-xl h-9 text-xs bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            {isTestsLoading ? (
              <div className="p-8 text-center">
                <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
              </div>
            ) : filteredTests.length === 0 ? (
              <Card className="rounded-2xl p-8 text-center text-xs text-slate-500">
                No school tests generated yet. Click &quot;Create School
                Test&quot; to begin.
              </Card>
            ) : (
              <div className="grid gap-4">
                {filteredTests.map((tst) => (
                  <Card
                    key={tst.id}
                    className="rounded-2xl border-slate-200 dark:border-slate-800"
                  >
                    <CardContent className="p-5 flex flex-col gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-base">{tst.title}</h3>
                          <Badge variant="secondary" className="text-[10px]">
                            {tst.subject} • Class {tst.classLevel}
                          </Badge>
                          <Badge
                            variant="outline"
                            className="text-[10px] capitalize"
                          >
                            {tst.difficulty}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 flex items-center gap-3">
                          <span>{tst.numQuestions} Questions</span>
                          {tst.teacherName && (
                            <span>Teacher: {tst.teacherName}</span>
                          )}
                          <span className="flex items-center gap-1">
                            <Clock3 className="h-3 w-3" /> {tst.durationMinutes}{" "}
                            mins
                          </span>
                          {tst.shareCode && (
                            <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                              Code: {tst.shareCode}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedTestId(tst.id);
                            setShowQuestionsDialog(true);
                          }}
                          className="rounded-xl text-xs"
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" />
                          View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => downloadQuestionPaper(tst.id)}
                          className="rounded-xl text-xs"
                        >
                          <Download className="h-3.5 w-3.5 mr-1" />
                          PDF
                        </Button>
                        {tst.shareCode && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={async () => {
                                await navigator.clipboard.writeText(
                                  tst.shareCode,
                                );
                                setCopiedCodeId(tst.id);
                                setTimeout(() => setCopiedCodeId(null), 2000);
                                toast({
                                  title: "Copied",
                                  description: `Share code ${tst.shareCode} copied`,
                                });
                              }}
                              className="rounded-xl text-xs"
                            >
                              {copiedCodeId === tst.id ? (
                                <Check className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5 mr-1" />
                              )}
                              Copy Code
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={async () => {
                                const url = getTestShareUrl(tst.shareCode);
                                await navigator.clipboard.writeText(url);
                                toast({
                                  title: "Test link copied",
                                  description: url,
                                });
                              }}
                              className="rounded-xl text-xs"
                            >
                              <Copy className="h-3.5 w-3.5 mr-1" />
                              Copy Test Link
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const url = getTestShareUrl(tst.shareCode);
                                const msg = `School Test: ${tst.title}\nOpen test: ${url}`;
                                window.open(
                                  `https://wa.me/?text=${encodeURIComponent(msg)}`,
                                  "_blank",
                                );
                              }}
                              className="rounded-xl text-xs text-green-600"
                            >
                              <MessageCircle className="h-3.5 w-3.5 mr-1" />
                              WhatsApp
                            </Button>
                          </>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedReuseTestId(tst.id);
                            setReuseTitle(`${tst.title} (Copy)`);
                            setReuseSearch("");
                            setShowReuseDialog(true);
                          }}
                          className="rounded-xl text-xs"
                        >
                          <Copy className="h-3.5 w-3.5 mr-1" /> Reuse Test
                        </Button>
                        <Button
                          variant={
                            openResultsId === tst.id ? "default" : "secondary"
                          }
                          size="sm"
                          onClick={() =>
                            setOpenResultsId(
                              openResultsId === tst.id ? null : tst.id,
                            )
                          }
                          className="rounded-xl text-xs"
                        >
                          <Users className="h-3.5 w-3.5 mr-1" />
                          {openResultsId === tst.id
                            ? "Hide Student Results"
                            : `Student Submissions (${tst.submissions?.length || 0})`}
                          {openResultsId === tst.id ? (
                            <ChevronUp className="h-3.5 w-3.5 ml-1" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 ml-1" />
                          )}
                        </Button>
                      </div>
                      {openResultsId === tst.id && (
                        <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                            Student Submissions ({tst.submissions?.length || 0})
                          </h4>
                          {tst.submissions?.length ? (
                            tst.submissions.map((sub: any) => (
                              <div
                                key={sub.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 text-xs"
                              >
                                <div>
                                  <p className="font-semibold">
                                    {sub.studentName ||
                                      sub.student_name ||
                                      "Student"}
                                  </p>
                                  <p className="text-slate-500">
                                    Submitted{" "}
                                    {sub.endTime || sub.end_time
                                      ? new Date(
                                          sub.endTime || sub.end_time,
                                        ).toLocaleString()
                                      : "Recently"}
                                  </p>
                                </div>
                                <div className="flex items-center gap-3">
                                  <div className="font-semibold">
                                    Score: {Number(sub.score || 0) / 10} /{" "}
                                    {sub.totalQuestions ||
                                      sub.total_questions ||
                                      tst.numQuestions}
                                  </div>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-8 rounded-lg text-[10px] font-semibold"
                                    onClick={() =>
                                      downloadStudentSubmissionPdf(tst.id, sub)
                                    }
                                    data-testid={`button-download-submission-${sub.id}`}
                                  >
                                    <Download className="w-3 h-3 mr-1 text-emerald-600" />
                                    Download PDF
                                  </Button>
                                </div>
                              </div>
                            ))
                          ) : (
                            <p className="text-xs text-slate-500 italic py-3">
                              No student submissions yet.
                            </p>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* --- TAB 2: TEACHERS (ADD, BULK EXCEL, FILTER, EDIT & STATUS TOGGLE — NO DELETE) --- */}
        {activeTab === "teachers" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="space-y-4">
              <Card className="rounded-3xl border-slate-200 dark:border-slate-800">
                <CardHeader>
                  <CardTitle className="text-base font-extrabold flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-blue-600" />
                    Add Teacher
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Add a faculty member to this school&apos;s isolated roster.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newTeacher.fullName.trim()) {
                        toast({
                          variant: "destructive",
                          title: "Teacher name is required",
                        });
                        return;
                      }
                      addTeacherMutation.mutate();
                    }}
                    className="space-y-3"
                  >
                    <div className="space-y-1">
                      <Label className="text-xs font-bold">Full Name *</Label>
                      <Input
                        required
                        value={newTeacher.fullName}
                        onChange={(e) =>
                          setNewTeacher({
                            ...newTeacher,
                            fullName: e.target.value,
                          })
                        }
                        placeholder="Teacher full name"
                        className="rounded-xl"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-bold">Subject</Label>
                      <Input
                        value={newTeacher.subject}
                        onChange={(e) =>
                          setNewTeacher({
                            ...newTeacher,
                            subject: e.target.value,
                          })
                        }
                        placeholder="e.g., Mathematics, Science"
                        className="rounded-xl"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-bold">Phone</Label>
                      <Input
                        type="tel"
                        pattern="[+()0-9 -]{7,20}"
                        value={newTeacher.phone}
                        onChange={(e) =>
                          setNewTeacher({
                            ...newTeacher,
                            phone: e.target.value,
                          })
                        }
                        placeholder="Phone"
                        className="rounded-xl"
                      />
                    </div>
                    <Button
                      type="submit"
                      disabled={addTeacherMutation.isPending}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold"
                    >
                      {addTeacherMutation.isPending
                        ? "Adding..."
                        : "Add Teacher"}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Bulk Excel Import for Teachers */}
              <Card className="rounded-3xl border-slate-200 dark:border-slate-800">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-extrabold flex items-center gap-2">
                    <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
                    Bulk Import Teachers (Excel)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Upload .xlsx or .xls with columns: full_name, subject, phone
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadExcelTemplate(
                        "school-teachers-template.xlsx",
                        "Teachers",
                        [
                          {
                            full_name: "Anita Sharma",
                            subject: "Mathematics",
                            phone: "9876543210",
                          },
                          {
                            full_name: "Rajesh Verma",
                            subject: "Science",
                            phone: "9876543211",
                          },
                        ],
                      )
                    }
                    className="w-full rounded-xl text-xs"
                  >
                    <Download className="h-3.5 w-3.5 mr-1.5" />
                    Download Sample Excel (.xlsx)
                  </Button>

                  <label className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 cursor-pointer text-xs font-bold text-blue-600">
                    <Upload className="h-3.5 w-3.5" />
                    {bulkTeachersMutation.isPending
                      ? "Importing..."
                      : "Upload Teachers Excel"}
                    <input
                      type="file"
                      accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                      disabled={bulkTeachersMutation.isPending}
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const parsed = await parseExcelRows(file);
                          if (parsed.length === 0) {
                            toast({
                              variant: "destructive",
                              title: "Empty or Invalid Excel File",
                              description:
                                "Ensure the first sheet has headers and at least one teacher row.",
                            });
                            return;
                          }
                          bulkTeachersMutation.mutate(parsed);
                        } catch {
                          toast({
                            variant: "destructive",
                            title: "Excel Read Error",
                            description:
                              "Could not read the selected Excel file.",
                          });
                        } finally {
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-2 space-y-4">
              {/* Search & Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div className="relative sm:col-span-2">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={teacherSearch}
                    onChange={(e) => setTeacherSearch(e.target.value)}
                    placeholder="Search teacher name or subject..."
                    className="pl-9 rounded-xl bg-white dark:bg-slate-900"
                  />
                </div>

                <Select
                  value={teacherSubjectFilter}
                  onValueChange={setTeacherSubjectFilter}
                >
                  <SelectTrigger className="rounded-xl bg-white dark:bg-slate-900 text-xs">
                    <SelectValue placeholder="All Subjects" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Subjects</SelectItem>
                    {teacherSubjects.map((subj) => (
                      <SelectItem key={subj} value={subj}>
                        {subj}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={teacherStatusFilter}
                  onValueChange={(v: "all" | "active" | "inactive") =>
                    setTeacherStatusFilter(v)
                  }
                >
                  <SelectTrigger className="rounded-xl bg-white dark:bg-slate-900 text-xs">
                    <SelectValue placeholder="All Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active Only</SelectItem>
                    <SelectItem value="inactive">Inactive Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {isTeachersLoading ? (
                <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
              ) : filteredTeachers.length === 0 ? (
                <Card className="rounded-2xl p-8 text-center text-xs text-slate-500">
                  No teachers match the current filters.
                </Card>
              ) : (
                <div className="grid gap-3">
                  {filteredTeachers.map((tch) => {
                    const isInactive = tch.status === "inactive";
                    return (
                      <Card
                        key={tch.id}
                        className={`rounded-2xl ${isInactive ? "opacity-70" : ""}`}
                      >
                        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-bold text-sm">
                                {tch.full_name}
                              </p>
                              <Badge
                                className={
                                  isInactive
                                    ? "bg-slate-100 text-slate-600 border-slate-200 text-[10px]"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]"
                                }
                              >
                                {isInactive ? "inactive" : "active"}
                              </Badge>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {tch.subject || "Faculty"}
                              {tch.phone ? ` • ${tch.phone}` : ""}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setEditingTeacher({
                                  id: tch.id,
                                  fullName: tch.full_name || "",
                                  subject: tch.subject || "",
                                  phone: tch.phone || "",
                                  status: isInactive ? "inactive" : "active",
                                })
                              }
                              className="h-8 rounded-xl text-xs"
                            >
                              <Pencil className="h-3.5 w-3.5 mr-1" />
                              Edit
                            </Button>

                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={updateTeacherMutation.isPending}
                              onClick={() =>
                                updateTeacherMutation.mutate({
                                  id: tch.id,
                                  fullName: tch.full_name,
                                  subject: tch.subject || "",
                                  phone: tch.phone || "",
                                  status: isInactive ? "active" : "inactive",
                                })
                              }
                              className="h-8 rounded-xl text-xs"
                            >
                              <Power className="h-3.5 w-3.5 mr-1" />
                              {isInactive ? "Activate" : "Deactivate"}
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              disabled={deleteTeacherMutation.isPending}
                              onClick={() =>
                                setDeleteConfirmation({
                                  type: "teacher",
                                  id: String(tch.id),
                                  fullName: tch.full_name,
                                })
                              }
                              className="h-8 rounded-xl text-xs"
                            >
                              <Trash2 className="h-3.5 w-3.5 mr-1" />
                              Delete
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* --- TAB 3: STUDENTS (ADD, BULK EXCEL, CLASS/SECTION/STATUS FILTERS, EDIT — NO DELETE) --- */}
        {activeTab === "students" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="space-y-4">
              <Card className="rounded-3xl border-slate-200 dark:border-slate-800">
                <CardHeader>
                  <CardTitle className="text-base font-extrabold flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-emerald-600" />
                    Add Student
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Enroll a student into this school&apos;s isolated student
                    table.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (
                        !newStudent.fullName.trim() ||
                        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
                          newStudent.email.trim(),
                        ) ||
                        !newStudent.rollNumber.trim() ||
                        !newStudent.section.trim() ||
                        ![6, 7, 8, 9, 10].includes(
                          Number(newStudent.classLevel),
                        ) ||
                        !["english", "hindi"].includes(newStudent.medium)
                      ) {
                        toast({
                          variant: "destructive",
                          title:
                            "Please complete all required student fields with valid values.",
                        });
                        return;
                      }
                      addStudentMutation.mutate();
                    }}
                    className="space-y-3"
                  >
                    <div className="space-y-1">
                      <Label className="text-xs font-bold">
                        Student Full Name *
                      </Label>
                      <Input
                        required
                        value={newStudent.fullName}
                        onChange={(e) =>
                          setNewStudent({
                            ...newStudent,
                            fullName: e.target.value,
                          })
                        }
                        placeholder="Student full name"
                        className="rounded-xl"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs font-bold">
                          Roll Number *
                        </Label>
                        <Input
                          required
                          value={newStudent.rollNumber}
                          onChange={(e) =>
                            setNewStudent({
                              ...newStudent,
                              rollNumber: e.target.value,
                            })
                          }
                          placeholder="e.g., 104"
                          className="rounded-xl"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-bold">Class *</Label>
                        <Select
                          value={newStudent.classLevel}
                          onValueChange={(v) =>
                            setNewStudent({ ...newStudent, classLevel: v })
                          }
                        >
                          <SelectTrigger className="rounded-xl">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[6, 7, 8, 9, 10].map((c) => (
                              <SelectItem key={c} value={String(c)}>
                                Class {c}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs font-bold">Section *</Label>
                        <Input
                          required
                          value={newStudent.section}
                          onChange={(e) =>
                            setNewStudent({
                              ...newStudent,
                              section: e.target.value,
                            })
                          }
                          placeholder="e.g., A"
                          className="rounded-xl"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-bold">Medium *</Label>
                        <Select
                          value={newStudent.medium}
                          onValueChange={(v) =>
                            setNewStudent({ ...newStudent, medium: v })
                          }
                        >
                          <SelectTrigger className="rounded-xl">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="english">English</SelectItem>
                            <SelectItem value="hindi">Hindi</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-bold">Email *</Label>
                      <Input
                        required
                        type="email"
                        value={newStudent.email}
                        onChange={(e) =>
                          setNewStudent({
                            ...newStudent,
                            email: e.target.value,
                          })
                        }
                        placeholder="student@email.com"
                        className="rounded-xl"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-bold">
                        Contact No. (Optional)
                      </Label>
                      <Input
                        type="tel"
                        value={newStudent.contactNo}
                        onChange={(e) =>
                          setNewStudent({
                            ...newStudent,
                            contactNo: e.target.value,
                          })
                        }
                        pattern="[+()0-9 -]{7,20}"
                        placeholder="Student contact number"
                        className="rounded-xl"
                      />
                    </div>
                    <Button
                      type="submit"
                      disabled={addStudentMutation.isPending}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold"
                    >
                      {addStudentMutation.isPending
                        ? "Adding..."
                        : "Add Student"}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Bulk Excel Import for Students */}
              <Card className="rounded-3xl border-slate-200 dark:border-slate-800">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-extrabold flex items-center gap-2">
                    <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                    Bulk Import Students (Excel)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Upload .xlsx or .xls with required columns: full_name,
                    email, roll_number, class_level, section, medium; optional:
                    contact_no
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadExcelTemplate(
                        "school-students-template.xlsx",
                        "Students",
                        [
                          {
                            full_name: "Aarav Singh",
                            roll_number: "101",
                            class_level: 9,
                            section: "A",
                            medium: "english",
                            email: "aarav@student.in",
                            contact_no: "9876543210",
                          },
                          {
                            full_name: "Diya Patel",
                            roll_number: "102",
                            class_level: 9,
                            section: "B",
                            medium: "hindi",
                            email: "diya@student.in",
                            contact_no: "9876543211",
                          },
                        ],
                      )
                    }
                    className="w-full rounded-xl text-xs"
                  >
                    <Download className="h-3.5 w-3.5 mr-1.5" />
                    Download Sample Excel (.xlsx)
                  </Button>

                  <label className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 cursor-pointer text-xs font-bold text-emerald-600">
                    <Upload className="h-3.5 w-3.5" />
                    {bulkStudentsMutation.isPending
                      ? "Importing..."
                      : "Upload Students Excel"}
                    <input
                      type="file"
                      accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                      disabled={bulkStudentsMutation.isPending}
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const parsed = await parseExcelRows(file);
                          if (parsed.length === 0) {
                            toast({
                              variant: "destructive",
                              title: "Empty or Invalid Excel File",
                              description:
                                "Ensure the first sheet has headers and at least one student row.",
                            });
                            return;
                          }
                          bulkStudentsMutation.mutate(parsed);
                        } catch {
                          toast({
                            variant: "destructive",
                            title: "Excel Read Error",
                            description:
                              "Could not read the selected Excel file.",
                          });
                        } finally {
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-2 space-y-4">
              {/* Search + Class, Section & Status Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                <div className="relative sm:col-span-2">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search name, roll no, email..."
                    className="pl-9 rounded-xl bg-white dark:bg-slate-900"
                  />
                </div>

                <Select
                  value={studentClassFilter}
                  onValueChange={setStudentClassFilter}
                >
                  <SelectTrigger className="rounded-xl bg-white dark:bg-slate-900 text-xs">
                    <SelectValue placeholder="All Classes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    {[6, 7, 8, 9, 10].map((c) => (
                      <SelectItem key={c} value={String(c)}>
                        Class {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={studentSectionFilter}
                  onValueChange={setStudentSectionFilter}
                >
                  <SelectTrigger className="rounded-xl bg-white dark:bg-slate-900 text-xs">
                    <SelectValue placeholder="All Sections" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sections</SelectItem>
                    {studentSections.map((sec) => (
                      <SelectItem key={sec} value={sec}>
                        Section {sec}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={studentStatusFilter}
                  onValueChange={(v: "all" | "active" | "inactive") =>
                    setStudentStatusFilter(v)
                  }
                >
                  <SelectTrigger className="rounded-xl bg-white dark:bg-slate-900 text-xs">
                    <SelectValue placeholder="All Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active Only</SelectItem>
                    <SelectItem value="inactive">Inactive Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {isStudentsLoading ? (
                <Loader2 className="h-6 w-6 animate-spin mx-auto text-emerald-600" />
              ) : filteredStudents.length === 0 ? (
                <Card className="rounded-2xl p-8 text-center text-xs text-slate-500">
                  No students match the current filters.
                </Card>
              ) : (
                <div className="grid gap-3">
                  {filteredStudents.map((stu) => {
                    const isInactive = stu.status === "inactive";
                    const isDeleted = stu.status === "deleted";
                    return (
                      <Card
                        key={stu.id}
                        className={`rounded-2xl ${isInactive || isDeleted ? "opacity-70" : ""}`}
                      >
                        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-bold text-sm">
                                {stu.full_name}
                              </p>
                              <Badge
                                variant="secondary"
                                className="text-[10px]"
                              >
                                {isDeleted
                                  ? "deleted"
                                  : isInactive
                                    ? "inactive"
                                    : "active"}
                              </Badge>
                              <Badge variant="outline" className="text-[10px]">
                                {stu.firebase_uid
                                  ? "Registered"
                                  : "Invitation pending"}
                              </Badge>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Class {stu.class_level}
                              {stu.section ? `-${stu.section}` : ""}{" "}
                              {stu.roll_number
                                ? `• Roll #${stu.roll_number}`
                                : ""}{" "}
                              • {stu.medium === "hindi" ? "Hindi" : "English"}{" "}
                              Medium
                              {stu.email ? ` • ${stu.email}` : ""}
                              {stu.contact_no ? ` • ${stu.contact_no}` : ""}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            {!isDeleted && (
                              <>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    setEditingStudent({
                                      id: stu.id,
                                      fullName: stu.full_name || "",
                                      email: stu.email || "",
                                      contactNo: stu.contact_no || "",
                                      rollNumber: stu.roll_number || "",
                                      classLevel: String(stu.class_level || 9),
                                      section: stu.section || "",
                                      medium:
                                        stu.medium === "hindi"
                                          ? "hindi"
                                          : "english",
                                      status: isInactive
                                        ? "inactive"
                                        : "active",
                                    })
                                  }
                                  className="h-8 rounded-xl text-xs"
                                >
                                  <Pencil className="h-3.5 w-3.5 mr-1" />
                                  Edit
                                </Button>

                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={updateStudentMutation.isPending}
                                  onClick={() =>
                                    updateStudentMutation.mutate({
                                      id: stu.id,
                                      fullName: stu.full_name,
                                      email: stu.email || "",
                                      contactNo: stu.contact_no || "",
                                      rollNumber: stu.roll_number || "",
                                      classLevel: Number(stu.class_level) || 9,
                                      section: stu.section || "",
                                      medium:
                                        stu.medium === "hindi"
                                          ? "hindi"
                                          : "english",
                                      status: isInactive
                                        ? "active"
                                        : "inactive",
                                    })
                                  }
                                  className="h-8 rounded-xl text-xs"
                                >
                                  <Power className="h-3.5 w-3.5 mr-1" />
                                  {isInactive ? "Activate" : "Deactivate"}
                                </Button>
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="sm"
                                  disabled={deleteStudentMutation.isPending}
                                  onClick={() =>
                                    setDeleteConfirmation({
                                      type: "student",
                                      id: String(stu.id),
                                      fullName: stu.full_name,
                                    })
                                  }
                                  className="h-8 rounded-xl text-xs"
                                >
                                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                                  Delete
                                </Button>
                              </>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* --- TAB 4: SCHOOL PROFILE & SETTINGS --- */}
        {activeTab === "trash" && (
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-extrabold flex items-center gap-2">
                <Trash2 className="h-5 w-5" /> Student Trash
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Deleted student profiles are permanently removed after 30 days.
                Previous test submissions and results are retained.
              </p>
            </div>
            {isTrashLoading ? (
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
            ) : trashedStudents.length === 0 ? (
              <Card className="rounded-2xl p-8 text-center text-xs text-slate-500">
                Trash is empty.
              </Card>
            ) : (
              <div className="grid gap-3">
                {trashedStudents.map((student) => (
                  <Card key={student.id} className="rounded-2xl">
                    <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-sm">{student.full_name}</p>
                        <p className="text-xs text-slate-500">
                          {student.email} · Class {student.class_level}
                          {student.section ? `-${student.section}` : ""}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Deleted{" "}
                          {student.deleted_at
                            ? new Date(student.deleted_at).toLocaleDateString()
                            : "—"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant="outline"
                          className="w-fit border-amber-300 text-amber-700"
                        >
                          {Number(student.days_remaining) <= 0
                            ? "Deletion pending"
                            : `${student.days_remaining} day(s) left`}
                        </Badge>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={
                            restoreStudentMutation.isPending ||
                            Number(student.days_remaining) <= 0
                          }
                          onClick={() =>
                            restoreStudentMutation.mutate({
                              id: String(student.id),
                            })
                          }
                        >
                          {restoreStudentMutation.isPending ? (
                            <Loader2 className="h-3.5 w-3.5 mr-1" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5 mr-1" />
                          )}
                          Restore
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "settings" && (
          <Card className="rounded-3xl border-slate-200 dark:border-slate-800 max-w-3xl">
            <CardHeader>
              <CardTitle className="text-lg font-extrabold">
                School Profile & Settings
              </CardTitle>
              <CardDescription className="text-xs">
                Manage your institution&apos;s profile stored in your dedicated
                school profile table.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateProfileMutation.mutate();
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-bold">School Name *</Label>
                    <Input
                      required
                      value={profileForm.schoolName}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          schoolName: e.target.value,
                        })
                      }
                      className="rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">Principal Name</Label>
                    <Input
                      value={profileForm.principalName}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          principalName: e.target.value,
                        })
                      }
                      placeholder="Principal full name"
                      className="rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">Board</Label>
                    <Select
                      value={profileForm.board}
                      onValueChange={(v) =>
                        setProfileForm({ ...profileForm, board: v })
                      }
                    >
                      <SelectTrigger className="rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CBSE">CBSE</SelectItem>
                        <SelectItem value="ICSE">ICSE</SelectItem>
                        <SelectItem value="State Board">State Board</SelectItem>
                        <SelectItem value="IB">IB</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">Phone</Label>
                    <Input
                      type="tel"
                      pattern="[+()0-9 -]{7,20}"
                      value={profileForm.phone}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          phone: e.target.value,
                        })
                      }
                      className="rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">
                      Default Test Language
                    </Label>
                    <Select
                      value={profileForm.defaultLanguage}
                      onValueChange={(v) =>
                        setProfileForm({ ...profileForm, defaultLanguage: v })
                      }
                    >
                      <SelectTrigger className="rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="english">English</SelectItem>
                        <SelectItem value="hindi">Hindi</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">City</Label>
                    <Input
                      value={profileForm.city}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, city: e.target.value })
                      }
                      className="rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">State</Label>
                    <Input
                      value={profileForm.state}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          state: e.target.value,
                        })
                      }
                      className="rounded-xl"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-bold">Address</Label>
                    <Textarea
                      value={profileForm.address}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          address: e.target.value,
                        })
                      }
                      rows={2}
                      className="rounded-xl"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={updateProfileMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold"
                >
                  <Save className="h-4 w-4 mr-1.5" />
                  {updateProfileMutation.isPending
                    ? "Saving..."
                    : "Save School Settings"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Edit Teacher Dialog */}
      <Dialog
        open={Boolean(editingTeacher)}
        onOpenChange={(open) => {
          if (!open) setEditingTeacher(null);
        }}
      >
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold">
              Edit Teacher
            </DialogTitle>
            <DialogDescription className="text-xs">
              Update faculty details or status (records cannot be deleted).
            </DialogDescription>
          </DialogHeader>
          {editingTeacher && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!editingTeacher.fullName.trim()) {
                  toast({
                    variant: "destructive",
                    title: "Teacher name is required",
                  });
                  return;
                }
                updateTeacherMutation.mutate(editingTeacher);
              }}
              className="space-y-3 pt-2"
            >
              <div className="space-y-1">
                <Label className="text-xs font-bold">Full Name *</Label>
                <Input
                  required
                  value={editingTeacher.fullName}
                  onChange={(e) =>
                    setEditingTeacher({
                      ...editingTeacher,
                      fullName: e.target.value,
                    })
                  }
                  className="rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Subject</Label>
                  <Input
                    value={editingTeacher.subject}
                    onChange={(e) =>
                      setEditingTeacher({
                        ...editingTeacher,
                        subject: e.target.value,
                      })
                    }
                    className="rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Phone</Label>
                  <Input
                    type="tel"
                    pattern="[+()0-9 -]{7,20}"
                    value={editingTeacher.phone}
                    onChange={(e) =>
                      setEditingTeacher({
                        ...editingTeacher,
                        phone: e.target.value,
                      })
                    }
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Status</Label>
                  <Select
                    value={editingTeacher.status}
                    onValueChange={(v: "active" | "inactive") =>
                      setEditingTeacher({ ...editingTeacher, status: v })
                    }
                  >
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingTeacher(null)}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={updateTeacherMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold"
                >
                  {updateTeacherMutation.isPending
                    ? "Saving..."
                    : "Save Changes"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Student Dialog */}
      <Dialog
        open={Boolean(editingStudent)}
        onOpenChange={(open) => {
          if (!open) setEditingStudent(null);
        }}
      >
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold">
              Edit Student
            </DialogTitle>
            <DialogDescription className="text-xs">
              Update student class, section, roll number, or status (records
              cannot be deleted).
            </DialogDescription>
          </DialogHeader>
          {editingStudent && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  !editingStudent.fullName.trim() ||
                  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
                    editingStudent.email.trim(),
                  ) ||
                  !editingStudent.rollNumber.trim() ||
                  !editingStudent.section.trim() ||
                  ![6, 7, 8, 9, 10].includes(
                    Number(editingStudent.classLevel),
                  ) ||
                  !["english", "hindi"].includes(editingStudent.medium)
                ) {
                  toast({
                    variant: "destructive",
                    title:
                      "Please complete all required student fields with valid values.",
                  });
                  return;
                }
                updateStudentMutation.mutate({
                  ...editingStudent,
                  classLevel: Number(editingStudent.classLevel),
                });
              }}
              className="space-y-3 pt-2"
            >
              <div className="space-y-1">
                <Label className="text-xs font-bold">Full Name *</Label>
                <Input
                  required
                  value={editingStudent.fullName}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      fullName: e.target.value,
                    })
                  }
                  className="rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Roll Number *</Label>
                  <Input
                    required
                    value={editingStudent.rollNumber}
                    onChange={(e) =>
                      setEditingStudent({
                        ...editingStudent,
                        rollNumber: e.target.value,
                      })
                    }
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Class *</Label>
                  <Select
                    required
                    value={String(editingStudent.classLevel)}
                    onValueChange={(v) =>
                      setEditingStudent({ ...editingStudent, classLevel: v })
                    }
                  >
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[6, 7, 8, 9, 10].map((c) => (
                        <SelectItem key={c} value={String(c)}>
                          Class {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Section *</Label>
                  <Input
                    required
                    value={editingStudent.section}
                    onChange={(e) =>
                      setEditingStudent({
                        ...editingStudent,
                        section: e.target.value,
                      })
                    }
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Medium *</Label>
                  <Select
                    required
                    value={editingStudent.medium}
                    onValueChange={(v) =>
                      setEditingStudent({ ...editingStudent, medium: v })
                    }
                  >
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="english">English</SelectItem>
                      <SelectItem value="hindi">Hindi</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Email *</Label>
                  <Input
                    required
                    type="email"
                    value={editingStudent.email}
                    onChange={(e) =>
                      setEditingStudent({
                        ...editingStudent,
                        email: e.target.value,
                      })
                    }
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">
                    Contact No. (Optional)
                  </Label>
                  <Input
                    type="tel"
                    value={editingStudent.contactNo || ""}
                    onChange={(e) =>
                      setEditingStudent({
                        ...editingStudent,
                        contactNo: e.target.value,
                      })
                    }
                    pattern="[+()0-9 -]{7,20}"
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Status</Label>
                  <Select
                    value={editingStudent.status}
                    onValueChange={(v: "active" | "inactive") =>
                      setEditingStudent({ ...editingStudent, status: v })
                    }
                  >
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingStudent(null)}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={updateStudentMutation.isPending}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold"
                >
                  {updateStudentMutation.isPending
                    ? "Saving..."
                    : "Save Changes"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Reuse Existing Test Dialog */}
      <Dialog
        open={showReuseDialog}
        onOpenChange={(open) => {
          setShowReuseDialog(open);
          if (!open) setIsReusingTest(false);
        }}
      >
        <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto rounded-3xl p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-extrabold flex items-center gap-2">
              <Copy className="h-5 w-5 text-blue-600" /> Reuse an Existing Test
            </DialogTitle>
            <DialogDescription className="text-xs">
              Choose a previously generated test. Its questions and settings
              will be copied into a new test with a fresh share code. The
              original test and submissions will remain unchanged.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr] gap-4 pt-2">
            <div className="space-y-3 min-w-0">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  value={reuseSearch}
                  onChange={(event) => setReuseSearch(event.target.value)}
                  placeholder="Search by test title, subject, teacher or code..."
                  className="pl-9 rounded-xl"
                />
              </div>
              <div className="max-h-[340px] overflow-y-auto space-y-2 pr-1">
                {isTestsLoading ? (
                  <div className="py-10 text-center text-sm text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
                    Loading tests...
                  </div>
                ) : filteredReuseTests.length ? (
                  filteredReuseTests.map((test: any) => (
                    <button
                      type="button"
                      key={test.id}
                      onClick={() => {
                        setSelectedReuseTestId(test.id);
                        setReuseTitle(`${test.title} (Copy)`);
                      }}
                      className={`w-full rounded-2xl border p-3 text-left transition-colors ${selectedReuseTestId === test.id ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30" : "border-slate-200 dark:border-slate-700 hover:border-blue-300 hover:bg-slate-50 dark:hover:bg-slate-800/60"}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate">
                            {test.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            {test.subject || "Subject not set"} · Class{" "}
                            {test.classLevel || "—"}
                          </p>
                        </div>
                        {selectedReuseTestId === test.id && (
                          <Check className="h-4 w-4 text-blue-600 shrink-0" />
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2 text-[11px] text-slate-500">
                        <span>{test.numQuestions || 0} questions</span>
                        {test.teacherName && (
                          <span>Teacher: {test.teacherName}</span>
                        )}
                        {test.shareCode && (
                          <span className="font-mono">
                            Code: {test.shareCode}
                          </span>
                        )}
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-slate-500">
                    {tests.length
                      ? "No tests match your search."
                      : "No previously generated tests are available to reuse."}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 p-4 space-y-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Selected test
                </p>
                {selectedReuseTest ? (
                  <>
                    <h3 className="font-bold text-base mt-2">
                      {selectedReuseTest.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {selectedReuseTest.subject} · Class{" "}
                      {selectedReuseTest.classLevel}
                    </p>
                    <div className="grid grid-cols-2 gap-2 mt-3">
                      <div className="rounded-xl bg-white dark:bg-slate-900 p-3">
                        <p className="text-[10px] text-slate-500">Questions</p>
                        <p className="font-bold text-lg">
                          {selectedReuseTest.numQuestions || 0}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-slate-900 p-3">
                        <p className="text-[10px] text-slate-500">Duration</p>
                        <p className="font-bold text-lg">
                          {selectedReuseTest.durationMinutes || "—"}
                          <span className="text-xs font-normal ml-1">min</span>
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-3">
                      Assigned teacher:{" "}
                      <span className="font-semibold">
                        {selectedReuseTest.teacherName || "Not assigned"}
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      Difficulty:{" "}
                      <span className="font-semibold capitalize">
                        {selectedReuseTest.difficulty || "—"}
                      </span>
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-slate-500 py-6">
                    Select a test from the list to see its details.
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="reuse-test-title">New test title</Label>
                <Input
                  id="reuse-test-title"
                  value={reuseTitle}
                  onChange={(event) => setReuseTitle(event.target.value)}
                  placeholder="Enter a title for the copied test"
                  disabled={!selectedReuseTest}
                  className="rounded-xl bg-white dark:bg-slate-900"
                />
              </div>
              <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/20 p-3 text-xs text-blue-800 dark:text-blue-200">
                A new test record and share code will be created. The selected
                test and its submissions will not be modified.
              </div>
              <Button
                className="w-full rounded-xl"
                disabled={
                  !selectedReuseTest ||
                  reuseTitle.trim().length < 3 ||
                  isReusingTest
                }
                onClick={reuseSchoolTest}
              >
                {isReusingTest ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creating copy...
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-2" />
                    Reuse This Test
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteConfirmation !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteConfirmation(null);
        }}
      >
        <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl dark:border-slate-800 dark:bg-slate-950">
          <div className="p-6 pb-4">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <AlertDialogHeader className="space-y-2 text-left">
              <AlertDialogTitle className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Delete{" "}
                {deleteConfirmation?.type === "teacher" ? "Teacher" : "Student"}
                ?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm leading-6 text-slate-600 dark:text-slate-400">
                {deleteConfirmation?.type === "student" ? (
                  <>
                    Move{" "}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {deleteConfirmation?.fullName || "this student"}
                    </span>{" "}
                    to Trash? The student profile will be permanently deleted
                    after 30 days. Historical test submissions and results will
                    be retained.
                  </>
                ) : (
                  <>
                    Permanently delete{" "}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {deleteConfirmation?.fullName || "this teacher"}
                    </span>
                    ? This action cannot be undone. Existing tests will retain
                    the teacher&apos;s name.
                  </>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
          </div>
          <AlertDialogFooter className="flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/80 p-4 sm:flex-row dark:border-slate-800 dark:bg-slate-900/50">
            <AlertDialogCancel className="mt-0 h-10 rounded-xl border-slate-300 px-5 dark:border-slate-700">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={
                deleteTeacherMutation.isPending ||
                deleteStudentMutation.isPending
              }
              onClick={(event) => {
                event.preventDefault();
                if (!deleteConfirmation) return;
                const target = deleteConfirmation;
                setDeleteConfirmation(null);
                if (target.type === "teacher") {
                  deleteTeacherMutation.mutate({
                    id: target.id,
                    fullName: target.fullName,
                  });
                } else {
                  deleteStudentMutation.mutate({
                    id: target.id,
                    fullName: target.fullName,
                  });
                }
              }}
              className="h-10 rounded-xl bg-red-600 px-5 font-semibold text-white hover:bg-red-700 focus:ring-red-600"
            >
              {deleteTeacherMutation.isPending ||
              deleteStudentMutation.isPending
                ? "Deleting..."
                : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Questions Preview Dialog */}
      <Dialog open={showQuestionsDialog} onOpenChange={setShowQuestionsDialog}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-extrabold">
              {testDetails?.test?.title || "Test Questions"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {testDetails?.test?.subject} • Class{" "}
              {testDetails?.test?.classLevel} •{" "}
              {testDetails?.test?.durationMinutes} mins • Code:{" "}
              {testDetails?.test?.shareCode}
              {testDetails?.test?.teacherName
                ? ` • Teacher: ${testDetails.test.teacherName}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {testDetails?.questions ? (
            <div className="space-y-5 pt-2">
              {testDetails.questions.map((q: any, idx: number) => {
                let options: string[] = [];
                if (Array.isArray(q.options)) options = q.options;
                else if (typeof q.options === "string") {
                  try {
                    options = JSON.parse(q.options || "[]");
                  } catch {
                    options = [];
                  }
                }
                return (
                  <Card
                    key={q.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden"
                  >
                    <CardHeader className="p-4 bg-slate-50/70 dark:bg-slate-850/50 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge
                          variant="secondary"
                          className="rounded-xl text-xs font-bold"
                        >
                          {t("teacherDashboard.question")} {idx + 1}
                        </Badge>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingQuestion({ ...q, options });
                              setShowManualEditDialog(true);
                            }}
                            className="rounded-xl text-xs h-8"
                          >
                            <Pencil className="h-3.5 w-3.5 mr-1" />
                            {t("teacherDashboard.edit")}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingQuestion({ ...q, options });
                              setShowAIEditDialog(true);
                            }}
                            className="rounded-xl text-xs h-8 bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900"
                          >
                            <Sparkles className="h-3.5 w-3.5 mr-1 text-purple-600" />
                            {t("teacherDashboard.aiEdit")}
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="p-5 space-y-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm leading-relaxed">
                        {q.question}
                      </p>
                      {options.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            {t("teacherDashboard.options")}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {options.map((opt: string, optIdx: number) => {
                              const letter = String.fromCharCode(65 + optIdx);
                              const cleaned = String(opt)
                                .replace(/^[A-D][.)]?\s*/i, "")
                                .trim();
                              const correctOption = String(
                                q.correctOption || "",
                              )
                                .trim()
                                .toUpperCase();
                              const correctAnswer = String(
                                q.correctAnswer || "",
                              ).trim();
                              const isCorrect = correctOption
                                ? correctOption === letter
                                : correctAnswer === letter ||
                                  correctAnswer.toLowerCase() ===
                                    cleaned.toLowerCase() ||
                                  correctAnswer.toLowerCase() ===
                                    String(opt).toLowerCase();
                              return (
                                <div
                                  key={optIdx}
                                  className={`p-3 rounded-xl border text-xs font-medium flex items-center justify-between ${isCorrect ? "bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800" : "bg-slate-50 text-slate-700 border-slate-200/80 dark:bg-slate-800/50 dark:text-slate-300 dark:border-slate-800"}`}
                                >
                                  <span>
                                    <strong className="mr-1.5">
                                      {letter}.
                                    </strong>
                                    {cleaned}
                                  </span>
                                  {isCorrect && (
                                    <Badge className="bg-emerald-600 text-white text-[9px] font-bold rounded-full px-2 py-0.5 border-0">
                                      {t(
                                        "teacherDashboard.correctOptionLabel",
                                        { defaultValue: "Correct" },
                                      )}
                                    </Badge>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {q.questionType === "open-ended" && (
                        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 space-y-1">
                          <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                            {t("teacherDashboard.modelAnswer")}
                          </p>
                          <p className="text-xs text-emerald-900 dark:text-emerald-200">
                            {q.correctAnswer}
                          </p>
                        </div>
                      )}
                      {q.explanation && (
                        <div className="p-3.5 rounded-2xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 space-y-1">
                          <p className="text-xs font-bold text-blue-800 dark:text-blue-300">
                            {t("teacherDashboard.explanation")}
                          </p>
                          <p className="text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
                            {q.explanation}
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center">
              <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {editingQuestion && (
        <Dialog
          open={showManualEditDialog}
          onOpenChange={setShowManualEditDialog}
        >
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl p-6">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold">
                {t("teacherDashboard.editQuestion")}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                {t("teacherDashboard.manualEditDesc")}
              </DialogDescription>
            </DialogHeader>
            <SchoolManualEditForm
              question={editingQuestion}
              isLoading={manualEditMutation.isPending}
              onCancel={() => {
                setShowManualEditDialog(false);
                setEditingQuestion(null);
              }}
              onSave={(values) => {
                if (!selectedTestId) return;
                manualEditMutation.mutate({
                  testId: selectedTestId,
                  questionId: editingQuestion.id,
                  ...values,
                });
              }}
            />
          </DialogContent>
        </Dialog>
      )}

      {editingQuestion && (
        <Dialog open={showAIEditDialog} onOpenChange={setShowAIEditDialog}>
          <DialogContent className="max-w-xl rounded-3xl p-6">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-600" />
                {t("teacherDashboard.aiEdit")}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                {t("teacherDashboard.aiEditDesc")}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800 text-xs">
                <p className="font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {t("teacherDashboard.currentQuestion")}
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  {editingQuestion.question}
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {t("teacherDashboard.feedbackLabel")}
                </label>
                <Textarea
                  value={aiEditFeedback}
                  onChange={(event) => setAIEditFeedback(event.target.value)}
                  rows={4}
                  placeholder="e.g. Make it more challenging, simplify the options, or improve the explanation"
                  className="rounded-2xl border-slate-200 dark:border-slate-800 text-xs"
                />
              </div>
              <div className="flex items-center gap-2 pt-2">
                <Button
                  onClick={() => {
                    if (aiEditFeedback.trim().length < 10 || !selectedTestId)
                      return;
                    aiEditMutation.mutate({
                      testId: selectedTestId,
                      questionId: editingQuestion.id,
                      feedback: aiEditFeedback.trim(),
                    });
                  }}
                  disabled={
                    aiEditMutation.isPending ||
                    aiEditFeedback.trim().length < 10
                  }
                  className="bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold text-xs"
                >
                  {aiEditMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {t("teacherDashboard.improving")}
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      {t("teacherDashboard.improveAI")}
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowAIEditDialog(false);
                    setEditingQuestion(null);
                    setAIEditFeedback("");
                  }}
                  disabled={aiEditMutation.isPending}
                  className="rounded-xl text-xs"
                >
                  {t("teacherDashboard.cancel")}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <PreTestDisclaimerModal
        open={Boolean(pendingGenerateData)}
        onOpenChange={(open) => {
          if (!open && !generateTestMutation.isPending) {
            setPendingGenerateData(null);
          }
        }}
        isSubmitting={generateTestMutation.isPending}
        confirmLabelEn="Generate Test"
        confirmLabelHi="टेस्ट जनरेट करें"
        testInfo={
          pendingGenerateData
            ? {
                paperTitle:
                  pendingGenerateData.title ||
                  `Class ${pendingGenerateData.classLevel} · ${pendingGenerateData.subject}`,
                questions: pendingGenerateData.numQuestions,
                minutes: pendingGenerateData.durationMinutes,
                marks: pendingGenerateData.numQuestions * 10,
                negativeMarking: false,
              }
            : undefined
        }
        onConfirm={() => {
          if (!pendingGenerateData) return;
          const payload = pendingGenerateData;
          setPendingGenerateData(null);
          generateTestMutation.mutate(payload);
        }}
      />
    </div>
  );
}

function SchoolManualEditForm({
  question,
  onSave,
  onCancel,
  isLoading,
}: {
  question: any;
  onSave: (data: any) => void;
  onCancel: () => void;
  isLoading: boolean;
}) {
  const { t } = useTranslation();
  const [questionText, setQuestionText] = useState(question.question || "");
  const [options, setOptions] = useState<string[]>(
    question.options || ["", "", "", ""],
  );
  const [correctOption, setCorrectOption] = useState(
    question.correctOption || "A",
  );
  const [correctAnswer, setCorrectAnswer] = useState(
    question.correctAnswer || "",
  );
  const [explanation, setExplanation] = useState(question.explanation || "");
  const isMCQ = question.questionType === "mcq";

  return (
    <div className="space-y-4 pt-2 text-xs">
      <div className="space-y-1.5">
        <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
          {t("teacherDashboard.question")}
        </label>
        <Textarea
          value={questionText}
          onChange={(event) => setQuestionText(event.target.value)}
          rows={3}
          className="rounded-xl border-slate-200 dark:border-slate-800 text-xs"
        />
      </div>
      {isMCQ ? (
        <>
          <div className="space-y-2">
            <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              {t("teacherDashboard.options")}
            </label>
            {options.map((option, index) => (
              <div key={index} className="flex gap-2 items-center">
                <span className="font-bold text-slate-500 w-5">
                  {String.fromCharCode(65 + index)}.
                </span>
                <Input
                  value={option}
                  onChange={(event) =>
                    setOptions((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index ? event.target.value : item,
                      ),
                    )
                  }
                  placeholder={`Option ${String.fromCharCode(65 + index)}`}
                  className="rounded-xl border-slate-200 dark:border-slate-800 text-xs"
                />
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              {t("teacherDashboard.correctOption")}
            </label>
            <Select value={correctOption} onValueChange={setCorrectOption}>
              <SelectTrigger className="rounded-xl border-slate-200 dark:border-slate-800 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl text-xs">
                {["A", "B", "C", "D"].map((value) => (
                  <SelectItem key={value} value={value}>
                    {t("teacherDashboard.option")} {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </>
      ) : (
        <div className="space-y-1.5">
          <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            {t("teacherDashboard.correctAnswer")}
          </label>
          <Textarea
            value={correctAnswer}
            onChange={(event) => setCorrectAnswer(event.target.value)}
            rows={2}
            className="rounded-xl border-slate-200 dark:border-slate-800 text-xs"
          />
        </div>
      )}
      <div className="space-y-1.5">
        <label className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
          {t("teacherDashboard.explanation")}
        </label>
        <Textarea
          value={explanation}
          onChange={(event) => setExplanation(event.target.value)}
          rows={3}
          className="rounded-xl border-slate-200 dark:border-slate-800 text-xs"
        />
      </div>
      <div className="flex gap-2 pt-2">
        <Button
          onClick={() =>
            onSave({
              question: questionText,
              options: isMCQ ? options : undefined,
              correctOption: isMCQ ? correctOption : undefined,
              correctAnswer: isMCQ
                ? options[correctOption.charCodeAt(0) - 65]
                : correctAnswer,
              explanation,
            })
          }
          disabled={isLoading}
          className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              {t("teacherDashboard.saving")}
            </>
          ) : (
            "Save Changes"
          )}
        </Button>
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={isLoading}
          className="rounded-xl text-xs"
        >
          {t("teacherDashboard.cancel")}
        </Button>
      </div>
    </div>
  );
}
