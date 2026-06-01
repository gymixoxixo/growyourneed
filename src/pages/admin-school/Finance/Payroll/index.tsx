import {
  CheckCircle,
  DollarSign,
  Download,
  Edit2,
  FileText,
  Heart,
  Loader2,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useDeletePayroll,
  usePayroll,
  useUpdatePayroll,
} from "../../../../hooks/admin-school/useHR";
import { exportToCSV } from "../../../../lib/export-csv";
import type { Payroll as PayrollRecord } from "../../../../types";
import AddEmployeeModal from "./AddEmployeeModal";

export default function Payroll() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("Employees");
  const [showModal, setShowModal] = useState(false);
  const { data: payrolls, isLoading, isError } = usePayroll();
  const updatePayroll = useUpdatePayroll();
  const deletePayroll = useDeletePayroll();
  const [editTarget, setEditTarget] = useState<PayrollRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [editPeriod, setEditPeriod] = useState("");
  const [editDeductions, setEditDeductions] = useState("");
  const editRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);

  // Bento grid stats
  const stats = useMemo(() => {
    const all = payrolls ?? [];
    const totalGross = all.reduce((s, p) => s + (p.amount || 0), 0);
    const totalDeductions = all.reduce((s, p) => s + (p.deductions || 0), 0);
    const netPayroll = totalGross - totalDeductions;
    const paidCount = all.filter((p) => p.status === "paid").length;
    return {
      count: all.length,
      totalGross,
      totalDeductions,
      netPayroll,
      paidCount,
    };
  }, [payrolls]);
  const summaryItems = [
    {
      key: "gross",
      label: "Total Payroll",
      value: `$${stats.totalGross.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
      meta: `${stats.count} employees`,
      icon: DollarSign,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "net",
      label: "Net Pay",
      value: `$${stats.netPayroll.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
      meta: `${stats.paidCount} processed`,
      icon: CheckCircle,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "deductions",
      label: "Deductions",
      value: `$${stats.totalDeductions.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
      meta: "Taxes & benefits",
      icon: FileText,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "completion",
      label: "Completion Rate",
      value: `${stats.count ? Math.round((stats.paidCount / stats.count) * 100) : 0}%`,
      meta: "Payroll cycle",
      icon: Users,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ] as const;

  const openEdit = (p: PayrollRecord) => {
    setEditTarget(p);
    setEditAmount(String(p.amount));
    setEditStatus(p.status);
    setEditPeriod(p.pay_period);
    setEditDeductions(String(p.deductions ?? 0));
  };

  useEffect(() => {
    if (editTarget) setTimeout(() => firstInputRef.current?.focus(), 100);
  }, [editTarget]);

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    updatePayroll.mutate(
      {
        id: editTarget.id,
        amount: Number(editAmount),
        status: editStatus as PayrollRecord["status"],
        pay_period: editPeriod,
        deductions: Number(editDeductions) || 0,
      },
      {
        onSuccess: () => {
          setEditTarget(null);
          toast.success("Payroll updated");
        },
        onError: () => toast.error("Failed to update"),
      },
    );
  };

  const renderContent = () => {
    switch (activeTab) {
      case "Taxes":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <h2 className="text-xl font-bold text-gray-900 mb-6">
              {t("finance.taxes_v2")}
            </h2>
            {(() => {
              const totalGross = (payrolls || []).reduce(
                (sum: number, p: PayrollRecord) => sum + (p.amount || 0),
                0,
              );
              const estimatedTax = totalGross * 0.22;
              const socialSecurity = totalGross * 0.062;
              const medicare = totalGross * 0.0145;
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
                  <div className="p-5 bg-white border border-gray-200 rounded-2xl">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                      Total Gross
                    </p>
                    <p className="text-2xl font-bold text-gray-900">
                      ${totalGross.toLocaleString()}
                    </p>
                  </div>
                  <div className="p-5 bg-white border border-gray-200 rounded-2xl">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                      Federal Tax (22%)
                    </p>
                    <p className="text-2xl font-bold text-red-600">
                      $
                      {estimatedTax.toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}
                    </p>
                  </div>
                  <div className="p-5 bg-white border border-gray-200 rounded-2xl">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                      Social Security (6.2%)
                    </p>
                    <p className="text-2xl font-bold text-amber-600">
                      $
                      {socialSecurity.toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}
                    </p>
                  </div>
                  <div className="p-5 bg-white border border-gray-200 rounded-2xl">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                      Medicare (1.45%)
                    </p>
                    <p className="text-2xl font-bold text-blue-600">
                      $
                      {medicare.toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}
                    </p>
                  </div>
                </div>
              );
            })()}
            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              {!payrolls?.length ? (
                <div className="py-20 text-center text-gray-400 italic">
                  {t("finance.no_records")}
                </div>
              ) : (
                <table className="w-full text-start border-collapse">
                  <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                    <tr>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        Employee
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        Period
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        Gross
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                        Est. Tax
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {payrolls.map((p: PayrollRecord) => (
                      <tr
                        key={p.id}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        <td className="py-4 px-6 font-medium text-gray-900">
                          {p.user_id.slice(0, 8)}
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-500">
                          {p.pay_period}
                        </td>
                        <td className="py-4 px-6 text-sm font-bold text-gray-900">
                          ${p.amount.toLocaleString()}
                        </td>
                        <td className="py-4 px-6 text-end text-sm font-medium text-red-600">
                          $
                          {(p.amount * 0.22).toLocaleString(undefined, {
                            maximumFractionDigits: 2,
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        );
      case "Benefits":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-500" /> Employee Benefits
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="p-5 bg-white border border-gray-200 rounded-2xl">
                <Heart className="w-6 h-6 text-red-500 mb-2" />
                <h3 className="font-bold text-gray-900">Health Insurance</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Medical, dental, and vision coverage for all full-time staff.
                </p>
                <p className="mt-3 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg inline-block">
                  Active
                </p>
              </div>
              <div className="p-5 bg-white border border-gray-200 rounded-2xl">
                <DollarSign className="w-6 h-6 text-indigo-500 mb-2" />
                <h3 className="font-bold text-gray-900">Retirement Plan</h3>
                <p className="text-sm text-gray-500 mt-1">
                  403(b) retirement plan with 5% employer match.
                </p>
                <p className="mt-3 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg inline-block">
                  Active
                </p>
              </div>
              <div className="p-5 bg-white border border-gray-200 rounded-2xl">
                <FileText className="w-6 h-6 text-amber-500 mb-2" />
                <h3 className="font-bold text-gray-900">Paid Time Off</h3>
                <p className="text-sm text-gray-500 mt-1">
                  15 vacation days, 10 sick days, and 12 holidays per year.
                </p>
                <p className="mt-3 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg inline-block">
                  Active
                </p>
              </div>
            </div>
            <div className="p-5 bg-gray-50 border border-gray-200 rounded-2xl">
              <h3 className="font-bold text-gray-900 mb-2">
                Enrollment Summary
              </h3>
              <p className="text-sm text-gray-500">
                {payrolls?.length || 0} employees currently enrolled in payroll.
                Benefits are automatically applied to all active staff members.
              </p>
            </div>
          </div>
        );
      case "Employees":
      default:
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                {t("finance.payroll_records")}
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    exportToCSV(payrolls || [], "payroll.csv", [
                      { key: "user_id", label: "Employee ID" },
                      { key: "pay_period", label: "Period" },
                      { key: "amount", label: "Amount" },
                      { key: "status", label: "Status" },
                    ]);
                    toast.success("Payroll exported");
                  }}
                  className="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  {t("subnav.export")}
                </button>
                <button
                  onClick={() => setShowModal(true)}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
                >
                  <DollarSign className="w-4 h-4" />
                  {t("finance.run_payroll")}
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              {isLoading ? (
                <div className="flex justify-center py-20">
                  <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
                </div>
              ) : payrolls?.length === 0 ? (
                <div className="py-20 text-center text-gray-400 italic">
                  {t("finance.no_records")}
                </div>
              ) : (
                <table className="w-full text-start border-collapse">
                  <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                    <tr>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        {t("finance.user_id")}
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        {t("finance.period")}
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        {t("finance.amount")}
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        {t("finance.status")}
                      </th>
                      <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {payrolls?.map((pay: PayrollRecord) => (
                      <tr
                        key={pay.id}
                        className="hover:bg-gray-50/50 transition-colors group"
                      >
                        <td className="py-4 px-6 font-medium text-gray-900">
                          {pay.user_id.slice(0, 8)}
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-500">
                          {pay.pay_period}
                        </td>
                        <td className="py-4 px-6 text-sm font-bold text-gray-900">
                          ${pay.amount.toLocaleString()}
                        </td>
                        <td className="py-4 px-6">
                          <span className="px-2 py-1 bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase rounded-md border border-emerald-100">
                            {pay.status}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-end">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => openEdit(pay)}
                              className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(pay.id)}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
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
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip
        items={summaryItems.map((item) => ({ ...item }))}
        leading={
          <div className="flex items-center gap-1.5 flex-wrap bg-white/80 backdrop-blur-xl p-1.5 rounded-full border border-gray-200/80 shadow-xs">
            {[
              { key: "Employees", icon: Users, label: t("nav.hr") },
              { key: "Taxes", icon: FileText, label: "Taxes" },
              { key: "Benefits", icon: Heart, label: "Benefits" },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
                  activeTab === tab.key
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/25"
                    : "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <tab.icon className={`w-4 h-4 ${activeTab === tab.key ? "text-indigo-100" : "text-slate-400"}`} />
                {tab.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        {renderContent()}
      </div>

      <AddEmployeeModal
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
              <h2 className="text-lg font-bold text-gray-900">
                Edit Payroll Record
              </h2>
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
                  Amount *
                </label>
                <input
                  ref={firstInputRef}
                  type="number"
                  required
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Period
                  </label>
                  <input
                    type="text"
                    value={editPeriod}
                    onChange={(e) => setEditPeriod(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="paid">Paid</option>
                    <option value="pending">Pending</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Deductions
                </label>
                <input
                  type="number"
                  value={editDeductions}
                  onChange={(e) => setEditDeductions(e.target.value)}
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
                  disabled={updatePayroll.isPending}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all disabled:opacity-50"
                >
                  {updatePayroll.isPending ? "Saving..." : "Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Payroll Record"
        message="Are you sure you want to delete this payroll record?"
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (deleteTarget)
            deletePayroll.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success("Record deleted");
              },
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
