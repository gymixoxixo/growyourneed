import {
  Activity,
  AlertTriangle,
  Edit2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { isAxiosError } from "axios";
import { motion } from "motion/react";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import {
  useCreateMedicalRecord,
  useDeleteMedicalRecord,
  useMedicalRecords,
  useUpdateMedicalRecord,
  type MedicalRecord,
} from "../../../../hooks/admin-school/useAdminMedical";
import { useStudents } from "../../../../hooks/admin-school/useStudents";
import {
  hasImmunizationRecord,
  IMMUNIZATION_DATE_KEYS,
  IMMUNIZATION_NAME_KEYS,
  IMMUNIZATION_NOTES_KEYS,
  IMMUNIZATION_STATUS_KEYS,
  parseImmunizationEntries,
} from "../../../../lib/immunizations";

interface ImmunizationEntry {
  rowId: string;
  name: string;
  status: string;
  date: string;
  notes: string;
  extra: Record<string, unknown>;
}

interface ParsedImmunizations {
  entries: ImmunizationEntry[];
  rawJson: string | null;
}

const IMMUNIZATION_RECOGNIZED_FIELDS = new Set<string>([
  ...IMMUNIZATION_NAME_KEYS,
  ...IMMUNIZATION_STATUS_KEYS,
  ...IMMUNIZATION_DATE_KEYS,
  ...IMMUNIZATION_NOTES_KEYS,
]);

function formatDate(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleDateString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  return "";
}

function readFirstText(
  record: Record<string, unknown>,
  keys: readonly string[],
  usedKeys: Set<string>,
) {
  for (const key of keys) {
    const value = readText(record, key);
    if (value) {
      usedKeys.add(key);
      return value;
    }
  }
  return "";
}

function parseImmunizations(value: string | null | undefined): ParsedImmunizations {
  const trimmed = value?.trim();
  if (!trimmed) {
    return { entries: [], rawJson: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { entries: [], rawJson: trimmed };
  }

  if (!Array.isArray(parsed)) {
    return { entries: [], rawJson: trimmed };
  }

  const entries: ImmunizationEntry[] = [];
  for (let index = 0; index < parsed.length; index += 1) {
    const item = parsed[index];
    if (typeof item === "string") {
      entries.push({
        rowId: `existing-${index}`,
        name: item,
        status: "",
        date: "",
        notes: "",
        extra: {},
      });
      continue;
    }

    if (!isRecord(item)) {
      return { entries: [], rawJson: trimmed };
    }

    const projectedKeys = new Set<string>();
    const name = readFirstText(item, IMMUNIZATION_NAME_KEYS, projectedKeys);
    const status = readFirstText(item, IMMUNIZATION_STATUS_KEYS, projectedKeys);
    const date = readFirstText(item, IMMUNIZATION_DATE_KEYS, projectedKeys);
    const notes = readFirstText(item, IMMUNIZATION_NOTES_KEYS, projectedKeys);
    const extra: Record<string, unknown> = {};
    Object.entries(item).forEach(([key, entryValue]) => {
      if (
        !projectedKeys.has(key) &&
        (!IMMUNIZATION_RECOGNIZED_FIELDS.has(key) ||
          typeof entryValue !== "string")
      ) {
        extra[key] = entryValue;
      }
    });
    entries.push({
      rowId: `existing-${index}`,
      name,
      status,
      date,
      notes,
      extra,
    });
  }

  return { entries, rawJson: null };
}

function serializeImmunizations(entries: ImmunizationEntry[]) {
  const payload = entries
    .map((entry) => {
      const record: Record<string, unknown> = { ...entry.extra };
      const name = entry.name.trim();
      const status = entry.status.trim();
      const date = entry.date.trim();
      const notes = entry.notes.trim();

      if (name) record.name = name;
      if (status) record.status = status;
      if (date) record.date = date;
      if (notes) record.notes = notes;

      return record;
    })
    .filter((entry) => Object.keys(entry).length > 0);

  return JSON.stringify(payload);
}

function getErrorMessage(error: unknown, fallback: string) {
  if (!isAxiosError<{ message?: string }>(error)) {
    return fallback;
  }
  return error.response?.data?.message ?? fallback;
}

export default function Medical() {
  const { t } = useTranslation();
  const {
    data: records = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useMedicalRecords();
  const {
    data: students = [],
    isError: studentsError,
    isFetching: studentsFetching,
    isLoading: studentsLoading,
    refetch: refetchStudents,
  } = useStudents();
  const createRecord = useCreateMedicalRecord();
  const updateRecord = useUpdateMedicalRecord();
  const deleteRecord = useDeleteMedicalRecord();
  const immunizationRowId = useRef(0);

  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<MedicalRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MedicalRecord | null>(null);

  const [studentId, setStudentId] = useState("");
  const [bloodType, setBloodType] = useState("");
  const [allergies, setAllergies] = useState("");
  const [medications, setMedications] = useState("");
  const [conditions, setConditions] = useState("");
  const [immunizations, setImmunizations] = useState<ImmunizationEntry[]>([]);
  const [immunizationsRawJson, setImmunizationsRawJson] = useState<string | null>(
    null,
  );
  const [emergencyContact, setEmergencyContact] = useState("");
  const [insuranceProvider, setInsuranceProvider] = useState("");
  const [insuranceNumber, setInsuranceNumber] = useState("");
  const [lastClinicVisit, setLastClinicVisit] = useState("");
  const [notes, setNotes] = useState("");

  const resetForm = () => {
    setStudentId("");
    setBloodType("");
    setAllergies("");
    setMedications("");
    setConditions("");
    setImmunizations([]);
    setImmunizationsRawJson(null);
    setEmergencyContact("");
    setInsuranceProvider("");
    setInsuranceNumber("");
    setLastClinicVisit("");
    setNotes("");
  };

  const openEdit = (record: MedicalRecord) => {
    setEditTarget(record);
    setStudentId(record.student_id);
    setBloodType(record.blood_type ?? "");
    setAllergies(record.allergies ?? "");
    setMedications(record.medications ?? "");
    setConditions(record.conditions ?? "");
    const parsedImmunizations = parseImmunizations(record.immunizations_json);
    setImmunizations(parsedImmunizations.entries);
    setImmunizationsRawJson(parsedImmunizations.rawJson);
    setEmergencyContact(record.emergency_contact ?? "");
    setInsuranceProvider(record.insurance_provider ?? "");
    setInsuranceNumber(record.insurance_number ?? "");
    setLastClinicVisit(record.last_clinic_visit?.slice(0, 10) ?? "");
    setNotes(record.notes ?? "");
    setShowModal(true);
  };

  const createImmunizationEntry = (): ImmunizationEntry => {
    const rowId = immunizationRowId.current;
    immunizationRowId.current += 1;
    return {
      rowId: `new-${rowId}`,
      name: "",
      status: "",
      date: "",
      notes: "",
      extra: {},
    };
  };

  const addImmunization = () => {
    setImmunizationsRawJson(null);
    setImmunizations((current) => [...current, createImmunizationEntry()]);
  };

  const updateImmunization = (
    rowId: string,
    field: "name" | "status" | "date" | "notes",
    value: string,
  ) => {
    setImmunizationsRawJson(null);
    setImmunizations((current) =>
      current.map((entry) =>
        entry.rowId === rowId ? { ...entry, [field]: value } : entry,
      ),
    );
  };

  const removeImmunization = (rowId: string) => {
    setImmunizationsRawJson(null);
    setImmunizations((current) =>
      current.filter((entry) => entry.rowId !== rowId),
    );
  };

  const openCreate = () => {
    setEditTarget(null);
    resetForm();
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditTarget(null);
    resetForm();
  };

  const handleSave = async () => {
    const targetStudentId = editTarget ? editTarget.student_id : studentId.trim();
    if (!targetStudentId) {
      toast.error(t("medical.student_required", "Student is required"));
      return;
    }

    const immunizationsPayload =
      immunizationsRawJson ?? serializeImmunizations(immunizations);
    try {
      JSON.parse(immunizationsPayload);
    } catch {
      toast.error(
        t("medical.invalid_immunizations_json", "Immunizations must be valid JSON"),
      );
      return;
    }

    const payload = {
      blood_type: bloodType,
      allergies,
      medications,
      conditions,
      immunizations_json: immunizationsPayload,
      emergency_contact: emergencyContact,
      insurance_provider: insuranceProvider,
      insurance_number: insuranceNumber,
      last_clinic_visit: lastClinicVisit,
      notes,
    };

    try {
      if (editTarget) {
        await updateRecord.mutateAsync({ id: editTarget.id, ...payload });
      } else {
        await createRecord.mutateAsync({
          student_id: targetStudentId,
          ...payload,
        });
      }
      toast.success(t("medical.saved", "Medical record saved"));
      closeModal();
    } catch (error) {
      toast.error(
        getErrorMessage(error, t("medical.save_error", "Could not save record")),
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRecord.mutateAsync(deleteTarget.id);
      if (editTarget?.id === deleteTarget.id) {
        closeModal();
      }
      setDeleteTarget(null);
      toast.success(t("medical.deleted", "Medical record deleted"));
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("medical.delete_error", "Could not delete record"),
        ),
      );
    }
  };

  const recordedStudentIds = new Set(records.map((record) => record.student_id));
  const availableStudents = students.filter(
    (student) => !recordedStudentIds.has(student.id),
  );
  const normalizedSearch = search.trim().toLowerCase();
  const filtered = normalizedSearch
    ? records.filter((record) =>
        `${record.student_name ?? ""} ${record.student_number ?? ""} ${record.grade ?? ""}`
          .toLowerCase()
          .includes(normalizedSearch),
      )
    : records;
  const saving = createRecord.isPending || updateRecord.isPending;
  const createStudentUnavailable =
    !editTarget && (studentsLoading || studentsError || availableStudents.length === 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 p-4 md:p-6"
    >
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {t("medical.title", "Medical Records")}
          </h2>
          <span className="text-xs text-gray-400">({filtered.length})</span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("medical.search", "Search students...")}
              className="w-full rounded-xl border border-gray-200 bg-white py-1.5 pe-3 ps-8 text-sm focus:outline-none sm:w-64"
            />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            {t("medical.new_record", "New Record")}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
        </div>
      ) : isError ? (
        <div className="mx-auto flex max-w-xl flex-col items-center rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h3 className="font-semibold text-gray-900">
            {t("medical.load_error_title", "Medical records unavailable")}
          </h3>
          <p className="mt-2 text-sm text-gray-500">
            {t(
              "medical.load_error_description",
              "The medical record list could not be loaded right now.",
            )}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            {t("common.retry", "Retry")}
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-20 text-gray-400">
          <Activity className="h-10 w-10 text-gray-200" />
          <p className="text-sm">
            {t("medical.no_records", "No medical records found")}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50">
              <tr>
                {[
                  t("medical.student", "Student"),
                  t("medical.blood_type", "Blood Type"),
                  t("medical.allergies", "Allergies"),
                  t("medical.conditions", "Conditions"),
                  t("medical.vaccinations", "Vaccinations"),
                  t("medical.last_clinic_visit", "Last Clinic Visit"),
                  t("medical.emergency_contact", "Emergency Contact"),
                  t("medical.last_updated", "Last Updated"),
                  t("medical.actions", "Actions"),
                ].map((heading) => (
                  <th
                    key={heading}
                    className="px-4 py-3 text-start text-xs font-medium uppercase text-gray-500"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((record) => {
                const immunizationEntries = parseImmunizationEntries(
                  record.immunizations_json,
                );
                const hasVaccinations = hasImmunizationRecord(
                  record.immunizations_json,
                );
                const vaccinationLabel = immunizationEntries.length
                  ? t("medical.vaccination_count", "{{count}} on file", {
                      count: immunizationEntries.length,
                    })
                  : hasVaccinations
                    ? t("medical.vaccinations_on_file", "On file")
                    : t("common.not_recorded", "Not recorded");

                return (
                  <tr key={record.id} className="transition-colors hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-800">
                        {record.student_name || record.student_id}
                      </p>
                      <p className="text-xs text-gray-400">
                        {record.grade
                          ? `${record.grade} - ${record.student_number ?? record.student_id}`
                          : record.student_number ?? record.student_id}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {record.blood_type ? (
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                          {record.blood_type}
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="max-w-xs px-4 py-3 text-gray-600">
                      <p className="truncate">{record.allergies || "-"}</p>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-gray-600">
                      <p className="truncate">{record.conditions || "-"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold ${
                          hasVaccinations
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {vaccinationLabel}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                      {formatDate(
                        record.last_clinic_visit,
                        t("common.not_recorded", "Not recorded"),
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {record.emergency_contact ? (
                        <p className="text-gray-700">{record.emergency_contact}</p>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                      {new Date(record.updated_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(record)}
                          className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
                          aria-label={t("medical.edit_record_for_student", "Edit medical record for {{student}}", {
                            student: record.student_name ?? record.student_id,
                          })}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(record)}
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600"
                          aria-label={t("medical.delete_record_for_student", "Delete medical record for {{student}}", {
                            student: record.student_name ?? record.student_id,
                          })}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-gray-100 bg-white px-6 py-4">
              <h3 className="font-semibold text-gray-800">
                {editTarget
                  ? t("medical.edit_record", "Edit Medical Record")
                  : t("medical.new_record", "New Medical Record")}
                {editTarget?.student_name && (
                  <span className="font-normal text-gray-500">
                    {" "}
                    - {editTarget.student_name}
                  </span>
                )}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600"
                aria-label={t("common.close", "Close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-col gap-4 p-6">
              {!editTarget && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-500">
                    {t("medical.student", "Student")} *
                  </label>
                  <select
                    value={studentId}
                    onChange={(event) => setStudentId(event.target.value)}
                    disabled={studentsLoading}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:opacity-60"
                  >
                    <option value="">
                      {studentsLoading
                        ? t("common.loading", "Loading...")
                        : t("medical.select_student", "Select student")}
                    </option>
                    {availableStudents.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.grade
                          ? `${student.name} - ${student.grade}`
                          : student.name}
                      </option>
                    ))}
                  </select>
                  {!studentsLoading && !studentsError && availableStudents.length === 0 && (
                    <p className="mt-2 text-xs font-medium text-amber-600">
                      {t(
                        "medical.no_available_students",
                        "Every current student already has a medical record.",
                      )}
                    </p>
                  )}
                  {studentsError && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                      <span>
                        {t(
                          "medical.students_load_error",
                          "Students could not be loaded.",
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => void refetchStudents()}
                        disabled={studentsFetching}
                        className="inline-flex items-center gap-1 text-red-700 underline-offset-2 hover:underline disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            studentsFetching ? "animate-spin" : ""
                          }`}
                        />
                        {t("common.retry", "Retry")}
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-500">
                    {t("medical.blood_type", "Blood Type")}
                  </label>
                  <input
                    value={bloodType}
                    onChange={(event) => setBloodType(event.target.value)}
                    placeholder={t("medical.blood_type_placeholder", "A+, O-, etc.")}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-500">
                    {t("medical.allergies", "Allergies")}
                  </label>
                  <input
                    value={allergies}
                    onChange={(event) => setAllergies(event.target.value)}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500">
                  {t("medical.medications", "Current Medications")}
                </label>
                <textarea
                  value={medications}
                  onChange={(event) => setMedications(event.target.value)}
                  rows={2}
                  className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500">
                  {t("medical.conditions", "Medical Conditions")}
                </label>
                <textarea
                  value={conditions}
                  onChange={(event) => setConditions(event.target.value)}
                  rows={2}
                  className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-3">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <label className="block text-xs font-medium text-gray-600">
                    {t("medical.immunizations", "Immunizations")}
                  </label>
                  <button
                    type="button"
                    onClick={addImmunization}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm ring-1 ring-indigo-100 hover:bg-indigo-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("medical.add_immunization", "Add")}
                  </button>
                </div>

                {immunizationsRawJson && (
                  <div className="mb-3 rounded-xl border border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    {t(
                      "medical.immunizations_raw_preserved",
                      "Existing immunization data uses a legacy JSON shape and will be preserved unless you add or edit entries here.",
                    )}
                  </div>
                )}

                {immunizations.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-gray-200 bg-white px-3 py-4 text-center text-xs text-gray-500">
                    {t(
                      "medical.no_immunizations_recorded",
                      "No immunizations recorded",
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {immunizations.map((entry, index) => (
                      <div
                        key={entry.rowId}
                        className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-gray-100"
                      >
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-gray-600">
                            {t("medical.immunization_entry", "Immunization {{number}}", {
                              number: index + 1,
                            })}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeImmunization(entry.rowId)}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600"
                            aria-label={t(
                              "medical.remove_immunization",
                              "Remove immunization {{number}}",
                              { number: index + 1 },
                            )}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid gap-2 md:grid-cols-2">
                          <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-gray-500">
                              {t("medical.immunization_name", "Name")}
                            </span>
                            <input
                              value={entry.name}
                              onChange={(event) =>
                                updateImmunization(
                                  entry.rowId,
                                  "name",
                                  event.target.value,
                                )
                              }
                              placeholder={t(
                                "medical.immunization_name_placeholder",
                                "MMR, Tdap, Varicella",
                              )}
                              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-gray-500">
                              {t("medical.immunization_status", "Status")}
                            </span>
                            <input
                              value={entry.status}
                              onChange={(event) =>
                                updateImmunization(
                                  entry.rowId,
                                  "status",
                                  event.target.value,
                                )
                              }
                              placeholder={t(
                                "medical.immunization_status_placeholder",
                                "Complete, pending, exempt",
                              )}
                              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-gray-500">
                              {t("medical.immunization_date", "Date")}
                            </span>
                            <input
                              type="date"
                              value={entry.date}
                              onChange={(event) =>
                                updateImmunization(
                                  entry.rowId,
                                  "date",
                                  event.target.value,
                                )
                              }
                              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-gray-500">
                              {t("medical.immunization_notes", "Notes")}
                            </span>
                            <input
                              value={entry.notes}
                              onChange={(event) =>
                                updateImmunization(
                                  entry.rowId,
                                  "notes",
                                  event.target.value,
                                )
                              }
                              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500">
                  {t("medical.emergency_contact", "Emergency Contact")}
                </label>
                <input
                  value={emergencyContact}
                  onChange={(event) => setEmergencyContact(event.target.value)}
                  placeholder={t(
                    "medical.emergency_contact_placeholder",
                    "Name and phone, e.g. Jane Doe 555-1234",
                  )}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-500">
                    {t("medical.insurance_provider", "Insurance Provider")}
                  </label>
                  <input
                    value={insuranceProvider}
                    onChange={(event) => setInsuranceProvider(event.target.value)}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-500">
                    {t("medical.insurance_number", "Insurance Number")}
                  </label>
                  <input
                    value={insuranceNumber}
                    onChange={(event) => setInsuranceNumber(event.target.value)}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500">
                  {t("medical.last_clinic_visit", "Last Clinic Visit")}
                </label>
                <input
                  type="date"
                  value={lastClinicVisit}
                  onChange={(event) => setLastClinicVisit(event.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-500">
                  {t("medical.notes", "Notes")}
                </label>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={2}
                  className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || createStudentUnavailable}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving
                  ? t("common.saving", "Saving...")
                  : t("common.save", "Save")}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("medical.delete_title", "Delete medical record")}
        message={t(
          "medical.delete_message",
          "Delete the medical record for {{student}}? This cannot be undone.",
          {
            student:
              deleteTarget?.student_name ??
              deleteTarget?.student_id ??
              t("medical.student", "Student"),
          },
        )}
        confirmLabel={t("common.delete", "Delete")}
        loading={deleteRecord.isPending}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
