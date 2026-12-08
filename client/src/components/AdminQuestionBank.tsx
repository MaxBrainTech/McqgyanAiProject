import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Edit3,
  FileSpreadsheet,
  FolderTree,
  History,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  deleteAdminQuestionBankBatch,
  deleteAdminQuestionBankQuestion,
  getAdminQuestionBankBatches,
  getAdminQuestionBankQuestions,
  getAdminQuestionBankTree,
  previewQuestionBankExcel,
  updateAdminQuestionBankQuestion,
  uploadQuestionBankExcel,
  type QuestionBankBatchItem,
  type QuestionBankDifficulty,
  type QuestionBankPreviewResponse,
  type QuestionBankQuestionItem,
  type QuestionBankUploadResponse,
} from "@/lib/adminApi";

const QB_TREE_KEY = ["admin", "question-bank", "tree"];
const QB_QUESTIONS_KEY = ["admin", "question-bank", "questions"];
const QB_BATCHES_KEY = ["admin", "question-bank", "batches"];

const CLASS_OPTIONS = Array.from({ length: 12 }, (_, idx) => idx + 1);
const DIFFICULTY_OPTIONS: QuestionBankDifficulty[] = ["Easy", "Medium", "Hard"];

function difficultyBadgeClass(level: QuestionBankDifficulty) {
  if (level === "Easy") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (level === "Medium") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-rose-200 bg-rose-50 text-rose-700";
}

export default function AdminQuestionBank() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Upload state
  const [uploadClassLevel, setUploadClassLevel] = useState<string>("6");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewResult, setPreviewResult] = useState<QuestionBankPreviewResponse | null>(null);
  const [lastUploadResult, setLastUploadResult] = useState<QuestionBankUploadResponse | null>(null);

  // Browser filters
  const [filterClassId, setFilterClassId] = useState<string>("all");
  const [filterSubjectId, setFilterSubjectId] = useState<string>("all");
  const [filterChapterId, setFilterChapterId] = useState<string>("all");
  const [filterTopicId, setFilterTopicId] = useState<string>("all");
  const [filterDifficulty, setFilterDifficulty] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [page, setPage] = useState<number>(1);

  // Edit & Delete dialogs
  const [editingQuestion, setEditingQuestion] = useState<QuestionBankQuestionItem | null>(null);
  const [editDifficulty, setEditDifficulty] = useState<QuestionBankDifficulty>("Easy");
  const [editQuestionText, setEditQuestionText] = useState("");
  const [editOptionA, setEditOptionA] = useState("");
  const [editOptionB, setEditOptionB] = useState("");
  const [editOptionC, setEditOptionC] = useState("");
  const [editOptionD, setEditOptionD] = useState("");
  const [editCorrectOption, setEditCorrectOption] = useState<"A" | "B" | "C" | "D">("A");
  const [editCorrectAnswer, setEditCorrectAnswer] = useState("");
  const [editExplanation, setEditExplanation] = useState("");

  const [deleteQuestionTarget, setDeleteQuestionTarget] = useState<QuestionBankQuestionItem | null>(
    null,
  );
  const [deleteBatchTarget, setDeleteBatchTarget] = useState<QuestionBankBatchItem | null>(null);

  const treeQuery = useQuery({
    queryKey: [...QB_TREE_KEY, filterClassId],
    queryFn: () => getAdminQuestionBankTree(filterClassId),
  });

  const activeClassIdForTree =
    filterClassId !== "all" ? filterClassId : treeQuery.data?.selectedClassId ?? null;

  const questionsQuery = useQuery({
    queryKey: [
      ...QB_QUESTIONS_KEY,
      {
        filterClassId,
        filterSubjectId,
        filterChapterId,
        filterTopicId,
        filterDifficulty,
        searchQuery,
        page,
      },
    ],
    queryFn: () =>
      getAdminQuestionBankQuestions({
        classId: filterClassId,
        subjectId: filterSubjectId,
        chapterId: filterChapterId,
        topicId: filterTopicId,
        difficulty: filterDifficulty,
        search: searchQuery,
        page,
        limit: 15,
      }),
  });

  const batchesQuery = useQuery({
    queryKey: QB_BATCHES_KEY,
    queryFn: getAdminQuestionBankBatches,
  });

  const classes = treeQuery.data?.classes ?? [];
  const subjects = treeQuery.data?.subjects ?? [];
  const chapters = useMemo(() => {
    const list = treeQuery.data?.chapters ?? [];
    if (filterSubjectId === "all") return list;
    return list.filter((ch) => ch.subjectId === filterSubjectId);
  }, [treeQuery.data?.chapters, filterSubjectId]);

  const topics = useMemo(() => {
    const list = treeQuery.data?.topics ?? [];
    if (filterChapterId !== "all") {
      return list.filter((t) => t.chapterId === filterChapterId);
    }
    if (filterSubjectId !== "all") {
      const chIds = new Set(chapters.map((c) => c.id));
      return list.filter((t) => chIds.has(t.chapterId));
    }
    return list;
  }, [treeQuery.data?.topics, filterChapterId, filterSubjectId, chapters]);

  const totalStoredQuestions = useMemo(
    () => classes.reduce((sum, cls) => sum + cls.questionCount, 0),
    [classes],
  );

  const invalidateQuestionBankQueries = () => {
    queryClient.invalidateQueries({ queryKey: QB_TREE_KEY });
    queryClient.invalidateQueries({ queryKey: QB_QUESTIONS_KEY });
    queryClient.invalidateQueries({ queryKey: QB_BATCHES_KEY });
  };

  const previewMutation = useMutation({
    mutationFn: ({ file, classLevel }: { file: File; classLevel: number }) =>
      previewQuestionBankExcel(file, classLevel),
    onSuccess: (data) => {
      setPreviewResult(data);
      toast({
        title: "Excel validated",
        description: `${data.validRowCount} valid rows ready across ${data.breakdown.subjects.length} subject(s).`,
      });
    },
    onError: (err: any) => {
      toast({
        title: "Preview failed",
        description: err?.message || "Could not parse the selected file.",
        variant: "destructive",
      });
    },
  });

  const uploadMutation = useMutation({
    mutationFn: ({ file, classLevel }: { file: File; classLevel: number }) =>
      uploadQuestionBankExcel(file, classLevel),
    onSuccess: (data) => {
      setLastUploadResult(data);
      setPreviewResult(null);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setFilterClassId(data.classId);
      setFilterSubjectId("all");
      setFilterChapterId("all");
      setFilterTopicId("all");
      setFilterDifficulty("all");
      setPage(1);
      invalidateQuestionBankQueries();
      toast({
        title: `Class ${data.classLevel} Question Bank updated`,
        description: `Inserted ${data.insertedCount.toLocaleString()} new question(s), skipped ${data.skippedCount.toLocaleString()} duplicate(s).`,
      });
    },
    onError: (err: any) => {
      toast({
        title: "Upload failed",
        description: err?.message || "Failed to import questions.",
        variant: "destructive",
      });
    },
  });

  const updateQuestionMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateAdminQuestionBankQuestion>[1];
    }) => updateAdminQuestionBankQuestion(id, payload),
    onSuccess: () => {
      setEditingQuestion(null);
      invalidateQuestionBankQueries();
      toast({ title: "Question updated" });
    },
    onError: (err: any) => {
      toast({
        title: "Update failed",
        description: err?.message || "Failed to update question.",
        variant: "destructive",
      });
    },
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: (id: string) => deleteAdminQuestionBankQuestion(id),
    onSuccess: () => {
      setDeleteQuestionTarget(null);
      invalidateQuestionBankQueries();
      toast({ title: "Question deleted" });
    },
    onError: (err: any) => {
      toast({
        title: "Delete failed",
        description: err?.message || "Failed to delete question.",
        variant: "destructive",
      });
    },
  });

  const deleteBatchMutation = useMutation({
    mutationFn: (batchId: string) => deleteAdminQuestionBankBatch(batchId),
    onSuccess: (res) => {
      setDeleteBatchTarget(null);
      invalidateQuestionBankQueries();
      toast({
        title: "Upload batch removed",
        description: `Deleted ${res.deletedQuestions.toLocaleString()} question(s) from this batch.`,
      });
    },
    onError: (err: any) => {
      toast({
        title: "Rollback failed",
        description: err?.message || "Failed to delete batch.",
        variant: "destructive",
      });
    },
  });

  const handleFileChange = (file: File | null) => {
    setSelectedFile(file);
    setPreviewResult(null);
    setLastUploadResult(null);
  };

  const openEditDialog = (q: QuestionBankQuestionItem) => {
    setEditingQuestion(q);
    setEditDifficulty(q.difficulty);
    setEditQuestionText(q.questionText);
    setEditOptionA(q.optionA);
    setEditOptionB(q.optionB);
    setEditOptionC(q.optionC);
    setEditOptionD(q.optionD);
    setEditCorrectOption(q.correctOption);
    setEditCorrectAnswer(q.correctAnswer);
    setEditExplanation(q.explanation || "");
  };

  const handleSaveEdit = () => {
    if (!editingQuestion) return;
    updateQuestionMutation.mutate({
      id: editingQuestion.id,
      payload: {
        difficulty: editDifficulty,
        questionText: editQuestionText,
        optionA: editOptionA,
        optionB: editOptionB,
        optionC: editOptionC,
        optionD: editOptionD,
        correctOption: editCorrectOption,
        correctAnswer: editCorrectAnswer,
        explanation: editExplanation,
      },
    });
  };

  const resetFilters = () => {
    setFilterClassId("all");
    setFilterSubjectId("all");
    setFilterChapterId("all");
    setFilterTopicId("all");
    setFilterDifficulty("all");
    setSearchQuery("");
    setPage(1);
  };

  const selectedFolderChain = useMemo(() => {
    const cls = classes.find((c) => c.id === activeClassIdForTree);
    const subj = subjects.find((s) => s.id === filterSubjectId);
    const chap = chapters.find((c) => c.id === filterChapterId);
    const topic = topics.find((t) => t.id === filterTopicId);
    return { cls, subj, chap, topic };
  }, [classes, activeClassIdForTree, subjects, filterSubjectId, chapters, filterChapterId, topics, filterTopicId]);

  const questions = questionsQuery.data?.questions ?? [];
  const totalQuestions = questionsQuery.data?.total ?? 0;
  const totalPages = questionsQuery.data?.totalPages ?? 1;
  const batches = batchesQuery.data?.batches ?? [];

  return (
    <div className="space-y-6">
      {/* Header & Overview Stats */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Database className="h-5 w-5 text-indigo-600" />
            Question Bank Manager
          </h3>
          <p className="text-xs text-slate-500">
            Folder-ID hierarchy: Class → Subject → Chapter → Topic / Sub-topic → Difficulty → Questions
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="border-indigo-200 bg-indigo-50 text-indigo-700">
            {classes.length} Class(es)
          </Badge>
          <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
            {totalStoredQuestions.toLocaleString()} Stored Questions
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => invalidateQuestionBankQueries()}
            disabled={treeQuery.isFetching || questionsQuery.isFetching}
            className="gap-1.5"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                treeQuery.isFetching || questionsQuery.isFetching ? "animate-spin" : ""
              }`}
            />
            Refresh
          </Button>
        </div>
      </div>

      {/* Upload Excel Card */}
      <Card className="border-slate-200/90 shadow-xs">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Upload className="h-4 w-4 text-indigo-600" />
            Upload Question Bank Excel
          </CardTitle>
          <CardDescription>
            Select the target Class and upload your <code>.xlsx</code>, <code>.xls</code>, or{" "}
            <code>.csv</code> workbook. Columns <strong>Q ID</strong>, <strong>Textbook</strong>, and{" "}
            <strong>Key Check</strong> are automatically excluded and not stored. Re-uploads for the same
            Class merge new questions into matching Topic & Difficulty folders while skipping duplicates.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-12">
            <div className="space-y-1.5 md:col-span-3">
              <Label htmlFor="qb-upload-class">Target Class</Label>
              <Select
                value={uploadClassLevel}
                onValueChange={(val) => {
                  setUploadClassLevel(val);
                  setPreviewResult(null);
                }}
              >
                <SelectTrigger id="qb-upload-class">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {CLASS_OPTIONS.map((cls) => (
                    <SelectItem key={cls} value={String(cls)}>
                      Class {cls}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 md:col-span-5">
              <Label htmlFor="qb-excel-file">Excel / CSV File</Label>
              <Input
                ref={fileInputRef}
                id="qb-excel-file"
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                className="cursor-pointer"
              />
            </div>

            <div className="flex items-end gap-2 md:col-span-4">
              <Button
                type="button"
                variant="outline"
                disabled={!selectedFile || previewMutation.isPending || uploadMutation.isPending}
                onClick={() =>
                  selectedFile &&
                  previewMutation.mutate({
                    file: selectedFile,
                    classLevel: Number(uploadClassLevel),
                  })
                }
                className="flex-1 gap-1.5"
              >
                {previewMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4" />
                )}
                Preview
              </Button>
              <Button
                type="button"
                disabled={!selectedFile || uploadMutation.isPending || previewMutation.isPending}
                onClick={() =>
                  selectedFile &&
                  uploadMutation.mutate({
                    file: selectedFile,
                    classLevel: Number(uploadClassLevel),
                  })
                }
                className="flex-1 gap-1.5 bg-indigo-600 hover:bg-indigo-700"
              >
                {uploadMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                Upload & Add
              </Button>
            </div>
          </div>

          {selectedFile && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span className="font-medium text-slate-900">{selectedFile.name}</span>
              <span>({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)</span>
              <span className="text-slate-400">•</span>
              <span>Target: Class {uploadClassLevel}</span>
            </div>
          )}

          {/* Preview Results */}
          {previewResult && (
            <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-indigo-950">
                  <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
                  Validation Preview — Sheet "{previewResult.sheetName}" (Class{" "}
                  {previewResult.classLevel})
                </div>
                <Badge variant="outline" className="bg-white text-xs">
                  Excluded: {previewResult.excludedColumns.join(", ")}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <div className="rounded-lg bg-white p-2.5 text-xs">
                  <div className="text-slate-500">Total Rows</div>
                  <div className="text-base font-bold text-slate-900">
                    {previewResult.totalRows.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5 text-xs">
                  <div className="text-slate-500">Valid Questions</div>
                  <div className="text-base font-bold text-emerald-700">
                    {previewResult.validRowCount.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5 text-xs">
                  <div className="text-slate-500">In-File Duplicates</div>
                  <div className="text-base font-bold text-amber-700">
                    {previewResult.inFileDuplicateCount.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5 text-xs">
                  <div className="text-slate-500">Chapters / Topics</div>
                  <div className="text-base font-bold text-slate-900">
                    {previewResult.breakdown.chapterCount} / {previewResult.breakdown.topicCount}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5 text-xs">
                  <div className="text-slate-500">Validation Errors</div>
                  <div
                    className={`text-base font-bold ${
                      previewResult.errorCount > 0 ? "text-rose-700" : "text-slate-900"
                    }`}
                  >
                    {previewResult.errorCount.toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                <span className="font-medium text-slate-600">Subjects:</span>
                {previewResult.breakdown.subjects.map((sub) => (
                  <Badge key={sub} variant="secondary" className="text-[11px]">
                    {sub}
                  </Badge>
                ))}
                <span className="ml-2 font-medium text-slate-600">Difficulty:</span>
                <Badge variant="outline" className="text-[11px]">
                  Easy: {previewResult.breakdown.byDifficulty.Easy.toLocaleString()}
                </Badge>
                <Badge variant="outline" className="text-[11px]">
                  Medium: {previewResult.breakdown.byDifficulty.Medium.toLocaleString()}
                </Badge>
                <Badge variant="outline" className="text-[11px]">
                  Hard: {previewResult.breakdown.byDifficulty.Hard.toLocaleString()}
                </Badge>
              </div>

              {previewResult.errors.length > 0 && (
                <div className="max-h-36 overflow-y-auto rounded-lg border border-rose-200 bg-white p-2.5 text-xs text-rose-700">
                  <div className="mb-1 font-semibold">Sample Row Errors:</div>
                  {previewResult.errors.slice(0, 10).map((e, i) => (
                    <div key={`${e.rowNumber}-${i}`}>
                      Row {e.rowNumber}: {e.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Completed Upload Summary */}
          {lastUploadResult && (
            <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Import Completed — {lastUploadResult.fileName} (Class {lastUploadResult.classLevel})
                </div>
                <span className="font-mono text-[11px] text-emerald-700">
                  Batch ID: {lastUploadResult.batchId}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <div className="rounded-lg bg-white p-2.5">
                  <div className="text-slate-500">Total Parsed</div>
                  <div className="text-base font-bold text-slate-900">
                    {lastUploadResult.totalRows.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5">
                  <div className="text-slate-500">Newly Inserted</div>
                  <div className="text-base font-bold text-emerald-700">
                    {lastUploadResult.insertedCount.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5">
                  <div className="text-slate-500">Duplicates Skipped</div>
                  <div className="text-base font-bold text-amber-700">
                    {lastUploadResult.skippedCount.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5">
                  <div className="text-slate-500">Folders Linked</div>
                  <div className="text-base font-bold text-indigo-700">
                    {lastUploadResult.folderSummary.topicsTouched} topics
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5">
                  <div className="text-slate-500">Row Errors</div>
                  <div
                    className={`text-base font-bold ${
                      lastUploadResult.errorCount > 0 ? "text-rose-700" : "text-slate-900"
                    }`}
                  >
                    {lastUploadResult.errorCount.toLocaleString()}
                  </div>
                </div>
              </div>
              {lastUploadResult.errors.length > 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-white p-2 text-amber-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    First error (Row {lastUploadResult.errors[0].rowNumber}):{" "}
                    {lastUploadResult.errors[0].reason}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Folder Hierarchy Explorer + Questions Table */}
      <Card className="border-slate-200/90 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <FolderTree className="h-4 w-4 text-indigo-600" />
                Browse Questions by Folder Hierarchy
              </CardTitle>
              <CardDescription>
                Filter down from Class → Subject → Chapter → Topic / Sub-topic → Difficulty
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset Filters
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Cascading Filters */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <Select
              value={filterClassId}
              onValueChange={(val) => {
                setFilterClassId(val);
                setFilterSubjectId("all");
                setFilterChapterId("all");
                setFilterTopicId("all");
                setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classes.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name} ({cls.questionCount.toLocaleString()})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filterSubjectId}
              onValueChange={(val) => {
                setFilterSubjectId(val);
                setFilterChapterId("all");
                setFilterTopicId("all");
                setPage(1);
              }}
              disabled={subjects.length === 0}
            >
              <SelectTrigger>
                <SelectValue placeholder="Subject" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Subjects</SelectItem>
                {subjects.map((sub) => (
                  <SelectItem key={sub.id} value={sub.id}>
                    {sub.name} ({sub.questionCount.toLocaleString()})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filterChapterId}
              onValueChange={(val) => {
                setFilterChapterId(val);
                setFilterTopicId("all");
                setPage(1);
              }}
              disabled={chapters.length === 0}
            >
              <SelectTrigger>
                <SelectValue placeholder="Chapter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Chapters</SelectItem>
                {chapters.map((ch) => (
                  <SelectItem key={ch.id} value={ch.id}>
                    Ch {ch.chapterNo}: {ch.chapterName} ({ch.questionCount.toLocaleString()})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filterTopicId}
              onValueChange={(val) => {
                setFilterTopicId(val);
                setPage(1);
              }}
              disabled={topics.length === 0}
            >
              <SelectTrigger>
                <SelectValue placeholder="Topic / Sub-topic" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Topics / Sub-topics</SelectItem>
                {topics.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name} ({t.questionCount.toLocaleString()})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filterDifficulty}
              onValueChange={(val) => {
                setFilterDifficulty(val);
                setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Difficulty" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Difficulties</SelectItem>
                {DIFFICULTY_OPTIONS.map((level) => (
                  <SelectItem key={level} value={level}>
                    {level}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search question..."
                className="pl-8"
              />
            </div>
          </div>

          {/* Active Folder IDs Breadcrumb */}
          {(selectedFolderChain.cls ||
            selectedFolderChain.subj ||
            selectedFolderChain.chap ||
            selectedFolderChain.topic) && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
              <span className="font-semibold text-slate-700">Active Folder IDs:</span>
              {selectedFolderChain.cls && (
                <Badge variant="outline" className="bg-white font-mono">
                  Class: {selectedFolderChain.cls.name} ({selectedFolderChain.cls.id.slice(0, 8)})
                </Badge>
              )}
              {selectedFolderChain.subj && (
                <Badge variant="outline" className="bg-white font-mono">
                  Subject: {selectedFolderChain.subj.name} ({selectedFolderChain.subj.id.slice(0, 8)})
                </Badge>
              )}
              {selectedFolderChain.chap && (
                <Badge variant="outline" className="bg-white font-mono">
                  Ch {selectedFolderChain.chap.chapterNo} ({selectedFolderChain.chap.id.slice(0, 8)})
                </Badge>
              )}
              {selectedFolderChain.topic && (
                <Badge variant="outline" className="bg-white font-mono">
                  Topic: {selectedFolderChain.topic.name} ({selectedFolderChain.topic.id.slice(0, 8)})
                </Badge>
              )}
            </div>
          )}

          {/* Questions Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/70">
                  <TableHead className="min-w-[190px]">Folder Path</TableHead>
                  <TableHead className="w-[95px]">Difficulty</TableHead>
                  <TableHead className="min-w-[280px]">Question & Options</TableHead>
                  <TableHead className="min-w-[160px]">Correct & Explanation</TableHead>
                  <TableHead className="w-[100px] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {questionsQuery.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      Loading Question Bank...
                    </TableCell>
                  </TableRow>
                ) : questions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      No questions stored yet for the selected filters. Select a Class and upload an Excel file above to populate your Question Bank.
                    </TableCell>
                  </TableRow>
                ) : (
                  questions.map((q) => (
                    <TableRow key={q.id} className="align-top">
                      <TableCell className="space-y-1 text-xs">
                        <div className="font-semibold text-slate-900">
                          {q.className} • {q.subjectName}
                        </div>
                        <div className="text-slate-600">
                          Ch {q.chapterNo}: {q.chapterName}
                        </div>
                        <div className="text-indigo-700">
                          {q.parentTopicName ? `${q.parentTopicName} → ${q.topicName}` : q.topicName}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={difficultyBadgeClass(q.difficulty)}>
                          {q.difficulty}
                        </Badge>
                      </TableCell>
                      <TableCell className="space-y-1.5 text-xs">
                        <div className="font-medium text-slate-900">{q.questionText}</div>
                        <div className="grid gap-1 text-[11px] text-slate-600 sm:grid-cols-2">
                          <div>
                            <span className="font-semibold">A:</span> {q.optionA}
                          </div>
                          <div>
                            <span className="font-semibold">B:</span> {q.optionB}
                          </div>
                          <div>
                            <span className="font-semibold">C:</span> {q.optionC}
                          </div>
                          <div>
                            <span className="font-semibold">D:</span> {q.optionD}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="space-y-1 text-xs">
                        <div>
                          <Badge className="bg-emerald-600 hover:bg-emerald-600">
                            {q.correctOption}: {q.correctAnswer}
                          </Badge>
                        </div>
                        {q.explanation && (
                          <p className="line-clamp-3 text-[11px] text-slate-500">{q.explanation}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEditDialog(q)}
                            title="Edit question"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setDeleteQuestionTarget(q)}
                            title="Delete question"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-2 text-xs text-slate-500 sm:flex-row">
            <div>
              Showing page {page} of {totalPages} ({totalQuestions.toLocaleString()} matching questions)
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || questionsQuery.isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || questionsQuery.isFetching}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Upload History Card */}
      <Card className="border-slate-200/90 shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-4 w-4 text-indigo-600" />
            Upload Batch History
          </CardTitle>
          <CardDescription>
            Recent Excel imports. You can roll back an individual batch without affecting other uploads.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/70">
                  <TableHead>Class</TableHead>
                  <TableHead>File Name</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Inserted</TableHead>
                  <TableHead>Skipped (Dup)</TableHead>
                  <TableHead>Errors</TableHead>
                  <TableHead>Uploaded At</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-6 text-center text-xs text-slate-500">
                      No upload batches yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  batches.map((b) => (
                    <TableRow key={b.id} className="text-xs">
                      <TableCell className="font-semibold">Class {b.classLevel}</TableCell>
                      <TableCell className="max-w-[240px] truncate" title={b.fileName}>
                        {b.fileName}
                      </TableCell>
                      <TableCell>{b.totalRows.toLocaleString()}</TableCell>
                      <TableCell className="font-medium text-emerald-700">
                        {b.insertedCount.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-amber-700">
                        {b.skippedCount.toLocaleString()}
                      </TableCell>
                      <TableCell className={b.errorCount > 0 ? "text-rose-700" : ""}>
                        {b.errorCount.toLocaleString()}
                      </TableCell>
                      <TableCell>{new Date(b.createdAt).toLocaleString()}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          onClick={() => setDeleteBatchTarget(b)}
                        >
                          <Trash2 className="mr-1 h-3.5 w-3.5" />
                          Delete Batch
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Edit Question Dialog */}
      <Dialog open={Boolean(editingQuestion)} onOpenChange={(open) => !open && setEditingQuestion(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Question</DialogTitle>
            <DialogDescription>
              {editingQuestion
                ? `${editingQuestion.className} • ${editingQuestion.subjectName} • Ch ${editingQuestion.chapterNo} • ${editingQuestion.topicName}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Difficulty</Label>
                <Select
                  value={editDifficulty}
                  onValueChange={(v) => setEditDifficulty(v as QuestionBankDifficulty)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DIFFICULTY_OPTIONS.map((lvl) => (
                      <SelectItem key={lvl} value={lvl}>
                        {lvl}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Correct Option</Label>
                <Select
                  value={editCorrectOption}
                  onValueChange={(v) => {
                    const letter = v as "A" | "B" | "C" | "D";
                    setEditCorrectOption(letter);
                    const lookup = { A: editOptionA, B: editOptionB, C: editOptionC, D: editOptionD };
                    setEditCorrectAnswer(lookup[letter]);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="A">Option A</SelectItem>
                    <SelectItem value="B">Option B</SelectItem>
                    <SelectItem value="C">Option C</SelectItem>
                    <SelectItem value="D">Option D</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label>Question</Label>
              <Textarea
                rows={3}
                value={editQuestionText}
                onChange={(e) => setEditQuestionText(e.target.value)}
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Option A</Label>
                <Input value={editOptionA} onChange={(e) => setEditOptionA(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Option B</Label>
                <Input value={editOptionB} onChange={(e) => setEditOptionB(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Option C</Label>
                <Input value={editOptionC} onChange={(e) => setEditOptionC(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Option D</Label>
                <Input value={editOptionD} onChange={(e) => setEditOptionD(e.target.value)} />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Correct Answer Text</Label>
              <Input
                value={editCorrectAnswer}
                onChange={(e) => setEditCorrectAnswer(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label>Explanation</Label>
              <Textarea
                rows={2}
                value={editExplanation}
                onChange={(e) => setEditExplanation(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingQuestion(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit} disabled={updateQuestionMutation.isPending}>
              {updateQuestionMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Question Confirm */}
      <Dialog
        open={Boolean(deleteQuestionTarget)}
        onOpenChange={(open) => !open && setDeleteQuestionTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Question?</DialogTitle>
            <DialogDescription>
              This permanently removes this MCQ from the Question Bank.
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
            {deleteQuestionTarget?.questionText}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteQuestionTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteQuestionMutation.isPending}
              onClick={() =>
                deleteQuestionTarget && deleteQuestionMutation.mutate(deleteQuestionTarget.id)
              }
            >
              {deleteQuestionMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Batch Confirm */}
      <Dialog
        open={Boolean(deleteBatchTarget)}
        onOpenChange={(open) => !open && setDeleteBatchTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Upload Batch?</DialogTitle>
            <DialogDescription>
              This will delete batch <strong>{deleteBatchTarget?.fileName}</strong> (Class{" "}
              {deleteBatchTarget?.classLevel}) and all{" "}
              <strong>{deleteBatchTarget?.activeQuestionsCount.toLocaleString()}</strong> active
              questions inserted by this upload.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteBatchTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteBatchMutation.isPending}
              onClick={() => deleteBatchTarget && deleteBatchMutation.mutate(deleteBatchTarget.id)}
            >
              {deleteBatchMutation.isPending ? "Deleting..." : "Delete Batch & Questions"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
