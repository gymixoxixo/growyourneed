import { ArrowRight, Loader2, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminAcademicYearRolloverActions,
  type AdminAcademicYearRolloverAction,
  type AdminAcademicYearRolloverStatus,
} from "../../../../shared/admin-academic-years";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  useAcademicYears,
  useRolloverAcademicYear,
  useRolloverLogs,
  type RolloverLog,
} from "../../../hooks/admin-school/useAcademicYears";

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

function isRolloverAction(
  value: string,
): value is AdminAcademicYearRolloverAction {
  return adminAcademicYearRolloverActions.some((action) => action === value);
}

export default function Rollover() {
  const { t } = useTranslation();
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
  const rollover = useRolloverAcademicYear();
  const [fromYear, setFromYear] = useState("");
  const [toYear, setToYear] = useState("");
  const [action, setAction] =
    useState<AdminAcademicYearRolloverAction>("promote");
  const [showConfirm, setShowConfirm] = useState(false);

  const handleRollover = () => {
    if (!fromYear || !toYear) {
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
      toast.error(
        err instanceof Error
          ? err.message
          : t("academic_years.rollover_failed"),
      );
    }
  };

  const actionLabel = (value: AdminAcademicYearRolloverAction) =>
    t(`academic_years.rollover_action.${value}`, value);
  const statusLabel = (value: AdminAcademicYearRolloverStatus) =>
    t(`academic_years.rollover_status.${value}`, value);

  if (loadingYears)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2
          className="w-8 h-8 text-indigo-500 animate-spin"
          aria-label={t("common.loading", "Loading")}
        />
      </div>
    );
  if (isError) return <ErrorState onRetry={() => void refetchYears()} />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <div className="bg-white border border-gray-100 rounded-2xl p-6 mb-6 shrink-0 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2 mb-4">
          <RotateCcw className="w-5 h-5 text-indigo-500" />{" "}
          {t("academic_years.rollover_title")}
        </h2>
        <p className="text-sm text-gray-500 mb-6">
          {t("academic_years.rollover_description")}
        </p>
        <div className="flex items-end gap-4">
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-600 mb-1">
              {t("academic_years.from_year")}
            </label>
            <select
              value={fromYear}
              onChange={(e) => setFromYear(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm cursor-pointer"
            >
              <option value="">
                {t("academic_years.select_current_year")}
              </option>
              {(years ?? [])
                .filter((y) => y.status === "active")
                .map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
            </select>
          </div>
          <ArrowRight className="w-5 h-5 text-gray-400 mb-3" />
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-600 mb-1">
              {t("academic_years.to_year")}
            </label>
            <select
              value={toYear}
              onChange={(e) => setToYear(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm cursor-pointer"
            >
              <option value="">{t("academic_years.select_next_year")}</option>
              {(years ?? [])
                .filter((y) => y.status === "planning")
                .map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="w-44">
            <label className="block text-xs font-medium text-gray-600 mb-1">
              {t("common.action", "Action")}
            </label>
            <select
              value={action}
              onChange={(event) => {
                if (isRolloverAction(event.target.value)) {
                  setAction(event.target.value);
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
          <button
            type="button"
            onClick={handleRollover}
            disabled={rollover.isPending || !fromYear || !toYear}
            className="px-6 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50 flex items-center gap-2 whitespace-nowrap"
          >
            {rollover.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RotateCcw className="w-4 h-4" />
            )}
            {t("academic_years.execute_rollover")}
          </button>
        </div>
      </div>

      <h3 className="text-lg font-bold text-gray-900 mb-4 shrink-0">
        {t("academic_years.rollover_history")}
      </h3>
      <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        {loadingLogs ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
          </div>
        ) : logsError ? (
          <ErrorState onRetry={() => void refetchLogs()} />
        ) : (
          <table className="w-full text-start">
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
            <tbody className="divide-y divide-gray-100">
              {(logs ?? []).map((l: RolloverLog) => (
                <tr key={l.id} className="hover:bg-gray-50/50">
                  <td className="py-3 px-6 text-sm text-gray-900">
                    {l.from_year_name ?? l.from_year_id}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-900">
                    {l.to_year_name ?? l.to_year_id}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600 capitalize">
                    {actionLabel(l.action)}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600">
                    {l.affected_students}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600">
                    {l.affected_sections}
                  </td>
                  <td className="py-3 px-6">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium border ${statusBadge(l.status)}`}
                    >
                      {statusLabel(l.status)}
                    </span>
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-500">
                    {new Date(l.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
              {(logs ?? []).length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    <div className="flex flex-col items-center gap-2">
                      <div className="p-3 bg-gray-50 rounded-2xl">
                        <RotateCcw className="w-8 h-8 text-gray-300" />
                      </div>
                      <p className="text-sm">
                        {t("academic_years.no_rollover_history")}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
      <ConfirmModal
        isOpen={showConfirm}
        title={t("academic_years.confirm_rollover_title")}
        message={t("academic_years.confirm_rollover_message")}
        onConfirm={confirmRollover}
        onCancel={() => setShowConfirm(false)}
      />
    </motion.div>
  );
}
