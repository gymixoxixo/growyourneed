import { isAxiosError } from "axios";
import { AlertCircle, Loader2, WalletCards, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminBudgetStatuses,
  type AdminBudgetCreatePayload,
  type AdminBudgetRecord,
  type AdminBudgetStatus,
} from "../../../../../shared/admin-budget";
import {
  useCreateBudget,
  useUpdateBudget,
} from "../../../../hooks/admin-school/useFinance";

interface CreateBudgetRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  budget?: AdminBudgetRecord | null;
}

const currentFiscalYear = String(new Date().getFullYear());

interface BudgetFormState {
  department: string;
  category: string;
  allocated: string;
  spent: string;
  fiscal_year: string;
  status: AdminBudgetStatus;
}

const emptyForm: BudgetFormState = {
  department: "",
  category: "",
  allocated: "",
  spent: "0",
  fiscal_year: currentFiscalYear,
  status: "active",
};

function formFromBudget(budget?: AdminBudgetRecord | null) {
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

export default function CreateBudgetRequestModal({
  isOpen,
  onClose,
  budget,
}: CreateBudgetRequestModalProps) {
  const { t } = useTranslation();
  const createBudget = useCreateBudget();
  const updateBudget = useUpdateBudget();
  const overlayRef = useRef<HTMLDivElement>(null);
  const departmentRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const isEditing = !!budget;
  const saving = createBudget.isPending || updateBudget.isPending;

  useEffect(() => {
    if (!isOpen) return;
    setForm(formFromBudget(budget));
    setError(null);
    departmentRef.current?.focus();
  }, [isOpen, budget]);

  if (!isOpen) return null;

  const setText =
    (field: keyof typeof emptyForm) =>
    (event: ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const setStatus = (event: ChangeEvent<HTMLSelectElement>) => {
    const { value } = event.target;
    if (isAdminBudgetStatus(value)) {
      setForm((prev) => ({ ...prev, status: value }));
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const allocated = Number(form.allocated);
    const spent = form.spent.trim().length > 0 ? Number(form.spent) : 0;
    if (!form.department.trim()) {
      setError(t("finance.budget_department_required", "Enter a department."));
      return;
    }
    if (!form.fiscal_year.trim()) {
      setError(t("finance.budget_year_required", "Enter a fiscal year."));
      return;
    }
    if (!Number.isFinite(allocated) || allocated < 0) {
      setError(
        t("finance.budget_allocated_required", "Allocated amount must be zero or greater."),
      );
      return;
    }
    if (!Number.isFinite(spent) || spent < 0) {
      setError(t("finance.budget_spent_required", "Spent amount must be zero or greater."));
      return;
    }

    const payload: AdminBudgetCreatePayload = {
      department: form.department.trim(),
      allocated,
      spent,
      fiscal_year: form.fiscal_year.trim(),
      status: form.status,
    };
    const category = form.category.trim();
    if (category || isEditing) {
      payload.category = category;
    }

    if (isEditing && budget) {
      updateBudget.mutate(
        { id: budget.id, ...payload },
        {
          onSuccess: () => {
            toast.success(t("finance.budget_updated", "Budget updated"));
            onClose();
          },
          onError: (err) =>
            setError(
              errorMessage(
                err,
                t("finance.budget_update_failed", "Failed to update budget."),
              ),
            ),
        },
      );
      return;
    }

    createBudget.mutate(payload, {
      onSuccess: () => {
        toast.success(t("finance.budget_created", "Budget created"));
        onClose();
      },
      onError: (err) =>
        setError(
          errorMessage(
            err,
            t("finance.budget_create_failed", "Failed to create budget."),
          ),
        ),
    });
  };

  const inputClass =
    "w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500";
  const labelClass = "block text-sm font-medium text-gray-700 mb-1.5";

  return (
    <div
      ref={overlayRef}
      onClick={(event) => event.target === overlayRef.current && onClose()}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <WalletCards className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                {isEditing
                  ? t("finance.edit_budget", "Edit Budget")
                  : t("finance.new_budget", "New Budget")}
              </h2>
              <p className="text-xs text-gray-500">
                {t(
                  "finance.budget_modal_subtitle",
                  "Manage a school budget allocation.",
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
            aria-label={t("common.close", "Close")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-700 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <div>
            <label className={labelClass}>
              {t("finance.department", "Department")} *
            </label>
            <input
              ref={departmentRef}
              type="text"
              required
              value={form.department}
              onChange={setText("department")}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>
              {t("finance.category", "Category")}
            </label>
            <input
              type="text"
              value={form.category}
              onChange={setText("category")}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>
                {t("finance.allocated", "Allocated")} *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={form.allocated}
                onChange={setText("allocated")}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>
                {t("finance.spent", "Spent")}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.spent}
                onChange={setText("spent")}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>
                {t("finance.fiscal_year", "Fiscal Year")} *
              </label>
              <input
                type="text"
                required
                value={form.fiscal_year}
                onChange={setText("fiscal_year")}
                placeholder={t("finance.fiscal_year_placeholder", "2026")}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>
                {t("finance.status", "Status")}
              </label>
              <select
                value={form.status}
                onChange={setStatus}
                className={inputClass}
              >
                {adminBudgetStatuses.map((status) => (
                  <option key={status} value={status}>
                    {t(`finance.budget_status.${status}`, titleCase(status))}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-4 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 px-4 py-2.5 bg-gray-50 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-100 transition-colors disabled:opacity-50"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t("common.saving", "Saving...")}
                </>
              ) : isEditing ? (
                t("common.update", "Update")
              ) : (
                t("common.create", "Create")
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
