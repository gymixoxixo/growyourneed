import {
  AlertTriangle,
  Calendar,
  CheckCircle,
  Clock,
  Loader2,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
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
  useDeleteLeave,
  useLeaveRequests,
  useRequestLeave,
  useUpdateLeave,
  useUpdateLeaveStatus,
  type LeaveRequest,
} from "../../../../hooks/admin-school/useStaff";
import {
  adminLeaveStatuses,
  adminLeaveTypes,
  type AdminLeaveStatus,
  type AdminLeaveType,
} from "../../../../../shared/admin-leave";

const STATUS_STYLES: Record<AdminLeaveStatus, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
};

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function isAdminLeaveType(value: string): value is AdminLeaveType {
  return adminLeaveTypes.some((type) => type === value);
}

export default function Leave() {
  const { t } = useTranslation();
  const requestLeave = useRequestLeave();
  const updateLeave = useUpdateLeave();
  const updateStatus = useUpdateLeaveStatus();
  const deleteLeave = useDeleteLeave();

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<AdminLeaveStatus | "">("");
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState<LeaveRequest | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  // Create form state
  const [formType, setFormType] = useState<AdminLeaveType>("sick");
  const [formStart, setFormStart] = useState("");
  const [formEnd, setFormEnd] = useState("");
  const [formReason, setFormReason] = useState("");

  const overlayRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLSelectElement>(null);

  const leaveFilters = useMemo(
    () => ({
      status: filterStatus || undefined,
      search: search.trim() || undefined,
    }),
    [filterStatus, search],
  );

  const {
    data: requests,
    isLoading,
    isError,
    refetch,
  } = useLeaveRequests(leaveFilters);
  const {
    data: allRequests,
    isLoading: allRequestsLoading,
    isError: allRequestsError,
    refetch: refetchAllRequests,
  } = useLeaveRequests();

  const formOpen = showCreate || editTarget !== null;
  const isSaving = requestLeave.isPending || updateLeave.isPending;

  useEffect(() => {
    if (showCreate) {
      setFormType("sick");
      setFormStart("");
      setFormEnd("");
      setFormReason("");
      firstInputRef.current?.focus();
    }
  }, [showCreate]);

  useEffect(() => {
    if (editTarget) {
      setFormType(editTarget.type);
      setFormStart(editTarget.start_date.slice(0, 10));
      setFormEnd(editTarget.end_date.slice(0, 10));
      setFormReason(editTarget.reason ?? "");
      firstInputRef.current?.focus();
    }
  }, [editTarget]);

  const filtered = requests ?? [];

  const stats = useMemo(
    () => {
      const source = allRequests ?? [];
      return {
        total: source.length,
        pending: source.filter((r) => r.status === "pending").length,
        approved: source.filter((r) => r.status === "approved").length,
        rejected: source.filter((r) => r.status === "rejected").length,
      };
    },
    [allRequests],
  );
  const summaryItems = [
    {
      key: "requests",
      label: t("hr.leave_requests", "Requests"),
      value: stats.total,
      icon: Shield,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "pending",
      label: t("hr.leave_status.pending", "Pending"),
      value: stats.pending,
      icon: AlertTriangle,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "approved",
      label: t("hr.leave_status.approved", "Approved"),
      value: stats.approved,
      icon: CheckCircle,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "rejected",
      label: t("hr.leave_status.rejected", "Rejected"),
      value: stats.rejected,
      icon: XCircle,
      iconClassName: "text-rose-600",
      iconContainerClassName: "bg-rose-50",
      surfaceClassName: "ring-rose-100",
    },
  ] as const;

  const closeForm = () => {
    setShowCreate(false);
    setEditTarget(null);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formStart || !formEnd) {
      toast.error(t("hr.leave_dates_required", "Start and end dates are required"));
      return;
    }
    if (formEnd < formStart) {
      toast.error(
        t(
          "hr.leave_end_after_start",
          "End date must be on or after start date",
        ),
      );
      return;
    }

    const payload = {
      type: formType,
      start_date: formStart,
      end_date: formEnd,
      reason: formReason || undefined,
    };

    if (editTarget) {
      updateLeave.mutate(
        {
          id: editTarget.id,
          ...payload,
        },
        {
          onSuccess: () => {
            closeForm();
            toast.success(t("hr.leave_updated", "Leave request updated"));
          },
          onError: () =>
            toast.error(t("hr.leave_update_failed", "Failed to update leave request")),
        },
      );
      return;
    }

    requestLeave.mutate(payload, {
      onSuccess: () => {
        closeForm();
        toast.success(t("hr.leave_submitted", "Leave request submitted"));
      },
      onError: () =>
        toast.error(t("hr.leave_submit_failed", "Failed to submit leave request")),
    });
  };

  const handleStatusChange = (id: string, status: "approved" | "rejected") => {
    updateStatus.mutate(
      { id, status },
      {
        onSuccess: () =>
          toast.success(
            t("hr.leave_status_updated", {
              defaultValue: `Leave ${status}`,
              status,
            }),
          ),
        onError: () =>
          toast.error(t("hr.leave_status_failed", "Failed to update status")),
      },
    );
  };

  const statusFilters = useMemo<Array<{ key: AdminLeaveStatus | ""; label: string }>>(
    () => [
      { key: "", label: t("common.all", "All") },
      ...adminLeaveStatuses.map((status) => ({
        key: status,
        label: t(`hr.leave_status.${status}`, titleCase(status)),
      })),
    ],
    [t],
  );

  const retryLeaveRequests = async () => {
    await Promise.all([refetch(), refetchAllRequests()]);
  };

  if (isError || allRequestsError) {
    return (
      <ErrorState
        message={t("hr.leave_load_failed", "Failed to load leave requests.")}
        onRetry={() => void retryLeaveRequests()}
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
              {t("hr.leave_mgmt")}
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {t("hr.manage_leave")}
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5"
          >
            <Plus className="w-4 h-4" />{" "}
            {t("hr.request_leave", "Request Leave")}
          </button>
        </div>

        {/* Status Filter Pills */}
        <div className="flex gap-1.5 mb-4 shrink-0 flex-wrap">
          {statusFilters.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilterStatus(f.key)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${filterStatus === f.key ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >
              {f.label}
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
            placeholder={t(
              "hr.leave_search_placeholder",
              "Search by type, reason, or user...",
            )}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
          />
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {isLoading || (allRequestsLoading && !allRequests) ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-20 text-center text-gray-400 italic border border-dashed rounded-3xl">
              <Calendar className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>{t("hr.no_leave")}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map((req: LeaveRequest) => (
                <div
                  key={req.id}
                  className="p-5 border border-gray-100 rounded-2xl bg-gray-50/20 hover:border-indigo-200 transition-colors"
                >
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-indigo-600 shadow-sm">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 uppercase text-xs tracking-widest">
                          {t(`hr.leave_type.${req.type}`, titleCase(req.type))}{" "}
                          {t("subnav.leave")}
                        </h4>
                        <p className="text-sm text-gray-600 font-medium">
                          {req.user_name ??
                            `${t("finance.user_id")}: ${req.user_id.slice(0, 8)}`}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 text-[10px] font-bold uppercase rounded-full border flex items-center gap-1 ${STATUS_STYLES[req.status]}`}
                    >
                      {req.status === "pending" && (
                        <AlertTriangle className="w-3 h-3" />
                      )}
                      {req.status === "approved" && (
                        <CheckCircle className="w-3 h-3" />
                      )}
                      {req.status === "rejected" && (
                        <XCircle className="w-3 h-3" />
                      )}
                      {t(`hr.leave_status.${req.status}`, titleCase(req.status))}
                    </span>
                  </div>
                  <div className="flex items-center gap-6 text-sm text-gray-500 mb-4">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4" /> {req.start_date}{" "}
                      {t("common.to", "to")} {req.end_date}
                    </div>
                  </div>
                  {req.reason && (
                    <p className="text-sm text-gray-700 italic border-s-4 border-gray-200 ps-4 bg-gray-100/50 py-2 rounded-e-xl mb-4">
                      "{req.reason}"
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100">
                    {req.status === "pending" && (
                      <>
                      <button
                        onClick={() => handleStatusChange(req.id, "approved")}
                        disabled={updateStatus.isPending}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors border border-emerald-200"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />{" "}
                        {t("common.approve", "Approve")}
                      </button>
                      <button
                        onClick={() => handleStatusChange(req.id, "rejected")}
                        disabled={updateStatus.isPending}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 text-rose-700 rounded-lg text-xs font-medium hover:bg-rose-100 transition-colors border border-rose-200"
                      >
                        <XCircle className="w-3.5 h-3.5" />{" "}
                        {t("common.reject", "Reject")}
                      </button>
                      </>
                    )}
                    <div className="flex-1 min-w-4" />
                    <button
                      onClick={() => setEditTarget(req)}
                      disabled={isSaving}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-gray-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                    >
                      <Pencil className="w-3.5 h-3.5" />{" "}
                      {t("common.edit", "Edit")}
                    </button>
                    <button
                      onClick={() => setDeleteTarget(req.id)}
                      disabled={deleteLeave.isPending}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />{" "}
                      {t("common.delete", "Delete")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Leave Form Modal */}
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
                  ? t("hr.edit_leave_request", "Edit Leave Request")
                  : t("hr.request_leave", "Request Leave")}
              </h2>
              <button
                onClick={closeForm}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  {t("hr.leave_type_label", "Leave Type")}
                </label>
                <select
                  ref={firstInputRef}
                  value={formType}
                  onChange={(e) => {
                    if (isAdminLeaveType(e.target.value)) {
                      setFormType(e.target.value);
                    }
                  }}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                >
                  {adminLeaveTypes.map((lt) => (
                    <option key={lt} value={lt}>
                      {t(`hr.leave_type.${lt}`, titleCase(lt))}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t("hr.start_date", "Start Date")}
                  </label>
                  <input
                    type="date"
                    required
                    value={formStart}
                    onChange={(e) => setFormStart(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t("hr.end_date", "End Date")}
                  </label>
                  <input
                    type="date"
                    required
                    value={formEnd}
                    onChange={(e) => setFormEnd(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  {t("hr.reason", "Reason")}
                </label>
                <textarea
                  value={formReason}
                  onChange={(e) => setFormReason(e.target.value)}
                  rows={3}
                  placeholder={t(
                    "hr.leave_reason_placeholder",
                    "Optional reason for leave...",
                  )}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeForm}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
                >
                  {t("common.cancel", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {isSaving && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}{" "}
                  {editTarget
                    ? t("common.save", "Save")
                    : t("hr.submit_request", "Submit Request")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("hr.delete_leave_request", "Delete Leave Request")}
        message={t(
          "hr.delete_leave_message",
          "Are you sure you want to delete this leave request? This action cannot be undone.",
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
        loading={deleteLeave.isPending}
        onConfirm={() => {
          if (deleteTarget)
            deleteLeave.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success(t("hr.leave_deleted", "Leave request deleted"));
              },
              onError: () =>
                toast.error(
                  t("hr.leave_delete_failed", "Failed to delete leave request"),
                ),
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
