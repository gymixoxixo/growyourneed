import { isAxiosError } from "axios";
import { FileBadge, Loader2, X } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  useUpdateCertificate,
  useIssueCertificate,
  type Certificate,
  type CertificateStatus,
  type CreateCertificatePayload,
  type UpdateCertificatePayload,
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

const statusOptions: Array<{
  value: CertificateStatus;
  label: string;
  color: string;
}> = [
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

const formId = "issue-certificate-form";

function todayIsoDate() {
  return new Date().toISOString().split("T")[0];
}

function initialForm(certificate?: Certificate | null): CertificateIssueForm {
  if (certificate) {
    return {
      student_id: certificate.student_id,
      title: certificate.title,
      type: certificate.type,
      issue_date: certificate.issue_date.slice(0, 10),
      expiry_date: certificate.expiry_date?.slice(0, 10) ?? "",
      status: certificate.status,
    };
  }

  return {
    student_id: "",
    title: "",
    type: "",
    issue_date: todayIsoDate(),
    expiry_date: "",
    status: "active",
  };
}

function errorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}

export default function IssueCertificateModal({
  isOpen,
  onClose,
  certificate,
}: IssueCertificateModalProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState<CertificateIssueForm>(() =>
    initialForm(certificate),
  );
  const issueCertificate = useIssueCertificate();
  const updateCertificate = useUpdateCertificate();
  const {
    data: students,
    isLoading: studentsLoading,
    isError: studentsError,
  } = useStudents();
  const overlayRef = useRef<HTMLDivElement>(null);
  const studentRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    setForm(initialForm(certificate));
    studentRef.current?.focus();
    return undefined;
  }, [certificate, isOpen]);

  if (!isOpen) return null;

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === overlayRef.current) onClose();
  };

  const set =
    (field: keyof CertificateIssueForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.student_id) {
      toast.error(t("credentials.student_required", "Student is required"));
      return;
    }
    if (!form.title.trim()) {
      toast.error(t("credentials.title_required", "Title is required"));
      return;
    }
    if (!form.issue_date) {
      toast.error(t("credentials.issue_date_required", "Issue date is required"));
      return;
    }

    const payload: Omit<UpdateCertificatePayload, "id"> &
      CreateCertificatePayload = {
      student_id: form.student_id,
      title: form.title.trim(),
      issue_date: form.issue_date,
      status: form.status,
    };
    if (form.type.trim()) payload.type = form.type.trim();
    if (form.expiry_date) payload.expiry_date = form.expiry_date;

    if (certificate) {
      updateCertificate.mutate(
        { id: certificate.id, ...payload },
        {
          onSuccess: () => {
            toast.success(
              t(
                "credentials.certificate_updated",
                "Certificate updated successfully",
              ),
            );
            onClose();
          },
          onError: (error) =>
            toast.error(
              errorMessage(
                error,
                t(
                  "credentials.certificate_update_failed",
                  "Failed to update certificate",
                ),
              ),
            ),
        },
      );
      return;
    }

    issueCertificate.mutate(payload, {
      onSuccess: () => {
        toast.success(
          t(
            "credentials.certificate_issued",
            "Certificate issued successfully",
          ),
        );
        onClose();
      },
      onError: (error) =>
        toast.error(
          errorMessage(
            error,
            t("credentials.issue_failed", "Failed to issue certificate"),
          ),
        ),
    });
  };

  const inputCls =
    "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all disabled:opacity-60";
  const labelCls = "block text-xs font-semibold text-gray-600 mb-1.5";
  const noStudentsAvailable =
    !studentsLoading && !studentsError && (students?.length ?? 0) === 0;
  const saving = issueCertificate.isPending || updateCertificate.isPending;
  const isEditing = Boolean(certificate);
  const submitDisabled =
    saving ||
    studentsLoading ||
    studentsError ||
    noStudentsAvailable;

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <FileBadge className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {isEditing
                  ? t("credentials.edit_certificate", "Edit Certificate")
                  : t("credentials.issue_certificate", "Issue Certificate")}
              </h2>
              <p className="text-xs text-gray-500">
                {isEditing
                  ? t(
                      "credentials.edit_certificate_hint",
                      "Update an existing student certificate",
                    )
                  : t(
                      "credentials.issue_certificate_hint",
                      "Issue a new student certificate",
                    )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          id={formId}
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto"
        >
          <div className="px-6 py-5 space-y-5">
            <div>
              <label className={labelCls}>Student *</label>
              <select
                ref={studentRef}
                value={form.student_id}
                onChange={set("student_id")}
                className={inputCls}
                required
                disabled={
                  studentsLoading || studentsError || noStudentsAvailable
                }
              >
                <option value="">
                  {studentsLoading
                    ? t("credentials.loading_students", "Loading students...")
                    : noStudentsAvailable
                      ? t(
                          "credentials.no_students_available",
                          "No students available",
                        )
                      : t("credentials.select_student", "Select a student")}
                </option>
                {certificate?.student_id &&
                  !students?.some(
                    (student) => student.id === certificate.student_id,
                  ) && (
                    <option value={certificate.student_id}>
                      {certificate.student_name ?? certificate.student_id}
                    </option>
                  )}
                {students?.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name}
                  </option>
                ))}
              </select>
              {studentsError && (
                <p className="mt-1.5 text-xs font-medium text-rose-600">
                  {t(
                    "credentials.student_list_failed",
                    "Student list could not be loaded.",
                  )}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  {t("credentials.title", "Title")} *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={set("title")}
                  placeholder="e.g. Honor Roll Certificate"
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>
                  {t("credentials.type", "Type")}
                </label>
                <input
                  type="text"
                  value={form.type}
                  onChange={set("type")}
                  placeholder="e.g. Academic, Sports"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  {t("credentials.issue_date", "Issue Date")} *
                </label>
                <input
                  type="date"
                  value={form.issue_date}
                  onChange={set("issue_date")}
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>
                  {t("credentials.expiry_date", "Expiry Date")}
                </label>
                <input
                  type="date"
                  value={form.expiry_date}
                  onChange={set("expiry_date")}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>
                {t("credentials.status", "Status")}
              </label>
              <div className="flex flex-wrap gap-2 mt-0.5">
                {statusOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, status: option.value }))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                      form.status === option.value
                        ? `${option.color} ring-2 ring-offset-1 ring-indigo-300`
                        : "bg-gray-50 text-gray-400 border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </form>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
          >
            {t("common.cancel", "Cancel")}
          </button>
          <button
            type="submit"
            form={formId}
            disabled={submitDisabled}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {isEditing
              ? t("common.save", "Save")
              : t("credentials.issue_certificate", "Issue Certificate")}
          </button>
        </div>
      </div>
    </div>
  );
}
