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
import { type FormEvent, type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminInvoice,
  type AdminInvoiceCreatePayload,
  type AdminInvoiceStatus,
  type AdminInvoiceType,
  adminInvoiceStatuses,
} from "../../../../../shared/admin-invoices";
import { useCreateInvoice, useUpdateInvoice } from "../../../../hooks/admin-school/useInvoices";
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

type Translation = ReturnType<typeof useTranslation>["t"];
type InvoiceFieldSetter = <K extends keyof InvoiceFormState>(
  field: K,
  value: InvoiceFormState[K],
) => void;

const emptyForm: InvoiceFormState = {
  student_id: "",
  vendor_name: "",
  amount: "",
  due_date: "",
  status: "pending",
  description: "",
};

const invoiceFieldIds = {
  studentId: "invoice-student-id",
  vendorName: "invoice-vendor-name",
  amount: "invoice-amount",
  dueDate: "invoice-due-date",
  status: "invoice-status",
  description: "invoice-description",
} as const;

const inputClass =
  "w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";

function titleCase(value: string) {
  return value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default function CreateInvoiceModal({
  isOpen,
  onClose,
  type,
  invoice,
}: CreateInvoiceModalProps) {
  const controller = useInvoiceModalController({ isOpen, invoice, onClose, type });

  if (!isOpen) return null;

  return (
    <InvoiceModalFrame onClose={onClose}>
      <InvoiceModalHeader state={controller.state} t={controller.t} onClose={onClose} />
      <form onSubmit={controller.submit} className="p-6 space-y-5">
        <InvoiceErrorBanner
          error={controller.error}
          isSent={controller.state.isSent}
          studentsError={controller.studentsQuery.isError}
          t={controller.t}
        />
        <InvoicePartyField
          form={controller.form}
          state={controller.state}
          students={controller.studentsQuery.data ?? []}
          studentsLoading={controller.studentsQuery.isLoading}
          studentSelectRef={controller.studentSelectRef}
          vendorInputRef={controller.vendorInputRef}
          t={controller.t}
          onFieldChange={controller.updateField}
        />
        <InvoiceAmountDueFields
          form={controller.form}
          onFieldChange={controller.updateField}
          t={controller.t}
        />
        <InvoiceStatusField
          form={controller.form}
          onFieldChange={controller.updateField}
          t={controller.t}
        />
        <InvoiceDescriptionField
          form={controller.form}
          onFieldChange={controller.updateField}
          t={controller.t}
        />
        <InvoiceFormActions state={controller.state} t={controller.t} onClose={onClose} />
      </form>
    </InvoiceModalFrame>
  );
}

function useInvoiceModalController({ isOpen, onClose, type, invoice }: CreateInvoiceModalProps) {
  const { t } = useTranslation();
  const createInvoice = useCreateInvoice();
  const updateInvoice = useUpdateInvoice();
  const studentsQuery = useStudents();
  const studentSelectRef = useRef<HTMLSelectElement>(null);
  const vendorInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<InvoiceFormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const state = getInvoiceModalState(
    type,
    invoice,
    createInvoice.isPending || updateInvoice.isPending,
  );

  useEffect(() => {
    if (!isOpen) return;
    setForm(formFromInvoice(invoice));
    setError(null);
    focusFirstField(state.isSent, studentSelectRef, vendorInputRef);
  }, [isOpen, invoice, state.isSent]);

  const updateField: InvoiceFieldSetter = (field, value) =>
    setForm((current) => ({ ...current, [field]: value }));
  const submit = (event: FormEvent) =>
    handleSubmit({
      createInvoice,
      event,
      form,
      invoice,
      onClose,
      setError,
      state,
      t,
      updateInvoice,
    });

  return {
    error,
    form,
    state,
    studentSelectRef,
    studentsQuery,
    submit,
    t,
    updateField,
    vendorInputRef,
  };
}

function getInvoiceModalState(
  type: AdminInvoiceType,
  invoice: AdminInvoice | null | undefined,
  saving: boolean,
) {
  const invoiceType = invoice?.type ?? type;
  return { invoiceType, isEditing: Boolean(invoice), isSent: invoiceType === "sent", saving };
}

function focusFirstField(
  isSent: boolean,
  studentSelectRef: RefObject<HTMLSelectElement>,
  vendorInputRef: RefObject<HTMLInputElement>,
) {
  if (isSent) {
    studentSelectRef.current?.focus();
    return;
  }
  vendorInputRef.current?.focus();
}

function InvoiceModalFrame({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close invoice modal"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {children}
      </div>
    </div>
  );
}

function InvoiceModalHeader({
  onClose,
  state,
  t,
}: {
  onClose: () => void;
  state: ReturnType<typeof getInvoiceModalState>;
  t: Translation;
}) {
  return (
    <div className="flex items-center gap-3 p-6 border-b border-gray-100">
      <div className={`p-2.5 rounded-xl ${state.isSent ? "bg-indigo-50" : "bg-emerald-50"}`}>
        <Receipt className={`w-5 h-5 ${state.isSent ? "text-indigo-600" : "text-emerald-600"}`} />
      </div>
      <div className="flex-1">
        <h2 className="text-lg font-bold text-gray-900">{getModalTitle(state, t)}</h2>
        <p className="text-xs text-gray-500 mt-0.5">{getModalSubtitle(state.isSent, t)}</p>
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
  );
}

function InvoiceErrorBanner({
  error,
  isSent,
  studentsError,
  t,
}: {
  error: string | null;
  isSent: boolean;
  studentsError: boolean;
  t: Translation;
}) {
  if (!(error || (isSent && studentsError))) return null;
  return (
    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-700 text-sm">
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
      <p>{error ?? t("finance.invoice_students_failed", "Failed to load students.")}</p>
    </div>
  );
}

function InvoicePartyField(props: {
  form: InvoiceFormState;
  state: ReturnType<typeof getInvoiceModalState>;
  studentSelectRef: RefObject<HTMLSelectElement>;
  students: { id: string; name: string }[];
  studentsLoading: boolean;
  t: Translation;
  vendorInputRef: RefObject<HTMLInputElement>;
  onFieldChange: InvoiceFieldSetter;
}) {
  if (props.state.isSent) return <StudentField {...props} />;
  return <VendorField {...props} />;
}

function StudentField({
  form,
  state,
  studentSelectRef,
  students,
  studentsLoading,
  t,
  onFieldChange,
}: Parameters<typeof InvoicePartyField>[0]) {
  return (
    <div>
      <FieldLabel
        icon={<User className="w-3.5 h-3.5 text-gray-400" />}
        id={invoiceFieldIds.studentId}
      >
        {t("finance.student", "Student")} *
      </FieldLabel>
      <select
        id={invoiceFieldIds.studentId}
        ref={studentSelectRef}
        required
        value={form.student_id}
        onChange={(event) => onFieldChange("student_id", event.target.value)}
        disabled={studentsLoading || state.saving}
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
  );
}

function VendorField({
  form,
  vendorInputRef,
  t,
  onFieldChange,
}: Parameters<typeof InvoicePartyField>[0]) {
  return (
    <div>
      <FieldLabel
        icon={<Building className="w-3.5 h-3.5 text-gray-400" />}
        id={invoiceFieldIds.vendorName}
      >
        {t("finance.vendor_supplier", "Vendor / Supplier")} *
      </FieldLabel>
      <input
        id={invoiceFieldIds.vendorName}
        ref={vendorInputRef}
        type="text"
        required
        value={form.vendor_name}
        onChange={(event) => onFieldChange("vendor_name", event.target.value)}
        className={inputClass}
      />
    </div>
  );
}

function InvoiceAmountDueFields({
  form,
  onFieldChange,
  t,
}: {
  form: InvoiceFormState;
  onFieldChange: InvoiceFieldSetter;
  t: Translation;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <InvoiceInput
        id={invoiceFieldIds.amount}
        icon={<DollarSign className="w-3.5 h-3.5 text-gray-400" />}
        label={`${t("finance.amount", "Amount")} *`}
        value={form.amount}
        type="number"
        min="0.01"
        step="0.01"
        onChange={(value) => onFieldChange("amount", value)}
      />
      <InvoiceInput
        id={invoiceFieldIds.dueDate}
        icon={<Calendar className="w-3.5 h-3.5 text-gray-400" />}
        label={`${t("finance.due_date", "Due Date")} *`}
        value={form.due_date}
        type="date"
        onChange={(value) => onFieldChange("due_date", value)}
      />
    </div>
  );
}

function InvoiceStatusField({
  form,
  onFieldChange,
  t,
}: {
  form: InvoiceFormState;
  onFieldChange: InvoiceFieldSetter;
  t: Translation;
}) {
  return (
    <div>
      <label
        className="text-sm font-medium text-gray-700 mb-1.5 block"
        htmlFor={invoiceFieldIds.status}
      >
        {t("finance.payment_status", "Payment Status")}
      </label>
      <select
        id={invoiceFieldIds.status}
        value={form.status}
        onChange={(event) =>
          onFieldChange("status", getInvoiceStatus(event.target.value, form.status))
        }
        className={inputClass}
      >
        {adminInvoiceStatuses.map((status) => (
          <option key={status} value={status}>
            {t(`finance.invoice_status.${status}`, titleCase(status))}
          </option>
        ))}
      </select>
    </div>
  );
}

function InvoiceDescriptionField({
  form,
  onFieldChange,
  t,
}: {
  form: InvoiceFormState;
  onFieldChange: InvoiceFieldSetter;
  t: Translation;
}) {
  return (
    <div>
      <FieldLabel
        icon={<FileText className="w-3.5 h-3.5 text-gray-400" />}
        id={invoiceFieldIds.description}
      >
        {t("finance.description", "Description")}
      </FieldLabel>
      <textarea
        id={invoiceFieldIds.description}
        value={form.description}
        onChange={(event) => onFieldChange("description", event.target.value)}
        rows={2}
        maxLength={500}
        className={`${inputClass} resize-none`}
      />
    </div>
  );
}

function InvoiceInput(props: {
  icon: ReactNode;
  id: string;
  label: string;
  min?: string;
  onChange: (value: string) => void;
  step?: string;
  type: string;
  value: string;
}) {
  return (
    <div>
      <FieldLabel icon={props.icon} id={props.id}>
        {props.label}
      </FieldLabel>
      <input
        id={props.id}
        type={props.type}
        required
        min={props.min}
        step={props.step}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        className={inputClass}
      />
    </div>
  );
}

function FieldLabel({ children, icon, id }: { children: ReactNode; icon: ReactNode; id: string }) {
  return (
    <label
      className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1.5"
      htmlFor={id}
    >
      {icon}
      {children}
    </label>
  );
}

function InvoiceFormActions({
  onClose,
  state,
  t,
}: {
  onClose: () => void;
  state: ReturnType<typeof getInvoiceModalState>;
  t: Translation;
}) {
  return (
    <div className="pt-2 flex gap-3">
      <button
        type="button"
        onClick={onClose}
        disabled={state.saving}
        className="flex-1 px-4 py-2.5 bg-gray-50 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-100 transition-colors border border-gray-200 disabled:opacity-50"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={state.saving}
        className={`flex-1 px-4 py-2.5 text-white rounded-xl text-sm font-semibold transition-all disabled:opacity-50 flex items-center justify-center gap-2 ${state.isSent ? "bg-indigo-600 hover:bg-indigo-700" : "bg-emerald-600 hover:bg-emerald-700"}`}
      >
        {state.saving ? <SavingLabel t={t} /> : <SubmitLabel state={state} t={t} />}
      </button>
    </div>
  );
}

function SavingLabel({ t }: { t: Translation }) {
  return (
    <>
      <Loader2 className="w-4 h-4 animate-spin" />
      {t("common.saving", "Saving...")}
    </>
  );
}

function SubmitLabel({
  state,
  t,
}: {
  state: ReturnType<typeof getInvoiceModalState>;
  t: Translation;
}) {
  return (
    <>
      <Receipt className="w-4 h-4" />
      {state.isEditing
        ? t("common.update", "Update")
        : state.isSent
          ? t("finance.create_invoice", "Create Invoice")
          : t("finance.log_invoice", "Log Invoice")}
    </>
  );
}

function handleSubmit(params: {
  createInvoice: ReturnType<typeof useCreateInvoice>;
  event: FormEvent;
  form: InvoiceFormState;
  invoice?: AdminInvoice | null;
  onClose: () => void;
  setError: (error: string | null) => void;
  state: ReturnType<typeof getInvoiceModalState>;
  t: Translation;
  updateInvoice: ReturnType<typeof useUpdateInvoice>;
}) {
  params.event.preventDefault();
  params.setError(null);
  const result = getInvoicePayload(params.form, params.state, params.t);
  if (!result.ok) {
    params.setError(result.message);
    return;
  }
  submitInvoiceMutation({ ...params, payload: result.payload });
}

function submitInvoiceMutation(params: {
  createInvoice: ReturnType<typeof useCreateInvoice>;
  invoice?: AdminInvoice | null;
  onClose: () => void;
  payload: AdminInvoiceCreatePayload;
  setError: (error: string | null) => void;
  state: ReturnType<typeof getInvoiceModalState>;
  t: Translation;
  updateInvoice: ReturnType<typeof useUpdateInvoice>;
}) {
  if (params.state.isEditing && params.invoice) {
    params.updateInvoice.mutate(
      { id: params.invoice.id, ...params.payload },
      getUpdateCallbacks(params),
    );
    return;
  }
  params.createInvoice.mutate(params.payload, getCreateCallbacks(params));
}

function getUpdateCallbacks(
  params: Pick<Parameters<typeof submitInvoiceMutation>[0], "onClose" | "setError" | "t">,
) {
  return {
    onSuccess: () => {
      toast.success(params.t("finance.invoice_updated", "Invoice updated"));
      params.onClose();
    },
    onError: (err: Error) =>
      params.setError(
        errorMessage(err, params.t("finance.invoice_update_failed", "Failed to update invoice.")),
      ),
  };
}

function getCreateCallbacks(
  params: Pick<Parameters<typeof submitInvoiceMutation>[0], "onClose" | "setError" | "state" | "t">,
) {
  return {
    onSuccess: () => {
      toast.success(
        params.state.isSent
          ? params.t("finance.invoice_created", "Invoice created")
          : params.t("finance.invoice_logged", "Invoice logged"),
      );
      params.onClose();
    },
    onError: (err: Error) =>
      params.setError(
        errorMessage(err, params.t("finance.invoice_create_failed", "Failed to create invoice.")),
      ),
  };
}

function getInvoicePayload(
  form: InvoiceFormState,
  state: ReturnType<typeof getInvoiceModalState>,
  t: Translation,
) {
  const amount = Number(form.amount);
  const validationError = getValidationError(form, amount, state.isSent, t);
  if (validationError) return { ok: false as const, message: validationError };
  const payload: AdminInvoiceCreatePayload = {
    amount,
    description: form.description.trim() || (state.isEditing ? "" : undefined),
    due_date: form.due_date,
    status: form.status,
    type: state.invoiceType,
  };
  if (state.isSent) payload.student_id = form.student_id;
  else payload.vendor_name = form.vendor_name.trim();
  return { ok: true as const, payload };
}

function getValidationError(
  form: InvoiceFormState,
  amount: number,
  isSent: boolean,
  t: Translation,
) {
  if (isSent && !form.student_id) return t("finance.invoice_student_required", "Select a student.");
  if (!(isSent || form.vendor_name.trim()))
    return t("finance.invoice_vendor_required", "Enter a vendor or supplier.");
  if (!Number.isFinite(amount) || amount <= 0)
    return t("finance.invoice_amount_required", "Amount must be greater than 0.");
  if (!form.due_date) return t("finance.invoice_due_date_required", "Select a due date.");
  return null;
}

function getModalTitle(state: ReturnType<typeof getInvoiceModalState>, t: Translation) {
  if (state.isEditing) return t("finance.edit_invoice", "Edit Invoice");
  return state.isSent
    ? t("finance.create_invoice", "Create Invoice")
    : t("finance.log_received_invoice", "Log Received Invoice");
}

function getModalSubtitle(isSent: boolean, t: Translation) {
  return isSent
    ? t("finance.sent_invoice_subtitle", "Create or update a student invoice.")
    : t("finance.received_invoice_subtitle", "Record an invoice from a vendor or supplier.");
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
    amount: String(invoice.amount),
    description: invoice.description ?? "",
    due_date: toDateInputValue(invoice.due_date),
    status: invoice.status,
    student_id: invoice.student_id ?? "",
    vendor_name: invoice.vendor_name ?? "",
  };
}

function getInvoiceStatus(value: string, fallback: AdminInvoiceStatus) {
  return adminInvoiceStatuses.some((status) => status === value)
    ? (value as AdminInvoiceStatus)
    : fallback;
}

function errorMessage(error: Error, fallback: string) {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message;
    return typeof message === "string" ? message : fallback;
  }
  return fallback;
}
