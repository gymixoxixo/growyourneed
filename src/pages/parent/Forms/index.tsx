import {
  CheckCircle2,
  ClipboardList,
  FileCheck,
  Loader2,
  PenLine,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, FormEvent, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import {
  useParentChildren,
  useParentFormResponses,
  useParentForms,
  useRespondToForm,
  type ParentPermissionForm,
  type ParentPermissionFormResponse,
  type ParentPermissionResponseValue,
} from "../../../hooks/parent";
import {
  parentPermissionNotesMaxLength,
  parentPermissionResponseValues,
  parentPermissionSignatureMaxLength,
} from "../../../../shared/parent-forms";
import ParentDataErrorState from "../components/ParentDataErrorState";

interface SignModalProps {
  form: ParentPermissionForm;
  onClose: () => void;
}

function formatDate(value: string | null, language: string) {
  if (!value) {
    return null;
  }

  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
  }).format(date);
}

function responseLabel(
  response: ParentPermissionResponseValue,
  t: ReturnType<typeof useTranslation>["t"],
) {
  const labels: Record<ParentPermissionResponseValue, string> = {
    approved: t("parent.forms.response.approved", "Approved"),
    declined: t("parent.forms.response.declined", "Declined"),
  };

  return labels[response];
}

function responseClass(response: ParentPermissionResponseValue) {
  const classes: Record<ParentPermissionResponseValue, string> = {
    approved: "bg-emerald-100 text-emerald-700",
    declined: "bg-red-100 text-red-600",
  };

  return classes[response];
}

function SignModal({ form, onClose }: SignModalProps) {
  const { t } = useTranslation();
  const childrenQuery = useParentChildren();
  const respondToForm = useRespondToForm();
  const children = childrenQuery.data ?? [];
  const [studentId, setStudentId] = useState("");
  const [response, setResponse] =
    useState<ParentPermissionResponseValue>("approved");
  const [signature, setSignature] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!studentId && children[0]?.id) {
      setStudentId(children[0].id);
    }
  }, [children, studentId]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!studentId) {
      toast.error(
        t("parent.forms.validation.child_required", "Please select a child."),
      );
      return;
    }

    if (!signature.trim()) {
      toast.error(
        t(
          "parent.forms.validation.signature_required",
          "Please enter your full name as signature.",
        ),
      );
      return;
    }

    respondToForm.mutate(
      {
        form_id: form.id,
        student_id: studentId,
        response,
        signature_name: signature.trim(),
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success(t("parent.forms.submit_success", "Form submitted."));
          onClose();
        },
        onError: (error) => {
          toast.error(
            error.message ||
              t("parent.forms.submit_error", "Form response could not be submitted."),
          );
        },
      },
    );
  }

  return (
    <div
      className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4"
      role="presentation"
      onClick={() => {
        if (!respondToForm.isPending) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="parent-form-sign-title"
        className="bg-white rounded-2xl shadow-xl max-w-md w-full p-5 space-y-4"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="parent-form-sign-title"
              className="font-black text-gray-900 text-lg"
            >
              {form.title}
            </h2>
            {form.description ? (
              <p className="mt-1 text-sm text-gray-600">{form.description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={respondToForm.isPending}
            aria-label={t("common.close", "Close")}
            className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {childrenQuery.isError ? (
          <div className="rounded-xl border border-rose-100 bg-rose-50 p-3 text-sm text-rose-700">
            <p className="font-semibold">
              {t(
                "parent.forms.children_error_title",
                "Children could not be loaded",
              )}
            </p>
            <p className="mt-1 text-xs">
              {t(
                "parent.forms.children_error_description",
                "A linked child is required before this form can be submitted.",
              )}
            </p>
            <button
              type="button"
              onClick={() => void childrenQuery.refetch()}
              disabled={childrenQuery.isFetching}
              className="mt-3 inline-flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-rose-700 disabled:opacity-60"
            >
              {childrenQuery.isFetching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : null}
              {t("common.retry", "Retry")}
            </button>
          </div>
        ) : null}

        {!childrenQuery.isError && childrenQuery.isLoading ? (
          <div className="h-24 rounded-xl bg-gray-100 animate-pulse" />
        ) : null}

        {!childrenQuery.isError && !childrenQuery.isLoading && children.length === 0 ? (
          <div className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-sm font-semibold text-amber-700">
            {t(
              "parent.forms.no_children",
              "No linked children are available for this form.",
            )}
          </div>
        ) : null}

        {!childrenQuery.isError && children.length > 0 ? (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <label
                htmlFor="parent-form-child"
                className="text-sm font-semibold text-gray-700"
              >
                {t("parent.forms.child_label", "Child")}
              </label>
              <select
                id="parent-form-child"
                value={studentId}
                onChange={(event) => setStudentId(event.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                required
              >
                {children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name}
                  </option>
                ))}
              </select>
            </div>

            <fieldset className="space-y-1">
              <legend className="text-sm font-semibold text-gray-700">
                {t("parent.forms.response_label", "Response")}
              </legend>
              <div className="flex gap-3">
                {parentPermissionResponseValues.map((value) => (
                  <label
                    key={value}
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="response"
                      value={value}
                      checked={response === value}
                      onChange={() => setResponse(value)}
                      className="accent-emerald-500"
                    />
                    <span className="text-sm">{responseLabel(value, t)}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="space-y-1">
              <label
                htmlFor="parent-form-signature"
                className="text-sm font-semibold text-gray-700"
              >
                {t("parent.forms.signature_label", "Full name")}
              </label>
              <input
                id="parent-form-signature"
                type="text"
                value={signature}
                onChange={(event) => setSignature(event.target.value)}
                placeholder={t(
                  "parent.forms.signature_placeholder",
                  "Your full name",
                )}
                maxLength={parentPermissionSignatureMaxLength}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                required
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="parent-form-notes"
                className="text-sm font-semibold text-gray-700"
              >
                {t("parent.forms.notes_label", "Notes")}
                <span className="text-gray-400 font-normal">
                  {" "}
                  {t("common.optional", "(optional)")}
                </span>
              </label>
              <textarea
                id="parent-form-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={2}
                maxLength={parentPermissionNotesMaxLength}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
              <p className="text-end text-[11px] font-semibold text-gray-400">
                {t("parent.forms.notes_count", {
                  defaultValue: "{{count}}/{{max}} characters",
                  count: notes.length,
                  max: parentPermissionNotesMaxLength,
                })}
              </p>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={respondToForm.isPending}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-500 text-white text-sm font-semibold rounded-xl py-2.5 hover:bg-emerald-600 transition disabled:opacity-60 cursor-pointer"
              >
                {respondToForm.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {respondToForm.isPending
                  ? t("parent.forms.submitting", "Submitting")
                  : t("parent.forms.submit_response", "Submit response")}
              </button>
              <button
                type="button"
                onClick={onClose}
                disabled={respondToForm.isPending}
                className="px-4 py-2 text-sm text-gray-500 border border-gray-200 rounded-xl hover:bg-gray-50 transition disabled:opacity-60"
              >
                {t("common.cancel", "Cancel")}
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
}

function PendingForms() {
  const { t, i18n } = useTranslation();
  const formsQuery = useParentForms();
  const [signing, setSigning] = useState<ParentPermissionForm | null>(null);
  const forms = formsQuery.data ?? [];
  const pending = useMemo(
    () => forms.filter((form) => form.status === "active" && !form.my_response),
    [forms],
  );

  if (formsQuery.isError) {
    return (
      <ParentDataErrorState
        title={t(
          "parent.forms.pending_error_title",
          "Permission forms could not be loaded",
        )}
        description={t(
          "parent.forms.pending_error_description",
          "Try again to reload forms awaiting your response.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={formsQuery.isFetching}
        onRetry={() => void formsQuery.refetch()}
        tone="indigo"
      />
    );
  }

  if (formsQuery.isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2].map((item) => (
          <div
            key={item}
            className="h-24 bg-gray-100 rounded-2xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="bg-linear-to-br from-violet-600 to-purple-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <FileCheck className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <FileCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">
                {t("parent.forms.pending_title", "Pending Forms")}
              </h1>
              <p className="text-violet-200 text-xs">
                {t("parent.forms.pending_count", {
                  defaultValue: "{{count}} form awaiting signature",
                  defaultValue_plural: "{{count}} forms awaiting signature",
                  count: pending.length,
                })}
              </p>
            </div>
          </div>
        </div>

        {pending.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-violet-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-violet-100 flex items-center justify-center">
              <ClipboardList className="w-7 h-7 text-violet-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              {t(
                "parent.forms.pending_empty_title",
                "All forms signed - nothing pending",
              )}
            </p>
            <p className="text-xs text-gray-400">
              {t("parent.forms.pending_empty_description", "You're all caught up.")}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pending.map((form) => (
              <div
                key={form.id}
                className="bg-white rounded-2xl border border-violet-100 shadow-sm overflow-hidden hover:shadow-md transition-all"
              >
                <div className="h-1 bg-violet-400" />
                <div className="p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 flex-1 min-w-0">
                    <p className="font-semibold text-gray-800 text-sm">
                      {form.title}
                    </p>
                    {form.description ? (
                      <p className="text-xs text-gray-500 line-clamp-2">
                        {form.description}
                      </p>
                    ) : null}
                    {form.due_date ? (
                      <p className="text-xs text-rose-500">
                        {t("parent.forms.due_date", {
                          defaultValue: "Due: {{date}}",
                          date: formatDate(form.due_date, i18n.language),
                        })}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSigning(form)}
                    className="shrink-0 flex items-center gap-1 bg-violet-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl hover:bg-violet-600 transition cursor-pointer"
                  >
                    <PenLine className="w-3 h-3" />
                    {t("parent.forms.sign_action", "Sign")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {signing ? (
          <SignModal form={signing} onClose={() => setSigning(null)} />
        ) : null}
      </div>
    </div>
  );
}

function SignedFormRow({ response }: { response: ParentPermissionFormResponse }) {
  const { t, i18n } = useTranslation();

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3">
      {response.response === "approved" ? (
        <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
      ) : (
        <XCircle className="w-5 h-5 text-red-400 shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-gray-800 text-sm truncate">
          {response.form_title ?? t("parent.forms.form_fallback", "Form")}
        </p>
        <p className="text-xs text-gray-500">
          {t("parent.forms.signed_by", {
            defaultValue: "Signed by {{name}}",
            name: response.signature_name,
          })}
          {response.student_name ? ` | ${response.student_name}` : ""}
        </p>
        <p className="text-[11px] text-gray-400">
          {formatDate(response.created_at, i18n.language) ?? response.created_at}
        </p>
      </div>
      <span
        className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${responseClass(response.response)}`}
      >
        {responseLabel(response.response, t)}
      </span>
    </div>
  );
}

function SignedForms() {
  const { t } = useTranslation();
  const responsesQuery = useParentFormResponses();
  const responses = responsesQuery.data ?? [];

  if (responsesQuery.isError) {
    return (
      <ParentDataErrorState
        title={t(
          "parent.forms.signed_error_title",
          "Signed forms could not be loaded",
        )}
        description={t(
          "parent.forms.signed_error_description",
          "Try again to reload submitted permission form responses.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={responsesQuery.isFetching}
        onRetry={() => void responsesQuery.refetch()}
        tone="indigo"
      />
    );
  }

  if (responsesQuery.isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2].map((item) => (
          <div
            key={item}
            className="h-20 bg-gray-100 rounded-2xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-sm">
            <ClipboardList className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("parent.forms.signed_title", "Signed Forms")}
            </h1>
            <p className="text-xs text-gray-400">
              {t("parent.forms.response_count", {
                defaultValue: "{{count}} response",
                defaultValue_plural: "{{count}} responses",
                count: responses.length,
              })}
            </p>
          </div>
        </div>

        {responses.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-emerald-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
              <FileCheck className="w-7 h-7 text-emerald-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              {t("parent.forms.signed_empty_title", "No signed forms yet")}
            </p>
            <p className="text-xs text-gray-400">
              {t(
                "parent.forms.signed_empty_description",
                "Signed forms will appear here.",
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {responses.map((response) => (
              <SignedFormRow key={response.id} response={response} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export const parentFormsViewKeys = ["pending", "signed"] as const;

type ParentFormsViewKey = (typeof parentFormsViewKeys)[number];

const parentFormsViewKeySet: ReadonlySet<string> = new Set(
  parentFormsViewKeys,
);

function isParentFormsViewKey(value: string): value is ParentFormsViewKey {
  return parentFormsViewKeySet.has(value);
}

const componentMap: Record<ParentFormsViewKey, ComponentType> = {
  pending: PendingForms,
  signed: SignedForms,
};

export default function ParentForms() {
  const location = useLocation();
  const slug = location.pathname.split("/").pop() ?? "pending";
  const ActiveComponent = isParentFormsViewKey(slug)
    ? componentMap[slug]
    : PendingForms;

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
