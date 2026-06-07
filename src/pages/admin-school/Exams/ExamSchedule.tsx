import {
  Calendar,
  Clock,
  Edit2,
  Loader2,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminExamStatuses,
  adminExamTypes,
  type AdminExamStatus,
  type AdminExamType,
} from "../../../../shared/admin-exams";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { useCourses } from "../../../hooks/admin-school/useCourses";
import {
  useCreateExam,
  useDeleteExam,
  useExams,
  useUpdateExam,
  type CreateExamPayload,
  type Exam,
} from "../../../hooks/admin-school/useExams";

type ExamFormState = {
  title: string;
  course_id: string;
  exam_type: AdminExamType;
  date: string;
  start_time: string;
  end_time: string;
  room: string;
  max_marks: string;
  passing_marks: string;
  status: AdminExamStatus;
  instructions: string;
};

const emptyExamForm: ExamFormState = {
  title: "",
  course_id: "",
  exam_type: "midterm",
  date: "",
  start_time: "",
  end_time: "",
  room: "",
  max_marks: "100",
  passing_marks: "40",
  status: "scheduled",
  instructions: "",
};

const statusColors: Record<AdminExamStatus, string> = {
  scheduled: "bg-blue-50 text-blue-700 border-blue-100",
  ongoing: "bg-amber-50 text-amber-700 border-amber-100",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-100",
  cancelled: "bg-red-50 text-red-700 border-red-100",
  postponed: "bg-purple-50 text-purple-700 border-purple-100",
};

function formFromExam(exam: Exam | null): ExamFormState {
  if (!exam) return emptyExamForm;
  return {
    title: exam.title,
    course_id: exam.course_id ?? "",
    exam_type: exam.exam_type,
    date: exam.date,
    start_time: exam.start_time,
    end_time: exam.end_time,
    room: exam.room ?? "",
    max_marks: String(exam.max_marks),
    passing_marks: String(exam.passing_marks),
    status: exam.status,
    instructions: exam.instructions ?? "",
  };
}

function optionalText(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseOptionalNumber(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function buildExamPayload(form: ExamFormState): CreateExamPayload {
  const maxMarks = parseOptionalNumber(form.max_marks);
  const passingMarks = parseOptionalNumber(form.passing_marks);

  return {
    title: form.title.trim(),
    ...(form.course_id ? { course_id: form.course_id } : {}),
    exam_type: form.exam_type,
    date: form.date,
    start_time: form.start_time,
    end_time: form.end_time,
    ...(optionalText(form.room) ? { room: optionalText(form.room) } : {}),
    ...(maxMarks !== undefined ? { max_marks: maxMarks } : {}),
    ...(passingMarks !== undefined ? { passing_marks: passingMarks } : {}),
    status: form.status,
    ...(optionalText(form.instructions)
      ? { instructions: optionalText(form.instructions) }
      : {}),
  };
}

export default function ExamSchedule() {
  const { t } = useTranslation();
  const { data: exams, isLoading, isError } = useExams();
  const {
    data: courses,
    isLoading: coursesLoading,
    isError: coursesError,
    refetch: refetchCourses,
  } = useCourses();
  const createExam = useCreateExam();
  const updateExam = useUpdateExam();
  const deleteExam = useDeleteExam();
  const [showModal, setShowModal] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Exam | null>(null);
  const [form, setForm] = useState<ExamFormState>(emptyExamForm);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"all" | AdminExamType>("all");

  useEffect(() => {
    setForm(formFromExam(editingExam));
  }, [editingExam]);

  const courseNameById = useMemo(() => {
    return new Map((courses ?? []).map((course) => [course.id, course.name]));
  }, [courses]);

  const filtered = (exams ?? []).filter((exam) => {
    const query = search.trim().toLowerCase();
    const matchSearch =
      !query ||
      exam.title.toLowerCase().includes(query) ||
      (exam.course_name ?? "").toLowerCase().includes(query);
    const matchType = filterType === "all" || exam.exam_type === filterType;
    return matchSearch && matchType;
  });

  const isSaving = createExam.isPending || updateExam.isPending;

  const openCreate = () => {
    setEditingExam(null);
    setForm(emptyExamForm);
    setShowModal(true);
  };

  const openEdit = (exam: Exam) => {
    setEditingExam(exam);
    setForm(formFromExam(exam));
    setShowModal(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setShowModal(false);
    setEditingExam(null);
    setForm(emptyExamForm);
  };

  const closeDeleteModal = () => {
    if (deleteExam.isPending) return;
    setDeleteTarget(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = buildExamPayload(form);
    if (!payload.title || !payload.date || !payload.start_time || !payload.end_time) {
      toast.error(t("exams.required_fields", "Title, date, and time are required"));
      return;
    }
    if (
      payload.max_marks !== undefined &&
      payload.passing_marks !== undefined &&
      payload.passing_marks > payload.max_marks
    ) {
      toast.error(
        t("exams.passing_marks_error", "Passing marks cannot exceed max marks"),
      );
      return;
    }

    try {
      if (editingExam) {
        await updateExam.mutateAsync({ id: editingExam.id, ...payload });
        toast.success(t("exams.exam_updated", "Exam updated"));
      } else {
        await createExam.mutateAsync(payload);
        toast.success(t("exams.exam_created", "Exam created"));
      }
      closeModal();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("exams.exam_save_failed", "Failed to save exam"),
      );
    }
  };

  const confirmDeleteExam = async () => {
    if (!deleteTarget) return;
    try {
      await deleteExam.mutateAsync(deleteTarget.id);
      toast.success(t("exams.exam_deleted", "Exam deleted"));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("exams.exam_delete_failed", "Failed to delete exam"),
      );
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 p-4 md:p-6"
    >
      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900">
          {t("exams.schedule_title", "Exam Schedule")}
        </h2>
        <button
          onClick={openCreate}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {t("exams.new_exam", "New Exam")}
        </button>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t("exams.search_exams", "Search exams...")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={filterType}
          onChange={(event) =>
            setFilterType(event.target.value as "all" | AdminExamType)
          }
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">{t("exams.all_types", "All Types")}</option>
          {adminExamTypes.map((type) => (
            <option key={type} value={type}>
              {t(`exams.type.${type}`, type)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((exam) => (
            <div
              key={exam.id}
              className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-gray-900 text-sm">
                    {exam.title}
                  </h3>
                  {exam.course_id && (
                    <p className="text-xs text-gray-400 mt-1">
                      {exam.course_name ??
                        courseNameById.get(exam.course_id) ??
                        exam.course_id}
                    </p>
                  )}
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${statusColors[exam.status]}`}
                >
                  {exam.status}
                </span>
              </div>
              <span className="inline-block px-2 py-0.5 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 mb-3 capitalize">
                {exam.exam_type}
              </span>
              <div className="space-y-1.5 text-xs text-gray-500 mb-4">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(exam.date).toLocaleDateString()}
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {exam.start_time} - {exam.end_time}
                </div>
                {exam.room && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {exam.room}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span>
                  {t("exams.max_marks_short", "Max")}: {exam.max_marks}{" "}
                  {t("exams.pass_marks_short", "Pass")}: {exam.passing_marks}
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEdit(exam)}
                    className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                    aria-label={t("common.edit", "Edit")}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(exam)}
                    disabled={deleteExam.isPending}
                    className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg cursor-pointer disabled:opacity-50"
                    aria-label={t("common.delete", "Delete")}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full text-center py-12 text-gray-400">
              {t("exams.no_exams_found", "No exams found")}
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editingExam
                  ? t("exams.edit_exam", "Edit Exam")
                  : t("exams.new_exam", "New Exam")}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer disabled:opacity-50"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("common.title", "Title")} *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("common.course", "Course")}
                </label>
                {coursesError ? (
                  <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <div>
                      {t("exams.courses_load_error", "Failed to load courses.")}
                    </div>
                    <button
                      type="button"
                      onClick={() => void refetchCourses()}
                      className="mt-2 font-medium underline underline-offset-2"
                    >
                      {t("common.retry", "Retry")}
                    </button>
                  </div>
                ) : (
                  <select
                    value={form.course_id}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        course_id: event.target.value,
                      }))
                    }
                    disabled={coursesLoading}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer disabled:cursor-not-allowed disabled:text-gray-400"
                  >
                    <option value="">
                      {coursesLoading
                        ? t("common.loading", "Loading...")
                        : t("exams.schoolwide_exam", "Schoolwide exam")}
                    </option>
                    {(courses ?? []).map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.code
                          ? `${course.name} (${course.code})`
                          : course.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.type", "Type")}
                  </label>
                  <select
                    value={form.exam_type}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        exam_type: event.target.value as AdminExamType,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {adminExamTypes.map((type) => (
                      <option key={type} value={type}>
                        {t(`exams.type.${type}`, type)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.status", "Status")}
                  </label>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        status: event.target.value as AdminExamStatus,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {adminExamStatuses.map((status) => (
                      <option key={status} value={status}>
                        {t(`exams.status.${status}`, status)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("common.date", "Date")} *
                </label>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      date: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.start_time", "Start Time")} *
                  </label>
                  <input
                    type="time"
                    required
                    value={form.start_time}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        start_time: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.end_time", "End Time")} *
                  </label>
                  <input
                    type="time"
                    required
                    value={form.end_time}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        end_time: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("exams.room", "Room")}
                </label>
                <input
                  value={form.room}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      room: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.max_marks", "Max Marks")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.max_marks}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        max_marks: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.pass_marks", "Pass Marks")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.passing_marks}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        passing_marks: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("exams.instructions", "Instructions")}
                </label>
                <textarea
                  rows={2}
                  value={form.instructions}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      instructions: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingExam ? t("common.update", "Update") : t("common.create", "Create")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("exams.delete_exam_title", "Delete exam")}
        message={t(
          "exams.delete_exam_message",
          "Delete this exam? This removes it from the exam schedule.",
        )}
        confirmLabel={t("exams.delete_exam_confirm", "Delete exam")}
        loading={deleteExam.isPending}
        onConfirm={() => {
          void confirmDeleteExam();
        }}
        onCancel={closeDeleteModal}
      />
    </motion.div>
  );
}
