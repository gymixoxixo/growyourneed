import { BookOpen, Edit2, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import {
  useCreateIepRecord,
  useDeleteIepRecord,
  useIepRecords,
  useUpdateIepRecord,
} from "../../../../hooks/admin-school/useAdminIep";

interface IepRecord {
  id: string;
  student_id: string;
  program_type: "IEP" | "504" | "ELL" | "Gifted" | "RTI" | "Other";
  start_date: string;
  review_date: string | null;
  case_manager: string | null;
  status: "active" | "completed" | "expired";
  notes: string | null;
  created_at: string;
  student_name?: string;
  student_number?: string;
}

const STATUS_STYLE: Record<string, string> = {
  active: "bg-green-50 text-green-700",
  completed: "bg-blue-50 text-blue-600",
  expired: "bg-gray-100 text-gray-600",
};

const PROGRAM_TYPES = ["IEP", "504", "ELL", "Gifted", "RTI", "Other"] as const;
const STATUSES = ["active", "completed", "expired"] as const;

export default function Iep() {
  const { t } = useTranslation();
  const { data: records = [], isLoading, isError } = useIepRecords();
  const createRecord = useCreateIepRecord();
  const updateRecord = useUpdateIepRecord();
  const deleteRecord = useDeleteIepRecord();

  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<IepRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("");

  const [studentId, setStudentId] = useState("");
  const [programType, setProgramType] =
    useState<(typeof PROGRAM_TYPES)[number]>("IEP");
  const [startDate, setStartDate] = useState("");
  const [reviewDate, setReviewDate] = useState("");
  const [caseManager, setCaseManager] = useState("");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("active");
  const [notes, setNotes] = useState("");

  const openCreate = () => {
    setEditTarget(null);
    setStudentId("");
    setProgramType("IEP");
    setStartDate("");
    setReviewDate("");
    setCaseManager("");
    setStatus("active");
    setNotes("");
    setShowModal(true);
  };

  const openEdit = (r: IepRecord) => {
    setEditTarget(r);
    setStudentId(r.student_id);
    setProgramType(r.program_type);
    setStartDate(r.start_date.split("T")[0]);
    setReviewDate(r.review_date?.split("T")[0] ?? "");
    setCaseManager(r.case_manager ?? "");
    setStatus(r.status);
    setNotes(r.notes ?? "");
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!startDate) {
      toast.error(t("iep.fill_required", "Start date is required"));
      return;
    }
    try {
      if (editTarget) {
        await updateRecord.mutateAsync({
          id: editTarget.id,
          program_type: programType,
          start_date: startDate,
          review_date: reviewDate || undefined,
          case_manager: caseManager || undefined,
          status,
          notes: notes || undefined,
        });
        toast.success(t("iep.updated", "Record updated"));
      } else {
        if (!studentId.trim()) {
          toast.error(t("iep.student_required", "Student ID required"));
          return;
        }
        await createRecord.mutateAsync({
          student_id: studentId.trim(),
          program_type: programType,
          start_date: startDate,
          review_date: reviewDate || undefined,
          case_manager: caseManager || undefined,
          status,
          notes: notes || undefined,
        });
        toast.success(t("iep.created", "Record created"));
      }
      setShowModal(false);
    } catch {
      toast.error(t("iep.save_error", "Could not save record"));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRecord.mutateAsync(deleteTarget);
      toast.success(t("iep.deleted", "Record deleted"));
      setDeleteTarget(null);
    } catch {
      toast.error(t("iep.delete_error", "Could not delete record"));
    }
  };

  const filtered = statusFilter
    ? (records as IepRecord[]).filter((r) => r.status === statusFilter)
    : (records as IepRecord[]);

  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, type: "spring", bounce: 0.18 }} className="flex-1 p-4 md:p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {t("iep.title", "IEP Programs")}
          </h2>
          <span className="text-xs text-gray-400">({filtered.length})</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-sm border border-gray-200 rounded-xl px-3 py-1.5 bg-white focus:outline-none"
          >
            <option value="">{t("iep.all_statuses", "All Statuses")}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("iep.new_record", "New Record")}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : isError ? (
        <div className="text-center py-16 text-red-500">
          {t("errors.load_failed", "Failed to load data")}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <BookOpen className="w-10 h-10 text-gray-200" />
          <p className="text-sm">
            {t("iep.no_records", "No IEP records found")}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {[
                  t("iep.student", "Student"),
                  t("iep.program_type", "Program"),
                  t("iep.start_date", "Start Date"),
                  t("iep.review_date", "Review Date"),
                  t("iep.case_manager", "Case Manager"),
                  t("iep.status", "Status"),
                  t("iep.actions", "Actions"),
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
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800">
                      {r.student_name || r.student_id}
                    </p>
                    {r.student_number && (
                      <p className="text-xs text-gray-400">
                        {r.student_number}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                      {r.program_type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {new Date(r.start_date).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {r.review_date
                      ? new Date(r.review_date).toLocaleDateString()
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {r.case_manager || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[r.status] ?? ""}`}
                    >
                      {r.status.charAt(0).toUpperCase() + r.status.slice(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button
                        onClick={() => openEdit(r)}
                        className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(r.id)}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Save Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">
                {editTarget
                  ? t("iep.edit_record", "Edit IEP Record")
                  : t("iep.new_record", "New IEP Record")}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              {!editTarget && (
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("iep.student_id", "Student ID")} *
                  </label>
                  <input
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("iep.program_type", "Program Type")}
                  </label>
                  <select
                    value={programType}
                    onChange={(e) =>
                      setProgramType(e.target.value as typeof programType)
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    {PROGRAM_TYPES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("iep.status", "Status")}
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as typeof status)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("iep.start_date", "Start Date")} *
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("iep.review_date", "Review Date")}
                  </label>
                  <input
                    type="date"
                    value={reviewDate}
                    onChange={(e) => setReviewDate(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("iep.case_manager", "Case Manager")}
                </label>
                <input
                  value={caseManager}
                  onChange={(e) => setCaseManager(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("iep.notes", "Notes")}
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
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={handleSave}
                disabled={createRecord.isPending || updateRecord.isPending}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {t("common.save", "Save")}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("iep.confirm_delete_title", "Delete IEP Record?")}
        message={t(
          "iep.delete_confirm",
          "Delete this IEP record? This cannot be undone.",
        )}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
