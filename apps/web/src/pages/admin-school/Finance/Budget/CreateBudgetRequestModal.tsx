import { isAxiosError } from "axios";
import { AlertCircle, Loader2, WalletCards, X } from "lucide-react";
import { type ChangeEvent, type FormEvent, type Ref, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminBudgetCreatePayload,
  type AdminBudgetRecord,
  type AdminBudgetStatus,
  adminBudgetStatuses,
} from "../../../../../shared/admin-budget";
import { useCreateBudget, useUpdateBudget } from "../../../../hooks/admin-school/useFinance";

interface CreateBudgetRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  budget?: AdminBudgetRecord | null;
}

interface BudgetFormState {
  allocated: string;
  category: string;
  department: string;
  fiscal_year: string;
  spent: string;
  status: AdminBudgetStatus;
}

interface BudgetPayloadSuccess {
  ok: true;
  payload: AdminBudgetCreatePayload;
}

interface BudgetPayloadError {
  ok: false;
  message: string;
}

interface TextFieldProps {
  id: string;
  label: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  type?: "number" | "text";
  value: string;
  autoFocusRef?: Ref<HTMLInputElement>;
  min?: string;
  placeholder?: string;
  step?: string;
}

type BudgetPayloadResult = BudgetPayloadError | BudgetPayloadSuccess;
type Translate = ReturnType<typeof useTranslation>["t"];
type BudgetModalModel = ReturnType<typeof useBudgetModalModel>;

const currentFiscalYear = String(new Date().getFullYear());

const emptyForm: BudgetFormState = {
  department: "",
  category: "",
  allocated: "",
  spent: "0",
  fiscal_year: currentFiscalYear,
  status: "active",
};

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500";
const labelClass = "mb-1.5 block font-medium text-gray-700 text-sm";

function formFromBudget(budget?: AdminBudgetRecord | null): BudgetFormState {
  if (!budget) return emptyForm;
  return {
    department: budget.department,
    category: budget.category ?? "",
    allocated: String(budget.allocated),
    spent: String(budget.spent),
    fiscal_year: budget.fiscal_year,
    status: budget.status,
  };
}

function titleCase(value: string) {
  return value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function isAdminBudgetStatus(value: string): value is AdminBudgetStatus {
  return adminBudgetStatuses.some((status) => status === value);
}

function errorMessage(error: Error, fallback: string) {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message;
    return typeof message === "string" ? message : fallback;
  }
  return fallback;
}

function useBudgetModalModel({ budget, isOpen, onClose }: CreateBudgetRequestModalProps) {
  const { t } = useTranslation();
  const createBudget = useCreateBudget();
  const updateBudget = useUpdateBudget();
  const departmentRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const isEditing = Boolean(budget);
  const saving = createBudget.isPending || updateBudget.isPending;

  useEffect(() => {
    if (!isOpen) return;
    setForm(formFromBudget(budget));
    setError(null);
    departmentRef.current?.focus();
  }, [isOpen, budget]);

  const setText = (field: keyof BudgetFormState) => (event: ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  const setStatus = (event: ChangeEvent<HTMLSelectElement>) => {
    const status = event.target.value;
    if (isAdminBudgetStatus(status)) {
      setForm((prev) => ({ ...prev, status }));
    }
  };

  return {
    budget,
    createBudget,
    departmentRef,
    error,
    form,
    isEditing,
    onClose,
    saving,
    setError,
    setStatus,
    setText,
    t,
    updateBudget,
  };
}

export default function CreateBudgetRequestModal(props: CreateBudgetRequestModalProps) {
  const model = useBudgetModalModel(props);
  if (!props.isOpen) return null;
  return <BudgetDialog model={model} />;
}

function BudgetDialog({ model }: { model: BudgetModalModel }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        className="absolute inset-0 h-full w-full cursor-default"
        onClick={model.onClose}
      />
      <div
        aria-modal="true"
        className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl"
        role="dialog"
      >
        <BudgetDialogHeader model={model} />
        <form className="space-y-4 p-6" onSubmit={(event) => submitBudgetForm(event, model)}>
          <BudgetError message={model.error} />
          <BudgetFormFields model={model} />
          <BudgetFormActions model={model} />
        </form>
      </div>
    </div>
  );
}

function BudgetDialogHeader({ model }: { model: BudgetModalModel }) {
  return (
    <div className="flex items-center justify-between border-gray-100 border-b p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <WalletCards className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-bold text-gray-900 text-xl">
            {model.isEditing
              ? model.t("finance.edit_budget", "Edit Budget")
              : model.t("finance.new_budget", "New Budget")}
          </h2>
          <p className="text-gray-500 text-xs">
            {model.t("finance.budget_modal_subtitle", "Manage a school budget allocation.")}
          </p>
        </div>
      </div>
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        className="rounded-full p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
        onClick={model.onClose}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function BudgetError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700 text-sm">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <p>{message}</p>
    </div>
  );
}

function BudgetFormFields({ model }: { model: BudgetModalModel }) {
  return (
    <>
      <BudgetTextField
        required
        autoFocusRef={model.departmentRef}
        id="budget-department"
        label={`${model.t("finance.department", "Department")} *`}
        onChange={model.setText("department")}
        value={model.form.department}
      />
      <BudgetTextField
        id="budget-category"
        label={model.t("finance.category", "Category")}
        onChange={model.setText("category")}
        value={model.form.category}
      />
      <BudgetAmountFields model={model} />
      <BudgetMetaFields model={model} />
    </>
  );
}

function BudgetAmountFields({ model }: { model: BudgetModalModel }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <BudgetTextField
        required
        id="budget-allocated"
        label={`${model.t("finance.allocated", "Allocated")} *`}
        min="0"
        onChange={model.setText("allocated")}
        step="0.01"
        type="number"
        value={model.form.allocated}
      />
      <BudgetTextField
        id="budget-spent"
        label={model.t("finance.spent", "Spent")}
        min="0"
        onChange={model.setText("spent")}
        step="0.01"
        type="number"
        value={model.form.spent}
      />
    </div>
  );
}

function BudgetMetaFields({ model }: { model: BudgetModalModel }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <BudgetTextField
        required
        id="budget-fiscal-year"
        label={`${model.t("finance.fiscal_year", "Fiscal Year")} *`}
        onChange={model.setText("fiscal_year")}
        placeholder={model.t("finance.fiscal_year_placeholder", "2026")}
        value={model.form.fiscal_year}
      />
      <BudgetStatusField model={model} />
    </div>
  );
}

function BudgetTextField({
  autoFocusRef,
  id,
  label,
  min,
  onChange,
  placeholder,
  required = false,
  step,
  type = "text",
  value,
}: TextFieldProps) {
  return (
    <div>
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      <input
        ref={autoFocusRef}
        className={inputClass}
        id={id}
        min={min}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        step={step}
        type={type}
        value={value}
      />
    </div>
  );
}

function BudgetStatusField({ model }: { model: BudgetModalModel }) {
  return (
    <div>
      <label className={labelClass} htmlFor="budget-status">
        {model.t("finance.status", "Status")}
      </label>
      <select
        className={inputClass}
        id="budget-status"
        onChange={model.setStatus}
        value={model.form.status}
      >
        {adminBudgetStatuses.map((status) => (
          <option key={status} value={status}>
            {model.t(`finance.budget_status.${status}`, titleCase(status))}
          </option>
        ))}
      </select>
    </div>
  );
}

function BudgetFormActions({ model }: { model: BudgetModalModel }) {
  return (
    <div className="flex gap-3 pt-4">
      <button
        type="button"
        className="flex-1 rounded-xl bg-gray-50 px-4 py-2.5 font-medium text-gray-700 text-sm transition-colors hover:bg-gray-100 disabled:opacity-50"
        disabled={model.saving}
        onClick={model.onClose}
      >
        {model.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 font-medium text-sm text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
        disabled={model.saving}
      >
        <SaveButtonContent model={model} />
      </button>
    </div>
  );
}

function SaveButtonContent({ model }: { model: BudgetModalModel }) {
  if (model.saving) {
    return (
      <>
        <Loader2 className="h-4 w-4 animate-spin" />
        {model.t("common.saving", "Saving...")}
      </>
    );
  }
  return model.isEditing ? model.t("common.update", "Update") : model.t("common.create", "Create");
}

function submitBudgetForm(event: FormEvent, model: BudgetModalModel) {
  event.preventDefault();
  model.setError(null);
  const result = buildBudgetPayload(model.form, model.t, model.isEditing);
  if (!result.ok) {
    model.setError(result.message);
    return;
  }
  saveBudgetPayload(model, result.payload);
}

function buildBudgetPayload(
  form: BudgetFormState,
  t: Translate,
  isEditing: boolean,
): BudgetPayloadResult {
  const validationError = validateBudgetForm(form, t);
  if (validationError) return { ok: false, message: validationError };
  const payload: AdminBudgetCreatePayload = {
    department: form.department.trim(),
    allocated: Number(form.allocated),
    spent: form.spent.trim().length > 0 ? Number(form.spent) : 0,
    fiscal_year: form.fiscal_year.trim(),
    status: form.status,
  };
  const category = form.category.trim();
  if (category || isEditing) payload.category = category;
  return { ok: true, payload };
}

function validateBudgetForm(form: BudgetFormState, t: Translate) {
  const allocated = Number(form.allocated);
  const spent = form.spent.trim().length > 0 ? Number(form.spent) : 0;
  if (!form.department.trim())
    return t("finance.budget_department_required", "Enter a department.");
  if (!form.fiscal_year.trim()) return t("finance.budget_year_required", "Enter a fiscal year.");
  if (!Number.isFinite(allocated) || allocated < 0) {
    return t("finance.budget_allocated_required", "Allocated amount must be zero or greater.");
  }
  if (!Number.isFinite(spent) || spent < 0) {
    return t("finance.budget_spent_required", "Spent amount must be zero or greater.");
  }
  return null;
}

function saveBudgetPayload(model: BudgetModalModel, payload: AdminBudgetCreatePayload) {
  if (model.isEditing && model.budget) {
    updateBudgetPayload(model, payload);
    return;
  }
  createBudgetPayload(model, payload);
}

function updateBudgetPayload(model: BudgetModalModel, payload: AdminBudgetCreatePayload) {
  if (!model.budget) return;
  model.updateBudget.mutate(
    { id: model.budget.id, ...payload },
    {
      onSuccess: () => {
        toast.success(model.t("finance.budget_updated", "Budget updated"));
        model.onClose();
      },
      onError: (err) =>
        model.setError(
          errorMessage(err, model.t("finance.budget_update_failed", "Failed to update budget.")),
        ),
    },
  );
}

function createBudgetPayload(model: BudgetModalModel, payload: AdminBudgetCreatePayload) {
  model.createBudget.mutate(payload, {
    onSuccess: () => {
      toast.success(model.t("finance.budget_created", "Budget created"));
      model.onClose();
    },
    onError: (err) =>
      model.setError(
        errorMessage(err, model.t("finance.budget_create_failed", "Failed to create budget.")),
      ),
  });
}
