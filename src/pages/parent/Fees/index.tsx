import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  DollarSign,
  FileText,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useParentFees } from "../../../hooks/parent/useParentFees";

// ── helpers ───────────────────────────────────────────────────────────────────

type FeeStatus = "paid" | "pending" | "overdue" | string;

interface StatusStyle {
  bg: string;
  text: string;
  badge: string;
}

function statusStyle(s: FeeStatus): StatusStyle {
  const map: Record<string, StatusStyle> = {
    paid: {
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      badge: "bg-emerald-100 text-emerald-700",
    },
    pending: {
      bg: "bg-amber-50",
      text: "text-amber-700",
      badge: "bg-amber-100 text-amber-700",
    },
    overdue: {
      bg: "bg-red-50",
      text: "text-red-600",
      badge: "bg-red-100 text-red-600",
    },
  };
  return (
    map[s] ?? {
      bg: "bg-gray-50",
      text: "text-gray-500",
      badge: "bg-gray-100 text-gray-500",
    }
  );
}

function daysOverdue(dueDate: string | null): number {
  if (!dueDate) return 0;
  const diff = Date.now() - new Date(dueDate).getTime();
  return Math.max(0, Math.ceil(diff / 86_400_000));
}

// ── Outstanding ───────────────────────────────────────────────────────────────

function Outstanding() {
  const { data: fees = [], isLoading } = useParentFees();
  const navigate = useNavigate();

  const pending = useMemo(
    () => fees.filter((f) => f.status !== "paid"),
    [fees],
  );

  const totalOwed = useMemo(
    () => pending.reduce((s, f) => s + Number(f.amount || 0), 0),
    [pending],
  );

  const overdue = useMemo(
    () =>
      pending.filter(
        (f) =>
          f.status === "overdue" ||
          (f.due_date && new Date(f.due_date) < new Date()),
      ),
    [pending],
  );

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 bg-gray-100 rounded-2xl animate-pulse"
            />
          ))}
        </div>
        <div className="h-64 bg-gray-100 rounded-2xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="bg-linear-to-br from-rose-600 to-red-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <CreditCard className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">Outstanding Fees</h1>
              <p className="text-rose-200 text-xs">
                {pending.length} unpaid invoice{pending.length !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
        </div>

        {/* Top KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              label: "Total Owed",
              value: `$${totalOwed.toFixed(2)}`,
              bg:
                totalOwed > 0
                  ? "bg-linear-to-br from-red-50 to-white"
                  : "bg-linear-to-br from-emerald-50 to-white",
              iconBg: totalOwed > 0 ? "bg-red-400" : "bg-emerald-500",
              text: totalOwed > 0 ? "text-red-600" : "text-emerald-700",
              icon: <DollarSign className="w-5 h-5" />,
            },
            {
              label: "Pending Invoices",
              value: String(pending.length),
              bg: "bg-linear-to-br from-amber-50 to-white",
              iconBg: "bg-amber-400",
              text: "text-amber-700",
              icon: <FileText className="w-5 h-5" />,
            },
            {
              label: "Overdue",
              value: String(overdue.length),
              bg:
                overdue.length > 0
                  ? "bg-linear-to-br from-red-50 to-white"
                  : "bg-linear-to-br from-emerald-50 to-white",
              iconBg: overdue.length > 0 ? "bg-red-400" : "bg-emerald-500",
              text: overdue.length > 0 ? "text-red-600" : "text-emerald-700",
              icon: <AlertCircle className="w-5 h-5" />,
            },
          ].map((k) => (
            <div
              key={k.label}
              className={`${k.bg} rounded-2xl border border-gray-100 p-4 flex items-center gap-3`}
            >
              <div
                className={`w-10 h-10 ${k.iconBg} rounded-xl flex items-center justify-center text-white shrink-0`}
              >
                {k.icon}
              </div>
              <div>
                <p className={`text-xl font-black ${k.text}`}>{k.value}</p>
                <p className="text-xs text-gray-400">{k.label}</p>
              </div>
            </div>
          ))}
        </div>

        {pending.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-emerald-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-400" />
            </div>
            <p className="text-emerald-700 font-bold text-lg">All fees paid!</p>
            <p className="text-emerald-500 text-sm">No outstanding balance</p>
            <button
              onClick={() => navigate("/p/fees/history")}
              className="mt-4 text-xs text-emerald-600 font-semibold hover:underline cursor-pointer"
            >
              View payment history →
            </button>
          </div>
        ) : (
          <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-50 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-700">
                Unpaid Invoices
              </h2>
              <button
                onClick={() => navigate("/p/fees/history")}
                className="text-xs text-emerald-600 font-semibold hover:underline cursor-pointer"
              >
                View history →
              </button>
            </div>

            <div className="divide-y divide-gray-50">
              {pending.map((fee) => {
                const sty = statusStyle(fee.status);
                const overdueDays = daysOverdue(fee.due_date ?? null);
                const isReallyOverdue =
                  overdueDays > 0 && fee.status !== "paid";

                return (
                  <div
                    key={fee.id}
                    className={`px-5 py-3.5 flex items-start gap-3 ${isReallyOverdue ? "bg-red-50/30" : ""}`}
                  >
                    <div
                      className={`w-9 h-9 ${sty.bg} rounded-xl flex items-center justify-center shrink-0 mt-0.5`}
                    >
                      <FileText className={`w-4 h-4 ${sty.text}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-gray-900">
                            {fee.type}
                          </p>
                          <p className="text-xs text-gray-400">
                            {fee.invoice_number}
                          </p>
                          {fee.student_name && (
                            <p className="text-xs text-gray-400">
                              {fee.student_name}
                            </p>
                          )}
                        </div>
                        <div className="text-end shrink-0">
                          <p className="text-base font-black text-gray-900">
                            ${Number(fee.amount || 0).toFixed(2)}
                          </p>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${sty.badge}`}
                          >
                            {fee.status}
                          </span>
                        </div>
                      </div>
                      {fee.due_date && (
                        <p
                          className={`text-xs mt-1 ${isReallyOverdue ? "text-red-500 font-semibold" : "text-gray-400"}`}
                        >
                          {isReallyOverdue
                            ? `${overdueDays} day${overdueDays !== 1 ? "s" : ""} overdue`
                            : `Due: ${new Date(fee.due_date).toLocaleDateString()}`}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── History ───────────────────────────────────────────────────────────────────

function FeeHistory() {
  const { data: fees = [], isLoading } = useParentFees();

  const sorted = useMemo(
    () =>
      [...fees].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      ),
    [fees],
  );

  const totalPaid = useMemo(
    () =>
      fees
        .filter((f) => f.status === "paid")
        .reduce((s, f) => s + Number(f.amount || 0), 0),
    [fees],
  );

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500 flex items-center justify-center shadow-sm">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Payment History
              </h1>
              <p className="text-xs text-gray-400">{fees.length} records</p>
            </div>
          </div>
          {totalPaid > 0 && (
            <div className="bg-emerald-50 rounded-xl px-4 py-2 text-center">
              <p className="text-xs text-gray-400">Total paid</p>
              <p className="text-base font-black text-emerald-600">
                ${totalPaid.toFixed(2)}
              </p>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-16 bg-gray-100 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : fees.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-gray-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center">
              <FileText className="w-7 h-7 text-gray-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No fee records yet
            </p>
            <p className="text-xs text-gray-400">
              Payment history will appear here
            </p>
          </div>
        ) : (
          <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-50 bg-linear-to-r from-gray-50 to-white">
                  <th className="text-start px-5 py-3 text-xs font-semibold text-gray-400">
                    Invoice
                  </th>
                  <th className="text-start px-3 py-3 text-xs font-semibold text-gray-400">
                    Type
                  </th>
                  <th className="text-start px-3 py-3 text-xs font-semibold text-gray-400">
                    Student
                  </th>
                  <th className="text-center px-3 py-3 text-xs font-semibold text-gray-400">
                    Status
                  </th>
                  <th className="text-end px-3 py-3 text-xs font-semibold text-gray-400">
                    Due
                  </th>
                  <th className="text-end px-5 py-3 text-xs font-semibold text-gray-400">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {sorted.map((fee) => {
                  const sty = statusStyle(fee.status);
                  return (
                    <tr key={fee.id} className="hover:bg-gray-50/50">
                      <td className="px-5 py-3 text-xs text-gray-400 font-mono">
                        {fee.invoice_number}
                      </td>
                      <td className="px-3 py-3 font-medium text-gray-800">
                        {fee.type}
                      </td>
                      <td className="px-3 py-3 text-gray-500">
                        {fee.student_name ?? "—"}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${sty.badge}`}
                        >
                          {fee.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-end text-xs text-gray-400">
                        {fee.due_date
                          ? new Date(fee.due_date).toLocaleDateString()
                          : "—"}
                      </td>
                      <td className="px-5 py-3 text-end font-black text-gray-900">
                        ${Number(fee.amount || 0).toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ── router ────────────────────────────────────────────────────────────────────

const componentMap: Record<string, ComponentType> = {
  outstanding: Outstanding,
  history: FeeHistory,
};

export default function ParentFees() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/fees/outstanding", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      <ActiveComponent />
    </motion.div>
  );
}
