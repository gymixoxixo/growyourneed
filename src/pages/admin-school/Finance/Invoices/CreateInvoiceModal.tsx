import { isAxiosError } from "axios";
import {
  AlertCircle,
  Building,
  Calendar,
  DollarSign,
  FileText,
  Loader2,
  Receipt,
  User,
  X,
} from "lucide-react";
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
  adminInvoiceStatuses,
  type AdminInvoice,
  type AdminInvoiceCreatePayload,
  type AdminInvoiceStatus,
  type AdminInvoiceType,
} from "../../../../../shared/admin-invoices";
import {
  useCreateInvoice,
  useUpdateInvoice,
} from "../../../../hooks/admin-school/useInvoices";
import { useStudents } from "../../../../hooks/admin-school/useStudents";

interface CreateInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: AdminInvoiceType;
  invoice?: AdminInvoice | null;
}

interface InvoiceFormState {
  student_id: string;
  vendor_name: string;
  amount: string;
  due_date: string;
  status: AdminInvoiceStatus;
  description: string;
}

const emptyForm: InvoiceFormState = {
  student_id: "",
  vendor_name: "",
  amount: "",
  due_date: "",
  status: "pending",
  description: "",
};

function titleCase(value: string) {
  return value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function toDateInputValue(value: string | null | undefined) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

function formFromInvoice(invoice?: AdminInvoice | null): InvoiceFormState {
  if (!invoice) return emptyForm;
  return {
    student_id: invoice.student_id ?? "",
    vendor_name: invoice.vendor_name ?? "",
    amount: String(invoice.amount),
    due_date: toDateInputValue(invoice.due_date),
    status: invoice.status,
    description: invoice.description ?? "",
  };
}

function isInvoiceStatus(value: string): value is AdminInvoiceStatus {
  return adminInvoiceStatuses.some((status) => status === value);
}

function errorMessage(error: Error, fallback: string) {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message;
    return typeof message === "string" ? message : fallback;
  }
  return fallback;
}

export default function CreateInvoiceModal({
  isOpen,
  onClose,
  type,
  invoice,
}: CreateInvoiceModalProps) {
  const { t } = useTranslation();
  const createInvoice = useCreateInvoice();
  const updateInvoice = useUpdateInvoice();
  const {
    data: students = [],
    isLoading: studentsLoading,
    isError: studentsError,
  } = useStudents();
  const overlayRef = useRef<HTMLDivElement>(null);
  const studentSelectRef = useRef<HTMLSelectElement>(null);
  const vendorInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<InvoiceFormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  const isEditing = !!invoice;
  const invoiceType = invoice?.type ?? type;
  const isSent = invoiceType === "sent";
  const saving = createInvoice.isPending || updateInvoice.isPending;

  useEffect(() => {
    if (!isOpen) return;
    setForm(formFromInvoice(invoice));
    setError(null);
    if ((invoice?.type ?? type) === "sent") {
      studentSelectRef.current?.focus();
      return;
    }
    vendorInputRef.current?.focus();
  }, [isOpen, invoice, type]);

  if (!isOpen) return null;

  const setText =
    (field: keyof InvoiceFormState) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const setSelect =
    (field: "student_id" | "status") =>
    (event: ChangeEvent<HTMLSelectElement>) => {
      const { value } = event.target;
      if (field === "status") {
        if (isInvoiceStatus(value)) {
          setForm((prev) => ({ ...prev, status: value }));
        }
        return;
      }
      setForm((prev) => ({ ...prev, student_id: value }));
    };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const amount = Number(form.amount);
    if (isSent && !form.student_id) {
      setError(t("finance.invoice_student_required", "Select a student."));
      return;
    }
    if (!isSent && !form.vendor_name.trim()) {
      setError(
        t("finance.invoice_vendor_required", "Enter a vendor or supplier."),
      );
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError(
        t("finance.invoice_amount_required", "Amount must be greater than 0."),
      );
      return;
    }
    if (!form.due_date) {
      setError(t("finance.invoice_due_date_required", "Select a due date."));
      return;
    }

    const nextDescription = form.description.trim();
    const payload: AdminInvoiceCreatePayload = {
      type: invoiceType,
      amount,
      due_date: form.due_date,
      status: form.status,
      description: nextDescription || (isEditing ? "" : undefined),
    };
    if (isSent) {
      payload.student_id = form.student_id;
    } else {
      payload.vendor_name = form.vendor_name.trim();
    }

    if (isEditing && invoice) {
      updateInvoice.mutate(
        { id: invoice.id, ...payload },
        {
          onSuccess: () => {
            toast.success(t("finance.invoice_updated", "Invoice updated"));
            onClose();
          },
          onError: (err) =>
            setError(
              errorMessage(
                err,
                t("finance.invoice_update_failed", "Failed to update invoice."),
              ),
            ),
        },
      );
      return;
    }

    createInvoice.mutate(payload, {
      onSuccess: () => {
        toast.success(
          isSent
            ? t("finance.invoice_created", "Invoice created")
            : t("finance.invoice_logged", "Invoice logged"),
        );
        onClose();
      },
      onError: (err) =>
        setError(
          errorMessage(
            err,
            t("finance.invoice_create_failed", "Failed to create invoice."),
          ),
        ),
    });
  };

  const inputClass =
    "w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";
  const labelClass =
    "flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1.5";

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={(event) => event.target === overlayRef.current && onClose()}
    >
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center gap-3 p-6 border-b border-gray-100">
          <div
            className={`p-2.5 rounded-xl ${
              isSent ? "bg-indigo-50" : "bg-emerald-50"
            }`}
          >
            <Receipt
              className={`w-5 h-5 ${
                isSent ? "text-indigo-600" : "text-emerald-600"
              }`}
            />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-gray-900">
              {isEditing
                ? t("finance.edit_invoice", "Edit Invoice")
                : isSent
                  ? t("finance.create_invoice", "Create Invoice")
                  : t("finance.log_received_invoice", "Log Received Invoice")}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {isSent
                ? t(
                    "finance.sent_invoice_subtitle",
                    "Create or update a student invoice.",
                  )
                : t(
                    "finance.received_invoice_subtitle",
                    "Record an invoice from a vendor or supplier.",
                  )}
            </p>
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

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {(error || (isSent && studentsError)) && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-700 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <p>
                {error ??
                  t(
                    "finance.invoice_students_failed",
                    "Failed to load students.",
                  )}
              </p>
            </div>
          )}

          {isSent ? (
            <div>
              <label className={labelClass}>
                <User className="w-3.5 h-3.5 text-gray-400" />
                {t("finance.student", "Student")} *
              </label>
              <select
                ref={studentSelectRef}
                required
                value={form.student_id}
                onChange={setSelect("student_id")}
                disabled={studentsLoading || saving}
                className={inputClass}
              >
                <option value="">
                  {studentsLoading
                    ? t("common.loading", "Loading...")
                    : t("finance.select_student", "Select student")}
                </option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className={labelClass}>
                <Building className="w-3.5 h-3.5 text-gray-400" />
                {t("finance.vendor_supplier", "Vendor / Supplier")} *
              </label>
              <input
                ref={vendorInputRef}
                type="text"
                required
                value={form.vendor_name}
                onChange={setText("vendor_name")}
                className={inputClass}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>
                <DollarSign className="w-3.5 h-3.5 text-gray-400" />
                {t("finance.amount", "Amount")} *
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={setText("amount")}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>
                <Calendar className="w-3.5 h-3.5 text-gray-400" />
                {t("finance.due_date", "Due Date")} *
              </label>
              <input
                type="date"
                required
                value={form.due_date}
                onChange={setText("due_date")}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 mb-1.5 block">
              {t("finance.payment_status", "Payment Status")}
            </label>
            <select
              value={form.status}
              onChange={setSelect("status")}
              className={inputClass}
            >
              {adminInvoiceStatuses.map((status) => (
                <option key={status} value={status}>
                  {t(`finance.invoice_status.${status}`, titleCase(status))}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>
              <FileText className="w-3.5 h-3.5 text-gray-400" />
              {t("finance.description", "Description")}
            </label>
            <textarea
              value={form.description}
              onChange={setText("description")}
              rows={2}
              maxLength={500}
              className={`${inputClass} resize-none`}
            />
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 px-4 py-2.5 bg-gray-50 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-100 transition-colors border border-gray-200 disabled:opacity-50"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`flex-1 px-4 py-2.5 text-white rounded-xl text-sm font-semibold transition-all disabled:opacity-50 flex items-center justify-center gap-2 ${
                isSent
                  ? "bg-indigo-600 hover:bg-indigo-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t("common.saving", "Saving...")}
                </>
              ) : (
                <>
                  <Receipt className="w-4 h-4" />
                  {isEditing
                    ? t("common.update", "Update")
                    : isSent
                      ? t("finance.create_invoice", "Create Invoice")
                      : t("finance.log_invoice", "Log Invoice")}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
