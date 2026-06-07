import {
  Activity,
  ArrowUpRight,
  CheckCircle,
  DollarSign,
  Edit2,
  Loader2,
  PieChart,
  Plus,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useBudgets,
  useDeleteBudget,
} from "../../../../hooks/admin-school/useFinance";
import type { AdminBudgetRecord } from "../../../../../shared/admin-budget";
import CreateBudgetRequestModal from "./CreateBudgetRequestModal";

type BudgetTab = "Overview" | "Planning" | "Approvals";

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function Budget() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<BudgetTab>("Overview");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminBudgetRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminBudgetRecord | null>(
    null,
  );
  const {
    data: budgets = [],
    isLoading,
    isError,
    refetch,
  } = useBudgets();
  const deleteBudget = useDeleteBudget();

  const stats = useMemo(() => {
    const totalBudget = budgets.reduce(
      (sum, budget) => sum + budget.allocated,
      0,
    );
    const totalSpent = budgets.reduce((sum, budget) => sum + budget.spent, 0);
    const remaining = totalBudget - totalSpent;
    const utilization =
      totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
    return { totalBudget, totalSpent, remaining, utilization };
  }, [budgets]);

  const summaryItems = [
    {
      key: "budget",
      label: t("finance.total_budget", "Total Budget"),
      value: formatCurrency(stats.totalBudget),
      icon: DollarSign,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "spent",
      label: t("finance.spent", "Spent"),
      value: formatCurrency(stats.totalSpent),
      icon: ArrowUpRight,
      iconClassName: "text-rose-600",
      iconContainerClassName: "bg-rose-50",
      surfaceClassName: "ring-rose-100",
    },
    {
      key: "remaining",
      label: t("finance.remaining", "Remaining"),
      value: formatCurrency(stats.remaining),
      icon: Activity,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "utilization",
      label: t("finance.utilization", "Utilization"),
      value: `${stats.utilization}%`,
      icon: PieChart,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ] as const;

  const openCreate = () => {
    setEditTarget(null);
    setShowModal(true);
  };

  const openEdit = (budget: AdminBudgetRecord) => {
    setEditTarget(budget);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditTarget(null);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteBudget.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(t("finance.budget_deleted", "Budget deleted"));
        setDeleteTarget(null);
      },
      onError: (error) => {
        toast.error(
          error instanceof Error
            ? error.message
            : t("finance.budget_delete_failed", "Failed to delete budget."),
        );
      },
    });
  };

  const renderLoading = () => (
    <div className="py-20 flex justify-center">
      <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
    </div>
  );

  const renderEmpty = () => (
    <div className="py-12 text-center text-gray-400 italic border border-dashed rounded-2xl">
      {t("finance.no_records", "No budget records found.")}
    </div>
  );

  const renderPlanning = () => (
    <div className="flex-1 flex flex-col min-h-0">
      <h2 className="text-xl font-bold text-gray-900 mb-6">
        {t("finance.budget_planning", "Budget Planning")}
      </h2>
      {isLoading ? (
        renderLoading()
      ) : budgets.length === 0 ? (
        renderEmpty()
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto pb-4">
          {budgets.map((budget) => {
            const utilization =
              budget.allocated > 0 ? (budget.spent / budget.allocated) * 100 : 0;
            return (
              <div
                key={budget.id}
                className="p-5 border border-gray-200 rounded-2xl bg-white"
              >
                <h3 className="font-bold text-gray-900 mb-2">
                  {budget.department}
                </h3>
                <div className="flex items-center justify-between text-sm text-gray-500 mb-3">
                  <span>
                    {t("finance.allocated", "Allocated")}:{" "}
                    {formatCurrency(budget.allocated)}
                  </span>
                  <span>
                    {t("finance.remaining", "Remaining")}:{" "}
                    {formatCurrency(budget.allocated - budget.spent)}
                  </span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      utilization > 80 ? "bg-rose-500" : "bg-indigo-500"
                    }`}
                    style={{ width: `${Math.min(utilization, 100)}%` }}
                  />
                </div>
                <p className="text-xs text-gray-400 mt-2">
                  {t("finance.utilized_percent", {
                    defaultValue: "{{percent}}% utilized",
                    percent: utilization.toFixed(0),
                  })}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderApprovals = () => {
    const overBudget = budgets.filter((budget) => budget.spent > budget.allocated);
    return (
      <div className="flex-1 flex flex-col min-h-0">
        <h2 className="text-xl font-bold text-gray-900 mb-6">
          {t("subnav.approvals", "Approvals")}
        </h2>
        {isLoading ? (
          renderLoading()
        ) : overBudget.length === 0 ? (
          <div className="py-12 text-center text-gray-400 italic border border-dashed rounded-2xl flex flex-col items-center gap-2">
            <CheckCircle className="w-8 h-8 text-emerald-400" />
            <span>
              {t(
                "finance.budget_overages_empty",
                "All departments are within budget.",
              )}
            </span>
          </div>
        ) : (
          <div className="space-y-3 overflow-y-auto pb-4">
            {overBudget.map((budget) => (
              <div
                key={budget.id}
                className="p-4 border border-rose-100 bg-rose-50 rounded-2xl flex items-center justify-between gap-4"
              >
                <div>
                  <h4 className="font-bold text-gray-900">
                    {budget.department}
                  </h4>
                  <p className="text-sm text-rose-600">
                    {t("finance.over_budget_by", {
                      defaultValue: "Over budget by {{amount}}",
                      amount: formatCurrency(budget.spent - budget.allocated),
                    })}
                  </p>
                </div>
                <span className="px-3 py-1 bg-rose-100 text-rose-700 text-xs font-bold rounded-full">
                  {t("finance.needs_review", "Needs Review")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderOverview = () => {
    const spentPercent =
      stats.totalBudget > 0 ? (stats.totalSpent / stats.totalBudget) * 100 : 0;
    const remainingPercent =
      stats.totalBudget > 0 ? (stats.remaining / stats.totalBudget) * 100 : 0;

    return (
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between mb-6 shrink-0">
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <ArrowUpRight className="w-5 h-5 text-indigo-500" />{" "}
            {t("finance.budget_overview", "Budget Overview")}
          </h2>
          <button
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            {t("finance.new_budget", "New Budget")}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 shrink-0">
          <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 relative overflow-hidden group">
            <div className="absolute -top-6 -inset-e-6 w-20 h-20 bg-indigo-50 rounded-full blur-3xl group-hover:bg-indigo-100 transition-colors duration-500" />
            <div className="relative">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 group-hover:scale-110 transition-transform duration-500">
                  <DollarSign className="w-4 h-4 text-indigo-600" />
                </div>
                <span className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold">
                  {t("finance.total_budget", "Total Budget")}
                </span>
              </div>
              <div className="text-2xl font-light tracking-tighter text-gray-900">
                {formatCurrency(stats.totalBudget)}
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 relative overflow-hidden group">
            <div className="absolute -top-6 -inset-e-6 w-20 h-20 bg-emerald-50 rounded-full blur-3xl group-hover:bg-emerald-100 transition-colors duration-500" />
            <div className="relative">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 group-hover:scale-110 transition-transform duration-500">
                  <Activity className="w-4 h-4 text-emerald-600" />
                </div>
                <span className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold">
                  {t("finance.spent_to_date", "Spent to Date")}
                </span>
              </div>
              <div className="text-2xl font-light tracking-tighter text-gray-900">
                {formatCurrency(stats.totalSpent)}
              </div>
              <div className="text-xs text-emerald-700 mt-0.5">
                {spentPercent.toFixed(1)}% {t("finance.of_total", "of total")}
              </div>
            </div>
          </div>
          <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 relative overflow-hidden group">
            <div className="absolute -top-6 -inset-e-6 w-20 h-20 bg-blue-50 rounded-full blur-3xl group-hover:bg-blue-100 transition-colors duration-500" />
            <div className="relative">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 group-hover:scale-110 transition-transform duration-500">
                  <PieChart className="w-4 h-4 text-blue-600" />
                </div>
                <span className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold">
                  {t("finance.remaining", "Remaining")}
                </span>
              </div>
              <div className="text-2xl font-light tracking-tighter text-gray-900">
                {formatCurrency(stats.remaining)}
              </div>
              <div className="text-xs text-blue-700 mt-0.5">
                {remainingPercent.toFixed(1)}%{" "}
                {t("finance.available", "available")}
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
          <table className="w-full text-start border-collapse">
            <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
              <tr>
                <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("finance.department", "Department")}
                </th>
                <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("finance.allocated", "Allocated")}
                </th>
                <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("finance.spent", "Spent")}
                </th>
                <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("finance.utilization", "Utilization")}
                </th>
                <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                  {t("common.actions", "Actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-500" />
                  </td>
                </tr>
              ) : budgets.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-400">
                    {t("finance.no_records", "No budget records found.")}
                  </td>
                </tr>
              ) : (
                budgets.map((budget) => {
                  const utilization =
                    budget.allocated > 0
                      ? (budget.spent / budget.allocated) * 100
                      : 0;
                  return (
                    <tr
                      key={budget.id}
                      className="hover:bg-gray-50/50 transition-colors group"
                    >
                      <td className="py-4 px-6 font-medium text-gray-900 uppercase tracking-wide text-xs">
                        <div>{budget.department}</div>
                        {budget.category ? (
                          <div className="text-[10px] text-gray-400 normal-case tracking-normal mt-1">
                            {budget.category}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-4 px-6 text-sm text-gray-500">
                        {formatCurrency(budget.allocated)}
                      </td>
                      <td className="py-4 px-6 text-sm text-gray-500">
                        {formatCurrency(budget.spent)}
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                utilization > 80
                                  ? "bg-rose-500"
                                  : "bg-emerald-500"
                              }`}
                              style={{ width: `${Math.min(utilization, 100)}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium text-gray-500">
                            {utilization.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-end">
                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => openEdit(budget)}
                            className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                            aria-label={t("finance.edit_budget", "Edit Budget")}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(budget)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                            aria-label={t(
                              "finance.delete_budget",
                              "Delete Budget",
                            )}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (activeTab) {
      case "Planning":
        return renderPlanning();
      case "Approvals":
        return renderApprovals();
      case "Overview":
      default:
        return renderOverview();
    }
  };

  if (isError) {
    return (
      <ErrorState
        message={t("finance.budget_load_failed", "Failed to load budgets.")}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  const tabs = [
    { key: "Overview" as const, icon: PieChart, label: t("subnav.overview") },
    { key: "Planning" as const, icon: TrendingUp, label: t("subnav.budget") },
    {
      key: "Approvals" as const,
      icon: CheckCircle,
      label: t("subnav.approvals"),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4 relative"
    >
      <SummaryChipStrip
        items={summaryItems.map((item) => ({ ...item }))}
        leading={
          <div className="flex items-center gap-1.5 flex-wrap bg-white/80 backdrop-blur-xl p-1.5 rounded-full border border-gray-200/80 shadow-xs">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
                  activeTab === tab.key
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/25"
                    : "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <tab.icon
                  className={`w-4 h-4 ${
                    activeTab === tab.key ? "text-indigo-100" : "text-slate-400"
                  }`}
                />
                {tab.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        {renderContent()}
      </div>

      <CreateBudgetRequestModal
        isOpen={showModal}
        onClose={closeModal}
        budget={editTarget}
      />

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("finance.delete_budget", "Delete Budget")}
        message={t(
          "finance.delete_budget_message",
          "Are you sure you want to delete this budget entry?",
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
        loading={deleteBudget.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
