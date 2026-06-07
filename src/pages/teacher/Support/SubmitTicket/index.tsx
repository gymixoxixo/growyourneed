import {
  AlertCircle,
  CheckCircle,
  Loader2,
  Send,
  TicketIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  useCreateTeacherSupportTicket,
  type SupportTicketStatus,
  type TeacherSupportCategory,
  type TeacherSupportPriority,
  type TeacherSupportTicket,
} from "../../../../hooks/teacher/useTeacherSupport";
import {
  teacherSupportCategories,
  teacherSupportPriorities,
  teacherSupportTicketMessageMaxLength,
  teacherSupportTicketSubjectMaxLength,
} from "../../../../../shared/teacher-support";

const ticketFormSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(3)
    .max(teacherSupportTicketSubjectMaxLength),
  category: z.enum(teacherSupportCategories),
  priority: z.enum(teacherSupportPriorities),
  message: z
    .string()
    .trim()
    .min(5)
    .max(teacherSupportTicketMessageMaxLength),
});

type TicketForm = z.infer<typeof ticketFormSchema>;
type TicketFieldErrors = Partial<Record<keyof TicketForm, string>>;

function emptyTicketForm(): TicketForm {
  return {
    category: "Technical Issue",
    priority: "normal",
    subject: "",
    message: "",
  };
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-semibold text-red-600">{message}</p>;
}

function categoryLabel(
  category: TeacherSupportCategory,
  t: (key: string, fallback: string) => string,
) {
  const labels: Record<TeacherSupportCategory, string> = {
    "Technical Issue": t(
      "teacher.support.ticket.category.technical",
      "Technical issue",
    ),
    "Feature Request": t(
      "teacher.support.ticket.category.feature",
      "Feature request",
    ),
    "Grade/Data Error": t(
      "teacher.support.ticket.category.grade_data",
      "Grade or data error",
    ),
    "Access Problem": t(
      "teacher.support.ticket.category.access",
      "Access problem",
    ),
    "Training Request": t(
      "teacher.support.ticket.category.training",
      "Training request",
    ),
    Other: t("teacher.support.ticket.category.other", "Other"),
  };
  return labels[category];
}

function priorityLabel(
  priority: TeacherSupportPriority,
  t: (key: string, fallback: string) => string,
) {
  const labels: Record<TeacherSupportPriority, string> = {
    low: t("teacher.support.ticket.priority.low", "Low"),
    normal: t("teacher.support.ticket.priority.normal", "Medium"),
    high: t("teacher.support.ticket.priority.high", "High"),
    urgent: t("teacher.support.ticket.priority.urgent", "Urgent"),
  };
  return labels[priority];
}

function statusLabel(
  status: SupportTicketStatus,
  t: (key: string, fallback: string) => string,
) {
  const labels: Record<SupportTicketStatus, string> = {
    open: t("teacher.support.ticket.status.open", "Open"),
    "in-progress": t(
      "teacher.support.ticket.status.in_progress",
      "In progress",
    ),
    resolved: t("teacher.support.ticket.status.resolved", "Resolved"),
    closed: t("teacher.support.ticket.status.closed", "Closed"),
  };
  return labels[status];
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default function SubmitTicket() {
  const { t } = useTranslation();
  const [form, setForm] = useState<TicketForm>(emptyTicketForm);
  const [fieldErrors, setFieldErrors] = useState<TicketFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] =
    useState<TeacherSupportTicket | null>(null);
  const createTicket = useCreateTeacherSupportTicket();
  const isSubmitting = createTicket.isPending;

  const resetForm = () => {
    setForm(emptyTicketForm());
    setFieldErrors({});
    setSubmitError(null);
    setSubmittedTicket(null);
  };

  function onCategoryChange(value: string) {
    const nextCategory = teacherSupportCategories.find(
      (item) => item === value,
    );
    if (!nextCategory) return;
    setForm((current) => ({ ...current, category: nextCategory }));
    setFieldErrors((current) => ({ ...current, category: undefined }));
  }

  function onPriorityChange(value: string) {
    const nextPriority = teacherSupportPriorities.find(
      (item) => item === value,
    );
    if (!nextPriority) return;
    setForm((current) => ({ ...current, priority: nextPriority }));
    setFieldErrors((current) => ({ ...current, priority: undefined }));
  }

  function buildFieldErrors(error: z.ZodError<TicketForm>) {
    const nextErrors: TicketFieldErrors = {};
    for (const issue of error.issues) {
      const field = issue.path[0];
      if (field === "subject") {
        nextErrors.subject = t(
          "teacher.support.ticket.subject_error",
          "Enter a subject between 3 and {{count}} characters.",
          { count: teacherSupportTicketSubjectMaxLength },
        );
      }
      if (field === "category") {
        nextErrors.category = t(
          "teacher.support.ticket.category_error",
          "Choose a valid ticket category.",
        );
      }
      if (field === "priority") {
        nextErrors.priority = t(
          "teacher.support.ticket.priority_error",
          "Choose a valid ticket priority.",
        );
      }
      if (field === "message") {
        nextErrors.message = t(
          "teacher.support.ticket.message_error",
          "Enter a message between 5 and {{count}} characters.",
          { count: teacherSupportTicketMessageMaxLength },
        );
      }
    }
    return nextErrors;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const parsed = ticketFormSchema.safeParse(form);
    if (!parsed.success) {
      setFieldErrors(buildFieldErrors(parsed.error));
      toast.error(
        t(
          "teacher.support.ticket.validation_error",
          "Please check the highlighted ticket fields.",
        ),
      );
      return;
    }

    setFieldErrors({});
    createTicket.mutate(parsed.data, {
      onSuccess: (ticket) => {
        setSubmittedTicket(ticket);
        setForm(emptyTicketForm());
        toast.success(
          t(
            "teacher.support.ticket.submit_success",
            "Support ticket submitted",
          ),
        );
      },
      onError: (error) => {
        const message =
          error.response?.data?.message ??
          t(
            "teacher.support.ticket.submit_error",
            "Support ticket could not be submitted.",
          );
        setSubmitError(message);
        toast.error(message);
      },
    });
  }

  if (submittedTicket) {
    return (
      <div className="flex h-full items-center justify-center overflow-y-auto p-3 md:p-4 xl:p-6">
        <div className="w-full max-w-md rounded-lg border border-gray-100 bg-white p-6 text-center shadow-sm">
          <CheckCircle className="mx-auto mb-3 h-12 w-12 text-green-500" />
          <h2 className="text-lg font-bold text-gray-900">
            {t("teacher.support.ticket.submitted_title", "Ticket submitted")}
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            {t(
              "teacher.support.ticket.submitted_body",
              "Your ticket is saved and visible to support staff.",
            )}
          </p>

          <dl className="mt-5 space-y-2 rounded-lg bg-gray-50 p-4 text-start text-sm">
            <div className="flex items-start justify-between gap-3">
              <dt className="font-semibold text-gray-500">
                {t("teacher.support.ticket.subject", "Subject")}
              </dt>
              <dd className="text-end font-bold text-gray-800">
                {submittedTicket.subject}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="font-semibold text-gray-500">
                {t("teacher.support.ticket.status", "Status")}
              </dt>
              <dd className="font-bold text-blue-700">
                {statusLabel(submittedTicket.status, t)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="font-semibold text-gray-500">
                {t("teacher.support.ticket.created", "Created")}
              </dt>
              <dd className="font-bold text-gray-800">
                {formatDate(submittedTicket.created_at)}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={resetForm}
            className="mt-5 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            {t("teacher.support.ticket.submit_another", "Submit another")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-500 shadow-sm">
            <TicketIcon className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("teacher.support.ticket.title", "Submit a support ticket")}
            </h1>
            <p className="text-sm text-gray-500">
              {t(
                "teacher.support.ticket.subtitle",
                "Send a school-scoped support request.",
              )}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-lg border border-gray-100 bg-white p-5 shadow-sm"
        >
          {submitError ? (
            <div className="flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{submitError}</p>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="teacher-support-category"
                className="mb-1 block text-xs font-semibold text-gray-600"
              >
                {t("teacher.support.ticket.category", "Category")}
              </label>
              <select
                id="teacher-support-category"
                value={form.category}
                onChange={(event) => onCategoryChange(event.target.value)}
                disabled={isSubmitting}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:opacity-60"
              >
                {teacherSupportCategories.map((category) => (
                  <option key={category} value={category}>
                    {categoryLabel(category, t)}
                  </option>
                ))}
              </select>
              <FieldError message={fieldErrors.category} />
            </div>

            <div>
              <label
                htmlFor="teacher-support-priority"
                className="mb-1 block text-xs font-semibold text-gray-600"
              >
                {t("teacher.support.ticket.priority", "Priority")}
              </label>
              <select
                id="teacher-support-priority"
                value={form.priority}
                onChange={(event) => onPriorityChange(event.target.value)}
                disabled={isSubmitting}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:opacity-60"
              >
                {teacherSupportPriorities.map((priority) => (
                  <option key={priority} value={priority}>
                    {priorityLabel(priority, t)}
                  </option>
                ))}
              </select>
              <FieldError message={fieldErrors.priority} />
            </div>
          </div>

          <div>
            <label
              htmlFor="teacher-support-subject"
              className="mb-1 block text-xs font-semibold text-gray-600"
            >
              {t("teacher.support.ticket.subject", "Subject")}
            </label>
            <input
              id="teacher-support-subject"
              type="text"
              value={form.subject}
              maxLength={teacherSupportTicketSubjectMaxLength}
              onChange={(event) => {
                setForm((current) => ({
                  ...current,
                  subject: event.target.value,
                }));
                setFieldErrors((current) => ({
                  ...current,
                  subject: undefined,
                }));
              }}
              disabled={isSubmitting}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:opacity-60"
            />
            <FieldError message={fieldErrors.subject} />
          </div>

          <div>
            <label
              htmlFor="teacher-support-message"
              className="mb-1 block text-xs font-semibold text-gray-600"
            >
              {t("teacher.support.ticket.message", "Message")}
            </label>
            <textarea
              id="teacher-support-message"
              value={form.message}
              maxLength={teacherSupportTicketMessageMaxLength}
              onChange={(event) => {
                setForm((current) => ({
                  ...current,
                  message: event.target.value,
                }));
                setFieldErrors((current) => ({
                  ...current,
                  message: undefined,
                }));
              }}
              rows={6}
              disabled={isSubmitting}
              className="w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:opacity-60"
            />
            <FieldError message={fieldErrors.message} />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {isSubmitting
              ? t("teacher.support.ticket.submitting", "Submitting")
              : t("teacher.support.ticket.submit", "Submit ticket")}
          </button>
        </form>
      </div>
    </motion.div>
  );
}
