import { AlertCircle, Loader2, X } from "lucide-react";
import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminPayrollStatuses,
  type AdminPayrollRecord,
  type AdminPayrollStatus,
} from "../../../../../shared/admin-payroll";
import { useStaffDirectory } from "../../../../hooks/admin-school/useStaff";
import {
  useCreatePayroll,
  useUpdatePayroll,
} from "../../../../hooks/admin-school/useHR";

interface AddEmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  record?: AdminPayrollRecord | null;
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function isPayrollStatus(value: string): value is AdminPayrollStatus {
  return adminPayrollStatuses.some((status) => status === value);
}

export default function AddEmployeeModal({
  isOpen,
  onClose,
  record,
}: AddEmployeeModalProps) {
  const { t } = useTranslation();
  const { data: users, isLoading: usersLoading, isError: usersError } =
    useStaffDirectory();
  const createPayroll = useCreatePayroll();
  const updatePayroll = useUpdatePayroll();
  const firstInputRef = useRef<HTMLSelectElement>(null);

  const [userId, setUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<AdminPayrollStatus>("pending");
  const [payPeriod, setPayPeriod] = useState("");
  const [payDate, setPayDate] = useState("");
  const [deductions, setDeductions] = useState("0");
  const [error, setError] = useState<string | null>(null);

  const saving = createPayroll.isPending || updatePayroll.isPending;
  const payrollUsers = users ?? [];

  useEffect(() => {
    if (!isOpen) return;

    if (record) {
      setUserId(record.user_id);
      setAmount(String(record.amount));
      setStatus(record.status);
      setPayPeriod(record.pay_period);
      setPayDate(record.pay_date?.slice(0, 10) ?? "");
      setDeductions(String(record.deductions ?? 0));
    } else {
      setUserId("");
      setAmount("");
      setStatus("pending");
      setPayPeriod(new Date().toISOString().slice(0, 7));
      setPayDate("");
      setDeductions("0");
    }

    setError(null);
    firstInputRef.current?.focus();
  }, [isOpen, record]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);
    const parsedDeductions =
      deductions.trim().length === 0 ? 0 : Number(deductions);
    if (!userId) {
      setError(t("finance.payroll_user_required", "Select a payroll user."));
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError(t("finance.payroll_amount_required", "Enter a valid amount."));
      return;
    }
    if (!Number.isFinite(parsedDeductions) || parsedDeductions < 0) {
      setError(
        t(
          "finance.payroll_deductions_required",
          "Deductions must be zero or greater.",
        ),
      );
      return;
    }

    const payload = {
      user_id: userId,
      amount: parsedAmount,
      deductions: parsedDeductions,
      status,
      pay_period: payPeriod,
      pay_date: payDate || undefined,
    };

    if (record) {
      updatePayroll.mutate(
        { id: record.id, ...payload },
        {
          onSuccess: () => {
            toast.success(t("finance.payroll_updated", "Payroll updated"));
            onClose();
          },
          onError: (err) =>
            setError(
              err instanceof Error
                ? err.message
                : t("finance.payroll_update_failed", "Failed to update payroll."),
            ),
        },
      );
      return;
    }

    createPayroll.mutate(payload, {
      onSuccess: () => {
        toast.success(t("finance.payroll_created", "Payroll record created"));
        onClose();
      },
      onError: (err) =>
        setError(
          err instanceof Error
            ? err.message
            : t("finance.payroll_create_failed", "Failed to create payroll."),
        ),
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-xl font-bold text-gray-900">
            {record
              ? t("finance.edit_payroll_record", "Edit Payroll Record")
              : t("finance.create_payroll_record", "Create Payroll Record")}
          </h2>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
            aria-label={t("common.close", "Close")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {(error || usersError) && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-700 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <p>
                {error ??
                  t(
                    "finance.payroll_users_failed",
                    "Failed to load users for payroll.",
                  )}
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("finance.employee", "Employee")} *
            </label>
            <select
              ref={firstInputRef}
              required
              value={userId}
              disabled={usersLoading || payrollUsers.length === 0}
              onChange={(e) => setUserId(e.target.value)}
              className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
            >
              <option value="">
                {usersLoading
                  ? t("common.loading", "Loading...")
                  : t("finance.select_employee", "Select employee")}
              </option>
              {payrollUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name ?? user.email} - {user.role}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("finance.amount", "Amount")} *
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("finance.deductions", "Deductions")}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={deductions}
                onChange={(e) => setDeductions(e.target.value)}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("finance.period", "Period")} *
              </label>
              <input
                type="text"
                required
                value={payPeriod}
                onChange={(e) => setPayPeriod(e.target.value)}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="2026-06"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("finance.pay_date", "Pay Date")}
              </label>
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("finance.status", "Status")}
            </label>
            <select
              value={status}
              onChange={(e) => {
                if (isPayrollStatus(e.target.value)) {
                  setStatus(e.target.value);
                }
              }}
              className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {adminPayrollStatuses.map((payrollStatus) => (
                <option key={payrollStatus} value={payrollStatus}>
                  {t(
                    `finance.payroll_status.${payrollStatus}`,
                    titleCase(payrollStatus),
                  )}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-4 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-gray-50 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-100 transition-colors"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={saving || usersLoading || payrollUsers.length === 0}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {record
                ? t("common.save", "Save")
                : t("finance.create_payroll", "Create Payroll")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
