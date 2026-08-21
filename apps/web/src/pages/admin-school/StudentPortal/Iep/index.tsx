import { isAxiosError } from "axios";
import { AlertTriangle, BookOpen, Edit2, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminIepProgramType,
  type AdminIepRecord,
  type AdminIepStatus,
  adminIepProgramTypes,
  adminIepStatuses,
} from "../../../../../shared/admin-student-support";
import ConfirmModal from "../../../../components/ConfirmModal";
import {
  useCreateIepRecord,
  useDeleteIepRecord,
  useIepRecords,
  useUpdateIepRecord,
} from "../../../../hooks/admin-school/useAdminIep";
import { useStudentOptions } from "../../../../hooks/admin-school/useStudents";

const STATUS_STYLE: Record<AdminIepStatus, string> = {
  active: "bg-green-50 text-green-700",
  completed: "bg-blue-50 text-blue-600",
  expired: "bg-gray-100 text-gray-600",
};

function formatStatus(value: AdminIepStatus) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatDate(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleDateString();
}

function getErrorMessage(error: unknown, fallback: string) {
  if (!isAxiosError<{ message?: string }>(error)) {
    return fallback;
  }
  return error.response?.data?.message ?? fallback;
}

export default function Iep() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<AdminIepStatus | "">("");
  const filters = statusFilter ? { status: statusFilter } : undefined;
  const { data: records = [], isError, isFetching, isLoading, refetch } = useIepRecords(filters);
  const {
    data: students = [],
    isError: studentsError,
    isFetching: studentsFetching,
    isLoading: studentsLoading,
    refetch: refetchStudents,
  } = useStudentOptions();
  const createRecord = useCreateIepRecord();
  const updateRecord = useUpdateIepRecord();
  const deleteRecord = useDeleteIepRecord();

  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminIepRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminIepRecord | null>(null);

  const [studentId, setStudentId] = useState("");
  const [programType, setProgramType] = useState<AdminIepProgramType>("IEP");
  const [startDate, setStartDate] = useState("");
  const [reviewDate, setReviewDate] = useState("");
  const [caseManager, setCaseManager] = useState("");
  const [status, setStatus] = useState<AdminIepStatus>("active");
  const [notes, setNotes] = useState("");

  const resetForm = () => {
    setStudentId("");
    setProgramType("IEP");
    setStartDate("");
    setReviewDate("");
    setCaseManager("");
    setStatus("active");
    setNotes("");
  };

  const closeModal = () => {
    setShowModal(false);
    setEditTarget(null);
    resetForm();
  };

  const openCreate = () => {
    setEditTarget(null);
    resetForm();
    setShowModal(true);
  };

  const openEdit = (record: AdminIepRecord) => {
    setEditTarget(record);
    setStudentId(record.student_id);
    setProgramType(record.program_type);
    setStartDate(record.start_date.slice(0, 10));
    setReviewDate(record.review_date?.slice(0, 10) ?? "");
    setCaseManager(record.case_manager ?? "");
    setStatus(record.status);
    setNotes(record.notes ?? "");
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
        if (!studentId) {
          toast.error(t("iep.student_required", "Student is required"));
          return;
        }
        await createRecord.mutateAsync({
          student_id: studentId,
          program_type: programType,
          start_date: startDate,
          review_date: reviewDate || undefined,
          case_manager: caseManager || undefined,
          status,
          notes: notes || undefined,
        });
        toast.success(t("iep.created", "Record created"));
      }
      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error, t("iep.save_error", "Could not save record")));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRecord.mutateAsync(deleteTarget.id);
      toast.success(t("iep.deleted", "Record deleted"));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(getErrorMessage(error, t("iep.delete_error", "Could not delete record")));
    }
  };

  const retryRecords = () => {
    refetch().catch((error: unknown) => {
      toast.error(getErrorMessage(error, t("iep.load_error_title", "IEP records unavailable")));
    });
  };

  const retryStudents = () => {
    refetchStudents().catch((error: unknown) => {
      toast.error(
        getErrorMessage(error, t("iep.students_load_error", "Students could not be loaded.")),
      );
    });
  };

  const saving = createRecord.isPending || updateRecord.isPending;
  const createStudentUnavailable =
    !editTarget && (studentsLoading || studentsError || students.length === 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 p-4 md:p-6"
    >
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">{t("iep.title", "IEP Programs")}</h2>
          <span className="text-xs text-gray-400">({records.length})</span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as AdminIepStatus | "")}
            className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm focus:outline-none"
          >
            <option value="">{t("iep.all_statuses", "All Statuses")}</option>
            {adminIepStatuses.map((item) => (
              <option key={item} value={item}>
                {formatStatus(item)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            {t("iep.new_record", "New Record")}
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
            {t("iep.load_error_title", "IEP records unavailable")}
          </h3>
          <p className="mt-2 text-sm text-gray-500">
            {t("iep.load_error_description", "The IEP records could not be loaded right now.")}
          </p>
          <button
            type="button"
            onClick={retryRecords}
            disabled={isFetching}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            {t("common.retry", "Retry")}
          </button>
        </div>
      ) : records.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-20 text-gray-400">
          <BookOpen className="h-10 w-10 text-gray-200" />
          <p className="text-sm">{t("iep.no_records", "No IEP records found")}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50">
              <tr>
                {[
                  t("iep.student", "Student"),
                  t("iep.program_type", "Program"),
                  t("iep.start_date", "Start Date"),
                  t("iep.review_date", "Review Date"),
                  t("iep.case_manager", "Case Manager"),
                  t("iep.status", "Status"),
                  t("iep.actions", "Actions"),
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
              {records.map((record) => (
                <tr key={record.id} className="transition-colors hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800">
                      {record.student_name || record.student_id}
                    </p>
                    <p className="text-xs text-gray-400">
                      {record.grade
                        ? `${record.grade} - ${record.student_number}`
                        : record.student_number}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                      {record.program_type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{formatDate(record.start_date, "-")}</td>
                  <td className="px-4 py-3 text-gray-500">{formatDate(record.review_date, "-")}</td>
                  <td className="px-4 py-3 text-gray-600">{record.case_manager || "-"}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[record.status]}`}
                    >
                      {formatStatus(record.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(record)}
                        className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
                        aria-label={t(
                          "iep.edit_record_for_student",
                          "Edit IEP record for {{student}}",
                          { student: record.student_name ?? record.student_id },
                        )}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(record)}
                        className="rounded-lg p-1.5 text-red-400 hover:bg-red-50"
                        aria-label={t(
                          "iep.delete_record_for_student",
                          "Delete IEP record for {{student}}",
                          { student: record.student_name ?? record.student_id },
                        )}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <h3 className="font-semibold text-gray-800">
                {editTarget
                  ? t("iep.edit_record", "Edit IEP Record")
                  : t("iep.new_record", "New IEP Record")}
                {editTarget?.student_name && (
                  <span className="font-normal text-gray-500"> - {editTarget.student_name}</span>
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
                  <label
                    htmlFor="iep-student"
                    className="mb-1 block text-xs font-medium text-gray-500"
                  >
                    {t("iep.student", "Student")} *
                  </label>
                  <select
                    id="iep-student"
                    value={studentId}
                    onChange={(event) => setStudentId(event.target.value)}
                    disabled={studentsLoading}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:opacity-60"
                  >
                    <option value="">
                      {studentsLoading
                        ? t("common.loading", "Loading...")
                        : t("iep.select_student", "Select student")}
                    </option>
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.grade ? `${student.name} - ${student.grade}` : student.name}
                      </option>
                    ))}
                  </select>
                  {!(studentsLoading || studentsError) && students.length === 0 && (
                    <p className="mt-2 text-xs font-medium text-amber-600">
                      {t("iep.no_students", "No students are available.")}
                    </p>
                  )}
                  {studentsError && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                      <span>{t("iep.students_load_error", "Students could not be loaded.")}</span>
                      <button
                        type="button"
                        onClick={retryStudents}
                        disabled={studentsFetching}
                        className="inline-flex items-center gap-1 text-red-700 underline-offset-2 hover:underline disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${studentsFetching ? "animate-spin" : ""}`}
                        />
                        {t("common.retry", "Retry")}
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="iep-program-type"
                    className="mb-1 block text-xs font-medium text-gray-500"
                  >
                    {t("iep.program_type", "Program Type")}
                  </label>
                  <select
                    id="iep-program-type"
                    value={programType}
                    onChange={(event) => setProgramType(event.target.value as AdminIepProgramType)}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    {adminIepProgramTypes.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="iep-status"
                    className="mb-1 block text-xs font-medium text-gray-500"
                  >
                    {t("iep.status", "Status")}
                  </label>
                  <select
                    id="iep-status"
                    value={status}
                    onChange={(event) => setStatus(event.target.value as AdminIepStatus)}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    {adminIepStatuses.map((item) => (
                      <option key={item} value={item}>
                        {formatStatus(item)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="iep-start-date"
                    className="mb-1 block text-xs font-medium text-gray-500"
                  >
                    {t("iep.start_date", "Start Date")} *
                  </label>
                  <input
                    id="iep-start-date"
                    type="date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="iep-review-date"
                    className="mb-1 block text-xs font-medium text-gray-500"
                  >
                    {t("iep.review_date", "Review Date")}
                  </label>
                  <input
                    id="iep-review-date"
                    type="date"
                    value={reviewDate}
                    onChange={(event) => setReviewDate(event.target.value)}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="iep-case-manager"
                  className="mb-1 block text-xs font-medium text-gray-500"
                >
                  {t("iep.case_manager", "Case Manager")}
                </label>
                <input
                  id="iep-case-manager"
                  value={caseManager}
                  onChange={(event) => setCaseManager(event.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="iep-notes" className="mb-1 block text-xs font-medium text-gray-500">
                  {t("iep.notes", "Notes")}
                </label>
                <textarea
                  id="iep-notes"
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
                {saving ? t("common.saving", "Saving...") : t("common.save", "Save")}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("iep.confirm_delete_title", "Delete IEP Record?")}
        message={t(
          "iep.delete_confirm",
          "Delete the IEP record for {{student}}? This cannot be undone.",
          {
            student:
              deleteTarget?.student_name ?? deleteTarget?.student_id ?? t("iep.student", "Student"),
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
