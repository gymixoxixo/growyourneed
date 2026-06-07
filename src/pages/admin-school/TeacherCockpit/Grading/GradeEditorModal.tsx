import { isAxiosError } from "axios";
import {
  Award,
  BookOpen,
  FileText,
  GraduationCap,
  Loader2,
  MessageSquare,
  Send,
  User,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useCourses } from "../../../../hooks/admin-school/useCourses";
import {
  useCreateGrade,
  useUpdateGrade,
} from "../../../../hooks/admin-school/useGrades";
import { useStudentOptions } from "../../../../hooks/admin-school/useStudents";
import type {
  CreateGradePayload,
  Grade,
} from "../../../../types";

interface GradeEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  grade?: Grade | null;
}

interface SelectOption {
  id: string;
  label: string;
}

interface GradeForm {
  student_id: string;
  course_id: string;
  grade: string;
  score: string;
  weight: string;
  publish_status: "" | "draft" | "published";
  semester: string;
  comments: string;
}

const emptyForm: GradeForm = {
  student_id: "",
  course_id: "",
  grade: "",
  score: "",
  weight: "",
  publish_status: "draft",
  semester: "",
  comments: "",
};

function formFromGrade(grade?: Grade | null): GradeForm {
  if (!grade) return emptyForm;
  return {
    student_id: grade.student_id,
    course_id: grade.course_id,
    grade: grade.grade,
    score:
      grade.score === null || grade.score === undefined
        ? ""
        : String(grade.score),
    weight:
      grade.weight === null || grade.weight === undefined
        ? ""
        : String(grade.weight),
    publish_status:
      grade.publish_status === "finalized" ? "" : grade.publish_status,
    semester: grade.semester ?? "",
    comments: grade.comments ?? "",
  };
}

function errorMessage(error: unknown, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}

export default function GradeEditorModal({
  isOpen,
  onClose,
  grade,
}: GradeEditorModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<GradeForm>(() => formFromGrade(grade));
  const { data: students, isLoading: studentsLoading, isError: studentsError } =
    useStudentOptions();
  const { data: courses, isLoading: coursesLoading, isError: coursesError } =
    useCourses();
  const createGrade = useCreateGrade();
  const updateGrade = useUpdateGrade();
  const isEditing = Boolean(grade);
  const saving = createGrade.isPending || updateGrade.isPending;

  useEffect(() => {
    if (isOpen) {
      setForm(formFromGrade(grade));
    }
  }, [grade, isOpen]);

  const studentOptions = useMemo(() => {
    const existing: SelectOption[] = (students ?? []).map((student) => ({
      id: student.id,
      label: student.name,
    }));
    if (grade?.student_id && !existing.some((row) => row.id === grade.student_id)) {
      return [
        ...existing,
        { id: grade.student_id, label: grade.student_name ?? grade.student_id },
      ];
    }
    return existing;
  }, [grade, students]);

  const courseOptions = useMemo(() => {
    const existing: SelectOption[] = (courses ?? []).map((course) => ({
      id: course.id,
      label: course.code ? `${course.name} (${course.code})` : course.name,
    }));
    if (grade?.course_id && !existing.some((row) => row.id === grade.course_id)) {
      return [
        ...existing,
        { id: grade.course_id, label: grade.course_name ?? grade.course_id },
      ];
    }
    return existing;
  }, [courses, grade]);

  if (!isOpen) return null;

  const close = () => {
    if (saving) return;
    onClose();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.student_id) {
      toast.error(t("teacher.select_student_required", "Select a student"));
      return;
    }
    if (!form.course_id) {
      toast.error(t("teacher.select_course_required", "Select a course"));
      return;
    }
    if (!form.grade.trim()) {
      toast.error(t("teacher.grade_required", "Grade is required"));
      return;
    }

    const score = form.score.trim() ? Number(form.score) : undefined;
    const weight = form.weight.trim() ? Number(form.weight) : undefined;
    const publishStatus =
      form.publish_status === "" ? undefined : form.publish_status;
    const payload: CreateGradePayload = {
      student_id: form.student_id,
      course_id: form.course_id,
      grade: form.grade.trim(),
      ...(score !== undefined ? { score } : {}),
      ...(weight !== undefined ? { weight } : {}),
      ...(publishStatus ? { publish_status: publishStatus } : {}),
      ...(form.semester.trim()
        ? { semester: form.semester.trim() }
        : isEditing
          ? { semester: "" }
          : {}),
      ...(form.comments.trim()
        ? { comments: form.comments.trim() }
        : isEditing
          ? { comments: "" }
          : {}),
    };

    if (isEditing && grade) {
      updateGrade.mutate(
        { id: grade.id, ...payload },
        {
          onSuccess: () => {
            toast.success(t("teacher.grade_updated", "Grade updated"));
            onClose();
          },
          onError: (error) =>
            toast.error(
              errorMessage(error, t("teacher.grade_save_failed", "Failed to save grade")),
            ),
        },
      );
      return;
    }

    createGrade.mutate(payload, {
      onSuccess: () => {
        toast.success(t("teacher.grade_created", "Grade created"));
        onClose();
      },
      onError: (error) =>
        toast.error(
          errorMessage(error, t("teacher.grade_save_failed", "Failed to save grade")),
        ),
    });
  };

  const selectorsDisabled =
    studentsLoading ||
    coursesLoading ||
    studentsError ||
    coursesError ||
    studentOptions.length === 0 ||
    courseOptions.length === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
      onClick={close}
    >
      <form
        onSubmit={submit}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">
                {isEditing
                  ? t("teacher.edit_grade", "Edit Grade")
                  : t("teacher.create_grade", "Create Grade")}
              </h2>
              <p className="text-xs text-gray-500">
                {t(
                  "teacher.grade_modal_subtitle",
                  "Record a real grade for an actively enrolled student.",
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={saving}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50"
            aria-label={t("common.close", "Close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                {t("teacher.student_name", "Student")} *
              </label>
              <div className="relative">
                <User className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <select
                  required
                  value={form.student_id}
                  disabled={selectorsDisabled}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      student_id: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-gray-200 py-2.5 pe-3 ps-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
                >
                  <option value="">
                    {studentsLoading
                      ? t("common.loading", "Loading...")
                      : studentsError
                        ? t("teacher.students_unavailable", "Students unavailable")
                        : studentOptions.length === 0
                          ? t("teacher.no_students", "No students")
                          : t("teacher.select_student", "Select a student")}
                  </option>
                  {studentOptions.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                {t("common.course", "Course")} *
              </label>
              <div className="relative">
                <BookOpen className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <select
                  required
                  value={form.course_id}
                  disabled={selectorsDisabled}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      course_id: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-gray-200 py-2.5 pe-3 ps-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
                >
                  <option value="">
                    {coursesLoading
                      ? t("common.loading", "Loading...")
                      : coursesError
                        ? t("teacher.courses_unavailable", "Courses unavailable")
                        : courseOptions.length === 0
                          ? t("teacher.no_courses_available", "No courses available")
                          : t("teacher.select_course", "Select a course")}
                  </option>
                  {courseOptions.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                {t("subnav.grades", "Grade")} *
              </label>
              <div className="relative">
                <Award className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  required
                  value={form.grade}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      grade: event.target.value,
                    }))
                  }
                  placeholder="A"
                  className="w-full rounded-xl border border-gray-200 py-2.5 pe-3 ps-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                {t("teacher.score", "Score")}
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.score}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    score: event.target.value,
                  }))
                }
                placeholder="95"
                className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                {t("teacher.weight", "Weight")}
              </label>
              <input
                type="number"
                min={0.01}
                max={100}
                step="0.01"
                value={form.weight}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    weight: event.target.value,
                  }))
                }
                placeholder="1"
                className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                {t("teacher.publish_status", "Publish Status")}
              </label>
              <select
                value={form.publish_status}
                onChange={(event) => {
                  const value = event.target.value;
                  const publishStatus =
                    value === "draft" || value === "published" ? value : "";
                  setForm((current) => ({
                    ...current,
                    publish_status: publishStatus,
                  }));
                }}
                className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              >
                {grade?.publish_status === "finalized" && (
                  <option value="">
                    {t("teacher.keep_finalized", "Keep finalized")}
                  </option>
                )}
                <option value="draft">{t("teacher.draft", "Draft")}</option>
                <option value="published">
                  {t("teacher.published", "Published")}
                </option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
                {t("teacher.semester", "Semester")}
              </label>
              <div className="relative">
                <FileText className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  value={form.semester}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      semester: event.target.value,
                    }))
                  }
                  placeholder={t("teacher.semester_placeholder", "Term 1")}
                  className="w-full rounded-xl border border-gray-200 py-2.5 pe-3 ps-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">
              {t("teacher.comments", "Comments")}
            </label>
            <div className="relative">
              <MessageSquare className="absolute inset-s-3 top-3 h-4 w-4 text-gray-400" />
              <textarea
                value={form.comments}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    comments: event.target.value,
                  }))
                }
                rows={4}
                className="w-full resize-none rounded-xl border border-gray-200 py-2.5 pe-3 ps-9 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-gray-100 px-5 py-4">
          <button
            type="button"
            onClick={close}
            disabled={saving}
            className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
          >
            {t("common.cancel", "Cancel")}
          </button>
          <button
            type="submit"
            disabled={saving || selectorsDisabled}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {isEditing ? t("common.save", "Save") : t("teacher.create_grade", "Create Grade")}
          </button>
        </div>
      </form>
    </div>
  );
}
