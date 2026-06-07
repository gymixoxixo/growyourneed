import {
  AlertCircle,
  CheckCircle,
  ChevronDown,
  Clock,
  Edit2,
  Eye,
  GraduationCap,
  Loader2,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import { isAxiosError } from "axios";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import type { ElementType, FormEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useApplications,
  useCreateApplication,
  useDeleteApplication,
  useUpdateApplication,
  useUpdateApplicationStatus,
  type Application,
  type ApplicationStatus,
  type CreateApplicationPayload,
  type UpdateApplicationPayload,
} from "../../../../hooks/admin-school/useApplications";
import { adminApplicationStatuses } from "../../../../../shared/admin-applications";

const STATUSES = adminApplicationStatuses;
type ApplicationTab = "all" | ApplicationStatus;

const STATUS_CONFIG: Record<
  ApplicationStatus,
  {
    label: string;
    color: string;
    bg: string;
    border: string;
    icon: ElementType;
  }
> = {
  submitted: {
    label: "Submitted",
    color: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-200",
    icon: Clock,
  },
  reviewing: {
    label: "Reviewing",
    color: "text-blue-700",
    bg: "bg-blue-50",
    border: "border-blue-200",
    icon: AlertCircle,
  },
  interview: {
    label: "Interview",
    color: "text-violet-700",
    bg: "bg-violet-50",
    border: "border-violet-200",
    icon: UserPlus,
  },
  accepted: {
    label: "Accepted",
    color: "text-emerald-700",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    icon: CheckCircle,
  },
  rejected: {
    label: "Rejected",
    color: "text-rose-700",
    bg: "bg-rose-50",
    border: "border-rose-200",
    icon: XCircle,
  },
  waitlisted: {
    label: "Waitlisted",
    color: "text-slate-700",
    bg: "bg-slate-50",
    border: "border-slate-200",
    icon: Clock,
  },
};

const TABS: ReadonlyArray<{
  key: ApplicationTab;
  icon: ElementType;
}> = [
  { key: "all", icon: UserPlus },
  { key: "submitted", icon: Clock },
  { key: "reviewing", icon: AlertCircle },
  { key: "interview", icon: UserPlus },
  { key: "accepted", icon: CheckCircle },
  { key: "rejected", icon: XCircle },
  { key: "waitlisted", icon: Clock },
];

interface ApplicationFormData {
  student_name: string;
  parent_name: string;
  email: string;
  phone: string;
  grade_applying_for: string;
  notes: string;
}

const emptyForm: ApplicationFormData = {
  student_name: "",
  parent_name: "",
  email: "",
  phone: "",
  grade_applying_for: "",
  notes: "",
};

function createEmptyForm(): ApplicationFormData {
  return { ...emptyForm };
}

function getErrorMessage(error: Error, fallback: string): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error.message || fallback;
}

function buildApplicationPayload(
  form: ApplicationFormData,
): CreateApplicationPayload {
  return {
    student_name: form.student_name.trim(),
    parent_name: form.parent_name.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    grade_applying_for: form.grade_applying_for.trim(),
    notes: form.notes.trim(),
  };
}

function buildUpdateApplicationPayload(
  id: string,
  form: ApplicationFormData,
): UpdateApplicationPayload {
  return {
    id,
    ...buildApplicationPayload(form),
  };
}

export default function Applications() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<ApplicationTab>("all");
  const [search, setSearch] = useState("");
  const applicationFilters = useMemo(
    () => ({
      status: activeTab === "all" ? undefined : activeTab,
      search: search.trim().length > 0 ? search.trim() : undefined,
    }),
    [activeTab, search],
  );
  const {
    data: allApplications,
    isLoading: isStatsLoading,
    isError: isStatsError,
    refetch: refetchStats,
  } = useApplications();
  const {
    data: visibleApplications,
    isLoading: isListLoading,
    isError: isListError,
    refetch: refetchList,
  } = useApplications(applicationFilters);
  const createApp = useCreateApplication();
  const updateApp = useUpdateApplication();
  const updateStatus = useUpdateApplicationStatus();
  const deleteApp = useDeleteApplication();

  const [showModal, setShowModal] = useState(false);
  const [editingApp, setEditingApp] = useState<Application | null>(null);
  const [detailApp, setDetailApp] = useState<Application | null>(null);
  const [form, setForm] = useState<ApplicationFormData>(createEmptyForm);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const applications = allApplications ?? [];
  const filtered = visibleApplications ?? [];
  const isLoading = isStatsLoading || isListLoading;
  const isError = isStatsError || isListError;

  const stats = useMemo(
    () => ({
      total: applications.length,
      submitted: applications.filter((a) => a.status === "submitted").length,
      reviewing:
        applications.filter((a) => a.status === "reviewing").length,
      interview:
        applications.filter((a) => a.status === "interview").length,
      accepted:
        applications.filter((a) => a.status === "accepted").length,
      rejected:
        applications.filter((a) => a.status === "rejected").length,
      waitlisted:
        applications.filter((a) => a.status === "waitlisted").length,
    }),
    [applications],
  );
  const summaryItems = [
    {
      key: "applications",
      label: t("admissions.applications", "Applications"),
      value: stats.total,
      icon: UserPlus,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "submitted",
      label: t("admissions.application_status.submitted", "Submitted"),
      value: stats.submitted,
      icon: Clock,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "accepted",
      label: t("admissions.application_status.accepted", "Accepted"),
      value: stats.accepted,
      icon: CheckCircle,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "waitlisted",
      label: t("admissions.application_status.waitlisted", "Waitlisted"),
      value: stats.waitlisted,
      icon: Clock,
      iconClassName: "text-slate-600",
      iconContainerClassName: "bg-slate-50",
      surfaceClassName: "ring-slate-100",
    },
    {
      key: "rejected",
      label: t("admissions.application_status.rejected", "Rejected"),
      value: stats.rejected,
      icon: XCircle,
      iconClassName: "text-rose-600",
      iconContainerClassName: "bg-rose-50",
      surfaceClassName: "ring-rose-100",
    },
  ] as const;

  const openCreate = () => {
    setEditingApp(null);
    setForm(createEmptyForm());
    setShowModal(true);
  };
  const openEdit = (app: Application) => {
    setEditingApp(app);
    setForm({
      student_name: app.student_name || "",
      parent_name: app.parent_name || "",
      email: app.email || "",
      phone: app.phone || "",
      grade_applying_for: app.grade_applying_for || "",
      notes: app.notes || "",
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingApp(null);
    setForm(createEmptyForm());
  };

  const statusLabel = (status: ApplicationStatus) =>
    t(`admissions.application_status.${status}`, STATUS_CONFIG[status].label);

  const tabLabel = (tab: ApplicationTab) =>
    tab === "all" ? t("common.all", "All") : statusLabel(tab);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editingApp) {
        await updateApp.mutateAsync(
          buildUpdateApplicationPayload(editingApp.id, form),
        );
        toast.success(
          t("admissions.application_updated", "Application updated"),
        );
      } else {
        await createApp.mutateAsync(buildApplicationPayload(form));
        toast.success(
          t("admissions.application_created", "Application created"),
        );
      }
      closeModal();
    } catch (error) {
      const fallback = t(
        "admissions.application_save_error",
        "Failed to save application",
      );
      toast.error(
        error instanceof Error ? getErrorMessage(error, fallback) : fallback,
      );
    }
  };

  const handleStatusChange = async (id: string, status: ApplicationStatus) => {
    try {
      const updated = await updateStatus.mutateAsync({ id, status });
      setDetailApp((current) => (current?.id === id ? updated : current));
      toast.success(
        t(
          "admissions.application_status_updated",
          "Status updated to {{status}}",
          {
            status: statusLabel(status),
          },
        ),
      );
    } catch (error) {
      const fallback = t(
        "admissions.application_status_error",
        "Failed to update status",
      );
      toast.error(
        error instanceof Error ? getErrorMessage(error, fallback) : fallback,
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteApp.mutateAsync(deleteTarget);
      toast.success(
        t("admissions.application_deleted", "Application deleted"),
      );
      setDeleteTarget(null);
      if (detailApp?.id === deleteTarget) setDetailApp(null);
    } catch (error) {
      const fallback = t(
        "admissions.application_delete_error",
        "Failed to delete application",
      );
      toast.error(
        error instanceof Error ? getErrorMessage(error, fallback) : fallback,
      );
    }
  };

  const savingApplication = createApp.isPending || updateApp.isPending;

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) {
    return (
      <ErrorState
        message={t(
          "admissions.applications_load_error",
          "Failed to load applications.",
        )}
        onRetry={() => {
          void refetchStats();
          void refetchList();
        }}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {TABS.map((tab) => (
          <button
            key={tab.key}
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

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {t("admissions.applications", "Applications")}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {t(
                "admissions.applications_summary",
                "{{total}} total - {{submitted}} submitted for review",
                {
                  total: stats.total,
                  submitted: stats.submitted,
                },
              )}
            </p>
          </div>
          <button
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            {t("admissions.new_application", "New Application")}
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t(
              "admissions.search_applications_placeholder",
              "Search by name, email, or parent...",
            )}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Table */}
        <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
          <table className="w-full text-start border-collapse">
            <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("common.student", "Student")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden md:table-cell">
                  {t("common.parent", "Parent")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  {t("common.contact", "Contact")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("common.grade", "Grade")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("common.status", "Status")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("common.actions", "Actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length > 0 ? (
                filtered.map((app) => {
                  const cfg =
                    STATUS_CONFIG[app.status] || STATUS_CONFIG.submitted;
                  return (
                    <tr
                      key={app.id}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium text-gray-900 text-sm">
                          {app.student_name}
                        </div>
                        <div className="text-xs text-gray-400 md:hidden">
                          {app.parent_name}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600 hidden md:table-cell">
                        {app.parent_name || "-"}
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell">
                        <div className="text-sm text-gray-600 flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          {app.email}
                        </div>
                        {app.phone && (
                          <div className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3" />
                            {app.phone}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-lg">
                          <GraduationCap className="w-3 h-3" />
                          {app.grade_applying_for ?? "-"}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="relative group">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.bg} ${cfg.color} ${cfg.border} cursor-pointer`}
                          >
                            <cfg.icon className="w-3 h-3" />
                            {statusLabel(app.status)}
                            <ChevronDown className="w-3 h-3 opacity-50" />
                          </span>
                          <div className="hidden group-hover:block absolute top-full inset-s-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-20 py-1 min-w-35">
                            {STATUSES.map((s) => (
                              <button
                                key={s}
                                type="button"
                                disabled={updateStatus.isPending}
                                onClick={() => {
                                  void handleStatusChange(app.id, s);
                                }}
                                className={`w-full text-start px-3 py-1.5 text-xs hover:bg-gray-50 flex items-center gap-2 ${app.status === s ? "font-bold" : ""}`}
                              >
                                {statusLabel(s)}
                              </button>
                            ))}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setDetailApp(app)}
                            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                            title={t("common.view", "View")}
                            aria-label={t("common.view", "View")}
                          >
                            <Eye className="w-4 h-4 text-gray-500" />
                          </button>
                          <button
                            onClick={() => openEdit(app)}
                            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                            title={t("common.edit", "Edit")}
                            aria-label={t("common.edit", "Edit")}
                          >
                            <Edit2 className="w-4 h-4 text-gray-500" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(app.id)}
                            className="p-1.5 hover:bg-red-50 rounded-lg transition-colors"
                            title={t("common.delete", "Delete")}
                            aria-label={t("common.delete", "Delete")}
                          >
                            <Trash2 className="w-4 h-4 text-red-400" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    {t("admissions.no_applications", "No applications found")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail slide-over */}
      {detailApp && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setDetailApp(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold">
                  {t("admissions.application_details", "Application Details")}
                </h2>
                <button
                  onClick={() => setDetailApp(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                  aria-label={t("common.close", "Close")}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailApp.student_name}</div>
              <div className="text-white/70 text-sm mt-1">
                {detailApp.email}
              </div>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase mb-1">
                    {t("admissions.parent_guardian", "Parent / Guardian")}
                  </div>
                  <div className="text-sm font-medium text-gray-900">
                    {detailApp.parent_name || "-"}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase mb-1">
                    {t("common.phone", "Phone")}
                  </div>
                  <div className="text-sm font-medium text-gray-900">
                    {detailApp.phone || "-"}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase mb-1">
                    {t("admissions.grade_applying_for", "Grade Applying For")}
                  </div>
                  <div className="text-sm font-medium text-gray-900">
                    {detailApp.grade_applying_for ?? "-"}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase mb-1">
                    {t("common.status", "Status")}
                  </div>
                  {(() => {
                    const cfg =
                      STATUS_CONFIG[detailApp.status] ||
                      STATUS_CONFIG.submitted;
                    return (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.bg} ${cfg.color} ${cfg.border}`}
                      >
                        <cfg.icon className="w-3 h-3" />
                        {statusLabel(detailApp.status)}
                      </span>
                    );
                  })()}
                </div>
              </div>
              {detailApp.notes && (
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase mb-1">
                    {t("common.notes", "Notes")}
                  </div>
                  <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-xl">
                    {detailApp.notes}
                  </p>
                </div>
              )}
              <div className="text-xs text-gray-400">
                {t("admissions.applied", "Applied")}:{" "}
                {detailApp.created_at
                  ? new Date(detailApp.created_at).toLocaleDateString()
                  : "-"}
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => {
                    openEdit(detailApp);
                    setDetailApp(null);
                  }}
                  className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Edit2 className="w-4 h-4" />
                  {t("common.edit", "Edit")}
                </button>
                <button
                  onClick={() => {
                    setDeleteTarget(detailApp.id);
                    setDetailApp(null);
                  }}
                  className="bg-red-50 hover:bg-red-100 text-red-600 py-2.5 px-4 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                  aria-label={t("common.delete", "Delete")}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="border-t pt-4">
                <div className="text-xs font-medium text-gray-400 uppercase mb-2">
                  {t("admissions.quick_status_change", "Quick Status Change")}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {STATUSES.map((s) => {
                    const cfg = STATUS_CONFIG[s];
                    return (
                      <button
                        key={s}
                        type="button"
                        disabled={updateStatus.isPending}
                        onClick={() => {
                          void handleStatusChange(detailApp.id, s);
                        }}
                        className={`py-2 rounded-xl text-xs font-medium border transition-colors ${detailApp.status === s ? `${cfg.bg} ${cfg.color} ${cfg.border}` : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"}`}
                      >
                        {statusLabel(s)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editingApp
                  ? t("admissions.edit_application", "Edit Application")
                  : t("admissions.new_application", "New Application")}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("admissions.student_name", "Student Name")} *
                </label>
                <input
                  required
                  value={form.student_name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, student_name: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t(
                    "admissions.parent_guardian_name",
                    "Parent / Guardian Name",
                  )} *
                </label>
                <input
                  required
                  value={form.parent_name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, parent_name: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.email", "Email")} *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, email: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.phone", "Phone")}
                  </label>
                  <input
                    value={form.phone}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, phone: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("admissions.grade_applying_for", "Grade Applying For")} *
                </label>
                <input
                  required
                  value={form.grade_applying_for}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      grade_applying_for: e.target.value,
                    }))
                  }
                  placeholder={t(
                    "admissions.grade_placeholder",
                    "e.g. Grade 5, KG-2",
                  )}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("common.notes", "Notes")}
                </label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, notes: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={savingApplication}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {savingApplication && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {editingApp
                  ? t("common.update", "Update")
                  : t("common.create", "Create")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("admissions.delete_application", "Delete Application")}
        message={t(
          "admissions.delete_application_message",
          "Are you sure you want to delete this application? This action cannot be undone.",
        )}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteApp.isPending}
      />
    </motion.div>
  );
}
