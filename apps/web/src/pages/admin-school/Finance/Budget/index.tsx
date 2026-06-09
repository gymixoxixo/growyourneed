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
import type { AdminBudgetRecord } from "../../../../../shared/admin-budget";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useBudgets, useDeleteBudget } from "../../../../hooks/admin-school/useFinance";
import CreateBudgetRequestModal from "./CreateBudgetRequestModal";

type BudgetTab = "Overview" | "Planning" | "Approvals";
type Translation = ReturnType<typeof useTranslation>["t"];
type IconComponent = typeof PieChart;

type BudgetStats = {
  totalBudget: number;
  totalSpent: number;
  remaining: number;
  utilization: number;
};

type BudgetTabDefinition = {
  key: BudgetTab;
  icon: IconComponent;
  label: string;
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function getBudgetStats(budgets: AdminBudgetRecord[]): BudgetStats {
  const totalBudget = budgets.reduce((sum, budget) => sum + budget.allocated, 0);
  const totalSpent = budgets.reduce((sum, budget) => sum + budget.spent, 0);
  const remaining = totalBudget - totalSpent;
  const utilization = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
  return { totalBudget, totalSpent, remaining, utilization };
}

export default function Budget() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<BudgetTab>("Overview");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminBudgetRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminBudgetRecord | null>(null);
  const { data: budgets = [], isLoading, isError, refetch } = useBudgets();
  const deleteBudget = useDeleteBudget();
  const stats = useMemo(() => getBudgetStats(budgets), [budgets]);
  const summaryItems = useMemo(() => buildBudgetSummaryItems(t, stats), [t, stats]);
  const tabs = useMemo(() => buildBudgetTabs(t), [t]);

  const openCreate = () => {
    setEditTarget(null);
    setShowModal(true);
  };
  const closeModal = () => {
    setShowModal(false);
    setEditTarget(null);
  };
  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteBudget.mutate(deleteTarget.id, createDeleteCallbacks(t, setDeleteTarget));
  };

  if (isError) {
    return <BudgetErrorState t={t} onRetry={() => refetch()} />;
  }

  return (
    <BudgetLayout
      activeTab={activeTab}
      budgets={budgets}
      deleteTarget={deleteTarget}
      isDeleting={deleteBudget.isPending}
      isLoading={isLoading}
      stats={stats}
      summaryItems={summaryItems}
      tabs={tabs}
      t={t}
      onCancelDelete={() => setDeleteTarget(null)}
      onConfirmDelete={confirmDelete}
      onCreate={openCreate}
      onEdit={(budget) => {
        setEditTarget(budget);
        setShowModal(true);
      }}
      onRequestDelete={setDeleteTarget}
      onSelectTab={setActiveTab}
    >
      <CreateBudgetRequestModal isOpen={showModal} onClose={closeModal} budget={editTarget} />
    </BudgetLayout>
  );
}

function createDeleteCallbacks(
  t: Translation,
  setDeleteTarget: (budget: AdminBudgetRecord | null) => void,
) {
  return {
    onSuccess: () => {
      toast.success(t("finance.budget_deleted", "Budget deleted"));
      setDeleteTarget(null);
    },
    onError: (error: Error) => {
      toast.error(error.message || t("finance.budget_delete_failed", "Failed to delete budget."));
    },
  };
}

function buildBudgetSummaryItems(t: Translation, stats: BudgetStats) {
  return [
    getSummaryItem("budget", t("finance.total_budget", "Total Budget"), stats.totalBudget),
    getSummaryItem("spent", t("finance.spent", "Spent"), stats.totalSpent),
    getSummaryItem("remaining", t("finance.remaining", "Remaining"), stats.remaining),
    {
      key: "utilization",
      label: t("finance.utilization", "Utilization"),
      value: `${stats.utilization}%`,
      icon: PieChart,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ];
}

function getSummaryItem(key: "budget" | "spent" | "remaining", label: string, amount: number) {
  const config = {
    budget: ["text-indigo-600", "bg-indigo-50", "ring-indigo-100", DollarSign],
    spent: ["text-rose-600", "bg-rose-50", "ring-rose-100", ArrowUpRight],
    remaining: ["text-emerald-600", "bg-emerald-50", "ring-emerald-100", Activity],
  } as const;
  const [iconClassName, iconContainerClassName, surfaceClassName, icon] = config[key];
  return {
    key,
    label,
    value: formatCurrency(amount),
    icon,
    iconClassName,
    iconContainerClassName,
    surfaceClassName,
  };
}

function buildBudgetTabs(t: Translation): BudgetTabDefinition[] {
  return [
    { key: "Overview", icon: PieChart, label: t("subnav.overview") },
    { key: "Planning", icon: TrendingUp, label: t("subnav.budget") },
    { key: "Approvals", icon: CheckCircle, label: t("subnav.approvals") },
  ];
}

type BudgetLayoutProps = {
  activeTab: BudgetTab;
  budgets: AdminBudgetRecord[];
  children: React.ReactNode;
  deleteTarget: AdminBudgetRecord | null;
  isDeleting: boolean;
  isLoading: boolean;
  stats: BudgetStats;
  summaryItems: ReturnType<typeof buildBudgetSummaryItems>;
  tabs: BudgetTabDefinition[];
  t: Translation;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onCreate: () => void;
  onEdit: (budget: AdminBudgetRecord) => void;
  onRequestDelete: (budget: AdminBudgetRecord) => void;
  onSelectTab: (tab: BudgetTab) => void;
};

function BudgetLayout(props: BudgetLayoutProps) {
  const { activeTab, children, deleteTarget, isDeleting, summaryItems, tabs, t } = props;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4 relative"
    >
      <SummaryChipStrip
        items={summaryItems.map((item) => ({ ...item }))}
        leading={<BudgetTabs activeTab={activeTab} tabs={tabs} onSelectTab={props.onSelectTab} />}
      />
      <BudgetPanel {...props} />
      {children}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("finance.delete_budget", "Delete Budget")}
        message={t(
          "finance.delete_budget_message",
          "Are you sure you want to delete this budget entry?",
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
        loading={isDeleting}
        onConfirm={props.onConfirmDelete}
        onCancel={props.onCancelDelete}
      />
    </motion.div>
  );
}

function BudgetTabs({
  activeTab,
  tabs,
  onSelectTab,
}: Pick<BudgetLayoutProps, "activeTab" | "tabs" | "onSelectTab">) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap bg-white/80 backdrop-blur-xl p-1.5 rounded-full border border-gray-200/80 shadow-xs">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.key;
        return (
          <button
            type="button"
            key={tab.key}
            onClick={() => onSelectTab(tab.key)}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
              isActive
                ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/25"
                : "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Icon className={`w-4 h-4 ${isActive ? "text-indigo-100" : "text-slate-400"}`} />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

function BudgetPanel(props: BudgetLayoutProps) {
  return (
    <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
      <BudgetContent {...props} />
    </div>
  );
}

function BudgetContent(props: BudgetLayoutProps) {
  switch (props.activeTab) {
    case "Planning":
      return <BudgetPlanning budgets={props.budgets} isLoading={props.isLoading} t={props.t} />;
    case "Approvals":
      return <BudgetApprovals budgets={props.budgets} isLoading={props.isLoading} t={props.t} />;
    default:
      return <BudgetOverview {...props} />;
  }
}

function BudgetErrorState({ t, onRetry }: { t: Translation; onRetry: () => void }) {
  return (
    <ErrorState
      message={t("finance.budget_load_failed", "Failed to load budgets.")}
      onRetry={onRetry}
    />
  );
}

function BudgetLoading() {
  return (
    <div className="py-20 flex justify-center">
      <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
    </div>
  );
}

function BudgetEmpty({ t }: { t: Translation }) {
  return (
    <div className="py-12 text-center text-gray-400 italic border border-dashed rounded-2xl">
      {t("finance.no_records", "No budget records found.")}
    </div>
  );
}

function BudgetPlanning({
  budgets,
  isLoading,
  t,
}: {
  budgets: AdminBudgetRecord[];
  isLoading: boolean;
  t: Translation;
}) {
  if (isLoading) return <BudgetLoading />;
  if (budgets.length === 0) return <BudgetEmpty t={t} />;
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <h2 className="text-xl font-bold text-gray-900 mb-6">
        {t("finance.budget_planning", "Budget Planning")}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto pb-4">
        {budgets.map((budget) => (
          <BudgetPlanningCard key={budget.id} budget={budget} t={t} />
        ))}
      </div>
    </div>
  );
}

function BudgetPlanningCard({ budget, t }: { budget: AdminBudgetRecord; t: Translation }) {
  const utilization = getBudgetUtilization(budget);
  return (
    <div className="p-5 border border-gray-200 rounded-2xl bg-white">
      <h3 className="font-bold text-gray-900 mb-2">{budget.department}</h3>
      <div className="flex items-center justify-between text-sm text-gray-500 mb-3">
        <span>
          {t("finance.allocated", "Allocated")}: {formatCurrency(budget.allocated)}
        </span>
        <span>
          {t("finance.remaining", "Remaining")}: {formatCurrency(budget.allocated - budget.spent)}
        </span>
      </div>
      <BudgetUtilizationBar
        utilization={utilization}
        variant={utilization > 80 ? "danger" : "primary"}
      />
      <p className="text-xs text-gray-400 mt-2">
        {t("finance.utilized_percent", {
          defaultValue: "{{percent}}% utilized",
          percent: utilization.toFixed(0),
        })}
      </p>
    </div>
  );
}

function BudgetApprovals({
  budgets,
  isLoading,
  t,
}: {
  budgets: AdminBudgetRecord[];
  isLoading: boolean;
  t: Translation;
}) {
  const overBudget = budgets.filter((budget) => budget.spent > budget.allocated);
  if (isLoading) return <BudgetLoading />;
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <h2 className="text-xl font-bold text-gray-900 mb-6">{t("subnav.approvals", "Approvals")}</h2>
      {overBudget.length === 0 ? (
        <BudgetApprovalsEmpty t={t} />
      ) : (
        <BudgetApprovalsList budgets={overBudget} t={t} />
      )}
    </div>
  );
}

function BudgetApprovalsEmpty({ t }: { t: Translation }) {
  return (
    <div className="py-12 text-center text-gray-400 italic border border-dashed rounded-2xl flex flex-col items-center gap-2">
      <CheckCircle className="w-8 h-8 text-emerald-400" />
      <span>{t("finance.budget_overages_empty", "All departments are within budget.")}</span>
    </div>
  );
}

function BudgetApprovalsList({ budgets, t }: { budgets: AdminBudgetRecord[]; t: Translation }) {
  return (
    <div className="space-y-3 overflow-y-auto pb-4">
      {budgets.map((budget) => (
        <BudgetApprovalCard key={budget.id} budget={budget} t={t} />
      ))}
    </div>
  );
}

function BudgetApprovalCard({ budget, t }: { budget: AdminBudgetRecord; t: Translation }) {
  return (
    <div className="p-4 border border-rose-100 bg-rose-50 rounded-2xl flex items-center justify-between gap-4">
      <div>
        <h4 className="font-bold text-gray-900">{budget.department}</h4>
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
  );
}

function BudgetOverview(props: BudgetLayoutProps) {
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <BudgetOverviewHeader t={props.t} onCreate={props.onCreate} />
      <BudgetMetricCards stats={props.stats} t={props.t} />
      <BudgetTable
        budgets={props.budgets}
        isLoading={props.isLoading}
        t={props.t}
        onEdit={props.onEdit}
        onRequestDelete={props.onRequestDelete}
      />
    </div>
  );
}

function BudgetOverviewHeader({ t, onCreate }: { t: Translation; onCreate: () => void }) {
  return (
    <div className="flex items-center justify-between mb-6 shrink-0">
      <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
        <ArrowUpRight className="w-5 h-5 text-indigo-500" />{" "}
        {t("finance.budget_overview", "Budget Overview")}
      </h2>
      <button
        type="button"
        onClick={onCreate}
        className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2"
      >
        <Plus className="w-4 h-4" />
        {t("finance.new_budget", "New Budget")}
      </button>
    </div>
  );
}

function BudgetMetricCards({ stats, t }: { stats: BudgetStats; t: Translation }) {
  const spentPercent = getPercent(stats.totalSpent, stats.totalBudget);
  const remainingPercent = getPercent(stats.remaining, stats.totalBudget);
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 shrink-0">
      <BudgetMetricCard
        icon={DollarSign}
        label={t("finance.total_budget", "Total Budget")}
        value={formatCurrency(stats.totalBudget)}
        iconClassName="text-indigo-600"
      />
      <BudgetMetricCard
        icon={Activity}
        label={t("finance.spent_to_date", "Spent to Date")}
        value={formatCurrency(stats.totalSpent)}
        detail={`${spentPercent.toFixed(1)}% ${t("finance.of_total", "of total")}`}
        iconClassName="text-emerald-600"
      />
      <BudgetMetricCard
        icon={PieChart}
        label={t("finance.remaining", "Remaining")}
        value={formatCurrency(stats.remaining)}
        detail={`${remainingPercent.toFixed(1)}% ${t("finance.available", "available")}`}
        iconClassName="text-blue-600"
      />
    </div>
  );
}

function BudgetMetricCard(props: {
  icon: IconComponent;
  label: string;
  value: string;
  detail?: string;
  iconClassName: string;
}) {
  const Icon = props.icon;
  return (
    <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5">
      <div className="flex items-center gap-3 mb-2">
        <div className="p-2 bg-gray-50 rounded-xl border border-gray-100">
          <Icon className={`w-4 h-4 ${props.iconClassName}`} />
        </div>
        <span className="text-[8px] uppercase text-gray-400 font-bold">{props.label}</span>
      </div>
      <div className="text-2xl font-light text-gray-900">{props.value}</div>
      {props.detail ? <div className="text-xs text-gray-600 mt-0.5">{props.detail}</div> : null}
    </div>
  );
}

function BudgetTable(props: {
  budgets: AdminBudgetRecord[];
  isLoading: boolean;
  t: Translation;
  onEdit: (budget: AdminBudgetRecord) => void;
  onRequestDelete: (budget: AdminBudgetRecord) => void;
}) {
  return (
    <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
      <table className="w-full text-start border-collapse">
        <BudgetTableHead t={props.t} />
        <BudgetTableBody {...props} />
      </table>
    </div>
  );
}

function BudgetTableHead({ t }: { t: Translation }) {
  const columns = [
    t("finance.department", "Department"),
    t("finance.allocated", "Allocated"),
    t("finance.spent", "Spent"),
    t("finance.utilization", "Utilization"),
  ];
  return (
    <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
      <tr>
        {columns.map((column) => (
          <th
            key={column}
            className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100"
          >
            {column}
          </th>
        ))}
        <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100 text-end">
          {t("common.actions", "Actions")}
        </th>
      </tr>
    </thead>
  );
}

function BudgetTableBody(props: {
  budgets: AdminBudgetRecord[];
  isLoading: boolean;
  t: Translation;
  onEdit: (budget: AdminBudgetRecord) => void;
  onRequestDelete: (budget: AdminBudgetRecord) => void;
}) {
  if (props.isLoading)
    return (
      <BudgetTableStatusRow>
        <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-500" />
      </BudgetTableStatusRow>
    );
  if (props.budgets.length === 0)
    return (
      <BudgetTableStatusRow>
        {props.t("finance.no_records", "No budget records found.")}
      </BudgetTableStatusRow>
    );
  return (
    <tbody className="divide-y divide-gray-100">
      {props.budgets.map((budget) => (
        <BudgetTableRow
          key={budget.id}
          budget={budget}
          t={props.t}
          onEdit={props.onEdit}
          onRequestDelete={props.onRequestDelete}
        />
      ))}
    </tbody>
  );
}

function BudgetTableStatusRow({ children }: { children: React.ReactNode }) {
  return (
    <tbody>
      <tr>
        <td colSpan={5} className="py-10 text-center text-gray-400">
          {children}
        </td>
      </tr>
    </tbody>
  );
}

function BudgetTableRow(props: {
  budget: AdminBudgetRecord;
  t: Translation;
  onEdit: (budget: AdminBudgetRecord) => void;
  onRequestDelete: (budget: AdminBudgetRecord) => void;
}) {
  const utilization = getBudgetUtilization(props.budget);
  return (
    <tr className="hover:bg-gray-50/50 transition-colors group">
      <td className="py-4 px-6 font-medium text-gray-900 uppercase text-xs">
        <div>{props.budget.department}</div>
        {props.budget.category ? (
          <div className="text-[10px] text-gray-400 normal-case mt-1">{props.budget.category}</div>
        ) : null}
      </td>
      <td className="py-4 px-6 text-sm text-gray-500">{formatCurrency(props.budget.allocated)}</td>
      <td className="py-4 px-6 text-sm text-gray-500">{formatCurrency(props.budget.spent)}</td>
      <td className="py-4 px-6">
        <BudgetUtilizationBar
          utilization={utilization}
          label={`${utilization.toFixed(0)}%`}
          variant={utilization > 80 ? "danger" : "success"}
        />
      </td>
      <td className="py-4 px-6 text-end">
        <BudgetRowActions {...props} />
      </td>
    </tr>
  );
}

function BudgetRowActions({
  budget,
  t,
  onEdit,
  onRequestDelete,
}: {
  budget: AdminBudgetRecord;
  t: Translation;
  onEdit: (budget: AdminBudgetRecord) => void;
  onRequestDelete: (budget: AdminBudgetRecord) => void;
}) {
  return (
    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
      <button
        type="button"
        onClick={() => onEdit(budget)}
        className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
        aria-label={t("finance.edit_budget", "Edit Budget")}
      >
        <Edit2 className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onRequestDelete(budget)}
        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
        aria-label={t("finance.delete_budget", "Delete Budget")}
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}

function BudgetUtilizationBar({
  utilization,
  label,
  variant,
}: {
  utilization: number;
  label?: string;
  variant: "danger" | "primary" | "success";
}) {
  const colors = { danger: "bg-rose-500", primary: "bg-indigo-500", success: "bg-emerald-500" };
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${colors[variant]}`}
          style={{ width: `${Math.min(utilization, 100)}%` }}
        />
      </div>
      {label ? <span className="text-xs font-medium text-gray-500">{label}</span> : null}
    </div>
  );
}

function getBudgetUtilization(budget: AdminBudgetRecord) {
  return budget.allocated > 0 ? (budget.spent / budget.allocated) * 100 : 0;
}

function getPercent(amount: number, total: number) {
  return total > 0 ? (amount / total) * 100 : 0;
}
