import { isAxiosError } from "axios";
import { FileBadge, Loader2, X } from "lucide-react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type Certificate,
  type CertificateStatus,
  type CreateCertificatePayload,
  useIssueCertificate,
  useUpdateCertificate,
} from "../../../../hooks/admin-school/useCertificates";
import { useStudents } from "../../../../hooks/admin-school/useStudents";

interface IssueCertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  certificate?: Certificate | null;
}

interface CertificateIssueForm {
  student_id: string;
  title: string;
  type: string;
  issue_date: string;
  expiry_date: string;
  status: CertificateStatus;
}

interface CertificateStatusOption {
  value: CertificateStatus;
  label: string;
  color: string;
}

interface SubmitCertificateOptions {
  t: Translate;
  form: CertificateIssueForm;
  certificate?: Certificate | null;
  issueCertificate: ReturnType<typeof useIssueCertificate>;
  updateCertificate: ReturnType<typeof useUpdateCertificate>;
  onClose: () => void;
}

interface StudentFieldProps {
  model: IssueCertificateModel;
}

interface TextInputFieldProps {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  required?: boolean;
  type?: "date" | "text";
}

type CertificateInputField = Exclude<keyof CertificateIssueForm, "status" | "student_id">;
type Translate = ReturnType<typeof useTranslation>["t"];

const STATUS_OPTIONS: CertificateStatusOption[] = [
  {
    value: "active",
    label: "Active",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "revoked",
    label: "Revoked",
    color: "bg-rose-50 text-rose-700 border-rose-200",
  },
  {
    value: "expired",
    label: "Expired",
    color: "bg-gray-100 text-gray-500 border-gray-200",
  },
];

const FORM_ID = "issue-certificate-form";
const INPUT_CLASS_NAME =
  "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all disabled:opacity-60";
const LABEL_CLASS_NAME = "block text-xs font-semibold text-gray-600 mb-1.5";

function todayIsoDate() {
  return new Date().toISOString().split("T")[0];
}

function initialForm(certificate?: Certificate | null): CertificateIssueForm {
  if (!certificate) {
    return {
      student_id: "",
      title: "",
      type: "",
      issue_date: todayIsoDate(),
      expiry_date: "",
      status: "active",
    };
  }

  return {
    student_id: certificate.student_id,
    title: certificate.title,
    type: certificate.type,
    issue_date: certificate.issue_date.slice(0, 10),
    expiry_date: certificate.expiry_date?.slice(0, 10) ?? "",
    status: certificate.status,
  };
}

function errorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}

function validateCertificateForm(t: Translate, form: CertificateIssueForm) {
  if (!form.student_id) {
    toast.error(t("credentials.student_required", "Student is required"));
    return false;
  }
  if (!form.title.trim()) {
    toast.error(t("credentials.title_required", "Title is required"));
    return false;
  }
  if (!form.issue_date) {
    toast.error(t("credentials.issue_date_required", "Issue date is required"));
    return false;
  }
  return true;
}

function buildCertificatePayload(form: CertificateIssueForm): CreateCertificatePayload {
  const payload: CreateCertificatePayload = {
    student_id: form.student_id,
    title: form.title.trim(),
    issue_date: form.issue_date,
    status: form.status,
  };
  const type = form.type.trim();
  if (type) payload.type = type;
  if (form.expiry_date) payload.expiry_date = form.expiry_date;
  return payload;
}

function submitCertificateForm({
  t,
  form,
  certificate,
  issueCertificate,
  updateCertificate,
  onClose,
}: SubmitCertificateOptions) {
  if (!validateCertificateForm(t, form)) return;
  const payload = buildCertificatePayload(form);

  if (certificate) {
    updateCertificate.mutate(
      { id: certificate.id, ...payload },
      {
        onSuccess: () => {
          toast.success(t("credentials.certificate_updated", "Certificate updated successfully"));
          onClose();
        },
        onError: (error) =>
          toast.error(
            errorMessage(
              error,
              t("credentials.certificate_update_failed", "Failed to update certificate"),
            ),
          ),
      },
    );
    return;
  }

  issueCertificate.mutate(payload, {
    onSuccess: () => {
      toast.success(t("credentials.certificate_issued", "Certificate issued successfully"));
      onClose();
    },
    onError: (error) =>
      toast.error(
        errorMessage(error, t("credentials.issue_failed", "Failed to issue certificate")),
      ),
  });
}

function useIssueCertificateModel({ isOpen, onClose, certificate }: IssueCertificateModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<CertificateIssueForm>(() => initialForm(certificate));
  const issueCertificate = useIssueCertificate();
  const updateCertificate = useUpdateCertificate();
  const { data: students = [], isLoading: studentsLoading, isError: studentsError } = useStudents();
  const studentRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setForm(initialForm(certificate));
    studentRef.current?.focus();
  }, [certificate, isOpen]);

  const setFormValue = <Field extends keyof CertificateIssueForm>(
    field: Field,
    value: CertificateIssueForm[Field],
  ) => setForm((previous) => ({ ...previous, [field]: value }));
  const handleStudentChange = (event: ChangeEvent<HTMLSelectElement>) =>
    setFormValue("student_id", event.target.value);
  const handleInputChange =
    (field: CertificateInputField) => (event: ChangeEvent<HTMLInputElement>) =>
      setFormValue(field, event.target.value);
  const setStatus = (status: CertificateStatus) => setFormValue("status", status);
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitCertificateForm({ t, form, certificate, issueCertificate, updateCertificate, onClose });
  };
  const noStudentsAvailable = !(studentsLoading || studentsError) && students.length === 0;
  const saving = issueCertificate.isPending || updateCertificate.isPending;

  return {
    certificate,
    form,
    handleInputChange,
    handleStudentChange,
    handleSubmit,
    isEditing: Boolean(certificate),
    noStudentsAvailable,
    onClose,
    saving,
    setStatus,
    studentRef,
    students,
    studentsError,
    studentsLoading,
    submitDisabled: saving || studentsLoading || studentsError || noStudentsAvailable,
    t,
  };
}

type IssueCertificateModel = ReturnType<typeof useIssueCertificateModel>;

export default function IssueCertificateModal(props: IssueCertificateModalProps) {
  const model = useIssueCertificateModel(props);
  if (!props.isOpen) return null;
  return <CertificateDialog model={model} />;
}

function CertificateDialog({ model }: { model: IssueCertificateModel }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <button
        type="button"
        aria-label={model.t("common.close_modal", "Close modal")}
        className="absolute inset-0 h-full w-full cursor-default"
        onClick={model.onClose}
      />
      <div
        aria-labelledby="issue-certificate-title"
        aria-modal="true"
        className="relative flex max-h-[90vh] w-full max-w-lg animate-in flex-col overflow-hidden rounded-2xl bg-white shadow-2xl duration-200 fade-in zoom-in-95"
        role="dialog"
      >
        <CertificateHeader model={model} />
        <CertificateFormContent model={model} />
        <CertificateFooter model={model} />
      </div>
    </div>
  );
}

function CertificateHeader({ model }: { model: IssueCertificateModel }) {
  return (
    <div className="flex shrink-0 items-center justify-between border-gray-100 border-b px-6 py-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <FileBadge className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-bold text-gray-900 text-lg" id="issue-certificate-title">
            {model.isEditing
              ? model.t("credentials.edit_certificate", "Edit Certificate")
              : model.t("credentials.issue_certificate", "Issue Certificate")}
          </h2>
          <p className="text-gray-500 text-xs">
            {model.isEditing
              ? model.t(
                  "credentials.edit_certificate_hint",
                  "Update an existing student certificate",
                )
              : model.t("credentials.issue_certificate_hint", "Issue a new student certificate")}
          </p>
        </div>
      </div>
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
        onClick={model.onClose}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function CertificateFormContent({ model }: { model: IssueCertificateModel }) {
  return (
    <form className="flex-1 overflow-y-auto" id={FORM_ID} onSubmit={model.handleSubmit}>
      <div className="space-y-5 px-6 py-5">
        <StudentField model={model} />
        <TitleTypeFields model={model} />
        <DateFields model={model} />
        <StatusField model={model} />
      </div>
    </form>
  );
}

function StudentField({ model }: StudentFieldProps) {
  return (
    <div>
      <label className={LABEL_CLASS_NAME} htmlFor="certificate-student">
        Student *
      </label>
      <select
        required
        className={INPUT_CLASS_NAME}
        disabled={model.studentsLoading || model.studentsError || model.noStudentsAvailable}
        id="certificate-student"
        onChange={model.handleStudentChange}
        ref={model.studentRef}
        value={model.form.student_id}
      >
        <option value="">{studentOptionLabel(model)}</option>
        <MissingStudentOption model={model} />
        {model.students.map((student) => (
          <option key={student.id} value={student.id}>
            {student.name}
          </option>
        ))}
      </select>
      {model.studentsError && (
        <p className="mt-1.5 font-medium text-rose-600 text-xs">
          {model.t("credentials.student_list_failed", "Student list could not be loaded.")}
        </p>
      )}
    </div>
  );
}

function MissingStudentOption({ model }: StudentFieldProps) {
  const selectedStudentId = model.certificate?.student_id;
  if (!selectedStudentId || model.students.some((student) => student.id === selectedStudentId)) {
    return null;
  }

  return (
    <option value={selectedStudentId}>
      {model.certificate?.student_name ?? selectedStudentId}
    </option>
  );
}

function studentOptionLabel(model: IssueCertificateModel) {
  if (model.studentsLoading) {
    return model.t("credentials.loading_students", "Loading students...");
  }
  if (model.noStudentsAvailable) {
    return model.t("credentials.no_students_available", "No students available");
  }
  return model.t("credentials.select_student", "Select a student");
}

function TitleTypeFields({ model }: { model: IssueCertificateModel }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextInputField
        required
        id="certificate-title"
        label={<>{model.t("credentials.title", "Title")} *</>}
        onChange={model.handleInputChange("title")}
        placeholder="e.g. Honor Roll Certificate"
        value={model.form.title}
      />
      <TextInputField
        id="certificate-type"
        label={model.t("credentials.type", "Type")}
        onChange={model.handleInputChange("type")}
        placeholder="e.g. Academic, Sports"
        value={model.form.type}
      />
    </div>
  );
}

function DateFields({ model }: { model: IssueCertificateModel }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextInputField
        required
        id="certificate-issue-date"
        label={<>{model.t("credentials.issue_date", "Issue Date")} *</>}
        onChange={model.handleInputChange("issue_date")}
        type="date"
        value={model.form.issue_date}
      />
      <TextInputField
        id="certificate-expiry-date"
        label={model.t("credentials.expiry_date", "Expiry Date")}
        onChange={model.handleInputChange("expiry_date")}
        type="date"
        value={model.form.expiry_date}
      />
    </div>
  );
}

function StatusField({ model }: { model: IssueCertificateModel }) {
  return (
    <fieldset>
      <legend className={LABEL_CLASS_NAME}>{model.t("credentials.status", "Status")}</legend>
      <div className="mt-0.5 flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((option) => (
          <button
            type="button"
            className={`rounded-lg border px-3 py-1.5 font-medium text-xs transition-all ${
              model.form.status === option.value
                ? `${option.color} ring-2 ring-indigo-300 ring-offset-1`
                : "border-gray-200 bg-gray-50 text-gray-400 hover:border-gray-300"
            }`}
            key={option.value}
            onClick={() => model.setStatus(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function TextInputField({
  id,
  label,
  value,
  onChange,
  placeholder,
  required = false,
  type = "text",
}: TextInputFieldProps) {
  return (
    <div>
      <label className={LABEL_CLASS_NAME} htmlFor={id}>
        {label}
      </label>
      <input
        required={required}
        className={INPUT_CLASS_NAME}
        id={id}
        onChange={onChange}
        placeholder={placeholder}
        type={type}
        value={value}
      />
    </div>
  );
}

function CertificateFooter({ model }: { model: IssueCertificateModel }) {
  return (
    <div className="flex shrink-0 items-center justify-end gap-3 border-gray-100 border-t px-6 py-4">
      <button
        type="button"
        className="rounded-xl px-4 py-2.5 font-medium text-gray-700 text-sm transition-colors hover:bg-gray-100"
        onClick={model.onClose}
      >
        {model.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 font-medium text-sm text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
        disabled={model.submitDisabled}
        form={FORM_ID}
      >
        {model.saving && <Loader2 className="h-4 w-4 animate-spin" />}
        {model.isEditing
          ? model.t("common.save", "Save")
          : model.t("credentials.issue_certificate", "Issue Certificate")}
      </button>
    </div>
  );
}
