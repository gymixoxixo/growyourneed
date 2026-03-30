import { Plus, UserCheck, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  useAssignSubstitute,
  useAvailableSubstitutes,
  useCancelSubstituteRequest,
  useCreateSubstituteRequest,
  useSubstituteRequests,
} from "../../../../hooks/admin-school/useAdminSubstitutes";

interface SubstituteRequest {
  id: string;
  teacher_id: string;
  substitute_id: string | null;
  class_ids_json: string;
  request_date: string;
  reason: string | null;
  status: "open" | "filled" | "cancelled";
  notes: string | null;
  teacher_name?: string;
  substitute_name?: string;
}

interface AvailableSubstitute {
  id: string;
  name: string;
  email: string;
  role: string;
}

const STATUS_STYLE: Record<string, string> = {
  open: "bg-amber-50 text-amber-600",
  filled: "bg-green-50 text-green-600",
  cancelled: "bg-red-50 text-red-500",
};

export default function Substitutes() {
  const { t } = useTranslation();
  const { data: requests = [], isLoading } = useSubstituteRequests();
  const createRequest = useCreateSubstituteRequest();
  const assignSubstitute = useAssignSubstitute();
  const cancelRequest = useCancelSubstituteRequest();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [assignTarget, setAssignTarget] = useState<SubstituteRequest | null>(
    null,
  );
  const [selectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [statusFilter, setStatusFilter] = useState("");

  const { data: availableSubs = [] } = useAvailableSubstitutes(
    assignTarget?.request_date ?? selectedDate,
  );

  // Create form state
  const [teacherId, setTeacherId] = useState("");
  const [classIds, setClassIds] = useState("");
  const [requestDate, setRequestDate] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  // Assign state
  const [selectedSubId, setSelectedSubId] = useState("");

  const openCreate = () => {
    setTeacherId("");
    setClassIds("");
    setRequestDate(new Date().toISOString().slice(0, 10));
    setReason("");
    setNotes("");
    setShowCreateModal(true);
  };

  const handleCreate = async () => {
    if (!teacherId.trim() || !requestDate || !reason.trim()) {
      toast.error(
        t("substitutes.fill_required", "Fill in all required fields"),
      );
      return;
    }
    try {
      await createRequest.mutateAsync({
        teacher_id: teacherId.trim(),
        class_ids: classIds
          ? classIds
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
        request_date: requestDate,
        reason: reason.trim() || undefined,
        notes: notes || undefined,
      });
      toast.success(t("substitutes.created", "Request created"));
      setShowCreateModal(false);
    } catch {
      toast.error(t("substitutes.create_error", "Could not create request"));
    }
  };

  const handleAssign = async () => {
    if (!assignTarget || !selectedSubId) {
      toast.error(t("substitutes.select_sub", "Select a substitute teacher"));
      return;
    }
    try {
      await assignSubstitute.mutateAsync({
        id: assignTarget.id,
        substitute_id: selectedSubId,
      });
      toast.success(t("substitutes.assigned", "Substitute assigned"));
      setAssignTarget(null);
    } catch {
      toast.error(t("substitutes.assign_error", "Could not assign substitute"));
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await cancelRequest.mutateAsync(id);
      toast.success(t("substitutes.cancelled", "Request cancelled"));
    } catch {
      toast.error(t("substitutes.cancel_error", "Could not cancel request"));
    }
  };

  const filtered = (requests as SubstituteRequest[]).filter((r) => {
    if (statusFilter && r.status !== statusFilter) return false;
    return true;
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 p-4 md:p-6"
    >
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {t("substitutes.title", "Substitute Requests")}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-sm border border-gray-200 rounded-xl px-3 py-1.5 bg-white focus:outline-none"
          >
            <option value="">
              {t("substitutes.all_statuses", "All Statuses")}
            </option>
            <option value="open">{t("substitutes.open", "Open")}</option>
            <option value="filled">{t("substitutes.filled", "Filled")}</option>
            <option value="cancelled">
              {t("substitutes.cancelled_filter", "Cancelled")}
            </option>
          </select>
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("substitutes.new_request", "New Request")}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <UserCheck className="w-10 h-10 text-gray-200" />
          <p className="text-sm">
            {t("substitutes.no_requests", "No substitute requests")}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {[
                  t("substitutes.teacher", "Requesting Teacher"),
                  t("substitutes.class_course", "Class / Course"),
                  t("substitutes.date", "Date"),
                  t("substitutes.reason", "Reason"),
                  t("substitutes.status", "Status"),
                  t("substitutes.substitute", "Substitute"),
                  t("substitutes.actions", "Actions"),
                ].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-start text-xs font-medium text-gray-500 uppercase"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-800">
                    {r.teacher_name ?? r.teacher_id}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {r.class_ids_json
                      ? (() => {
                          try {
                            return (
                              JSON.parse(r.class_ids_json) as string[]
                            ).join(", ");
                          } catch {
                            return "—";
                          }
                        })()
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {new Date(r.request_date).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-gray-600 max-w-[160px] truncate">
                    {r.reason}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[r.status] ?? ""}`}
                    >
                      {r.status.charAt(0).toUpperCase() + r.status.slice(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {r.substitute_name ?? "—"}
                  </td>
                  <td className="px-4 py-3 flex items-center gap-1.5">
                    {r.status === "open" && (
                      <button
                        onClick={() => {
                          setAssignTarget(r);
                          setSelectedSubId("");
                        }}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-600 text-xs font-medium hover:bg-indigo-100 cursor-pointer"
                      >
                        {t("substitutes.assign", "Assign")}
                      </button>
                    )}
                    {r.status === "open" && (
                      <button
                        onClick={() => handleCancel(r.id)}
                        disabled={cancelRequest.isPending}
                        className="px-2.5 py-1 rounded-lg bg-red-50 text-red-500 text-xs font-medium hover:bg-red-100 cursor-pointer disabled:opacity-50"
                      >
                        {t("substitutes.cancel", "Cancel")}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Request Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
              <h3 className="font-semibold text-gray-800">
                {t("substitutes.new_request", "New Substitute Request")}
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("substitutes.teacher_id", "Requesting Teacher ID")} *
                </label>
                <input
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("substitutes.class_ids", "Class IDs (comma-separated)")}
                </label>
                <input
                  value={classIds}
                  onChange={(e) => setClassIds(e.target.value)}
                  placeholder="class-uuid-1, class-uuid-2"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("substitutes.date", "Request Date")} *
                </label>
                <input
                  type="date"
                  value={requestDate}
                  onChange={(e) => setRequestDate(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("substitutes.reason", "Reason")} *
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("substitutes.notes", "Notes")}
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={handleCreate}
                disabled={createRequest.isPending}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {t("common.save", "Save")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Modal */}
      {assignTarget && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">
                {t("substitutes.assign_substitute", "Assign Substitute")}
              </h3>
              <button
                onClick={() => setAssignTarget(null)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-gray-500 mb-3">
                {t("substitutes.for_request", "For")}{" "}
                <span className="font-medium text-gray-800">
                  {assignTarget.teacher_name ?? assignTarget.teacher_id}
                </span>{" "}
                · {new Date(assignTarget.request_date).toLocaleDateString()}
              </p>
              {(availableSubs as AvailableSubstitute[]).length === 0 ? (
                <p className="text-center py-8 text-sm text-gray-400">
                  {t(
                    "substitutes.no_available",
                    "No available substitutes for this date",
                  )}
                </p>
              ) : (
                <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
                  {(availableSubs as AvailableSubstitute[]).map((sub) => (
                    <label
                      key={sub.id}
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer hover:bg-indigo-50 transition-colors ${selectedSubId === sub.id ? "border-indigo-500" : "border-gray-200"}`}
                    >
                      <input
                        type="radio"
                        name="sub"
                        value={sub.id}
                        checked={selectedSubId === sub.id}
                        onChange={() => setSelectedSubId(sub.id)}
                        className="accent-indigo-600"
                      />
                      <div>
                        <p className="font-medium text-gray-800 text-sm">
                          {sub.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {sub.email}
                          {sub.role ? ` · ${sub.role}` : ""}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                onClick={() => setAssignTarget(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={handleAssign}
                disabled={assignSubstitute.isPending || !selectedSubId}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {t("substitutes.confirm_assign", "Confirm Assignment")}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
