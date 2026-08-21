import { isAxiosError } from "axios";
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminAtRiskFlag,
  type AdminAtRiskLevel,
  type AdminAtRiskStatus,
  adminAtRiskLevels,
  adminAtRiskStatuses,
} from "../../../../../shared/admin-student-support";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useAtRiskFlags,
  useAtRiskStats,
  useCreateAtRiskFlag,
  useUpdateAtRiskFlagStatus,
} from "../../../../hooks/admin-school/useAdminAtRisk";
import { useStudentOptions } from "../../../../hooks/admin-school/useStudents";

const LEVEL_STYLE: Record<AdminAtRiskLevel, string> = {
  critical: "bg-red-100 text-red-700",
  high: "bg-orange-100 text-orange-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-yellow-100 text-yellow-700",
};

const STATUS_STYLE: Record<AdminAtRiskStatus, string> = {
  open: "bg-red-50 text-red-600",
  dismissed: "bg-amber-50 text-amber-600",
  resolved: "bg-green-50 text-green-700",
};

function formatLabel(value: string) {
  return value.replace("_", " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatDate(value: string, fallback: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleDateString();
}

function getErrorMessage(error: unknown, fallback: string) {
  if (!isAxiosError<{ message?: string }>(error)) {
    return fallback;
  }
  return error.response?.data?.message ?? fallback;
}

function parseFactorsLabel(value: string) {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return value || "-";
    }
    const factors = parsed.filter(
      (item): item is string => typeof item === "string" && item.trim().length > 0,
    );
    return factors.length > 0 ? factors.join(", ") : "-";
  } catch {
    return value || "-";
  }
}

function StatusActions({
  flag,
  disabled,
  onUpdate,
}: {
  flag: AdminAtRiskFlag;
  disabled: boolean;
  onUpdate: (id: string, status: AdminAtRiskStatus) => void;
}) {
  const { t } = useTranslation();
  if (flag.status === "resolved") return null;
  return (
    <div className="flex gap-1">
      {flag.status === "open" && (
        <button
          type="button"
          onClick={() => onUpdate(flag.id, "dismissed")}
          disabled={disabled}
          className="rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-700 hover:bg-amber-100 disabled:opacity-60"
        >
          {t("at_risk.dismiss_action", "Dismiss")}
        </button>
      )}
      <button
        type="button"
        onClick={() => onUpdate(flag.id, "resolved")}
        disabled={disabled}
        className="rounded-lg bg-green-50 px-2 py-1 text-xs text-green-700 hover:bg-green-100 disabled:opacity-60"
      >
        {t("at_risk.resolve_action", "Resolve")}
      </button>
    </div>
  );
}

export default function AtRisk() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<AdminAtRiskStatus | "">("");
  const filters = statusFilter ? { status: statusFilter } : undefined;
  const { data: flags = [], isError, isFetching, isLoading, refetch } = useAtRiskFlags(filters);
  const {
    data: stats,
    isError: statsError,
    isFetching: statsFetching,
    isLoading: statsLoading,
    refetch: refetchStats,
  } = useAtRiskStats();
  const {
    data: students = [],
    isError: studentsError,
    isFetching: studentsFetching,
    isLoading: studentsLoading,
    refetch: refetchStudents,
  } = useStudentOptions();
  const createFlag = useCreateAtRiskFlag();
  const updateStatus = useUpdateAtRiskFlagStatus();

  const [showModal, setShowModal] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [riskLevel, setRiskLevel] = useState<AdminAtRiskLevel>("medium");
  const [factors, setFactors] = useState("");
  const [notes, setNotes] = useState("");

  const closeModal = () => {
    setShowModal(false);
    setStudentId("");
    setRiskLevel("medium");
    setFactors("");
    setNotes("");
  };

  const handleCreate = async () => {
    const factorList = factors
      .trim()
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (!studentId || factorList.length === 0) {
      toast.error(t("at_risk.fill_required", "Fill in all required fields"));
      return;
    }

    try {
      await createFlag.mutateAsync({
        student_id: studentId,
        risk_level: riskLevel,
        factors: factorList,
        notes: notes.trim() || undefined,
      });
      toast.success(t("at_risk.flag_created", "Flag created"));
      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error, t("at_risk.create_error", "Could not create flag")));
    }
  };

  const handleStatusUpdate = async (id: string, status: AdminAtRiskStatus) => {
    try {
      await updateStatus.mutateAsync({ id, status });
      toast.success(t("at_risk.status_updated", "Status updated"));
    } catch (error) {
      toast.error(getErrorMessage(error, t("at_risk.update_error", "Could not update status")));
    }
  };

  const retryStats = () => {
    refetchStats().catch((error: unknown) => {
      toast.error(
        getErrorMessage(error, t("at_risk.retry_summary_error", "Could not reload summary")),
      );
    });
  };

  const retryFlags = () => {
    refetch().catch((error: unknown) => {
      toast.error(
        getErrorMessage(error, t("at_risk.load_error_title", "At-risk flags unavailable")),
      );
    });
  };

  const retryStudents = () => {
    refetchStudents().catch((error: unknown) => {
      toast.error(
        getErrorMessage(error, t("at_risk.students_load_error", "Students could not be loaded.")),
      );
    });
  };

  const createStudentUnavailable = studentsLoading || studentsError || students.length === 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col gap-4 p-4 md:p-6"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-indigo-600" />
            <h2 className="font-semibold text-gray-800">
              {t("at_risk.title", "At-Risk Students")}
            </h2>
          </div>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as AdminAtRiskStatus | "")}
            className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm focus:outline-none"
          >
            <option value="">{t("at_risk.all_statuses", "All Statuses")}</option>
            {adminAtRiskStatuses.map((item) => (
              <option key={item} value={item}>
                {formatLabel(item)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            {t("at_risk.new_flag", "New Flag")}
          </button>
        </div>
        {stats ? (
          <SummaryChipStrip
            items={[
              {
                key: "total",
                label: t("at_risk.total", "Total Flags"),
                value: stats.total,
                icon: Flag,
                surfaceClassName: "border-indigo-100/80",
                iconContainerClassName:
                  "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
                iconClassName: "text-indigo-600",
              },
              {
                key: "open",
                label: t("at_risk.open", "Open"),
                value: stats.open,
                icon: ShieldAlert,
                surfaceClassName: "border-red-100/80",
                iconContainerClassName:
                  "from-red-100 via-white to-red-50 shadow-[0_10px_24px_-18px_rgba(239,68,68,0.5)]",
                iconClassName: "text-red-600",
              },
              {
                key: "dismissed",
                label: t("at_risk.dismissed", "Dismissed"),
                value: stats.dismissed,
                icon: ShieldOff,
                surfaceClassName: "border-amber-100/80",
                iconContainerClassName:
                  "from-amber-100 via-white to-amber-50 shadow-[0_10px_24px_-18px_rgba(245,158,11,0.55)]",
                iconClassName: "text-amber-600",
              },
              {
                key: "resolved",
                label: t("at_risk.resolved", "Resolved"),
                value: stats.resolved,
                icon: ShieldCheck,
                surfaceClassName: "border-emerald-100/80",
                iconContainerClassName:
                  "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
                iconClassName: "text-emerald-600",
              },
            ]}
          />
        ) : statsLoading ? (
          <div className="rounded-xl border border-gray-100 bg-white px-4 py-2 text-sm text-gray-500">
            {t("at_risk.loading_summary", "Loading summary...")}
          </div>
        ) : statsError ? (
          <button
            type="button"
            onClick={retryStats}
            disabled={statsFetching}
            className="inline-flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${statsFetching ? "animate-spin" : ""}`} />
            {t("at_risk.retry_summary", "Retry summary")}
          </button>
        ) : null}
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
            {t("at_risk.load_error_title", "At-risk flags unavailable")}
          </h3>
          <p className="mt-2 text-sm text-gray-500">
            {t(
              "at_risk.load_error_description",
              "The at-risk flag list could not be loaded right now.",
            )}
          </p>
          <button
            type="button"
            onClick={retryFlags}
            disabled={isFetching}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            {t("common.retry", "Retry")}
          </button>
        </div>
      ) : flags.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-20 text-gray-400">
          <CheckCircle2 className="h-10 w-10 text-gray-200" />
          <p className="text-sm">{t("at_risk.no_flags", "No at-risk flags found")}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50">
              <tr>
                {[
                  t("at_risk.student", "Student"),
                  t("at_risk.risk_level", "Risk Level"),
                  t("at_risk.factors", "Risk Factors"),
                  t("at_risk.status", "Status"),
                  t("at_risk.date", "Date"),
                  t("at_risk.actions", "Actions"),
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
              {flags.map((flag) => (
                <tr key={flag.id} className="transition-colors hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800">
                      {flag.student_name || flag.student_id}
                    </p>
                    <p className="text-xs text-gray-400">
                      {flag.grade ? `${flag.grade} - ${flag.student_number}` : flag.student_number}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${LEVEL_STYLE[flag.risk_level]}`}
                    >
                      {formatLabel(flag.risk_level)}
                    </span>
                  </td>
                  <td className="max-w-xs px-4 py-3">
                    <p className="truncate text-gray-700">{parseFactorsLabel(flag.factors_json)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[flag.status]}`}
                    >
                      {formatLabel(flag.status)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                    {formatDate(flag.triggered_at, "-")}
                  </td>
                  <td className="px-4 py-3">
                    <StatusActions
                      flag={flag}
                      disabled={updateStatus.isPending}
                      onUpdate={handleStatusUpdate}
                    />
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
                {t("at_risk.flag_student", "Flag At-Risk Student")}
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
              <div>
                <label
                  htmlFor="at-risk-student"
                  className="mb-1 block text-xs font-medium text-gray-500"
                >
                  {t("at_risk.student", "Student")} *
                </label>
                <select
                  id="at-risk-student"
                  value={studentId}
                  onChange={(event) => setStudentId(event.target.value)}
                  disabled={studentsLoading}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:opacity-60"
                >
                  <option value="">
                    {studentsLoading
                      ? t("common.loading", "Loading...")
                      : t("at_risk.select_student", "Select student")}
                  </option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.grade ? `${student.name} - ${student.grade}` : student.name}
                    </option>
                  ))}
                </select>
                {!(studentsLoading || studentsError) && students.length === 0 && (
                  <p className="mt-2 text-xs font-medium text-amber-600">
                    {t("at_risk.no_students", "No students are available.")}
                  </p>
                )}
                {studentsError && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    <span>{t("at_risk.students_load_error", "Students could not be loaded.")}</span>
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
              <div>
                <label
                  htmlFor="at-risk-level"
                  className="mb-1 block text-xs font-medium text-gray-500"
                >
                  {t("at_risk.risk_level", "Risk Level")} *
                </label>
                <select
                  id="at-risk-level"
                  value={riskLevel}
                  onChange={(event) => setRiskLevel(event.target.value as AdminAtRiskLevel)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  {adminAtRiskLevels.map((level) => (
                    <option key={level} value={level}>
                      {formatLabel(level)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="at-risk-factors"
                  className="mb-1 block text-xs font-medium text-gray-500"
                >
                  {t("at_risk.factors", "Risk Factors")} *
                </label>
                <textarea
                  id="at-risk-factors"
                  value={factors}
                  onChange={(event) => setFactors(event.target.value)}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder={t(
                    "at_risk.factors_placeholder",
                    "Describe risk factors separated by commas",
                  )}
                />
              </div>
              <div>
                <label
                  htmlFor="at-risk-notes"
                  className="mb-1 block text-xs font-medium text-gray-500"
                >
                  {t("at_risk.notes", "Notes")}
                </label>
                <textarea
                  id="at-risk-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={2}
                  className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder={t("at_risk.notes_placeholder", "Additional notes")}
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
                onClick={handleCreate}
                disabled={createFlag.isPending || createStudentUnavailable}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {createFlag.isPending
                  ? t("common.saving", "Saving...")
                  : t("at_risk.create_flag", "Create Flag")}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
