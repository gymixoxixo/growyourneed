import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Edit3,
  ExternalLink,
  Layers,
  Link as LinkIcon,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useSearchParams } from "react-router-dom";
import {
  type DifferentiatedVariant,
  useCreateVariant,
  useDeleteVariant,
  useDifferentiatedVariants,
  useUpdateVariant,
} from "../../../../hooks/teacher/useDifferentiated";
import {
  useTeacherAssignments,
  useTeacherAssignmentStudents,
} from "../../../../hooks/teacher/useTeacherAssignments";
import type { Assignment, Student } from "../../../../types";
import { getSafeInternalOrHttpUrl } from "../../../../../shared/platform";

function formatDate(value: string | null | undefined): string {
  if (!value) return "No due date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function assignmentLabel(assignment: Assignment): string {
  return `${assignment.title} - ${assignment.course_name ?? "Course not recorded"}`;
}

function studentScope(
  variant: DifferentiatedVariant,
  studentsById: Map<string, Student>,
): string {
  if (variant.student_ids.length === 0) return "All enrolled students";
  const names = variant.student_ids
    .map((id) => studentsById.get(id)?.name)
    .filter((name): name is string => Boolean(name));
  if (names.length === 0) return `${variant.student_count} selected students`;
  if (names.length <= 2) return names.join(", ");
  return `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
}

export default function Differentiated() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [assignmentId, setAssignmentId] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingVariant, setEditingVariant] =
    useState<DifferentiatedVariant | null>(null);
  const [label, setLabel] = useState("");
  const [description, setDescription] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  const {
    data: assignments,
    isLoading: assignmentsLoading,
    isError: assignmentsError,
  } = useTeacherAssignments();
  const assignmentList = assignments ?? [];
  const selectedAssignment = assignmentList.find(
    (assignment) => assignment.id === assignmentId,
  );
  const canLoadAssignment =
    assignmentsLoading || assignmentsError || Boolean(selectedAssignment);
  const activeAssignmentId = canLoadAssignment ? assignmentId : "";

  const {
    data: variants,
    isLoading: variantsLoading,
    isError: variantsError,
  } = useDifferentiatedVariants(activeAssignmentId);
  const {
    data: assignmentStudents,
    isLoading: studentsLoading,
    isError: studentsError,
  } = useTeacherAssignmentStudents(activeAssignmentId);
  const create = useCreateVariant();
  const update = useUpdateVariant();
  const remove = useDeleteVariant();

  const students = assignmentStudents ?? [];
  const studentsById = useMemo(
    () => new Map(students.map((student) => [student.id, student])),
    [students],
  );
  const selectedStudentSet = useMemo(
    () => new Set(selectedStudentIds),
    [selectedStudentIds],
  );
  const unknownSelectedCount =
    studentsLoading || studentsError
      ? 0
      : selectedStudentIds.filter((id) => !studentsById.has(id)).length;
  const filteredStudents = useMemo(() => {
    const query = studentSearch.trim().toLowerCase();
    if (!query) return students;
    return students.filter(
      (student) =>
        student.name.toLowerCase().includes(query) ||
        (student.email ?? "").toLowerCase().includes(query) ||
        (student.grade ?? "").toLowerCase().includes(query),
    );
  }, [studentSearch, students]);

  useEffect(() => {
    const id = searchParams.get("id") ?? "";
    if (id && id !== assignmentId) {
      setAssignmentId(id);
      setShowForm(false);
      setEditingVariant(null);
    }
  }, [assignmentId, searchParams]);

  useEffect(() => {
    if (assignmentId || assignmentList.length === 0) return;
    const next =
      assignmentList.find((assignment) => assignment.status === "active") ??
      assignmentList[0];
    setAssignmentId(next.id);
    setSearchParams({ id: next.id }, { replace: true });
  }, [assignmentId, assignmentList, setSearchParams]);

  const resetForm = () => {
    setEditingVariant(null);
    setLabel("");
    setDescription("");
    setFileUrl("");
    setStudentSearch("");
    setSelectedStudentIds([]);
  };

  const openCreateForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (variant: DifferentiatedVariant) => {
    setEditingVariant(variant);
    setLabel(variant.variant_label);
    setDescription(variant.description ?? "");
    setFileUrl(variant.file_url ?? "");
    setStudentSearch("");
    setSelectedStudentIds(variant.student_ids);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    resetForm();
  };

  const handleAssignmentChange = (id: string) => {
    setAssignmentId(id);
    closeForm();
    if (id) {
      setSearchParams({ id });
    } else {
      setSearchParams({});
    }
  };

  const toggleStudent = (id: string) => {
    setSelectedStudentIds((current) =>
      current.includes(id)
        ? current.filter((studentId) => studentId !== id)
        : [...current, id],
    );
  };

  const handleSubmit = () => {
    if (!selectedAssignment) {
      toast.error("Select an assignment first");
      return;
    }
    if (!label.trim()) {
      toast.error("Variant label is required");
      return;
    }

    const trimmedDescription = description.trim();
    const trimmedFileUrl = fileUrl.trim();
    const safeFileUrl = getSafeInternalOrHttpUrl(trimmedFileUrl);
    if (trimmedFileUrl && !safeFileUrl) {
      toast.error("Attachment URL must be an internal path or http(s) URL");
      return;
    }

    const payload = {
      variant_label: label.trim(),
      description: trimmedDescription || null,
      student_ids: selectedStudentIds,
      file_url: safeFileUrl,
    };

    if (editingVariant) {
      update.mutate(
        {
          id: editingVariant.id,
          ...payload,
        },
        {
          onSuccess: () => {
            toast.success("Variant updated");
            closeForm();
          },
          onError: () => toast.error("Failed to update variant"),
        },
      );
      return;
    }

    create.mutate(
      {
        assignment_id: selectedAssignment.id,
        variant_label: payload.variant_label,
        description: trimmedDescription || undefined,
        student_ids: selectedStudentIds,
        file_url: safeFileUrl ?? undefined,
      },
      {
        onSuccess: () => {
          toast.success("Variant created");
          closeForm();
        },
        onError: () => toast.error("Failed to create variant"),
      },
    );
  };

  const deleteVariant = (variant: DifferentiatedVariant) => {
    remove.mutate(variant.id, {
      onSuccess: () => {
        toast.success("Variant deleted");
        if (editingVariant?.id === variant.id) closeForm();
      },
      onError: () => toast.error("Failed to delete variant"),
    });
  };

  const isSaving = create.isPending || update.isPending;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-5 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Differentiated Assignments
              </h1>
              <p className="text-xs text-gray-400">
                Assignment variants for enrolled students
              </p>
            </div>
          </div>
          <button
            onClick={openCreateForm}
            disabled={!selectedAssignment}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:hover:bg-indigo-600 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Variant
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">
                Assignment
              </label>
              <div className="relative">
                <select
                  value={assignmentId}
                  onChange={(event) => handleAssignmentChange(event.target.value)}
                  disabled={assignmentsLoading || assignmentList.length === 0}
                  className="w-full appearance-none px-3 py-2.5 pe-9 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:border-indigo-400 disabled:bg-gray-50 disabled:text-gray-400"
                  aria-label="Select assignment for variants"
                >
                  <option value="">
                    {assignmentsLoading
                      ? "Loading assignments..."
                      : "Select assignment"}
                  </option>
                  {assignmentList.map((assignment) => (
                    <option key={assignment.id} value={assignment.id}>
                      {assignmentLabel(assignment)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute inset-e-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            {selectedAssignment ? (
              <div className="flex items-end gap-2">
                <span className="mb-0.5 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
                  {selectedAssignment.status}
                </span>
                <span className="mb-0.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
                  Due {formatDate(selectedAssignment.due_date)}
                </span>
              </div>
            ) : null}
          </div>

          {assignmentsError ? (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertTriangle className="w-4 h-4" />
              Assignments could not be loaded.
            </div>
          ) : null}

          {!assignmentsLoading && assignmentList.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-500">
              <BookOpen className="w-4 h-4 text-gray-300" />
              Create an assignment before adding differentiated variants.
            </div>
          ) : null}

          {assignmentId && !assignmentsLoading && !selectedAssignment ? (
            <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-700">
              <AlertTriangle className="w-4 h-4" />
              This assignment is not available for your teacher account.
            </div>
          ) : null}
        </div>

        {showForm && selectedAssignment ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-gray-900">
                  {editingVariant ? "Edit Variant" : "New Variant"}
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  {selectedAssignment.title}
                </p>
              </div>
              <button
                onClick={closeForm}
                className="w-8 h-8 rounded-xl bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center cursor-pointer"
                aria-label="Close variant form"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Variant Label *
                </label>
                <input
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder="Advanced reading prompt"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Attachment URL
                </label>
                <div className="relative">
                  <LinkIcon className="absolute inset-y-0 inset-s-3 my-auto w-4 h-4 text-gray-400 pointer-events-none" />
                  <input
                    className="w-full ps-9 pe-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                    value={fileUrl}
                    onChange={(event) => setFileUrl(event.target.value)}
                    placeholder="https://..."
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Instructions
              </label>
              <textarea
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400 resize-none"
                rows={4}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe what is different about this version..."
              />
            </div>

            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-sm font-bold text-gray-900">
                    Student Scope
                  </p>
                  <p className="text-xs text-gray-400">
                    {selectedStudentIds.length === 0
                      ? "Applies to all active students enrolled in this assignment course"
                      : `${selectedStudentIds.length} selected student${
                          selectedStudentIds.length === 1 ? "" : "s"
                        }`}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedStudentIds([])}
                  className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  All enrolled
                </button>
              </div>

              <div className="relative">
                <Search className="absolute inset-y-0 inset-s-3 my-auto w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  value={studentSearch}
                  onChange={(event) => setStudentSearch(event.target.value)}
                  placeholder="Search enrolled students..."
                  className="w-full ps-9 pe-3 py-2 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:border-indigo-400"
                />
              </div>

              {studentsLoading ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                </div>
              ) : studentsError ? (
                <div className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                  <AlertTriangle className="w-4 h-4" />
                  Enrolled students could not be loaded.
                </div>
              ) : students.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-3 text-sm text-gray-500">
                  <Users className="w-4 h-4 text-gray-300" />
                  No active students are enrolled in this assignment course.
                </div>
              ) : filteredStudents.length === 0 ? (
                <div className="rounded-xl bg-white px-3 py-3 text-sm text-gray-500">
                  No enrolled students match your search.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pe-1">
                  {filteredStudents.map((student) => {
                    const selected = selectedStudentSet.has(student.id);
                    return (
                      <button
                        key={student.id}
                        onClick={() => toggleStudent(student.id)}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-start transition-colors cursor-pointer ${
                          selected
                            ? "bg-indigo-50 border-indigo-200"
                            : "bg-white border-gray-100 hover:border-indigo-100"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">
                            {student.name}
                          </p>
                          <p className="text-xs text-gray-400 truncate">
                            {student.grade ?? "Grade not recorded"}
                          </p>
                        </div>
                        {selected ? (
                          <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                        ) : (
                          <span className="w-4 h-4 rounded-full border border-gray-200 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {unknownSelectedCount > 0 ? (
                <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-700">
                  <AlertTriangle className="w-4 h-4" />
                  {unknownSelectedCount} saved student target is no longer in
                  this assignment enrollment list.
                </div>
              ) : null}
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleSubmit}
                disabled={isSaving}
                className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 cursor-pointer flex items-center gap-2"
              >
                {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingVariant ? "Save Changes" : "Create"}
              </button>
              <button
                onClick={closeForm}
                className="px-5 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {variantsLoading && activeAssignmentId ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          </div>
        ) : variantsError ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-red-500">
            <AlertTriangle className="w-12 h-12 text-red-200" />
            <p className="text-sm font-medium">Variants could not be loaded</p>
          </div>
        ) : !variants?.length ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
            <BookOpen className="w-12 h-12 text-gray-200" />
            <p className="text-sm">
              {assignmentId
                ? "No variants for this assignment"
                : "Select an assignment above"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {variants.map((variant) => {
              const safeFileUrl = getSafeInternalOrHttpUrl(variant.file_url);
              const fileUrlUnavailable = Boolean(
                variant.file_url && !safeFileUrl,
              );

              return (
                <div
                  key={variant.id}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3"
                >
                <div className="flex justify-between items-start gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 text-sm truncate">
                      {variant.variant_label}
                    </p>
                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 text-[10px] font-medium rounded-full bg-indigo-50 text-indigo-700">
                      <Users className="w-3 h-3" />
                      {studentScope(variant, studentsById)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditForm(variant)}
                      className="w-8 h-8 rounded-xl bg-gray-50 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 flex items-center justify-center cursor-pointer"
                      aria-label="Edit variant"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => deleteVariant(variant)}
                      disabled={remove.isPending}
                      className="w-8 h-8 rounded-xl bg-gray-50 text-red-300 hover:text-red-500 hover:bg-red-50 disabled:opacity-50 flex items-center justify-center cursor-pointer"
                      aria-label="Delete variant"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {variant.description ? (
                  <p className="text-xs text-gray-500 line-clamp-3">
                    {variant.description}
                  </p>
                ) : (
                  <p className="text-xs text-gray-400">
                    No instructions recorded for this variant.
                  </p>
                )}

                {safeFileUrl ? (
                  <a
                    href={safeFileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gray-50 px-3 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open attachment
                  </a>
                ) : null}
                {fileUrlUnavailable ? (
                  <div
                    data-testid="differentiated-attachment-unavailable"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Attachment unavailable
                  </div>
                ) : null}
              </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}
