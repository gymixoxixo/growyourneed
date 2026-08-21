import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { ArrowRightLeft, Calendar, Edit2, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import {
  type AdminSubstitutionFilters,
  adminSubstitutionStatuses,
} from "../../../../shared/admin-substitutions";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { SummaryChipStrip } from "../../../components/SummaryChipStrip";
import { useCourses } from "../../../hooks/admin-school/useCourses";
import { useTeacherDirectory } from "../../../hooks/admin-school/useStaff";
import {
  type CreateSubstitutionPayload,
  type Substitution,
  type SubstitutionStatus,
  type UpdateSubstitutionPayload,
  useCreateSubstitution,
  useDeleteSubstitution,
  useSubstitutions,
  useUpdateSubstitution,
} from "../../../hooks/admin-school/useSubstitutions";

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const subFormSchema = z.object({
  date: z.string().min(1, "Date is required"),
  original_teacher_id: z.string().uuid("Original teacher is required"),
  substitute_teacher_id: z.string().uuid("Substitute teacher is required"),
  course_id: z.union([z.literal(""), z.string().uuid("Invalid course")]),
  start_time: z.string().regex(timePattern, "Start time must use HH:MM format"),
  end_time: z.string().regex(timePattern, "End time must use HH:MM format"),
  reason: z.string().max(1000).default(""),
});

type SubFormValues = z.infer<typeof subFormSchema>;

interface ApiErrorResponse {
  message?: string;
}

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

function isSubstitutionStatus(value: string): value is SubstitutionStatus {
  return (adminSubstitutionStatuses as readonly string[]).includes(value);
}

function teacherDisplayName(user: { name: string | null; email: string }) {
  return user.name?.trim() || user.email;
}

function textField(value: string) {
  return value.trim();
}

function optionalCourseId(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function nullableCourseId(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function buildCreateSubstitutionPayload(formData: SubFormValues): CreateSubstitutionPayload {
  return {
    date: formData.date,
    original_teacher_id: formData.original_teacher_id,
    substitute_teacher_id: formData.substitute_teacher_id,
    course_id: optionalCourseId(formData.course_id),
    start_time: formData.start_time,
    end_time: formData.end_time,
    reason: textField(formData.reason),
  };
}

function buildUpdateSubstitutionPayload(
  id: string,
  formData: SubFormValues,
): UpdateSubstitutionPayload {
  return {
    id,
    date: formData.date,
    original_teacher_id: formData.original_teacher_id,
    substitute_teacher_id: formData.substitute_teacher_id,
    course_id: nullableCourseId(formData.course_id),
    start_time: formData.start_time,
    end_time: formData.end_time,
    reason: textField(formData.reason),
  };
}

export default function SubstitutionsPage() {
  const { t } = useTranslation();
  const [filterStatus, setFilterStatus] = useState<SubstitutionStatus | "">("");
  const [filterDate, setFilterDate] = useState("");
  const [filterOriginalTeacherId, setFilterOriginalTeacherId] = useState("");
  const [filterSubstituteTeacherId, setFilterSubstituteTeacherId] = useState("");
  const substitutionFilters = useMemo<AdminSubstitutionFilters>(
    () => ({
      date: filterDate,
      status: filterStatus || undefined,
      original_teacher_id: filterOriginalTeacherId,
      substitute_teacher_id: filterSubstituteTeacherId,
    }),
    [filterDate, filterOriginalTeacherId, filterStatus, filterSubstituteTeacherId],
  );
  const {
    data: substitutions,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useSubstitutions(substitutionFilters);
  const {
    data: teachers = [],
    isLoading: isTeachersLoading,
    isError: isTeachersError,
    refetch: refetchTeachers,
  } = useTeacherDirectory();
  const {
    data: courses,
    isLoading: isCoursesLoading,
    isError: isCoursesError,
    refetch: refetchCourses,
  } = useCourses();
  const createSub = useCreateSubstitution();
  const updateSub = useUpdateSubstitution();
  const deleteSub = useDeleteSubstitution();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Substitution | null>(null);
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const courseOptions = courses ?? [];
  const defaultOriginalTeacherId = teachers[0]?.id ?? "";
  const defaultSubstituteTeacherId =
    teachers.find((teacher) => teacher.id !== defaultOriginalTeacherId)?.id ??
    defaultOriginalTeacherId;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SubFormValues>({
    resolver: zodResolver(subFormSchema),
    defaultValues: {
      date: "",
      original_teacher_id: "",
      substitute_teacher_id: "",
      course_id: "",
      start_time: "",
      end_time: "",
      reason: "",
    },
  });

  useEffect(() => {
    if (!showModal) return;
    reset(
      editing
        ? {
            date: editing.date?.slice(0, 10) ?? "",
            original_teacher_id: editing.original_teacher_id,
            substitute_teacher_id: editing.substitute_teacher_id ?? "",
            course_id: editing.course_id ?? "",
            start_time: editing.start_time ?? "",
            end_time: editing.end_time ?? "",
            reason: editing.reason ?? "",
          }
        : {
            date: "",
            original_teacher_id: defaultOriginalTeacherId,
            substitute_teacher_id: defaultSubstituteTeacherId,
            course_id: "",
            start_time: "",
            end_time: "",
            reason: "",
          },
    );
  }, [defaultOriginalTeacherId, defaultSubstituteTeacherId, editing, reset, showModal]);

  const teacherNameById = useMemo(() => {
    return new Map(teachers.map((teacher) => [teacher.id, teacherDisplayName(teacher)]));
  }, [teachers]);

  const courseNameById = useMemo(() => {
    return new Map(courseOptions.map((course) => [course.id, `${course.code} - ${course.name}`]));
  }, [courseOptions]);

  const filtered = (substitutions ?? []).filter((substitution) => {
    if (!search) return true;
    const query = search.toLowerCase();
    const values = [
      substitution.original_teacher_name,
      substitution.substitute_teacher_name,
      substitution.original_teacher_id,
      substitution.substitute_teacher_id,
      substitution.course_name,
      substitution.course_code,
      substitution.course_id,
      substitution.reason,
    ];
    return values.some((value) => value?.toLowerCase().includes(query));
  });

  const openCreate = () => {
    setEditing(null);
    setShowModal(true);
  };

  const openEdit = (substitution: Substitution) => {
    setEditing(substitution);
    setShowModal(true);
  };

  const closeModal = () => {
    if (saving) return;
    setShowModal(false);
    setEditing(null);
  };

  const reportUnexpectedActionError = (error: unknown, fallbackMessage: string) => {
    toast.error(getApiErrorMessage(error, fallbackMessage));
  };

  const retrySubstitutionData = () => {
    Promise.all([refetch(), refetchTeachers(), refetchCourses()]).catch((error: unknown) => {
      reportUnexpectedActionError(error, t("common.error_loading"));
    });
  };

  const onSubmit = async (formData: SubFormValues) => {
    try {
      if (editing) {
        await updateSub.mutateAsync(buildUpdateSubstitutionPayload(editing.id, formData));
        toast.success(t("school_life.substitution_updated"));
      } else {
        await createSub.mutateAsync(buildCreateSubstitutionPayload(formData));
        toast.success(t("school_life.substitution_created"));
      }
      closeModal();
    } catch (err) {
      toast.error(getApiErrorMessage(err, t("school_life.substitution_save_error")));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSub.mutateAsync(deleteTarget);
      toast.success(t("common.deleted"));
    } catch (err) {
      toast.error(getApiErrorMessage(err, t("school_life.substitution_delete_error")));
    } finally {
      setDeleteTarget(null);
    }
  };

  const statusColors: Record<SubstitutionStatus, string> = {
    pending: "bg-yellow-50 text-yellow-700 border-yellow-200",
    confirmed: "bg-emerald-50 text-emerald-700 border-emerald-100",
    cancelled: "bg-red-50 text-red-700 border-red-100",
    completed: "bg-blue-50 text-blue-700 border-blue-100",
  };

  const statusLabel = (status: SubstitutionStatus) => {
    if (status === "confirmed") return t("school_life.confirmed");
    if (status === "cancelled") return t("school_life.cancelled");
    if (status === "completed") return t("common.completed");
    return t("common.pending");
  };

  const teacherName = (teacherId: string | null, joinedName: string | null) => {
    if (!teacherId) return t("common.none");
    return joinedName ?? teacherNameById.get(teacherId) ?? teacherId;
  };

  const courseName = (substitution: Substitution) => {
    if (!substitution.course_id) return t("common.none");
    return (
      substitution.course_name ??
      (substitution.course_code
        ? `${substitution.course_code} - ${substitution.course_id}`
        : courseNameById.get(substitution.course_id)) ??
      substitution.course_id
    );
  };

  const subStats = useMemo(() => {
    const total = substitutions?.length ?? 0;
    const pending =
      substitutions?.filter((substitution) => substitution.status === "pending").length ?? 0;
    const confirmed =
      substitutions?.filter(
        (substitution) =>
          substitution.status === "confirmed" || substitution.status === "completed",
      ).length ?? 0;
    return { total, pending, confirmed };
  }, [substitutions]);

  const saving = createSub.isPending || updateSub.isPending;
  const hasActiveFilters =
    Boolean(filterDate) ||
    Boolean(filterStatus) ||
    Boolean(filterOriginalTeacherId) ||
    Boolean(filterSubstituteTeacherId);

  const clearFilters = () => {
    setFilterDate("");
    setFilterStatus("");
    setFilterOriginalTeacherId("");
    setFilterSubstituteTeacherId("");
  };

  if (isLoading || isTeachersLoading || isCoursesLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (isError || isTeachersError || isCoursesError) {
    return <ErrorState message={t("common.error_loading")} onRetry={retrySubstitutionData} />;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-4 p-6"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-center gap-3">
          <h2 className="flex items-center gap-2 text-xl font-bold text-gray-900">
            <ArrowRightLeft className="w-5 h-5 text-indigo-500" />
            {t("school_life.substitutions")}
          </h2>
          <button
            type="button"
            onClick={openCreate}
            disabled={teachers.length === 0}
            title={teachers.length === 0 ? t("users.no_users") : undefined}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {t("school_life.add_substitution")}
          </button>
        </div>
        <SummaryChipStrip
          items={[
            {
              key: "total",
              label: t("common.total"),
              value: subStats.total,
              icon: ArrowRightLeft,
              surfaceClassName: "border-indigo-100/80",
              iconContainerClassName:
                "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
              iconClassName: "text-indigo-600",
            },
            {
              key: "pending",
              label: t("common.pending"),
              value: subStats.pending,
              icon: Calendar,
              surfaceClassName: "border-amber-100/80",
              iconContainerClassName:
                "from-amber-100 via-white to-amber-50 shadow-[0_10px_24px_-18px_rgba(245,158,11,0.55)]",
              iconClassName: "text-amber-600",
            },
            {
              key: "confirmed",
              label: t("school_life.confirmed"),
              value: subStats.confirmed,
              icon: ArrowRightLeft,
              surfaceClassName: "border-violet-100/80",
              iconContainerClassName:
                "from-violet-100 via-white to-violet-50 shadow-[0_10px_24px_-18px_rgba(124,58,237,0.45)]",
              iconClassName: "text-violet-600",
            },
          ]}
        />
      </div>

      <div className="flex flex-wrap gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            aria-label={t("school_life.search_substitutions")}
            placeholder={t("school_life.search_substitutions")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <input
          type="date"
          aria-label={t("common.date")}
          value={filterDate}
          onChange={(event) => setFilterDate(event.target.value)}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm"
        />
        <select
          aria-label={t("school_life.original_teacher")}
          value={filterOriginalTeacherId}
          onChange={(event) => setFilterOriginalTeacherId(event.target.value)}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="">
            {t("common.all")} {t("school_life.original_teacher")}
          </option>
          {teachers.map((teacher) => (
            <option key={teacher.id} value={teacher.id}>
              {teacherDisplayName(teacher)}
            </option>
          ))}
        </select>
        <select
          aria-label={t("school_life.substitute")}
          value={filterSubstituteTeacherId}
          onChange={(event) => setFilterSubstituteTeacherId(event.target.value)}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="">
            {t("common.all")} {t("school_life.substitute")}
          </option>
          {teachers.map((teacher) => (
            <option key={teacher.id} value={teacher.id}>
              {teacherDisplayName(teacher)}
            </option>
          ))}
        </select>
        <select
          aria-label={t("credentials.status")}
          value={filterStatus}
          onChange={(event) => {
            const value = event.target.value;
            setFilterStatus(isSubstitutionStatus(value) ? value : "");
          }}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="">{t("common.all_status")}</option>
          {adminSubstitutionStatuses.map((status) => (
            <option key={status} value={status}>
              {statusLabel(status)}
            </option>
          ))}
        </select>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
          >
            {t("common.clear_filter")}
          </button>
        )}
        {isFetching && !isLoading && (
          <Loader2 className="w-5 h-5 text-indigo-500 animate-spin shrink-0 mt-2" />
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("common.date")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.time")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.original_teacher")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.substitute")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("courses.course_details")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.reason")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("credentials.status")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                {t("common.actions")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((substitution) => (
              <tr key={substitution.id} className="hover:bg-gray-50/50">
                <td className="py-3 px-6 text-sm text-gray-900">
                  {new Date(`${substitution.date}T00:00:00`).toLocaleDateString()}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {substitution.start_time} - {substitution.end_time}
                </td>
                <td className="py-3 px-6 text-sm text-gray-900 font-medium">
                  {teacherName(
                    substitution.original_teacher_id,
                    substitution.original_teacher_name,
                  )}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {teacherName(
                    substitution.substitute_teacher_id,
                    substitution.substitute_teacher_name,
                  )}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">{courseName(substitution)}</td>
                <td className="py-3 px-6 text-sm text-gray-500 max-w-40 truncate">
                  {substitution.reason || t("common.none")}
                </td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${statusColors[substitution.status]}`}
                  >
                    {statusLabel(substitution.status)}
                  </span>
                </td>
                <td className="py-3 px-6 text-end">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      aria-label={t("school_life.edit_substitution")}
                      onClick={() => openEdit(substitution)}
                      className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4 text-gray-500" />
                    </button>
                    <button
                      type="button"
                      aria-label={t("school_life.delete_substitution_title")}
                      onClick={() => setDeleteTarget(substitution.id)}
                      className="p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-3 bg-gray-50 rounded-2xl">
                      <ArrowRightLeft className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-sm font-medium text-gray-400">
                      {t("school_life.no_substitutions")}
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editing ? t("school_life.edit_substitution") : t("school_life.new_substitution")}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="substitution-date"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("common.date")} *
                </label>
                <input
                  {...register("date")}
                  id="substitution-date"
                  type="date"
                  className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.date ? "border-red-500" : "border-gray-200"}`}
                />
                {errors.date && <p className="text-xs text-red-500 mt-1">{errors.date.message}</p>}
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="substitution-original-teacher"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.original_teacher")} *
                  </label>
                  <select
                    {...register("original_teacher_id")}
                    id="substitution-original-teacher"
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.original_teacher_id ? "border-red-500" : "border-gray-200"}`}
                  >
                    <option value="">{t("school_life.original_teacher")}</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacherDisplayName(teacher)}
                      </option>
                    ))}
                  </select>
                  {errors.original_teacher_id && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.original_teacher_id.message}
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="substitution-substitute-teacher"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.substitute")} *
                  </label>
                  <select
                    {...register("substitute_teacher_id")}
                    id="substitution-substitute-teacher"
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.substitute_teacher_id ? "border-red-500" : "border-gray-200"}`}
                  >
                    <option value="">{t("school_life.substitute")}</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacherDisplayName(teacher)}
                      </option>
                    ))}
                  </select>
                  {errors.substitute_teacher_id && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.substitute_teacher_id.message}
                    </p>
                  )}
                </div>
              </div>
              <div>
                <label
                  htmlFor="substitution-course"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("courses.course_details")}
                </label>
                <select
                  {...register("course_id")}
                  id="substitution-course"
                  className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.course_id ? "border-red-500" : "border-gray-200"}`}
                >
                  <option value="">{t("common.none")}</option>
                  {courseOptions.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.code} - {course.name}
                    </option>
                  ))}
                </select>
                {errors.course_id && (
                  <p className="text-xs text-red-500 mt-1">{errors.course_id.message}</p>
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="substitution-start-time"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.start_time")} *
                  </label>
                  <input
                    {...register("start_time")}
                    id="substitution-start-time"
                    type="time"
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.start_time ? "border-red-500" : "border-gray-200"}`}
                  />
                  {errors.start_time && (
                    <p className="text-xs text-red-500 mt-1">{errors.start_time.message}</p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="substitution-end-time"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.end_time")} *
                  </label>
                  <input
                    {...register("end_time")}
                    id="substitution-end-time"
                    type="time"
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.end_time ? "border-red-500" : "border-gray-200"}`}
                  />
                  {errors.end_time && (
                    <p className="text-xs text-red-500 mt-1">{errors.end_time.message}</p>
                  )}
                </div>
              </div>
              <div>
                <label
                  htmlFor="substitution-reason"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("school_life.reason")}
                </label>
                <textarea
                  {...register("reason")}
                  id="substitution-reason"
                  rows={2}
                  className={`w-full px-3 py-2 border rounded-xl text-sm resize-none ${errors.reason ? "border-red-500" : "border-gray-200"}`}
                />
                {errors.reason && (
                  <p className="text-xs text-red-500 mt-1">{errors.reason.message}</p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={saving || teachers.length === 0}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editing ? t("common.save") : t("common.create")}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("school_life.delete_substitution_title")}
        message={t("school_life.delete_substitution_message")}
        loading={deleteSub.isPending}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!deleteSub.isPending) setDeleteTarget(null);
        }}
      />
    </motion.div>
  );
}
