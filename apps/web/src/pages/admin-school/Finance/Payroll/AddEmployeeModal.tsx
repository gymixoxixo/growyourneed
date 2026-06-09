import { AlertCircle, Loader2, X } from "lucide-react";
import {
  type FormEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminPayrollCreatePayload,
  type AdminPayrollRecord,
  type AdminPayrollStatus,
  adminPayrollStatuses,
} from "../../../../../shared/admin-payroll";
import type { AdminStaffDirectoryMember } from "../../../../../shared/admin-users";
import { useCreatePayroll, useUpdatePayroll } from "../../../../hooks/admin-school/useHR";
import { useStaffDirectory } from "../../../../hooks/admin-school/useStaff";

interface AddEmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  record?: AdminPayrollRecord | null;
}

interface PayrollFormState {
  userId: string;
  amount: string;
  status: AdminPayrollStatus;
  payPeriod: string;
  payDate: string;
  deductions: string;
}

interface PayrollFieldIds {
  employee: string;
  amount: string;
  deductions: string;
  period: string;
  payDate: string;
  status: string;
}

interface PayrollModalController {
  record?: AdminPayrollRecord | null;
  form: PayrollFormState;
  setField: SetPayrollField;
  fieldIds: PayrollFieldIds;
  firstInputRef: RefObject<HTMLSelectElement>;
  payrollUsers: AdminStaffDirectoryMember[];
  usersLoading: boolean;
  usersError: boolean;
  error: string | null;
  saving: boolean;
  close: () => void;
  submit: (event: FormEvent) => void;
}

type SetPayrollField = <K extends keyof PayrollFormState>(
  field: K,
  value: PayrollFormState[K],
) => void;

type PayrollPayloadResult =
  | { status: "success"; payload: AdminPayrollCreatePayload }
  | { status: "error"; message: string };

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function isPayrollStatus(value: string): value is AdminPayrollStatus {
  return adminPayrollStatuses.some((status) => status === value);
}

export default function AddEmployeeModal({ isOpen, onClose, record }: AddEmployeeModalProps) {
  const controller = usePayrollModalController({ isOpen, onClose, record });

  if (!isOpen) return null;

  return <PayrollModalDialog controller={controller} />;
}

function usePayrollModalController({
  isOpen,
  onClose,
  record,
}: AddEmployeeModalProps): PayrollModalController {
  const { t } = useTranslation();
  const { data: users, isLoading: usersLoading, isError: usersError } = useStaffDirectory();
  const createPayroll = useCreatePayroll();
  const updatePayroll = useUpdatePayroll();
  const fieldIds = usePayrollFieldIds();
  const firstInputRef = useRef<HTMLSelectElement>(null);
  const [form, setForm] = useState<PayrollFormState>(() => initialPayrollForm(record));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setForm(initialPayrollForm(record));
    setError(null);
    firstInputRef.current?.focus();
  }, [isOpen, record]);

  const setField: SetPayrollField = (field, value) =>
    setForm((current) => ({ ...current, [field]: value }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    submitPayrollForm({ form, record, createPayroll, updatePayroll, onClose, setError, t });
  };

  return {
    record,
    form,
    setField,
    fieldIds,
    firstInputRef,
    payrollUsers: users ?? [],
    usersLoading,
    usersError,
    error,
    saving: createPayroll.isPending || updatePayroll.isPending,
    close: onClose,
    submit,
  };
}

function usePayrollFieldIds(): PayrollFieldIds {
  const uid = useId();

  return {
    employee: `${uid}-employee`,
    amount: `${uid}-amount`,
    deductions: `${uid}-deductions`,
    period: `${uid}-period`,
    payDate: `${uid}-pay-date`,
    status: `${uid}-status`,
  };
}

function initialPayrollForm(record?: AdminPayrollRecord | null): PayrollFormState {
  if (!record) {
    return {
      userId: "",
      amount: "",
      status: "pending",
      payPeriod: new Date().toISOString().slice(0, 7),
      payDate: "",
      deductions: "0",
    };
  }

  return {
    userId: record.user_id,
    amount: String(record.amount),
    status: record.status,
    payPeriod: record.pay_period,
    payDate: record.pay_date?.slice(0, 10) ?? "",
    deductions: String(record.deductions ?? 0),
  };
}

function PayrollModalDialog({ controller }: { controller: PayrollModalController }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
        <PayrollModalHeader controller={controller} />
        <PayrollModalForm controller={controller} />
      </div>
    </div>
  );
}

function PayrollModalHeader({ controller }: { controller: PayrollModalController }) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between p-6 border-b border-gray-100">
      <h2 className="text-xl font-bold text-gray-900">
        {controller.record
          ? t("finance.edit_payroll_record", "Edit Payroll Record")
          : t("finance.create_payroll_record", "Create Payroll Record")}
      </h2>
      <button
        type="button"
        onClick={controller.close}
        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
        aria-label={t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function PayrollModalForm({ controller }: { controller: PayrollModalController }) {
  return (
    <form onSubmit={controller.submit} className="p-6 space-y-4">
      <PayrollFormAlert controller={controller} />
      <PayrollEmployeeField controller={controller} />
      <PayrollMoneyFields controller={controller} />
      <PayrollPeriodFields controller={controller} />
      <PayrollStatusField controller={controller} />
      <PayrollModalActions controller={controller} />
    </form>
  );
}

function PayrollFormAlert({ controller }: { controller: PayrollModalController }) {
  const { t } = useTranslation();

  if (!(controller.error || controller.usersError)) return null;

  return (
    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-700 text-sm">
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
      <p>
        {controller.error ?? t("finance.payroll_users_failed", "Failed to load users for payroll.")}
      </p>
    </div>
  );
}

function PayrollEmployeeField({ controller }: { controller: PayrollModalController }) {
  const { t } = useTranslation();
  const { fieldIds, form, payrollUsers } = controller;

  return (
    <PayrollFormField id={fieldIds.employee} label={`${t("finance.employee", "Employee")} *`}>
      <select
        id={fieldIds.employee}
        ref={controller.firstInputRef}
        required
        value={form.userId}
        disabled={controller.usersLoading || payrollUsers.length === 0}
        onChange={(event) => controller.setField("userId", event.target.value)}
        className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
      >
        <option value="">
          {controller.usersLoading
            ? t("common.loading", "Loading...")
            : t("finance.select_employee", "Select employee")}
        </option>
        {payrollUsers.map((user) => (
          <option key={user.id} value={user.id}>
            {user.name ?? user.email} - {user.role}
          </option>
        ))}
      </select>
    </PayrollFormField>
  );
}

function PayrollMoneyFields({ controller }: { controller: PayrollModalController }) {
  const { t } = useTranslation();
  const { fieldIds, form, setField } = controller;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <PayrollFormField id={fieldIds.amount} label={`${t("finance.amount", "Amount")} *`}>
        <input
          id={fieldIds.amount}
          type="number"
          required
          min="0.01"
          step="0.01"
          value={form.amount}
          onChange={(event) => setField("amount", event.target.value)}
          className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="0.00"
        />
      </PayrollFormField>
      <PayrollFormField id={fieldIds.deductions} label={t("finance.deductions", "Deductions")}>
        <input
          id={fieldIds.deductions}
          type="number"
          min="0"
          step="0.01"
          value={form.deductions}
          onChange={(event) => setField("deductions", event.target.value)}
          className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="0.00"
        />
      </PayrollFormField>
    </div>
  );
}

function PayrollPeriodFields({ controller }: { controller: PayrollModalController }) {
  const { t } = useTranslation();
  const { fieldIds, form, setField } = controller;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <PayrollFormField id={fieldIds.period} label={`${t("finance.period", "Period")} *`}>
        <input
          id={fieldIds.period}
          type="text"
          required
          value={form.payPeriod}
          onChange={(event) => setField("payPeriod", event.target.value)}
          className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="2026-06"
        />
      </PayrollFormField>
      <PayrollFormField id={fieldIds.payDate} label={t("finance.pay_date", "Pay Date")}>
        <input
          id={fieldIds.payDate}
          type="date"
          value={form.payDate}
          onChange={(event) => setField("payDate", event.target.value)}
          className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </PayrollFormField>
    </div>
  );
}

function PayrollStatusField({ controller }: { controller: PayrollModalController }) {
  const { t } = useTranslation();

  return (
    <PayrollFormField id={controller.fieldIds.status} label={t("finance.status", "Status")}>
      <select
        id={controller.fieldIds.status}
        value={controller.form.status}
        onChange={(event) => {
          if (isPayrollStatus(event.target.value)) {
            controller.setField("status", event.target.value);
          }
        }}
        className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        {adminPayrollStatuses.map((payrollStatus) => (
          <option key={payrollStatus} value={payrollStatus}>
            {t(`finance.payroll_status.${payrollStatus}`, titleCase(payrollStatus))}
          </option>
        ))}
      </select>
    </PayrollFormField>
  );
}

function PayrollFormField({
  id,
  label,
  children,
}: {
  id: string;
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">
        {label}
      </label>
      {children}
    </div>
  );
}

function PayrollModalActions({ controller }: { controller: PayrollModalController }) {
  const { t } = useTranslation();

  return (
    <div className="pt-4 flex gap-3">
      <button
        type="button"
        onClick={controller.close}
        className="flex-1 px-4 py-2 bg-gray-50 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-100 transition-colors"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={
          controller.saving || controller.usersLoading || controller.payrollUsers.length === 0
        }
        className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {controller.saving && <Loader2 className="w-4 h-4 animate-spin" />}
        {controller.record
          ? t("common.save", "Save")
          : t("finance.create_payroll", "Create Payroll")}
      </button>
    </div>
  );
}

function buildPayrollPayload(
  form: PayrollFormState,
  t: ReturnType<typeof useTranslation>["t"],
): PayrollPayloadResult {
  const { userId, amount, deductions, status, payPeriod, payDate } = form;
  const parsedAmount = Number(amount);
  const parsedDeductions = deductions.trim().length === 0 ? 0 : Number(deductions);

  if (!userId)
    return {
      status: "error",
      message: t("finance.payroll_user_required", "Select a payroll user."),
    };
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    return {
      status: "error",
      message: t("finance.payroll_amount_required", "Enter a valid amount."),
    };
  }
  if (!Number.isFinite(parsedDeductions) || parsedDeductions < 0) {
    return {
      status: "error",
      message: t("finance.payroll_deductions_required", "Deductions must be zero or greater."),
    };
  }

  return {
    status: "success",
    payload: {
      user_id: userId,
      amount: parsedAmount,
      deductions: parsedDeductions,
      status,
      pay_period: payPeriod,
      pay_date: payDate || undefined,
    },
  };
}

function submitPayrollForm(options: SubmitPayrollOptions) {
  options.setError(null);
  const result = buildPayrollPayload(options.form, options.t);

  if (result.status === "error") {
    options.setError(result.message);
    return;
  }

  if (options.record) {
    submitPayrollUpdate(options, result.payload);
    return;
  }

  submitPayrollCreate(options, result.payload);
}

interface SubmitPayrollOptions {
  form: PayrollFormState;
  record?: AdminPayrollRecord | null;
  createPayroll: ReturnType<typeof useCreatePayroll>;
  updatePayroll: ReturnType<typeof useUpdatePayroll>;
  onClose: () => void;
  setError: (message: string | null) => void;
  t: ReturnType<typeof useTranslation>["t"];
}

function submitPayrollUpdate(options: SubmitPayrollOptions, payload: AdminPayrollCreatePayload) {
  if (!options.record) return;

  options.updatePayroll.mutate(
    { id: options.record.id, ...payload },
    {
      onSuccess: () => {
        toast.success(options.t("finance.payroll_updated", "Payroll updated"));
        options.onClose();
      },
      onError: (error) => options.setError(payrollMutationError(error, options.t, "update")),
    },
  );
}

function submitPayrollCreate(options: SubmitPayrollOptions, payload: AdminPayrollCreatePayload) {
  options.createPayroll.mutate(payload, {
    onSuccess: () => {
      toast.success(options.t("finance.payroll_created", "Payroll record created"));
      options.onClose();
    },
    onError: (error) => options.setError(payrollMutationError(error, options.t, "create")),
  });
}

function payrollMutationError(
  error: Error,
  t: ReturnType<typeof useTranslation>["t"],
  mode: "create" | "update",
): string {
  if (error instanceof Error) return error.message;

  return mode === "update"
    ? t("finance.payroll_update_failed", "Failed to update payroll.")
    : t("finance.payroll_create_failed", "Failed to create payroll.");
}
