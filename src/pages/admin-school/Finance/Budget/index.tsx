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
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useBudgets,
  useDeleteBudget,
  useUpdateBudget,
} from "../../../../hooks/admin-school/useFinance";
import type { Budget as BudgetRecord } from "../../../../types";
import CreateBudgetRequestModal from "./CreateBudgetRequestModal";

export default function Budget() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("Overview");
  const [showModal, setShowModal] = useState(false);
  const { data: budgets, isLoading, isError } = useBudgets();
  const updateBudget = useUpdateBudget();
  const deleteBudget = useDeleteBudget();
  const [editTarget, setEditTarget] = useState<BudgetRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [editDept, setEditDept] = useState("");
  const [editAllocated, setEditAllocated] = useState("");
  const [editSpent, setEditSpent] = useState("");
  const [editYear, setEditYear] = useState("");
  const editRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);

  const openEdit = (b: BudgetRecord) => {
    setEditTarget(b);
    setEditDept(b.department);
    setEditAllocated(String(b.allocated));
    setEditSpent(String(b.spent));
    setEditYear(b.fiscal_year);
  };
  useEffect(() => {
    if (editTarget) setTimeout(() => firstInputRef.current?.focus(), 100);
  }, [editTarget]);

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    updateBudget.mutate(
      {
        id: editTarget.id,
        department: editDept,
        allocated: Number(editAllocated),
        spent: Number(editSpent),
        fiscal_year: editYear,
      },
      {
        onSuccess: () => {
          setEditTarget(null);
          toast.success("Budget updated");
        },
        onError: () => toast.error("Failed to update"),
      },
    );
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const calculateTotalBudget = () =>
    budgets?.reduce((sum: number, b: BudgetRecord) => sum + b.allocated, 0) ||
    0;
  const calculateTotalSpent = () =>
    budgets?.reduce((sum: number, b: BudgetRecord) => sum + b.spent, 0) || 0;
  const calculateRemaining = () =>
    calculateTotalBudget() - calculateTotalSpent();

  const stats = useMemo(() => {
    const totalBudget = calculateTotalBudget();
    const totalSpent = calculateTotalSpent();
    const remaining = totalBudget - totalSpent;
    const utilization =
      totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
    return { totalBudget, totalSpent, remaining, utilization };
  }, [budgets]);

  const renderContent = () => {
    switch (activeTab) {
      case "Planning":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <h2 className="text-xl font-bold text-gray-900 mb-6">
              {t("finance.budget_planning")}
            </h2>
            {isLoading ? (
              <div className="py-20 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
              </div>
            ) : !budgets?.length ? (
              <div className="py-12 text-center text-gray-400 italic border border-dashed rounded-2xl">
                {t("finance.no_records")}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto pb-4">
                {budgets.map((b: BudgetRecord, i: number) => {
                  const util =
                    b.allocated > 0 ? (b.spent / b.allocated) * 100 : 0;
                  return (
                    <div
                      key={i}
                      className="p-5 border border-gray-200 rounded-2xl bg-white"
                    >
                      <h3 className="font-bold text-gray-900 mb-2">
                        {b.department}
                      </h3>
                      <div className="flex items-center justify-between text-sm text-gray-500 mb-3">
                        <span>Allocated: {formatCurrency(b.allocated)}</span>
                        <span>
                          Remaining: {formatCurrency(b.allocated - b.spent)}
                        </span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${util > 80 ? "bg-rose-500" : "bg-indigo-500"}`}
                          style={{ width: `${Math.min(util, 100)}%` }}
                        />
                      </div>
                      <p className="text-xs text-gray-400 mt-2">
                        {util.toFixed(0)}% utilized
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      case "Approvals":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <h2 className="text-xl font-bold text-gray-900 mb-6">
              {t("subnav.approvals")}
            </h2>
            {isLoading ? (
              <div className="py-20 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
              </div>
            ) : (
              (() => {
                const overBudget = (budgets || []).filter(
                  (b: BudgetRecord) => b.spent > b.allocated,
                );
                return !overBudget.length ? (
                  <div className="py-12 text-center text-gray-400 italic border border-dashed rounded-2xl flex flex-col items-center gap-2">
                    <CheckCircle className="w-8 h-8 text-emerald-400" />
                    <span>
                      All departments within budget — no approvals needed.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3 overflow-y-auto pb-4">
                    {overBudget.map((b: BudgetRecord, i: number) => (
                      <div
                        key={i}
                        className="p-4 border border-rose-100 bg-rose-50 rounded-2xl flex items-center justify-between"
                      >
                        <div>
                          <h4 className="font-bold text-gray-900">
                            {b.department}
                          </h4>
                          <p className="text-sm text-rose-600">
                            Over budget by{" "}
                            {formatCurrency(b.spent - b.allocated)}
                          </p>
                        </div>
                        <span className="px-3 py-1 bg-rose-100 text-rose-700 text-xs font-bold rounded-full">
                          Needs Review
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })()
            )}
          </div>
        );
      case "Overview":
      default:
        const totalBudget = calculateTotalBudget();
        const totalSpent = calculateTotalSpent();
        const remaining = calculateRemaining();
        const spentPercent =
          totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
        const remainingPercent =
          totalBudget > 0 ? (remaining / totalBudget) * 100 : 0;

        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <ArrowUpRight className="w-5 h-5 text-indigo-500" />{" "}
                {t("finance.budget_overview")}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowModal(true)}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  New Budget
                </button>
              </div>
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
                      {t("finance.total_budget")}
                    </span>
                  </div>
                  <div className="text-2xl font-light tracking-tighter text-gray-900">
                    {formatCurrency(totalBudget)}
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
                      {t("finance.spent_to_date")}
                    </span>
                  </div>
                  <div className="text-2xl font-light tracking-tighter text-gray-900">
                    {formatCurrency(totalSpent)}
                  </div>
                  <div className="text-xs text-emerald-700 mt-0.5">
                    {spentPercent.toFixed(1)}% {t("finance.of_total")}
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
                      {t("finance.remaining")}
                    </span>
                  </div>
                  <div className="text-2xl font-light tracking-tighter text-gray-900">
                    {formatCurrency(remaining)}
                  </div>
                  <div className="text-xs text-blue-700 mt-0.5">
                    {remainingPercent.toFixed(1)}% {t("finance.available")}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                  <tr>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("finance.department")}
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("finance.allocated")}
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("finance.spent")}
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("finance.utilization")}
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-500" />
                      </td>
                    </tr>
                  ) : budgets?.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-10 text-center text-gray-400"
                      >
                        {t("finance.no_records")}
                      </td>
                    </tr>
                  ) : (
                    budgets?.map((item: BudgetRecord, i: number) => {
                      const util =
                        item.allocated > 0
                          ? (item.spent / item.allocated) * 100
                          : 0;
                      return (
                        <tr
                          key={i}
                          className="hover:bg-gray-50/50 transition-colors group"
                        >
                          <td className="py-4 px-6 font-medium text-gray-900 uppercase tracking-wide text-xs">
                            {item.department}
                          </td>
                          <td className="py-4 px-6 text-sm text-gray-500">
                            {formatCurrency(item.allocated)}
                          </td>
                          <td className="py-4 px-6 text-sm text-gray-500">
                            {formatCurrency(item.spent)}
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-3">
                              <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${util > 80 ? "bg-rose-500" : "bg-emerald-500"}`}
                                  style={{ width: `${Math.min(util, 100)}%` }}
                                ></div>
                              </div>
                              <span className="text-xs font-medium text-gray-500">
                                {util.toFixed(0)}%
                              </span>
                            </div>
                          </td>
                          <td className="py-4 px-6 text-end">
                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => openEdit(item)}
                                className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeleteTarget(item.id)}
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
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
    }
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4 relative"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-indigo-500 to-indigo-700 p-5 text-white shadow-lg shadow-indigo-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Total Budget
              </p>
              <p className="text-2xl font-semibold mt-1">
                {formatCurrency(stats.totalBudget)}
              </p>
            </div>
            <DollarSign className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-rose-500 to-red-600 p-5 text-white shadow-lg shadow-rose-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Spent
              </p>
              <p className="text-2xl font-semibold mt-1">
                {formatCurrency(stats.totalSpent)}
              </p>
            </div>
            <ArrowUpRight className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-emerald-500 to-emerald-700 p-5 text-white shadow-lg shadow-emerald-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Remaining
              </p>
              <p className="text-2xl font-semibold mt-1">
                {formatCurrency(stats.remaining)}
              </p>
            </div>
            <Activity className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-purple-500 to-indigo-600 p-5 text-white shadow-lg shadow-purple-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Utilization
              </p>
              <p className="text-2xl font-semibold mt-1">
                {stats.utilization}%
              </p>
            </div>
            <PieChart className="w-8 h-8 text-white/40" />
          </div>
        </div>
      </div>

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { key: "Overview", icon: PieChart, label: t("subnav.overview") },
          { key: "Planning", icon: TrendingUp, label: t("subnav.budget") },
          { key: "Approvals", icon: CheckCircle, label: t("subnav.approvals") },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        {renderContent()}
      </div>

      <CreateBudgetRequestModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
      />

      {editTarget && (
        <div
          ref={editRef}
          onClick={(e) => e.target === editRef.current && setEditTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Edit Budget</h2>
              <button
                onClick={() => setEditTarget(null)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Department *
                </label>
                <input
                  ref={firstInputRef}
                  type="text"
                  required
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Allocated
                  </label>
                  <input
                    type="number"
                    required
                    value={editAllocated}
                    onChange={(e) => setEditAllocated(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Spent
                  </label>
                  <input
                    type="number"
                    value={editSpent}
                    onChange={(e) => setEditSpent(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Fiscal Year
                </label>
                <input
                  type="text"
                  value={editYear}
                  onChange={(e) => setEditYear(e.target.value)}
                  placeholder="2024-2025"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateBudget.isPending}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50"
                >
                  {updateBudget.isPending ? "Saving..." : "Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Budget"
        message="Are you sure you want to delete this budget entry?"
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (deleteTarget)
            deleteBudget.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success("Budget deleted");
              },
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
