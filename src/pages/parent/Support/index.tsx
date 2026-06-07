import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Ticket,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import React, { ComponentType, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import {
  parentSupportCategories,
  parentSupportPriorities,
  type ParentSupportCategory,
  type ParentSupportPriority,
} from "../../../../shared/parent-support";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  type ParentSupportTicket,
  useCreateParentSupportTicket,
  useDeleteParentSupportTicket,
  useParentSupportTickets,
} from "../../../hooks/parent/useParentSupport";

interface ParentSupportForm {
  subject: string;
  category: ParentSupportCategory;
  priority: ParentSupportPriority;
  message: string;
}

interface ErrorLike {
  response?: {
    data?: {
      message?: string;
    };
  };
  message?: string;
}

interface ParentFaq {
  id: string;
  question: string;
  answer: string;
}

const defaultTicketForm: ParentSupportForm = {
  subject: "",
  category: "general",
  priority: "normal",
  message: "",
};

const categoryFallbackLabels: Record<ParentSupportCategory, string> = {
  general: "General Inquiry",
  fees: "Fees & Payments",
  grades: "Grades & Exams",
  attendance: "Attendance",
  technical: "Technical Issue",
};

const priorityFallbackLabels: Record<ParentSupportPriority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

const statusFallbackLabels: Record<ParentSupportTicket["status"], string> = {
  open: "Open",
  "in-progress": "In progress",
  resolved: "Resolved",
  closed: "Closed",
};

const statusColor: Record<ParentSupportTicket["status"], string> = {
  open: "bg-blue-50 text-blue-700",
  "in-progress": "bg-amber-50 text-amber-700",
  resolved: "bg-green-50 text-green-700",
  closed: "bg-gray-100 text-gray-600",
};

function isParentSupportCategory(
  value: string,
): value is ParentSupportCategory {
  return parentSupportCategories.some((category) => category === value);
}

function isParentSupportPriority(
  value: string,
): value is ParentSupportPriority {
  return parentSupportPriorities.some((priority) => priority === value);
}

function getErrorMessage(error: ErrorLike, fallback: string) {
  return error.response?.data?.message || error.message || fallback;
}

function formatTicketDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function SupportRetryState({
  title,
  description,
  isFetching,
  onRetry,
}: {
  title: string;
  description: string;
  isFetching: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-rose-100 bg-white p-6 text-center shadow-sm">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h2 className="text-sm font-black text-gray-950">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-xs font-semibold text-gray-500">
        {description}
      </p>
      <button
        type="button"
        onClick={onRetry}
        disabled={isFetching}
        className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-60"
      >
        <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function HelpCenter() {
  const { t } = useTranslation();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const faqs: ParentFaq[] = [
    {
      id: "grades",
      question: t(
        "parent.support.faq.gradesQuestion",
        "How do I view my child's grades?",
      ),
      answer: t(
        "parent.support.faq.gradesAnswer",
        "Navigate to the Grades section from the sidebar. Grade records are grouped by child, and the Report Card view shows semester averages.",
      ),
    },
    {
      id: "fees",
      question: t(
        "parent.support.faq.feesQuestion",
        "How do I pay outstanding fees?",
      ),
      answer: t(
        "parent.support.faq.feesAnswer",
        "Go to the Fees section and open Outstanding. Each invoice shows the amount, due date, and status. Contact the school finance office to process payments.",
      ),
    },
    {
      id: "messages",
      question: t(
        "parent.support.faq.messagesQuestion",
        "How can I message a teacher?",
      ),
      answer: t(
        "parent.support.faq.messagesAnswer",
        "Use the Messages section and open Compose. If you do not know the teacher's user ID, contact the school office.",
      ),
    },
    {
      id: "attendance",
      question: t(
        "parent.support.faq.attendanceQuestion",
        "How do I track my child's attendance?",
      ),
      answer: t(
        "parent.support.faq.attendanceAnswer",
        "The Attendance section shows a summary and history for all linked children, including present, absent, and late records.",
      ),
    },
    {
      id: "exams",
      question: t(
        "parent.support.faq.examsQuestion",
        "Where can I find exam schedules?",
      ),
      answer: t(
        "parent.support.faq.examsAnswer",
        "The Exams section has a Schedule tab for upcoming exams and a Results tab for completed exam grades.",
      ),
    },
    {
      id: "profile",
      question: t(
        "parent.support.faq.profileQuestion",
        "How do I update my contact information?",
      ),
      answer: t(
        "parent.support.faq.profileAnswer",
        "Go to Profile, open My Profile, update your name, email, or phone number, then save your changes.",
      ),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-emerald-600 to-teal-800 p-5 text-white">
          <div className="pointer-events-none absolute inset-e-0 top-0 bottom-0 w-32 opacity-10">
            <HelpCircle className="absolute -inset-e-4 -top-4 h-36 w-36" />
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
              <HelpCircle className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">
                {t("parent.support.helpCenter", "Help Center")}
              </h1>
              <p className="text-xs text-emerald-200">
                {t("parent.support.faqCount", "{{count}} frequently asked questions", {
                  count: faqs.length,
                })}
              </p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-gray-50 rounded-2xl border border-gray-100 bg-white shadow-sm">
          {faqs.map((faq, index) => (
            <div key={faq.id}>
              <button
                type="button"
                onClick={() => {
                  setOpenIndex(openIndex === index ? null : index);
                }}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start transition-colors hover:bg-gray-50"
              >
                <span className="text-sm font-semibold text-gray-800">
                  {faq.question}
                </span>
                {openIndex === index ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-emerald-500" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" />
                )}
              </button>
              {openIndex === index ? (
                <div className="px-5 pb-4 text-sm leading-relaxed text-gray-600">
                  {faq.answer}
                </div>
              ) : null}
            </div>
          ))}
        </div>

        <p className="text-center text-xs text-gray-400">
          {t(
            "parent.support.ticketHint",
            "Still need help? Use the Submit Ticket form to contact support.",
          )}
        </p>
      </div>
    </motion.div>
  );
}

function SubmitTicket() {
  const { t } = useTranslation();
  const [form, setForm] = useState<ParentSupportForm>(defaultTicketForm);
  const [ticketToDelete, setTicketToDelete] =
    useState<ParentSupportTicket | null>(null);
  const ticketsQuery = useParentSupportTickets();
  const createTicket = useCreateParentSupportTicket();
  const deleteTicket = useDeleteParentSupportTicket();
  const tickets = ticketsQuery.data?.data ?? [];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const subject = form.subject.trim();
    const message = form.message.trim();

    if (!subject || !message) {
      toast.error(
        t(
          "parent.support.subjectMessageRequired",
          "Subject and message are required.",
        ),
      );
      return;
    }

    createTicket.mutate(
      {
        subject,
        category: form.category,
        priority: form.priority,
        message,
      },
      {
        onSuccess: () => {
          setForm(defaultTicketForm);
          toast.success(
            t(
              "parent.support.ticketSubmitted",
              "Ticket submitted. Support will follow up from the existing support queue.",
            ),
          );
        },
        onError: (error) => {
          toast.error(
            getErrorMessage(
              error,
              t("parent.support.submitFailed", "Failed to submit ticket."),
            ),
          );
        },
      },
    );
  }

  function handleCloseDeleteModal() {
    if (deleteTicket.isPending) {
      return;
    }
    setTicketToDelete(null);
  }

  function handleConfirmDelete() {
    if (!ticketToDelete) {
      return;
    }

    deleteTicket.mutate(ticketToDelete.id, {
      onSuccess: () => {
        toast.success(t("parent.support.ticketDeleted", "Ticket deleted."));
        setTicketToDelete(null);
      },
      onError: (error) => {
        toast.error(
          getErrorMessage(
            error,
            t("parent.support.deleteFailed", "Failed to delete ticket."),
          ),
        );
      },
    });
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-emerald-600 to-teal-800 p-5 text-white">
          <div className="pointer-events-none absolute inset-e-0 top-0 bottom-0 w-32 opacity-10">
            <MessageSquare className="absolute -inset-e-4 -top-4 h-36 w-36" />
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
              <MessageSquare className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">
                {t("parent.support.submitTicket", "Submit a Ticket")}
              </h1>
              <p className="text-xs text-emerald-200">
                {t(
                  "parent.support.submitSubtitle",
                  "Send a real support request to the school support queue",
                )}
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                {t("parent.support.category", "Category")}
              </label>
              <select
                value={form.category}
                disabled={createTicket.isPending}
                onChange={(e) => {
                  const nextCategory = e.target.value;
                  if (isParentSupportCategory(nextCategory)) {
                    setForm((current) => ({
                      ...current,
                      category: nextCategory,
                    }));
                  }
                }}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:cursor-wait disabled:opacity-60"
              >
                {parentSupportCategories.map((category) => (
                  <option key={category} value={category}>
                    {t(
                      `parent.support.categories.${category}`,
                      categoryFallbackLabels[category],
                    )}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-600">
                {t("parent.support.priority", "Priority")}
              </label>
              <select
                value={form.priority}
                disabled={createTicket.isPending}
                onChange={(e) => {
                  const nextPriority = e.target.value;
                  if (isParentSupportPriority(nextPriority)) {
                    setForm((current) => ({
                      ...current,
                      priority: nextPriority,
                    }));
                  }
                }}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:cursor-wait disabled:opacity-60"
              >
                {parentSupportPriorities.map((priority) => (
                  <option key={priority} value={priority}>
                    {t(
                      `parent.support.priorities.${priority}`,
                      priorityFallbackLabels[priority],
                    )}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("parent.support.subject", "Subject")}
            </label>
            <input
              type="text"
              value={form.subject}
              disabled={createTicket.isPending}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  subject: e.target.value,
                }))
              }
              placeholder={t(
                "parent.support.subjectPlaceholder",
                "Brief description of your issue",
              )}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:cursor-wait disabled:opacity-60"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-600">
              {t("parent.support.message", "Message")}
            </label>
            <textarea
              rows={5}
              value={form.message}
              disabled={createTicket.isPending}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  message: e.target.value,
                }))
              }
              placeholder={t(
                "parent.support.messagePlaceholder",
                "Describe your issue in detail",
              )}
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:cursor-wait disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={createTicket.isPending}
            className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-600 disabled:cursor-wait disabled:opacity-50"
          >
            {createTicket.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {createTicket.isPending
              ? t("parent.support.submitting", "Submitting...")
              : t("parent.support.submitTicketAction", "Submit Ticket")}
          </button>
        </form>

        {ticketsQuery.isLoading ? (
          <div className="flex justify-center rounded-2xl border border-gray-100 bg-white py-8 shadow-sm">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-500" />
          </div>
        ) : ticketsQuery.isError ? (
          <SupportRetryState
            title={t(
              "parent.support.ticketsUnavailable",
              "Support tickets unavailable",
            )}
            description={t(
              "parent.support.ticketsRetryDescription",
              "Retry the existing support endpoint before creating, deleting, or reviewing tickets.",
            )}
            isFetching={ticketsQuery.isFetching}
            onRetry={() => {
              void ticketsQuery.refetch();
            }}
          />
        ) : tickets.length > 0 ? (
          <div className="space-y-3 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-bold text-gray-800">
              <Ticket className="h-4 w-4 text-emerald-500" />
              {t("parent.support.yourTickets", "Your Tickets")} ({tickets.length})
            </h3>
            {tickets.map((ticket) => (
              <div
                key={ticket.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-gray-100 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-gray-800">
                    {ticket.subject}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {t(
                      `parent.support.categories.${ticket.category}`,
                      categoryFallbackLabels[ticket.category],
                    )}{" "}
                    / {formatTicketDate(ticket.created_at)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusColor[ticket.status]}`}
                    >
                      {t(
                        `parent.support.statuses.${ticket.status}`,
                        statusFallbackLabels[ticket.status],
                      )}
                    </span>
                    <span className="rounded-full bg-gray-50 px-2 py-0.5 text-[11px] font-semibold text-gray-600">
                      {t(
                        `parent.support.priorities.${ticket.priority}`,
                        priorityFallbackLabels[ticket.priority],
                      )}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTicketToDelete(ticket)}
                  disabled={deleteTicket.isPending}
                  aria-label={t(
                    "parent.support.deleteTicketLabel",
                    "Delete support ticket {{subject}}",
                    { subject: ticket.subject },
                  )}
                  className="mt-1 text-gray-400 transition-colors hover:text-red-500 disabled:cursor-wait disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-sm">
            <Ticket className="mx-auto mb-3 h-8 w-8 text-emerald-200" />
            <h3 className="text-sm font-black text-gray-900">
              {t("parent.support.noTickets", "No support tickets yet")}
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-xs font-semibold text-gray-500">
              {t(
                "parent.support.noTicketsDescription",
                "Submitted tickets will appear here with their current support status.",
              )}
            </p>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(ticketToDelete)}
        title={t("parent.support.deleteTicketTitle", "Delete support ticket")}
        message={t(
          "parent.support.deleteTicketMessage",
          "This removes the selected support ticket from your account. This action cannot be undone.",
        )}
        confirmLabel={t("parent.support.deleteTicketConfirm", "Delete ticket")}
        cancelLabel={t("common.cancel", "Cancel")}
        loading={deleteTicket.isPending}
        onConfirm={handleConfirmDelete}
        onCancel={handleCloseDeleteModal}
        onClose={handleCloseDeleteModal}
      />
    </motion.div>
  );
}

const componentMap: Record<string, ComponentType> = {
  "help-center": HelpCenter,
  "submit-ticket": SubmitTicket,
};

export default function ParentSupport() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/support/help-center", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
