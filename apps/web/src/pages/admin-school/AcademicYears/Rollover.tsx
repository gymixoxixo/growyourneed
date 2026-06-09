import { ArrowRight, Loader2, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminAcademicYearRolloverAction,
  type AdminAcademicYearRolloverStatus,
  adminAcademicYearRolloverActions,
} from "../../../../shared/admin-academic-years";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  type AcademicYear,
  type RolloverLog,
  useAcademicYears,
  useRolloverAcademicYear,
  useRolloverLogs,
} from "../../../hooks/admin-school/useAcademicYears";

const fromYearSelectId = "rollover-from-year";
const toYearSelectId = "rollover-to-year";
const actionSelectId = "rollover-action";

const statusBadge = (status: AdminAcademicYearRolloverStatus) => {
  const map: Record<AdminAcademicYearRolloverStatus, string> = {
    pending: "bg-gray-100 text-gray-500 border-gray-200",
    "in-progress": "bg-yellow-50 text-yellow-700 border-yellow-200",
    completed: "bg-emerald-50 text-emerald-700 border-emerald-100",
    failed: "bg-red-50 text-red-600 border-red-200",
    "rolled-back": "bg-orange-50 text-orange-600 border-orange-200",
  };
  return map[status] || map.pending;
};

function isRolloverAction(value: string): value is AdminAcademicYearRolloverAction {
  return adminAcademicYearRolloverActions.some((action) => action === value);
}

function RolloverLoading() {
  const { t } = useTranslation();

  return (
    <div className="flex-1 flex items-center justify-center">
      <Loader2
        className="w-8 h-8 text-indigo-500 animate-spin"
        aria-label={t("common.loading", "Loading")}
      />
    </div>
  );
}

interface AcademicYearSelectProps {
  id: string;
  label: string;
  onChange: (value: string) => void;
  placeholder: string;
  value: string;
  years: AcademicYear[];
}

function AcademicYearSelect({
  id,
  label,
  onChange,
  placeholder,
  value,
  years,
}: AcademicYearSelectProps) {
  return (
    <div className="flex-1">
      <label htmlFor={id} className="block text-xs font-medium text-gray-600 mb-1">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        <option value="">{placeholder}</option>
        {years.map((year) => (
          <option key={year.id} value={year.id}>
            {year.name}
          </option>
        ))}
      </select>
    </div>
  );
}

interface RolloverActionSelectProps {
  action: AdminAcademicYearRolloverAction;
  onChange: (value: AdminAcademicYearRolloverAction) => void;
}

function RolloverActionSelect({ action, onChange }: RolloverActionSelectProps) {
  const { t } = useTranslation();
  const actionLabel = (value: AdminAcademicYearRolloverAction) =>
    t(`academic_years.rollover_action.${value}`, value);

  return (
    <div className="w-44">
      <label htmlFor={actionSelectId} className="block text-xs font-medium text-gray-600 mb-1">
        {t("common.action", "Action")}
      </label>
      <select
        id={actionSelectId}
        value={action}
        onChange={(event) => {
          if (isRolloverAction(event.target.value)) {
            onChange(event.target.value);
          }
        }}
        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        {adminAcademicYearRolloverActions.map((value) => (
          <option key={value} value={value}>
            {actionLabel(value)}
          </option>
        ))}
      </select>
    </div>
  );
}

interface RolloverExecuteButtonProps {
  disabled: boolean;
  isPending: boolean;
  onClick: () => void;
}

function RolloverExecuteButton({ disabled, isPending, onClick }: RolloverExecuteButtonProps) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="px-6 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50 flex items-center gap-2 whitespace-nowrap"
    >
      {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
      {t("academic_years.execute_rollover")}
    </button>
  );
}

interface RolloverSetupCardProps {
  action: AdminAcademicYearRolloverAction;
  fromYear: string;
  isPending: boolean;
  onActionChange: (value: AdminAcademicYearRolloverAction) => void;
  onFromYearChange: (value: string) => void;
  onSubmit: () => void;
  onToYearChange: (value: string) => void;
  toYear: string;
  years: AcademicYear[];
}

function RolloverSetupCard({
  action,
  fromYear,
  isPending,
  onActionChange,
  onFromYearChange,
  onSubmit,
  onToYearChange,
  toYear,
  years,
}: RolloverSetupCardProps) {
  const { t } = useTranslation();
  const activeYears = years.filter((year) => year.status === "active");
  const planningYears = years.filter((year) => year.status === "planning");

  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-6 mb-6 shrink-0 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
      <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2 mb-4">
        <RotateCcw className="w-5 h-5 text-indigo-500" /> {t("academic_years.rollover_title")}
      </h2>
      <p className="text-sm text-gray-500 mb-6">{t("academic_years.rollover_description")}</p>
      <div className="flex items-end gap-4">
        <AcademicYearSelect
          id={fromYearSelectId}
          label={t("academic_years.from_year")}
          onChange={onFromYearChange}
          placeholder={t("academic_years.select_current_year")}
          value={fromYear}
          years={activeYears}
        />
        <ArrowRight className="w-5 h-5 text-gray-400 mb-3" />
        <AcademicYearSelect
          id={toYearSelectId}
          label={t("academic_years.to_year")}
          onChange={onToYearChange}
          placeholder={t("academic_years.select_next_year")}
          value={toYear}
          years={planningYears}
        />
        <RolloverActionSelect action={action} onChange={onActionChange} />
        <RolloverExecuteButton
          disabled={isPending || !fromYear || !toYear}
          isPending={isPending}
          onClick={onSubmit}
        />
      </div>
    </div>
  );
}

function RolloverHistoryHeader() {
  const { t } = useTranslation();

  return (
    <thead className="bg-gray-50/50 sticky top-0">
      <tr>
        <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
          {t("academic_years.from")}
        </th>
        <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
          {t("academic_years.to")}
        </th>
        <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
          {t("common.action")}
        </th>
        <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
          {t("academic_years.students")}
        </th>
        <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
          {t("academic_years.sections")}
        </th>
        <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
          {t("credentials.status")}
        </th>
        <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
          {t("common.date")}
        </th>
      </tr>
    </thead>
  );
}

function RolloverEmptyHistory() {
  const { t } = useTranslation();

  return (
    <tr>
      <td colSpan={7} className="py-12 text-center text-gray-400">
        <div className="flex flex-col items-center gap-2">
          <div className="p-3 bg-gray-50 rounded-2xl">
            <RotateCcw className="w-8 h-8 text-gray-300" />
          </div>
          <p className="text-sm">{t("academic_years.no_rollover_history")}</p>
        </div>
      </td>
    </tr>
  );
}

interface RolloverHistoryRowProps {
  log: RolloverLog;
}

function RolloverHistoryRow({ log }: RolloverHistoryRowProps) {
  const { t } = useTranslation();
  const actionLabel = (value: AdminAcademicYearRolloverAction) =>
    t(`academic_years.rollover_action.${value}`, value);
  const statusLabel = (value: AdminAcademicYearRolloverStatus) =>
    t(`academic_years.rollover_status.${value}`, value);

  return (
    <tr className="hover:bg-gray-50/50">
      <td className="py-3 px-6 text-sm text-gray-900">{log.from_year_name ?? log.from_year_id}</td>
      <td className="py-3 px-6 text-sm text-gray-900">{log.to_year_name ?? log.to_year_id}</td>
      <td className="py-3 px-6 text-sm text-gray-600 capitalize">{actionLabel(log.action)}</td>
      <td className="py-3 px-6 text-sm text-gray-600">{log.affected_students}</td>
      <td className="py-3 px-6 text-sm text-gray-600">{log.affected_sections}</td>
      <td className="py-3 px-6">
        <span
          className={`px-2 py-0.5 rounded-full text-xs font-medium border ${statusBadge(log.status)}`}
        >
          {statusLabel(log.status)}
        </span>
      </td>
      <td className="py-3 px-6 text-sm text-gray-500">
        {new Date(log.created_at).toLocaleDateString()}
      </td>
    </tr>
  );
}

interface RolloverHistoryRowsProps {
  logs: RolloverLog[];
}

function RolloverHistoryRows({ logs }: RolloverHistoryRowsProps) {
  if (logs.length === 0) {
    return <RolloverEmptyHistory />;
  }

  return logs.map((log) => <RolloverHistoryRow key={log.id} log={log} />);
}

function RolloverHistoryTable({ logs }: RolloverHistoryRowsProps) {
  return (
    <table className="w-full text-start">
      <RolloverHistoryHeader />
      <tbody className="divide-y divide-gray-100">
        <RolloverHistoryRows logs={logs} />
      </tbody>
    </table>
  );
}

interface RolloverHistorySectionProps {
  isError: boolean;
  isLoading: boolean;
  logs: RolloverLog[];
  onRetry: () => void;
}

function RolloverHistorySection({
  isError,
  isLoading,
  logs,
  onRetry,
}: RolloverHistorySectionProps) {
  const { t } = useTranslation();

  return (
    <>
      <h3 className="text-lg font-bold text-gray-900 mb-4 shrink-0">
        {t("academic_years.rollover_history")}
      </h3>
      <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
          </div>
        ) : isError ? (
          <ErrorState onRetry={onRetry} />
        ) : (
          <RolloverHistoryTable logs={logs} />
        )}
      </div>
    </>
  );
}

function useRolloverPageData() {
  const {
    data: years,
    isLoading: loadingYears,
    isError,
    refetch: refetchYears,
  } = useAcademicYears();
  const {
    data: logs,
    isLoading: loadingLogs,
    isError: logsError,
    refetch: refetchLogs,
  } = useRolloverLogs();

  const retryYears = () => {
    refetchYears();
  };
  const retryLogs = () => {
    refetchLogs();
  };

  return {
    isError,
    loadingLogs,
    loadingYears,
    logs: logs ?? [],
    logsError,
    retryLogs,
    retryYears,
    years: years ?? [],
  };
}

function useRolloverFormState() {
  const { t } = useTranslation();
  const rollover = useRolloverAcademicYear();
  const [fromYear, setFromYear] = useState("");
  const [toYear, setToYear] = useState("");
  const [action, setAction] = useState<AdminAcademicYearRolloverAction>("promote");
  const [showConfirm, setShowConfirm] = useState(false);

  const handleRollover = () => {
    if (!(fromYear && toYear)) {
      toast.error(t("academic_years.select_both_years"));
      return;
    }
    if (fromYear === toYear) {
      toast.error(t("academic_years.years_must_differ"));
      return;
    }
    setShowConfirm(true);
  };

  const confirmRollover = async () => {
    setShowConfirm(false);
    try {
      await rollover.mutateAsync({ fromYearId: fromYear, toYearId: toYear, action });
      toast.success(t("academic_years.rollover_completed"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("academic_years.rollover_failed"));
    }
  };

  return {
    action,
    confirmRollover,
    fromYear,
    handleRollover,
    isPending: rollover.isPending,
    setAction,
    setFromYear,
    setShowConfirm,
    setToYear,
    showConfirm,
    toYear,
  };
}

export default function Rollover() {
  const { t } = useTranslation();
  const pageData = useRolloverPageData();
  const form = useRolloverFormState();

  if (pageData.loadingYears) return <RolloverLoading />;
  if (pageData.isError) return <ErrorState onRetry={pageData.retryYears} />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <RolloverSetupCard
        action={form.action}
        fromYear={form.fromYear}
        isPending={form.isPending}
        onActionChange={form.setAction}
        onFromYearChange={form.setFromYear}
        onSubmit={form.handleRollover}
        onToYearChange={form.setToYear}
        toYear={form.toYear}
        years={pageData.years}
      />
      <RolloverHistorySection
        isError={pageData.logsError}
        isLoading={pageData.loadingLogs}
        logs={pageData.logs}
        onRetry={pageData.retryLogs}
      />
      <ConfirmModal
        isOpen={form.showConfirm}
        title={t("academic_years.confirm_rollover_title")}
        message={t("academic_years.confirm_rollover_message")}
        onConfirm={form.confirmRollover}
        onCancel={() => form.setShowConfirm(false)}
      />
    </motion.div>
  );
}
