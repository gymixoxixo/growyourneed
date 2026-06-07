import { BookOpen, Edit2, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminProfessionalDevTypes,
  type AdminProfessionalDevType,
} from "../../../../../shared/admin-hr-performance";
import ConfirmModal from "../../../../components/ConfirmModal";
import { useTeacherDirectory } from "../../../../hooks/admin-school/useStaff";
import {
  type ProfessionalDev,
  type PdSummaryEntry,
  useCreatePdRecord,
  useDeletePdRecord,
  usePdSummary,
  useProfessionalDevRecords,
  useUpdatePdRecord,
} from "../../../../hooks/admin-school/useAdminProfessionalDev";

const TYPE_COLORS: Record<AdminProfessionalDevType, string> = {
  workshop: "bg-blue-50 text-blue-600",
  course: "bg-cyan-50 text-cyan-600",
  conference: "bg-purple-50 text-purple-600",
  coaching: "bg-orange-50 text-orange-600",
  certification: "bg-green-50 text-green-700",
  other: "bg-gray-100 text-gray-600",
};
const PD_TYPES = adminProfessionalDevTypes;

export default function ProfessionalDev() {
  const { t } = useTranslation();
  const {
    data: records = [],
    isLoading,
    isError,
  } = useProfessionalDevRecords();
  const {
    data: summary = [],
    isLoading: summaryLoading,
    isError: summaryError,
  } = usePdSummary();
  const {
    data: teachers = [],
    isLoading: teachersLoading,
    isError: teachersError,
  } = useTeacherDirectory();
  const createRecord = useCreatePdRecord();
  const updateRecord = useUpdatePdRecord();
  const deleteRecord = useDeletePdRecord();

  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<ProfessionalDev | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"records" | "summary">("records");

  const [teacherId, setTeacherId] = useState("");
  const [title, setTitle] = useState("");
  const [provider, setProvider] = useState("");
  const [pdDate, setPdDate] = useState("");
  const [hours, setHours] = useState("");
  const [pdType, setPdType] = useState<AdminProfessionalDevType>("workshop");
  const [notes, setNotes] = useState("");

  const openCreate = () => {
    setEditTarget(null);
    setTeacherId(teachers[0]?.id ?? "");
    setTitle("");
    setProvider("");
    setPdDate("");
    setHours("");
    setPdType("workshop");
    setNotes("");
    setShowModal(true);
  };

  const openEdit = (r: ProfessionalDev) => {
    setEditTarget(r);
    setTeacherId(r.teacher_id);
    setTitle(r.title);
    setProvider(r.provider ?? "");
    setPdDate(r.completed_date?.slice(0, 10) ?? "");
    setHours(String(r.hours));
    setPdType(r.pd_type);
    setNotes(r.notes ?? "");
    setShowModal(true);
  };

  const handleSave = async () => {
    if ((!editTarget && !teacherId) || !title.trim() || !pdDate || !hours) {
      toast.error(t("pd.fill_required", "Fill in all required fields"));
      return;
    }
    try {
      if (editTarget) {
        await updateRecord.mutateAsync({
          id: editTarget.id,
          title: title.trim(),
          provider: provider.trim(),
          completed_date: pdDate,
          hours: Number(hours),
          pd_type: pdType,
          notes: notes.trim(),
        });
        toast.success(t("pd.updated", "Record updated"));
      } else {
        await createRecord.mutateAsync({
          teacher_id: teacherId.trim(),
          title: title.trim(),
          provider: provider.trim(),
          completed_date: pdDate,
          hours: Number(hours),
          pd_type: pdType,
          notes: notes.trim(),
        });
        toast.success(t("pd.created", "Record added"));
      }
      setShowModal(false);
    } catch {
      toast.error(t("pd.save_error", "Could not save record"));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRecord.mutateAsync(deleteTarget);
      toast.success(t("pd.deleted", "Record deleted"));
    } catch {
      toast.error(t("pd.delete_error", "Could not delete record"));
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, type: "spring", bounce: 0.18 }} className="flex-1 p-4 md:p-6">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {t("pd.title", "Professional Development")}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-white border border-gray-200 rounded-xl overflow-hidden text-sm">
            <button
              onClick={() => setActiveTab("records")}
              className={`px-4 py-1.5 cursor-pointer ${activeTab === "records" ? "bg-indigo-600 text-white" : "text-gray-500"}`}
            >
              {t("pd.tab_records", "Records")}
            </button>
            <button
              onClick={() => setActiveTab("summary")}
              className={`px-4 py-1.5 cursor-pointer ${activeTab === "summary" ? "bg-indigo-600 text-white" : "text-gray-500"}`}
            >
              {t("pd.tab_summary", "Summary")}
            </button>
          </div>
          {activeTab === "records" && (
            <button
              onClick={openCreate}
              disabled={teachersLoading || teachers.length === 0}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t("pd.add_record", "Add Record")}
            </button>
          )}
        </div>
      </div>

      {activeTab === "summary" ? summaryLoading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : summaryError ? (
        <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-8 text-center text-sm text-red-600">
          {t("pd.summary_error", "Could not load professional development summary")}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {[
                  t("pd.teacher", "Teacher"),
                  t("pd.total_hours", "Total Hours"),
                  t("pd.record_count", "Records"),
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
              {summary.map((s: PdSummaryEntry) => (
                <tr key={s.teacher_id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">
                    {s.teacher_name}
                  </td>
                  <td className="px-4 py-3 font-semibold text-indigo-600">
                    {s.completed_hours}h
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {s.total_activities}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {summary.length === 0 && (
            <p className="text-center py-12 text-sm text-gray-400">
              {t("pd.no_data", "No summary data")}
            </p>
          )}
        </div>
      ) : isLoading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-8 text-center text-sm text-red-600">
          {t("pd.records_error", "Could not load professional development records")}
        </div>
      ) : records.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <BookOpen className="w-10 h-10 text-gray-200" />
          <p className="text-sm">
            {t("pd.no_records", "No professional development records")}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {[
                  t("pd.teacher", "Teacher"),
                  t("pd.title_label", "Title"),
                  t("pd.provider", "Provider"),
                  t("pd.type", "Type"),
                  t("pd.hours", "Hours"),
                  t("pd.date", "Date"),
                  t("pd.actions", "Actions"),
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
              {records.map((r: ProfessionalDev) => (
                <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-gray-700">
                    {r.teacher_name || r.teacher_id}
                  </td>
                  <td className="px-4 py-3 font-medium text-gray-800">
                    {r.title}
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {r.provider || "-"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[r.pd_type] ?? ""}`}
                    >
                      {r.pd_type.charAt(0).toUpperCase() + r.pd_type.slice(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-gray-700">
                    {r.hours}h
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {r.completed_date
                      ? new Date(r.completed_date).toLocaleDateString()
                      : "-"}
                  </td>
                  <td className="px-4 py-3 flex items-center gap-1">
                    <button
                      onClick={() => openEdit(r)}
                      className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(r.id)}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
              <h3 className="font-semibold text-gray-800">
                {editTarget
                  ? t("pd.edit_record", "Edit Record")
                  : t("pd.add_record", "Add Record")}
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
                    {t("pd.teacher", "Teacher")} *
                  </label>
                  <select
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    disabled={teachersLoading || teachers.length === 0}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">
                      {teachersLoading
                        ? t("pd.loading_teachers", "Loading teachers...")
                        : teachersError
                          ? t("pd.teachers_error", "Could not load teachers")
                          : teachers.length === 0
                        ? t("pd.no_teachers", "No teachers available")
                        : t("pd.select_teacher", "Select a teacher")}
                    </option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.name || teacher.email}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("pd.title_label", "Title")} *
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("pd.provider", "Provider")}
                </label>
                <input
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("pd.date", "Date")} *
                  </label>
                  <input
                    type="date"
                    value={pdDate}
                    onChange={(e) => setPdDate(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("pd.hours", "Hours")} *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("pd.type", "Type")}
                </label>
                <select
                  value={pdType}
                  onChange={(e) => setPdType(e.target.value as typeof pdType)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                >
                  {PD_TYPES.map((tp) => (
                    <option key={tp} value={tp}>
                      {tp.charAt(0).toUpperCase() + tp.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("pd.notes", "Notes")}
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
        title={t("pd.confirm_delete", "Delete Record?")}
        message={t("pd.confirm_delete_msg", "This action cannot be undone.")}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
