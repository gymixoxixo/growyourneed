import {
  AlertTriangle,
  CheckCircle,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useUpdateAttendance,
  useAttendance,
  useDeleteAttendance,
  useRecordAttendance,
} from "../../../../hooks/admin-school/useAttendance";
import { useStudentOptions } from "../../../../hooks/admin-school/useStudents";
import {
  adminAttendanceStatuses,
  type AdminAttendanceFilters,
  type AdminAttendanceRecord,
  type AdminAttendanceStatus,
} from "../../../../../shared/admin-attendance";
import { StudentSelector } from "../../StudentPortal/StudentSelector";

type AttTab = "timesheets" | "absences" | "overtime";
const STATUS_OPTIONS: AdminAttendanceStatus[] = [...adminAttendanceStatuses];
const STATUS_STYLE: Record<AdminAttendanceStatus, string> = {
  present: "bg-emerald-50 text-emerald-700 border-emerald-100",
  absent: "bg-rose-50 text-rose-700 border-rose-100",
  late: "bg-amber-50 text-amber-700 border-amber-100",
  excused: "bg-blue-50 text-blue-700 border-blue-100",
};

function isAdminAttendanceStatus(value: string): value is AdminAttendanceStatus {
  return adminAttendanceStatuses.some((status) => status === value);
}

export default function Attendance() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<AttTab>("timesheets");
  const activeAttendanceFilters = useMemo<
    AdminAttendanceFilters | undefined
  >(() => {
    if (activeTab === "absences") {
      return { status: "absent" };
    }
    if (activeTab === "overtime") {
      return { status: "late" };
    }
    return undefined;
  }, [activeTab]);
  const {
    data: allAttendance,
    isLoading: allAttendanceLoading,
    isError: allAttendanceError,
    refetch: refetchAllAttendance,
  } = useAttendance();
  const {
    data: attendance,
    isLoading,
    isError,
    refetch,
  } = useAttendance(activeAttendanceFilters);
  const {
    data: students = [],
    isLoading: isStudentsLoading,
    isError: isStudentsError,
    refetch: refetchStudents,
  } = useStudentOptions();
  const recordAttendance = useRecordAttendance();
  const updateAttendance = useUpdateAttendance();
  const deleteAttendance = useDeleteAttendance();

  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminAttendanceRecord | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  // Form state
  const [formStudentId, setFormStudentId] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formStatus, setFormStatus] =
    useState<AdminAttendanceStatus>("present");
  const [formNotes, setFormNotes] = useState("");

  const overlayRef = useRef<HTMLDivElement>(null);
  const formOpen = showCreate || editTarget !== null;
  const isSaving = recordAttendance.isPending || updateAttendance.isPending;

  useEffect(() => {
    if (showCreate) {
      setFormStudentId("");
      setFormDate("");
      setFormStatus("present");
      setFormNotes("");
    }
  }, [showCreate]);

  useEffect(() => {
    if (editTarget) {
      setFormStudentId(editTarget.student_id);
      setFormDate(editTarget.date.slice(0, 10));
      setFormStatus(editTarget.status);
      setFormNotes(editTarget.notes ?? "");
    }
  }, [editTarget]);

  const filtered = useMemo(() => {
    if (!attendance) return [];
    let data = attendance;
    if (search) {
      const q = search.toLowerCase();
      data = data.filter(
        (r) =>
          r.student_name?.toLowerCase().includes(q) ||
          r.date?.includes(q) ||
          r.notes?.toLowerCase().includes(q),
      );
    }
    return data;
  }, [attendance, search]);

  const stats = useMemo(
    () => ({
      total: allAttendance?.length ?? 0,
      present:
        allAttendance?.filter((r) => r.status === "present").length ?? 0,
      absent:
        allAttendance?.filter((r) => r.status === "absent").length ?? 0,
      late: allAttendance?.filter((r) => r.status === "late").length ?? 0,
    }),
    [allAttendance],
  );
  const summaryItems = [
    {
      key: "total",
      label: t("common.total"),
      value: stats.total,
      icon: Users,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "present",
      label: t("attendance.present"),
      value: stats.present,
      icon: CheckCircle,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "absent",
      label: t("attendance.absent"),
      value: stats.absent,
      icon: XCircle,
      iconClassName: "text-rose-600",
      iconContainerClassName: "bg-rose-50",
      surfaceClassName: "ring-rose-100",
    },
    {
      key: "late",
      label: t("attendance.late"),
      value: stats.late,
      icon: AlertTriangle,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
  ] as const;

  const openCreateForm = () => {
    setEditTarget(null);
    setShowCreate(true);
  };

  const openEditForm = (record: AdminAttendanceRecord) => {
    setShowCreate(false);
    setEditTarget(record);
  };

  const closeForm = () => {
    setShowCreate(false);
    setEditTarget(null);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isStudentsError) {
      toast.error(
        t("student_portal.students_load_error", {
          defaultValue: "Failed to load student options.",
        }),
      );
      return;
    }
    if (students.length === 0) {
      toast.error(
        t("student_portal.no_students_for_selector", {
          defaultValue: "No students are available for selection.",
        }),
      );
      return;
    }
    if (!formStudentId || !formDate) {
      toast.error(t("attendance.student_date_required"));
      return;
    }

    const payload = {
      student_id: formStudentId,
      date: formDate,
      status: formStatus,
      notes: formNotes || undefined,
    };

    if (editTarget) {
      updateAttendance.mutate(
        {
          id: editTarget.id,
          ...payload,
        },
        {
          onSuccess: () => {
            closeForm();
            toast.success(
              t("attendance.record_updated", "Attendance record updated"),
            );
          },
          onError: () =>
            toast.error(
              t(
                "attendance.update_error",
                "Failed to update attendance record",
              ),
            ),
        },
      );
      return;
    }

    recordAttendance.mutate(
      payload,
      {
        onSuccess: () => {
          closeForm();
          toast.success(t("attendance.recorded"));
        },
        onError: () => toast.error(t("attendance.record_error")),
      },
    );
  };

  const retryAttendance = async () => {
    await Promise.all([refetch(), refetchAllAttendance()]);
  };

  if (isError || allAttendanceError) {
    return (
      <ErrorState
        message={t("attendance.load_error", {
          defaultValue: "Failed to load attendance records.",
        })}
        onRetry={() => {
          void retryAttendance();
        }}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      {/* Main Content Card */}
      <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 shrink-0">
          <div>
            <h1 className="text-xl font-black text-gray-900">
              {t("subnav.attendance")}
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {t("hr.track_attendance")}
            </p>
          </div>
          <button
            onClick={openCreateForm}
            disabled={isStudentsLoading}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
          >
            <Plus className="w-4 h-4" /> {t("attendance.mark_attendance")}
          </button>
        </div>

        {/* Inline Filter Tabs */}
        <div className="flex gap-1.5 mb-4 shrink-0 flex-wrap">
          {(["timesheets", "absences", "overtime"] as AttTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all capitalize ${activeTab === tab ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >
              {t(`attendance.${tab}`)}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("attendance.search_placeholder")}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-auto border border-gray-100/80 rounded-2xl">
          {isLoading || (allAttendanceLoading && !allAttendance) ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
            </div>
          ) : (
            <table className="w-full text-start border-collapse">
              <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                <tr>
                  <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("admissions.applicant")}
                  </th>
                  <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("credentials.issue_date")}
                  </th>
                  <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("credentials.status")}
                  </th>
                  <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                    {t("common.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered?.map((record) => (
                  <tr
                    key={record.id}
                    className="hover:bg-gray-50/50 transition-colors group"
                  >
                    <td className="py-4 px-6 font-medium text-gray-900">
                      {record.student_name}
                    </td>
                    <td className="py-4 px-6 text-sm text-gray-500">
                      {new Date(record.date).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border capitalize ${STATUS_STYLE[record.status] || "bg-gray-50 text-gray-700 border-gray-100"}`}
                      >
                        {record.status === "present" && (
                          <CheckCircle className="w-3 h-3" />
                        )}
                        {record.status === "absent" && (
                          <XCircle className="w-3 h-3" />
                        )}
                        {record.status === "late" && (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        {t(`attendance.status_${record.status}`)}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-end">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => openEditForm(record)}
                          disabled={isSaving}
                          className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 p-1.5 rounded-lg transition-all disabled:opacity-50"
                          aria-label={t(
                            "attendance.edit_record",
                            "Edit attendance record",
                          )}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(record.id)}
                          disabled={deleteAttendance.isPending}
                          className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-lg transition-all disabled:opacity-50"
                          aria-label={t(
                            "attendance.delete_record",
                            "Delete attendance record",
                          )}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {(!filtered || filtered.length === 0) && (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-gray-500">
                      <div className="flex flex-col items-center gap-2">
                        <div className="p-3 bg-gray-50 rounded-2xl">
                          <Users className="w-8 h-8 text-gray-300" />
                        </div>
                        <p className="text-sm">{t("hr.no_attendance")}</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Attendance Form Modal */}
      {formOpen && (
        <div
          ref={overlayRef}
          onClick={(e) => e.target === overlayRef.current && closeForm()}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                {editTarget
                  ? t(
                      "attendance.edit_attendance",
                      "Edit Attendance Record",
                    )
                  : t("attendance.mark_attendance")}
              </h2>
              <button
                onClick={closeForm}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
              <StudentSelector
                value={formStudentId}
                students={students}
                isLoading={isStudentsLoading}
                isError={isStudentsError}
                label={t("attendance.student", {
                  defaultValue: "Student",
                })}
                inputClassName="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                required
                onChange={setFormStudentId}
                onRetry={() => {
                  void refetchStudents();
                }}
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t("common.date")}
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t("credentials.status")}
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => {
                      if (isAdminAttendanceStatus(e.target.value)) {
                        setFormStatus(e.target.value);
                      }
                    }}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {t(`attendance.status_${s}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  {t("attendance.notes")}
                </label>
                <textarea
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  rows={2}
                  placeholder={t("attendance.optional_notes")}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeForm}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={
                    isSaving ||
                    isStudentsLoading ||
                    isStudentsError ||
                    students.length === 0 ||
                    !formStudentId
                  }
                  className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSaving && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}{" "}
                  {editTarget
                    ? t("common.save", "Save")
                    : t("attendance.save_record")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("attendance.delete_record")}
        message={t("attendance.delete_confirm")}
        confirmLabel={t("common.delete")}
        variant="danger"
        loading={deleteAttendance.isPending}
        onConfirm={() => {
          if (deleteTarget)
            deleteAttendance.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success(t("attendance.record_deleted"));
              },
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
