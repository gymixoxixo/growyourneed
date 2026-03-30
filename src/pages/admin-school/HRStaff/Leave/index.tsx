import {
  AlertTriangle,
  Calendar,
  CheckCircle,
  CheckSquare,
  Clock,
  Loader2,
  Plus,
  Search,
  Shield,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useDeleteLeave,
  useLeaveRequests,
  useRequestLeave,
  useUpdateLeaveStatus,
} from "../../../../hooks/admin-school/useStaff";
import type { LeaveRequest, LeaveStatus, LeaveType } from "../../../../types";

const LEAVE_TYPES: LeaveType[] = [
  "sick",
  "vacation",
  "personal",
  "maternity",
  "other",
];
const STATUS_STYLES: Record<LeaveStatus, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
  cancelled: "bg-gray-100 text-gray-500 border-gray-200",
};

export default function Leave() {
  const { t } = useTranslation();
  const { data: requests, isLoading, isError } = useLeaveRequests();
  const requestLeave = useRequestLeave();
  const updateStatus = useUpdateLeaveStatus();
  const deleteLeave = useDeleteLeave();

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  // Create form state
  const [formType, setFormType] = useState<LeaveType>("sick");
  const [formStart, setFormStart] = useState("");
  const [formEnd, setFormEnd] = useState("");
  const [formReason, setFormReason] = useState("");

  const overlayRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (showCreate) {
      setFormType("sick");
      setFormStart("");
      setFormEnd("");
      setFormReason("");
      setTimeout(() => firstInputRef.current?.focus(), 100);
    }
  }, [showCreate]);

  const filtered = (requests ?? []).filter((req: LeaveRequest) => {
    if (filterStatus && req.status !== filterStatus) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        req.type.toLowerCase().includes(q) ||
        req.reason?.toLowerCase().includes(q) ||
        req.user_id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const stats = useMemo(
    () => ({
      total: requests?.length ?? 0,
      pending:
        requests?.filter((r: LeaveRequest) => r.status === "pending").length ??
        0,
      approved:
        requests?.filter((r: LeaveRequest) => r.status === "approved").length ??
        0,
      rejected:
        requests?.filter((r: LeaveRequest) => r.status === "rejected").length ??
        0,
    }),
    [requests],
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formStart || !formEnd) {
      toast.error("Start and end dates are required");
      return;
    }
    requestLeave.mutate(
      {
        type: formType,
        start_date: formStart,
        end_date: formEnd,
        reason: formReason || undefined,
      },
      {
        onSuccess: () => {
          setShowCreate(false);
          toast.success("Leave request submitted");
        },
        onError: () => toast.error("Failed to submit leave request"),
      },
    );
  };

  const handleStatusChange = (id: string, status: string) => {
    updateStatus.mutate(
      { id, status },
      {
        onSuccess: () => toast.success(`Leave ${status}`),
        onError: () => toast.error("Failed to update status"),
      },
    );
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 shrink-0">
        {[
          {
            label: "Requests",
            value: stats.total,
            icon: Shield,
            gradient: "from-indigo-500 to-indigo-600",
            shadow: "shadow-indigo-500/20",
          },
          {
            label: "Pending",
            value: stats.pending,
            icon: AlertTriangle,
            gradient: "from-amber-500 to-amber-600",
            shadow: "shadow-amber-500/20",
          },
          {
            label: "Approved",
            value: stats.approved,
            icon: CheckCircle,
            gradient: "from-emerald-500 to-emerald-600",
            shadow: "shadow-emerald-500/20",
          },
          {
            label: "Rejected",
            value: stats.rejected,
            icon: XCircle,
            gradient: "from-rose-500 to-rose-600",
            shadow: "shadow-rose-500/20",
          },
        ].map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`relative overflow-hidden rounded-2xl bg-linear-to-br ${card.gradient} p-4 md:p-5 text-white shadow-lg ${card.shadow} hover:-translate-y-0.5 transition-transform`}
          >
            <div className="absolute -top-4 -inset-e-4 w-20 h-20 rounded-full bg-white/10 blur-2xl" />
            <div className="relative flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-white/70 uppercase tracking-wider">
                  {card.label}
                </p>
                <p className="text-2xl md:text-3xl font-bold mt-1">
                  {card.value}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                <card.icon className="w-5 h-5" />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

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
            <Plus className="w-4 h-4" /> Request Leave
          </button>
        </div>

        {/* Status Filter Pills */}
        <div className="flex gap-1.5 mb-4 shrink-0 flex-wrap">
          {[
            { key: "", label: "All" },
            { key: "pending", label: "Pending" },
            { key: "approved", label: "Approved" },
            { key: "rejected", label: "Rejected" },
            { key: "cancelled", label: "Cancelled" },
          ].map((f) => (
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
            placeholder="Search by type, reason, or user..."
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
          />
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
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
                          {req.type} {t("subnav.leave")}
                        </h4>
                        <p className="text-sm text-gray-600 font-medium">
                          {t("finance.user_id")}: {req.user_id.slice(0, 8)}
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
                      {req.status === "cancelled" && (
                        <CheckSquare className="w-3 h-3" />
                      )}
                      {req.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-6 text-sm text-gray-500 mb-4">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4" /> {req.start_date} to{" "}
                      {req.end_date}
                    </div>
                  </div>
                  {req.reason && (
                    <p className="text-sm text-gray-700 italic border-s-4 border-gray-200 ps-4 bg-gray-100/50 py-2 rounded-e-xl mb-4">
                      "{req.reason}"
                    </p>
                  )}

                  {/* Action Buttons */}
                  {req.status === "pending" && (
                    <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
                      <button
                        onClick={() => handleStatusChange(req.id, "approved")}
                        disabled={updateStatus.isPending}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors border border-emerald-200"
                      >
                        <CheckCircle className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => handleStatusChange(req.id, "rejected")}
                        disabled={updateStatus.isPending}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 text-rose-700 rounded-lg text-xs font-medium hover:bg-rose-100 transition-colors border border-rose-200"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                      <div className="flex-1" />
                      <button
                        onClick={() => setDeleteTarget(req.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg text-xs font-medium transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create Leave Modal */}
      {showCreate && (
        <div
          ref={overlayRef}
          onClick={(e) =>
            e.target === overlayRef.current && setShowCreate(false)
          }
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Request Leave</h2>
              <button
                onClick={() => setShowCreate(false)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Leave Type
                </label>
                <select
                  ref={firstInputRef}
                  value={formType}
                  onChange={(e) => setFormType(e.target.value as LeaveType)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                >
                  {LEAVE_TYPES.map((lt) => (
                    <option key={lt} value={lt}>
                      {lt.charAt(0).toUpperCase() + lt.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Start Date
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
                    End Date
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
                  Reason
                </label>
                <textarea
                  value={formReason}
                  onChange={(e) => setFormReason(e.target.value)}
                  rows={3}
                  placeholder="Optional reason for leave..."
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={requestLeave.isPending}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {requestLeave.isPending && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}{" "}
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Leave Request"
        message="Are you sure you want to delete this leave request? This action cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (deleteTarget)
            deleteLeave.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success("Leave request deleted");
              },
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
