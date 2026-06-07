import { isAxiosError } from "axios";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle,
  Eye,
  GraduationCap,
  Loader2,
  Pause,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { adminEnrollmentStatuses } from "../../../../../shared/admin-enrollment";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useCourses } from "../../../../hooks/admin-school/useCourses";
import {
  useCreateEnrollment,
  useDeleteEnrollment,
  useEnrollments,
  useUpdateEnrollmentStatus,
  type CreateEnrollmentPayload,
  type EnrollmentStatus,
  type EnrollmentWithDetails,
} from "../../../../hooks/admin-school/useEnrollments";
import { useStudentOptions } from "../../../../hooks/admin-school/useStudents";

const STATUS_COLORS: Record<EnrollmentStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed: "bg-blue-50 text-blue-700 border-blue-200",
  dropped: "bg-rose-50 text-rose-700 border-rose-200",
  suspended: "bg-amber-50 text-amber-700 border-amber-200",
};

type EnrollmentTab = "all" | EnrollmentStatus;

const TABS: Array<{ key: EnrollmentTab; icon: LucideIcon }> = [
  { key: "all", icon: Users },
  { key: "active", icon: CheckCircle },
  { key: "completed", icon: BookOpen },
  { key: "dropped", icon: AlertTriangle },
  { key: "suspended", icon: Pause },
];

interface EnrollmentForm {
  student_id: string;
  course_id: string;
  enrollment_date: string;
}

function initialForm(): EnrollmentForm {
  return {
    student_id: "",
    course_id: "",
    enrollment_date: new Date().toISOString().split("T")[0],
  };
}

function errorMessage(error: Error, fallback: string): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}

function buildEnrollmentPayload(form: EnrollmentForm): CreateEnrollmentPayload {
  return {
    student_id: form.student_id,
    course_id: form.course_id,
    enrollment_date: form.enrollment_date || undefined,
  };
}

export default function Enrollment() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<EnrollmentTab>("all");
  const [search, setSearch] = useState("");
  const {
    data: allEnrollments,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useEnrollments();
  const {
    data: visibleEnrollments,
    isLoading: listLoading,
    isError: listError,
    refetch: refetchList,
  } = useEnrollments({ status: activeTab === "all" ? undefined : activeTab });
  const {
    data: students,
    isLoading: studentsLoading,
    isError: studentsError,
  } = useStudentOptions();
  const {
    data: courses,
    isLoading: coursesLoading,
    isError: coursesError,
  } = useCourses();
  const createEnrollment = useCreateEnrollment();
  const updateStatus = useUpdateEnrollmentStatus();
  const deleteEnrollment = useDeleteEnrollment();

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<EnrollmentForm>(() => initialForm());
  const [detailItem, setDetailItem] = useState<EnrollmentWithDetails | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const enrollments = allEnrollments ?? [];
  const visibleRows = visibleEnrollments ?? [];
  const isLoading = statsLoading || listLoading;
  const isError = statsError || listError;

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return visibleRows.filter((enrollment) => {
      if (!query) return true;
      return (
        enrollment.student_name?.toLowerCase().includes(query) ||
        enrollment.course_name?.toLowerCase().includes(query)
      );
    });
  }, [search, visibleRows]);

  const stats = useMemo(
    () => ({
      total: enrollments.length,
      active: enrollments.filter((e) => e.status === "active").length,
      completed: enrollments.filter((e) => e.status === "completed").length,
      dropped: enrollments.filter((e) => e.status === "dropped").length,
      suspended: enrollments.filter((e) => e.status === "suspended").length,
    }),
    [enrollments],
  );

  const statusLabel = (status: EnrollmentStatus) =>
    t(`admissions.enrollment_status.${status}`, {
      defaultValue: status.charAt(0).toUpperCase() + status.slice(1),
    });

  const tabLabel = (tab: EnrollmentTab) =>
    tab === "all" ? t("common.all", "All") : statusLabel(tab);

  const summaryItems = [
    {
      key: "enrollments",
      label: t("admissions.enrollment_summary", "Enrollments"),
      value: stats.total,
      icon: GraduationCap,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "active",
      label: statusLabel("active"),
      value: stats.active,
      icon: CheckCircle,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "completed",
      label: statusLabel("completed"),
      value: stats.completed,
      icon: BookOpen,
      iconClassName: "text-blue-600",
      iconContainerClassName: "bg-blue-50",
      surfaceClassName: "ring-blue-100",
    },
    {
      key: "dropped",
      label: statusLabel("dropped"),
      value: stats.dropped,
      icon: AlertTriangle,
      iconClassName: "text-rose-600",
      iconContainerClassName: "bg-rose-50",
      surfaceClassName: "ring-rose-100",
    },
    {
      key: "suspended",
      label: statusLabel("suspended"),
      value: stats.suspended,
      icon: Pause,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
  ] as const;

  const openCreate = () => {
    setForm(initialForm());
    setShowCreate(true);
  };

  const closeCreate = (force = false) => {
    if (!force && createEnrollment.isPending) return;
    setShowCreate(false);
    setForm(initialForm());
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    createEnrollment.mutate(buildEnrollmentPayload(form), {
      onSuccess: () => {
        closeCreate(true);
        toast.success(
          t("admissions.enrollment_created", "Enrollment created"),
        );
      },
      onError: (error) =>
        toast.error(
          errorMessage(
            error,
            t(
              "admissions.enrollment_create_failed",
              "Failed to create enrollment",
            ),
          ),
        ),
    });
  };

  const handleStatusChange = (id: string, status: EnrollmentStatus) => {
    updateStatus.mutate(
      { id, status },
      {
        onSuccess: (updated) => {
          setDetailItem((current) =>
            current?.id === updated.id ? updated : current,
          );
          toast.success(
            t(
              "admissions.enrollment_status_updated",
              "Enrollment status updated to {{status}}",
              { status: statusLabel(status) },
            ),
          );
        },
        onError: (error) =>
          toast.error(
            errorMessage(
              error,
              t(
                "admissions.enrollment_status_failed",
                "Failed to update enrollment status",
              ),
            ),
          ),
      },
    );
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteEnrollment.mutate(deleteTarget, {
      onSuccess: (deletedId) => {
        setDeleteTarget(null);
        if (detailItem?.id === deletedId) {
          setDetailItem(null);
        }
        toast.success(
          t("admissions.enrollment_deleted", "Enrollment removed"),
        );
      },
      onError: (error) =>
        toast.error(
          errorMessage(
            error,
            t(
              "admissions.enrollment_delete_failed",
              "Failed to delete enrollment",
            ),
          ),
        ),
    });
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={t(
          "admissions.enrollment_load_failed",
          "Failed to load enrollments.",
        )}
        onRetry={() => {
          void refetchStats();
          void refetchList();
        }}
      />
    );
  }

  const studentOptions = students ?? [];
  const courseOptions = courses ?? [];
  const noStudents = !studentsLoading && !studentsError && studentOptions.length === 0;
  const noCourses = !coursesLoading && !coursesError && courseOptions.length === 0;
  const createDisabled =
    createEnrollment.isPending ||
    studentsLoading ||
    coursesLoading ||
    studentsError ||
    coursesError ||
    noStudents ||
    noCourses;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      <div className="flex items-center gap-2 flex-wrap">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tabLabel(tab.key)}
          </button>
        ))}
      </div>

      <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {t("admissions.enrollment", "Enrollment")}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {t(
                "admissions.enrollment_summary_line",
                "{{total}} enrollments / {{active}} active / {{completed}} completed",
                {
                  total: stats.total,
                  active: stats.active,
                  completed: stats.completed,
                },
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <UserPlus className="w-4 h-4" />
            {t("admissions.new_enrollment", "New Enrollment")}
          </button>
        </div>

        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t(
              "admissions.search_enrollment",
              "Search by student or course...",
            )}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
          <table className="w-full text-start border-collapse">
            <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("common.student", "Student")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden md:table-cell">
                  {t("common.course", "Course")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("common.status", "Status")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  {t("common.date", "Date")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("common.actions", "Actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length > 0 ? (
                filtered.map((enrollment) => (
                  <tr
                    key={enrollment.id}
                    className="hover:bg-gray-50/50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <GraduationCap className="w-4 h-4" />
                        </div>
                        <div className="font-medium text-gray-900 text-sm">
                          {enrollment.student_name || enrollment.student_id}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500 hidden md:table-cell">
                      {enrollment.course_name || "-"}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[enrollment.status]}`}
                      >
                        {statusLabel(enrollment.status)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-400 hidden lg:table-cell">
                      {enrollment.enrollment_date
                        ? new Date(enrollment.enrollment_date).toLocaleDateString()
                        : "-"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailItem(enrollment)}
                          className="p-1.5 hover:bg-gray-100 rounded-lg"
                          aria-label={t("common.view", "View")}
                        >
                          <Eye className="w-4 h-4 text-gray-500" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(enrollment.id)}
                          className="p-1.5 hover:bg-red-50 rounded-lg"
                          aria-label={t("common.delete", "Delete")}
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400">
                    {t("admissions.no_enrollments_found", "No enrollments found")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detailItem && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">
                  {t("admissions.enrollment_details", "Enrollment Details")}
                </h2>
                <button
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                  aria-label={t("common.close", "Close")}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">
                {detailItem.student_name || detailItem.student_id}
              </div>
              <div className="text-white/80 text-sm mt-1">
                {detailItem.course_name || detailItem.course_id}
              </div>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    {t("common.status", "Status")}
                  </label>
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[detailItem.status]}`}
                  >
                    {statusLabel(detailItem.status)}
                  </span>
                </div>
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    {t("common.date", "Date")}
                  </label>
                  <span className="font-medium">
                    {detailItem.enrollment_date
                      ? new Date(detailItem.enrollment_date).toLocaleDateString()
                      : "-"}
                  </span>
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-400 uppercase block mb-2">
                  {t("admissions.change_status", "Change Status")}
                </label>
                <div className="flex flex-wrap gap-2">
                  {adminEnrollmentStatuses
                    .filter((status) => status !== detailItem.status)
                    .map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => handleStatusChange(detailItem.id, status)}
                        disabled={updateStatus.isPending}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${STATUS_COLORS[status]} hover:opacity-80 cursor-pointer capitalize disabled:opacity-50`}
                      >
                        {statusLabel(status)}
                      </button>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {t("admissions.new_enrollment", "New Enrollment")}
              </h3>
              <button
                type="button"
                onClick={() => closeCreate()}
                disabled={createEnrollment.isPending}
                className="p-1 hover:bg-gray-100 rounded-lg disabled:opacity-50"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("common.student", "Student")} *
                </label>
                <select
                  required
                  value={form.student_id}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      student_id: e.target.value,
                    }))
                  }
                  disabled={studentsLoading || studentsError || noStudents}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                >
                  <option value="">
                    {studentsLoading
                      ? t("common.loading", "Loading...")
                      : noStudents
                        ? t("admissions.no_students_available", "No students available")
                        : t("admissions.select_student", "Select a student")}
                  </option>
                  {studentOptions.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name}
                    </option>
                  ))}
                </select>
                {studentsError && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">
                    {t("admissions.students_load_failed", "Students could not be loaded.")}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("common.course", "Course")} *
                </label>
                <select
                  required
                  value={form.course_id}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      course_id: e.target.value,
                    }))
                  }
                  disabled={coursesLoading || coursesError || noCourses}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                >
                  <option value="">
                    {coursesLoading
                      ? t("common.loading", "Loading...")
                      : noCourses
                        ? t("admissions.no_courses_available", "No courses available")
                        : t("admissions.select_course", "Select a course")}
                  </option>
                  {courseOptions.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.code ? `${course.name} (${course.code})` : course.name}
                    </option>
                  ))}
                </select>
                {coursesError && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">
                    {t("admissions.courses_load_failed", "Courses could not be loaded.")}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("admissions.enrollment_date", "Enrollment Date")}
                </label>
                <input
                  type="date"
                  value={form.enrollment_date}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      enrollment_date: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => closeCreate()}
                disabled={createEnrollment.isPending}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={createDisabled}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {createEnrollment.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {t("common.create", "Create")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("admissions.delete_enrollment", "Delete Enrollment")}
        message={t(
          "admissions.delete_enrollment_message",
          "This will permanently remove this enrollment record.",
        )}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteEnrollment.isPending}
      />
    </motion.div>
  );
}
