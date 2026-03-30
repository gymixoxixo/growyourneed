import { Activity, Edit2, Plus, Search, X } from "lucide-react";
import { useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  useCreateMedicalRecord,
  useMedicalRecords,
  useUpdateMedicalRecord,
} from "../../../../hooks/admin-school/useAdminMedical";

interface MedicalRecord {
  id: string;
  student_id: string;
  blood_type: string | null;
  allergies: string | null;
  medications: string | null;
  conditions: string | null;
  emergency_contact: string | null;
  insurance_provider: string | null;
  insurance_number: string | null;
  notes: string | null;
  updated_at: string;
  student_name?: string;
  student_number?: string;
}

export default function Medical() {
  const { t } = useTranslation();
  const { data: records = [], isLoading, isError } = useMedicalRecords();
  const createRecord = useCreateMedicalRecord();
  const updateRecord = useUpdateMedicalRecord();

  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<MedicalRecord | null>(null);

  const [studentId, setStudentId] = useState("");
  const [bloodType, setBloodType] = useState("");
  const [allergies, setAllergies] = useState("");
  const [medications, setMedications] = useState("");
  const [conditions, setConditions] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [insuranceProvider, setInsuranceProvider] = useState("");
  const [insuranceNumber, setInsuranceNumber] = useState("");
  const [notes, setNotes] = useState("");

  const openEdit = (r: MedicalRecord) => {
    setEditTarget(r);
    setStudentId(r.student_id);
    setBloodType(r.blood_type ?? "");
    setAllergies(r.allergies ?? "");
    setMedications(r.medications ?? "");
    setConditions(r.conditions ?? "");
    setEmergencyContact(r.emergency_contact ?? "");
    setInsuranceProvider(r.insurance_provider ?? "");
    setInsuranceNumber(r.insurance_number ?? "");
    setNotes(r.notes ?? "");
    setShowModal(true);
  };

  const openCreate = () => {
    setEditTarget(null);
    setStudentId("");
    setBloodType("");
    setAllergies("");
    setMedications("");
    setConditions("");
    setEmergencyContact("");
    setInsuranceProvider("");
    setInsuranceNumber("");
    setNotes("");
    setShowModal(true);
  };

  const handleSave = async () => {
    const sid = editTarget ? editTarget.student_id : studentId.trim();
    if (!sid) {
      toast.error(t("medical.student_required", "Student ID required"));
      return;
    }
    try {
      const payload = {
        blood_type: bloodType || undefined,
        allergies: allergies || undefined,
        medications: medications || undefined,
        conditions: conditions || undefined,
        emergency_contact: emergencyContact || undefined,
        insurance_provider: insuranceProvider || undefined,
        insurance_number: insuranceNumber || undefined,
        notes: notes || undefined,
      };
      if (editTarget) {
        await updateRecord.mutateAsync({ id: editTarget.id, ...payload });
      } else {
        await createRecord.mutateAsync({ student_id: sid, ...payload });
      }
      toast.success(t("medical.saved", "Medical record saved"));
      setShowModal(false);
    } catch {
      toast.error(t("medical.save_error", "Could not save record"));
    }
  };

  const filtered = search
    ? (records as MedicalRecord[]).filter(
        (r) =>
          (r.student_name ?? "").toLowerCase().includes(search.toLowerCase()) ||
          (r.student_number ?? "").toLowerCase().includes(search.toLowerCase()),
      )
    : (records as MedicalRecord[]);

  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, type: "spring", bounce: 0.18 }} className="flex-1 p-4 md:p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {t("medical.title", "Medical Records")}
          </h2>
          <span className="text-xs text-gray-400">({filtered.length})</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("medical.search", "Search students…")}
              className="ps-8 pe-3 py-1.5 border border-gray-200 rounded-xl text-sm focus:outline-none bg-white"
            />
          </div>
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("medical.new_record", "New Record")}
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
          <Activity className="w-10 h-10 text-gray-200" />
          <p className="text-sm">
            {t("medical.no_records", "No medical records found")}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {[
                  t("medical.student", "Student"),
                  t("medical.blood_type", "Blood Type"),
                  t("medical.allergies", "Allergies"),
                  t("medical.conditions", "Conditions"),
                  t("medical.emergency_contact", "Emergency Contact"),
                  t("medical.last_updated", "Last Updated"),
                  t("medical.actions", "Actions"),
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
                    {r.blood_type ? (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-700">
                        {r.blood_type}
                      </span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600 max-w-xs">
                    <p className="truncate">{r.allergies || "—"}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-600 max-w-xs">
                    <p className="truncate">{r.conditions || "—"}</p>
                  </td>
                  <td className="px-4 py-3">
                    {r.emergency_contact ? (
                      <p className="text-gray-700">{r.emergency_contact}</p>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {new Date(r.updated_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => openEdit(r)}
                      className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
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
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
              <h3 className="font-semibold text-gray-800">
                {editTarget
                  ? t("medical.edit_record", "Edit Medical Record")
                  : t("medical.new_record", "New Medical Record")}
                {editTarget?.student_name && (
                  <span className="font-normal text-gray-500">
                    {" "}
                    — {editTarget.student_name}
                  </span>
                )}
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
                    {t("medical.student_id", "Student ID")} *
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
                    {t("medical.blood_type", "Blood Type")}
                  </label>
                  <input
                    value={bloodType}
                    onChange={(e) => setBloodType(e.target.value)}
                    placeholder="A+, O-, etc."
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("medical.allergies", "Allergies")}
                  </label>
                  <input
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("medical.medications", "Current Medications")}
                </label>
                <textarea
                  value={medications}
                  onChange={(e) => setMedications(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("medical.conditions", "Medical Conditions")}
                </label>
                <textarea
                  value={conditions}
                  onChange={(e) => setConditions(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("medical.emergency_contact", "Emergency Contact")}
                </label>
                <input
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder={t(
                    "medical.emergency_contact_placeholder",
                    "Name & phone, e.g. Jane Doe 555-1234",
                  )}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("medical.insurance_provider", "Insurance Provider")}
                  </label>
                  <input
                    value={insuranceProvider}
                    onChange={(e) => setInsuranceProvider(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("medical.insurance_number", "Insurance Number")}
                  </label>
                  <input
                    value={insuranceNumber}
                    onChange={(e) => setInsuranceNumber(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("medical.notes", "Notes")}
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
    </motion.div>
  );
}
