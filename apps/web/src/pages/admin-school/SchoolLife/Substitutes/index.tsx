import { isAxiosError } from "axios";
import { AlertCircle, Loader2, Plus, UserCheck, X } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminSubstituteRequestFilters,
  adminSubstituteRequestStatuses,
} from "../../../../../shared/admin-substitutes";
import {
  type AvailableSubstitute,
  type SubstituteRequest,
  type SubstituteRequestStatus,
  useAssignSubstitute,
  useAvailableSubstitutes,
  useCancelSubstituteRequest,
  useCreateSubstituteRequest,
  useSubstituteRequests,
} from "../../../../hooks/admin-school/useAdminSubstitutes";
import { useClasses } from "../../../../hooks/admin-school/useClasses";
import { useTeacherDirectory } from "../../../../hooks/admin-school/useStaff";

const STATUS_STYLE: Record<SubstituteRequestStatus, string> = {
  open: "bg-amber-50 text-amber-600",
  filled: "bg-green-50 text-green-600",
  cancelled: "bg-red-50 text-red-500",
};

function isSubstituteRequestStatus(value: string): value is SubstituteRequestStatus {
  return adminSubstituteRequestStatuses.some((status) => status === value);
}

function readErrorMessage(error: unknown, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function Substitutes() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<SubstituteRequestStatus | "">("");
  const [dateFilter, setDateFilter] = useState("");
  const requestFilters = useMemo<AdminSubstituteRequestFilters>(
    () => ({
      status: statusFilter || undefined,
      date: dateFilter,
    }),
    [dateFilter, statusFilter],
  );
  const {
    data: requests = [],
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useSubstituteRequests(requestFilters);
  const {
    data: teachers = [],
    isLoading: isTeachersLoading,
    isError: isTeachersError,
  } = useTeacherDirectory();
  const { data: classes = [], isLoading: isClassesLoading, isError: isClassesError } = useClasses();
  const createRequest = useCreateSubstituteRequest();
  const assignSubstitute = useAssignSubstitute();
  const cancelRequest = useCancelSubstituteRequest();

  const classNameById = useMemo(
    () =>
      new Map(
        classes.map((classRecord) => [
          classRecord.id,
          classRecord.course_name || classRecord.room || classRecord.schedule || classRecord.id,
        ]),
      ),
    [classes],
  );
  const isCreateDisabled =
    createRequest.isPending ||
    isTeachersLoading ||
    isClassesLoading ||
    isTeachersError ||
    isClassesError ||
    teachers.length === 0 ||
    classes.length === 0;

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [assignTarget, setAssignTarget] = useState<SubstituteRequest | null>(null);

  const {
    data: availableSubs = [],
    isLoading: isAvailableLoading,
    isError: isAvailableError,
  } = useAvailableSubstitutes(assignTarget?.request_date ?? "");

  const [teacherId, setTeacherId] = useState("");
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [requestDate, setRequestDate] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedSubId, setSelectedSubId] = useState("");
  const isAssignDisabled =
    assignSubstitute.isPending ||
    !selectedSubId ||
    isAvailableLoading ||
    isAvailableError ||
    availableSubs.length === 0;
  const hasActiveFilters = Boolean(statusFilter) || Boolean(dateFilter);

  const clearFilters = () => {
    setStatusFilter("");
    setDateFilter("");
  };

  const statusLabel = (status: SubstituteRequestStatus) => {
    if (status === "cancelled") {
      return t("substitutes.cancelled_filter", "Cancelled");
    }
    return t(`substitutes.${status}`, {
      defaultValue: status.charAt(0).toUpperCase() + status.slice(1),
    });
  };

  const openCreate = () => {
    setTeacherId(teachers[0]?.id ?? "");
    setSelectedClassIds(classes[0]?.id ? [classes[0].id] : []);
    setRequestDate(new Date().toISOString().slice(0, 10));
    setReason("");
    setNotes("");
    setShowCreateModal(true);
  };

  const handleCreate = async () => {
    if (!teacherId.trim() || selectedClassIds.length === 0 || !requestDate || !reason.trim()) {
      toast.error(t("substitutes.fill_required", "Fill in all required fields"));
      return;
    }
    try {
      await createRequest.mutateAsync({
        teacher_id: teacherId.trim(),
        class_ids: selectedClassIds,
        request_date: requestDate,
        reason: reason.trim(),
        notes: notes.trim(),
      });
      toast.success(t("substitutes.created", "Request created"));
      setShowCreateModal(false);
    } catch (createError) {
      const fallback = t("substitutes.create_error", "Could not create request");
      toast.error(readErrorMessage(createError, fallback));
    }
  };

  const handleAssign = async () => {
    if (!(assignTarget && selectedSubId)) {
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
    } catch (assignError) {
      const fallback = t("substitutes.assign_error", "Could not assign substitute");
      toast.error(readErrorMessage(assignError, fallback));
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await cancelRequest.mutateAsync(id);
      toast.success(t("substitutes.cancelled", "Request cancelled"));
    } catch (cancelError) {
      const fallback = t("substitutes.cancel_error", "Could not cancel request");
      toast.error(readErrorMessage(cancelError, fallback));
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 p-4 md:p-6"
    >
      <div className="flex flex-col gap-3 mb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {t("substitutes.title", "Substitute Requests")}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t("credentials.status", "Status")}
            value={statusFilter}
            onChange={(e) => {
              const nextStatus = e.target.value;
              if (nextStatus === "" || isSubstituteRequestStatus(nextStatus)) {
                setStatusFilter(nextStatus);
              }
            }}
            className="text-sm border border-gray-200 rounded-xl px-3 py-1.5 bg-white focus:outline-none"
          >
            <option value="">{t("substitutes.all_statuses", "All Statuses")}</option>
            {adminSubstituteRequestStatuses.map((status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label={t("substitutes.date", "Request Date")}
            value={dateFilter}
            onChange={(event) => setDateFilter(event.target.value)}
            className="text-sm border border-gray-200 rounded-xl px-3 py-1.5 bg-white focus:outline-none"
          />
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
            >
              {t("common.clear_filter", "Clear Filter")}
            </button>
          )}
          {isFetching && !isLoading ? (
            <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
          ) : null}
          <button
            type="button"
            onClick={openCreate}
            disabled={isCreateDisabled}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("substitutes.new_request", "New Request")}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center py-20 text-gray-500 gap-3">
          <AlertCircle className="w-10 h-10 text-red-400" />
          <p className="text-sm">
            {error?.message || t("substitutes.load_error", "Could not load substitute requests")}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            {t("common.retry", "Retry")}
          </button>
        </div>
      ) : requests.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <UserCheck className="w-10 h-10 text-gray-200" />
          <p className="text-sm">{t("substitutes.no_requests", "No substitute requests")}</p>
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
              {requests.map((request: SubstituteRequest) => {
                const classLabels = request.class_ids.map(
                  (classId) => classNameById.get(classId) ?? classId,
                );
                return (
                  <tr key={request.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-800">
                      {request.teacher_name ?? request.teacher_id}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {classLabels.length > 0 ? classLabels.join(", ") : t("common.none", "None")}
                    </td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                      {new Date(`${request.request_date}T00:00:00`).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-gray-600 max-w-[160px] truncate">
                      {request.reason ?? t("common.none", "None")}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[request.status]}`}
                      >
                        {statusLabel(request.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {request.substitute_name ?? t("common.none", "None")}
                    </td>
                    <td className="px-4 py-3 flex items-center gap-1.5">
                      {request.status === "open" && (
                        <button
                          type="button"
                          onClick={() => {
                            setAssignTarget(request);
                            setSelectedSubId("");
                          }}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-600 text-xs font-medium hover:bg-indigo-100 cursor-pointer"
                        >
                          {t("substitutes.assign", "Assign")}
                        </button>
                      )}
                      {request.status === "open" && (
                        <button
                          type="button"
                          onClick={() => handleCancel(request.id)}
                          disabled={cancelRequest.isPending}
                          className="px-2.5 py-1 rounded-lg bg-red-50 text-red-500 text-xs font-medium hover:bg-red-100 cursor-pointer disabled:opacity-50"
                        >
                          {t("substitutes.cancel", "Cancel")}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
              <h3 className="font-semibold text-gray-800">
                {t("substitutes.new_request", "New Substitute Request")}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                disabled={createRequest.isPending}
                className="text-gray-400 hover:text-gray-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div>
                <label
                  htmlFor="substitute-request-teacher"
                  className="text-xs font-medium text-gray-500 mb-1 block"
                >
                  {t("substitutes.teacher", "Requesting Teacher")} *
                </label>
                <select
                  id="substitute-request-teacher"
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  disabled={isTeachersLoading || teachers.length === 0}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                >
                  <option value="">
                    {isTeachersLoading
                      ? t("common.loading", "Loading...")
                      : t("substitutes.select_teacher", "Select a teacher")}
                  </option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.name || teacher.email}
                    </option>
                  ))}
                </select>
                {isTeachersError && (
                  <p className="mt-1 text-xs text-red-500">
                    {t("substitutes.teachers_error", "Could not load teachers")}
                  </p>
                )}
                {!(isTeachersLoading || isTeachersError) && teachers.length === 0 ? (
                  <p className="mt-1 text-xs text-amber-600">
                    {t(
                      "substitutes.no_teachers",
                      "No teachers are available for substitute requests.",
                    )}
                  </p>
                ) : null}
              </div>
              <div>
                <label
                  htmlFor="substitute-request-classes"
                  className="text-xs font-medium text-gray-500 mb-1 block"
                >
                  {t("substitutes.classes", "Classes")} *
                </label>
                <select
                  id="substitute-request-classes"
                  multiple
                  value={selectedClassIds}
                  onChange={(e) =>
                    setSelectedClassIds(
                      Array.from(e.target.selectedOptions).map((option) => option.value),
                    )
                  }
                  disabled={isClassesLoading || classes.length === 0}
                  className="w-full min-h-28 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                >
                  {classes.map((classRecord) => (
                    <option key={classRecord.id} value={classRecord.id}>
                      {classRecord.course_name ||
                        classRecord.room ||
                        classRecord.schedule ||
                        classRecord.id}
                    </option>
                  ))}
                </select>
                {isClassesError ? (
                  <p className="mt-1 text-xs text-red-500">
                    {t("substitutes.classes_error", "Could not load classes")}
                  </p>
                ) : !isClassesLoading && classes.length === 0 ? (
                  <p className="mt-1 text-xs text-amber-600">
                    {t(
                      "substitutes.no_classes",
                      "No classes are available for substitute requests.",
                    )}
                  </p>
                ) : null}
              </div>
              <div>
                <label
                  htmlFor="substitute-request-date"
                  className="text-xs font-medium text-gray-500 mb-1 block"
                >
                  {t("substitutes.date", "Request Date")} *
                </label>
                <input
                  id="substitute-request-date"
                  type="date"
                  value={requestDate}
                  onChange={(e) => setRequestDate(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="substitute-request-reason"
                  className="text-xs font-medium text-gray-500 mb-1 block"
                >
                  {t("substitutes.reason", "Reason")} *
                </label>
                <textarea
                  id="substitute-request-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
              <div>
                <label
                  htmlFor="substitute-request-notes"
                  className="text-xs font-medium text-gray-500 mb-1 block"
                >
                  {t("substitutes.notes", "Notes")}
                </label>
                <textarea
                  id="substitute-request-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                disabled={createRequest.isPending}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={isCreateDisabled}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {createRequest.isPending
                  ? t("common.saving", "Saving...")
                  : t("common.save", "Save")}
              </button>
            </div>
          </div>
        </div>
      )}

      {assignTarget && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">
                {t("substitutes.assign_substitute", "Assign Substitute")}
              </h3>
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                disabled={assignSubstitute.isPending}
                className="text-gray-400 hover:text-gray-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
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
                {" - "}
                {new Date(`${assignTarget.request_date}T00:00:00`).toLocaleDateString()}
              </p>
              {isAvailableLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
                </div>
              ) : isAvailableError ? (
                <p className="text-center py-8 text-sm text-red-500">
                  {t("substitutes.available_error", "Could not load available substitutes")}
                </p>
              ) : availableSubs.length === 0 ? (
                <p className="text-center py-8 text-sm text-gray-400">
                  {t("substitutes.no_available", "No available substitutes for this date")}
                </p>
              ) : (
                <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
                  {availableSubs.map((sub: AvailableSubstitute) => (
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
                        <p className="font-medium text-gray-800 text-sm">{sub.name ?? sub.email}</p>
                        <p className="text-xs text-gray-500">
                          {sub.email}
                          {sub.role ? ` - ${sub.role}` : ""}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                disabled={assignSubstitute.isPending}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="button"
                onClick={handleAssign}
                disabled={isAssignDisabled}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {assignSubstitute.isPending
                  ? t("substitutes.assigning", "Assigning...")
                  : t("substitutes.confirm_assign", "Confirm Assignment")}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
