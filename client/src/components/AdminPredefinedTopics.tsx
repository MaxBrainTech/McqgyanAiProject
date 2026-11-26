import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Edit3,
  Loader2,
  Plus,
  Search,
  Trash2,
  BookMarked,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { useToast } from "@/hooks/use-toast";
import {
  createAdminTopic,
  deleteAdminTopic,
  getAdminTopics,
  updateAdminTopic,
  type AdminPredefinedTopic,
  type AdminSubjectTopicsGroup,
} from "@/lib/adminApi";

const ADMIN_TOPICS_QUERY_KEY = ["admin", "topics"];

export default function AdminPredefinedTopics() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedSubjectKey, setSelectedSubjectKey] = useState<string>("school_science");
  const [searchQuery, setSearchQuery] = useState("");

  // Add / Edit Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<AdminPredefinedTopic | null>(null);
  const [titleEn, setTitleEn] = useState("");
  const [titleHi, setTitleHi] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [descriptionHi, setDescriptionHi] = useState("");

  // Delete confirmation dialog state
  const [deleteTarget, setDeleteTarget] = useState<AdminPredefinedTopic | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<{
    subjects: AdminSubjectTopicsGroup[];
  }>({
    queryKey: ADMIN_TOPICS_QUERY_KEY,
    queryFn: getAdminTopics,
  });

  const subjects = data?.subjects ?? [];

  const activeSubject = useMemo(() => {
    return (
      subjects.find((s) => s.key === selectedSubjectKey) ??
      subjects[0] ??
      null
    );
  }, [subjects, selectedSubjectKey]);

  const filteredTopics = useMemo(() => {
    const list = activeSubject?.topics ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (topic) =>
        topic.title.english.toLowerCase().includes(q) ||
        topic.title.hindi.toLowerCase().includes(q) ||
        topic.description.english.toLowerCase().includes(q) ||
        topic.description.hindi.toLowerCase().includes(q),
    );
  }, [activeSubject, searchQuery]);

  const createMutation = useMutation({
    mutationFn: createAdminTopic,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ADMIN_TOPICS_QUERY_KEY });
      toast({
        title: "Topic Added",
        description: `"${res.topic.title.english}" has been added to ${activeSubject?.label || res.subjectKey}.`,
      });
      closeDialog();
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Failed to add topic",
        description: err?.message || "Could not create predefined topic.",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (vars: {
      subjectKey: string;
      chapterId: number;
      titleEn: string;
      titleHi?: string;
      descriptionEn?: string;
      descriptionHi?: string;
    }) =>
      updateAdminTopic(vars.subjectKey, vars.chapterId, {
        titleEn: vars.titleEn,
        titleHi: vars.titleHi,
        descriptionEn: vars.descriptionEn,
        descriptionHi: vars.descriptionHi,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ADMIN_TOPICS_QUERY_KEY });
      toast({
        title: "Topic Updated",
        description: `"${res.topic.title.english}" has been updated.`,
      });
      closeDialog();
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Failed to update topic",
        description: err?.message || "Could not update predefined topic.",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (vars: { subjectKey: string; chapterId: number }) =>
      deleteAdminTopic(vars.subjectKey, vars.chapterId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_TOPICS_QUERY_KEY });
      toast({
        title: "Topic Deleted",
        description: "The predefined topic has been removed.",
      });
      setDeleteTarget(null);
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Failed to delete topic",
        description: err?.message || "Could not delete predefined topic.",
      });
    },
  });

  const openAddDialog = () => {
    setEditingTopic(null);
    setTitleEn("");
    setTitleHi("");
    setDescriptionEn("");
    setDescriptionHi("");
    setDialogOpen(true);
  };

  const openEditDialog = (topic: AdminPredefinedTopic) => {
    setEditingTopic(topic);
    setTitleEn(topic.title.english || "");
    setTitleHi(topic.title.hindi || "");
    setDescriptionEn(topic.description.english || "");
    setDescriptionHi(topic.description.hindi || "");
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingTopic(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject) return;
    if (!titleEn.trim()) {
      toast({
        variant: "destructive",
        title: "Title Required",
        description: "Please enter the topic title in English.",
      });
      return;
    }

    if (editingTopic) {
      updateMutation.mutate({
        subjectKey: activeSubject.key,
        chapterId: editingTopic.id,
        titleEn: titleEn.trim(),
        titleHi: titleHi.trim() || titleEn.trim(),
        descriptionEn: descriptionEn.trim(),
        descriptionHi: descriptionHi.trim() || descriptionEn.trim(),
      });
    } else {
      createMutation.mutate({
        subjectKey: activeSubject.key,
        titleEn: titleEn.trim(),
        titleHi: titleHi.trim() || titleEn.trim(),
        descriptionEn: descriptionEn.trim(),
        descriptionHi: descriptionHi.trim() || descriptionEn.trim(),
      });
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-500 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading predefined topics...</span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
        <p className="text-sm font-medium text-rose-700">Failed to load predefined topics.</p>
        <Button onClick={() => refetch()} variant="outline" size="sm" className="mt-3">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Controls Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="grid gap-3 sm:grid-cols-2 flex-1 max-w-2xl">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700">
              Select Subject
            </Label>
            <Select
              value={activeSubject?.key || selectedSubjectKey}
              onValueChange={(val) => {
                setSelectedSubjectKey(val);
                setSearchQuery("");
              }}
            >
              <SelectTrigger className="h-10 rounded-xl bg-white border-slate-200">
                <SelectValue placeholder="Choose a subject" />
              </SelectTrigger>
              <SelectContent>
                {subjects.map((sub) => (
                  <SelectItem key={sub.key} value={sub.key}>
                    <div className="flex items-center justify-between gap-3">
                      <span>{sub.label}</span>
                      <span className="text-[11px] text-slate-400">
                        ({sub.topics.length})
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700">
              Search Topics
            </Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title or description..."
                className="h-10 pl-9 rounded-xl bg-white border-slate-200"
              />
            </div>
          </div>
        </div>

        <Button
          onClick={openAddDialog}
          className="h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shrink-0"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Add New Topic
        </Button>
      </div>

      {/* Subject Banner */}
      {activeSubject && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <BookMarked className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {activeSubject.label}
              </h3>
              <p className="text-xs text-slate-500">{activeSubject.category}</p>
            </div>
          </div>
          <Badge variant="secondary" className="rounded-lg px-3 py-1 text-xs font-semibold">
            {filteredTopics.length} Topics
          </Badge>
        </div>
      )}

      {/* Topics Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow>
              <TableHead className="w-16 text-xs font-bold text-slate-600">#</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Topic Title (English)</TableHead>
              <TableHead className="text-xs font-bold text-slate-600">Topic Title (Hindi)</TableHead>
              <TableHead className="hidden md:table-cell text-xs font-bold text-slate-600">
                Description
              </TableHead>
              <TableHead className="w-36 text-right text-xs font-bold text-slate-600">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTopics.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-sm text-slate-500">
                  <div className="flex flex-col items-center gap-2">
                    <BookOpen className="h-6 w-6 text-slate-300" />
                    <span>No predefined topics found for this subject.</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredTopics.map((topic, index) => (
                <TableRow key={`${activeSubject?.key}-${topic.id}`} className="hover:bg-slate-50/70">
                  <TableCell className="font-mono text-xs text-slate-500">
                    {index + 1}
                  </TableCell>
                  <TableCell className="font-semibold text-sm text-slate-900">
                    {topic.title.english}
                  </TableCell>
                  <TableCell className="text-sm text-slate-700">
                    {topic.title.hindi}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-xs text-slate-500 max-w-xs truncate">
                    {topic.description.english || "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(topic)}
                        className="h-8 px-2.5 rounded-lg text-xs border-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200"
                      >
                        <Edit3 className="h-3.5 w-3.5 mr-1" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleteTarget(topic)}
                        className="h-8 px-2.5 rounded-lg text-xs border-slate-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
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

      {/* Add / Edit Topic Modal */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingTopic ? "Edit Predefined Topic" : "Add New Predefined Topic"}
            </DialogTitle>
            <DialogDescription>
              {activeSubject
                ? `Subject: ${activeSubject.label}`
                : "Manage predefined curriculum topic"}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="topic-title-en" className="text-xs font-semibold">
                  Topic Title (English) *
                </Label>
                <Input
                  id="topic-title-en"
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  placeholder="e.g. Light - Reflection and Refraction"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="topic-title-hi" className="text-xs font-semibold">
                  Topic Title (Hindi)
                </Label>
                <Input
                  id="topic-title-hi"
                  value={titleHi}
                  onChange={(e) => setTitleHi(e.target.value)}
                  placeholder="e.g. प्रकाश - परावर्तन तथा अपवर्तन"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="topic-desc-en" className="text-xs font-semibold">
                Description (English)
              </Label>
              <Textarea
                id="topic-desc-en"
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                placeholder="Brief summary of subtopics covered..."
                rows={2}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="topic-desc-hi" className="text-xs font-semibold">
                Description (Hindi)
              </Label>
              <Textarea
                id="topic-desc-hi"
                value={descriptionHi}
                onChange={(e) => setDescriptionHi(e.target.value)}
                placeholder="अध्याय में शामिल मुख्य विषयों का संक्षिप्त विवरण..."
                rows={2}
              />
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={closeDialog} disabled={isSaving}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving} className="bg-blue-600 hover:bg-blue-700 text-white">
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editingTopic ? "Save Changes" : "Add Topic"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-rose-700">Delete Predefined Topic?</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-slate-900">
                "{deleteTarget?.title.english}"
              </span>{" "}
              from <span className="font-semibold">{activeSubject?.label}</span>? This will
              immediately remove it from student topic selection.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (activeSubject && deleteTarget) {
                  deleteMutation.mutate({
                    subjectKey: activeSubject.key,
                    chapterId: deleteTarget.id,
                  });
                }
              }}
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete Topic
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
