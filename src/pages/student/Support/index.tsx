import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  Headphones,
  Loader2,
  MessageSquare,
  Pencil,
  RefreshCw,
  Save,
  Search,
  Send,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { type ComponentType, useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import { useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useStudentHelpArticle,
  useStudentHelpArticles,
  useStudentHelpCategories,
} from "../../../hooks/student/useStudentHelp";
import {
  useCreateStudentSupportTicket,
  useDeleteStudentSupportTicket,
  useStudentSupportTicket,
  useStudentSupportTickets,
  useUpdateStudentSupportTicket,
} from "../../../hooks/student/useStudentSupport";
import type {
  StudentSupportCategory,
  StudentSupportPriority,
  StudentSupportTicket,
  SupportTicketStatus,
} from "../../../hooks/student/useStudentSupport";
import {
  supportTicketStatuses,
  studentSupportCategories,
  studentSupportPriorities,
  studentSupportTicketMessageMaxLength,
  studentSupportTicketSubjectMaxLength,
} from "../../../../shared/student-support";

const ticketFormSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(3, "Subject is required")
    .max(studentSupportTicketSubjectMaxLength),
  category: z.enum(studentSupportCategories),
  priority: z.enum(studentSupportPriorities),
  message: z
    .string()
    .trim()
    .min(5, "Message is required")
    .max(studentSupportTicketMessageMaxLength),
});

type TicketFormValues = z.infer<typeof ticketFormSchema>;

const ticketEditFormSchema = ticketFormSchema.extend({
  status: z.enum(supportTicketStatuses),
});

type TicketEditFormValues = z.infer<typeof ticketEditFormSchema>;
const studentSupportTicketPageLimit = 25;

function emptyTicketFormValues(): TicketFormValues {
  return {
    subject: "",
    category: "general",
    priority: "normal",
    message: "",
  };
}

function ticketEditFormValues(ticket: StudentSupportTicket): TicketEditFormValues {
  return {
    subject: ticket.subject,
    category: ticket.category,
    priority: ticket.priority,
    message: ticket.message,
    status: ticket.status,
  };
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

function categoryLabel(
  category: StudentSupportCategory,
  t: (key: string, fallback: string) => string,
) {
  const labels: Record<StudentSupportCategory, string> = {
    general: t("student.support.category.general", "General"),
    grades: t("student.support.category.grades", "Grades"),
    attendance: t("student.support.category.attendance", "Attendance"),
    technical: t("student.support.category.technical", "Technical issue"),
    assignments: t("student.support.category.assignments", "Assignments"),
    fees: t("student.support.category.fees", "Fees"),
    other: t("student.support.category.other", "Other"),
  };
  return labels[category];
}

function priorityLabel(
  priority: StudentSupportPriority,
  t: (key: string, fallback: string) => string,
) {
  const labels: Record<StudentSupportPriority, string> = {
    low: t("student.support.priority.low", "Low"),
    normal: t("student.support.priority.normal", "Normal"),
    high: t("student.support.priority.high", "High"),
    urgent: t("student.support.priority.urgent", "Urgent"),
  };
  return labels[priority];
}

function statusLabel(
  status: SupportTicketStatus,
  t: (key: string, fallback: string) => string,
) {
  const labels: Record<SupportTicketStatus, string> = {
    open: t("student.support.status.open", "Open"),
    "in-progress": t("student.support.status.in_progress", "In progress"),
    resolved: t("student.support.status.resolved", "Resolved"),
    closed: t("student.support.status.closed", "Closed"),
  };
  return labels[status];
}

function statusClass(status: SupportTicketStatus) {
  switch (status) {
    case "open":
      return "bg-blue-50 text-blue-700";
    case "in-progress":
      return "bg-amber-50 text-amber-700";
    case "resolved":
      return "bg-green-50 text-green-700";
    case "closed":
      return "bg-gray-50 text-gray-600";
  }
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-medium text-red-600">{message}</p>;
}

function HelpArticleDetail({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const {
    data: article,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useStudentHelpArticle(slug);

  if (isLoading) {
    return (
      <div className="space-y-2">
        <div className="h-3 w-full animate-pulse rounded bg-gray-100" />
        <div className="h-3 w-5/6 animate-pulse rounded bg-gray-100" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-gray-100" />
      </div>
    );
  }

  if (isError || !article) {
    return (
      <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-4">
        <p className="text-xs font-bold text-amber-900">
          {t(
            "student.support.help.detail_error",
            "This help article could not be loaded.",
          )}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-amber-800 shadow-sm hover:bg-amber-100 disabled:opacity-60"
        >
          {isFetching ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          {t("common.retry", "Retry")}
        </button>
      </div>
    );
  }

  return (
    <div className="prose prose-sm max-w-none text-gray-600">
      <ReactMarkdown>{article.body_markdown}</ReactMarkdown>
    </div>
  );
}

interface SupportTicketDetailModalProps {
  ticketId: string;
  onClose: () => void;
}

function SupportTicketDetailModal({
  ticketId,
  onClose,
}: SupportTicketDetailModalProps) {
  const { t } = useTranslation();
  const {
    data: ticket,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useStudentSupportTicket(ticketId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/45 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-support-ticket-detail-title"
        className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-lime-600">
              {t("student.support.ticket.detail_eyebrow", "Ticket details")}
            </p>
            <h2
              id="student-support-ticket-detail-title"
              className="mt-1 truncate text-lg font-black text-gray-900"
            >
              {ticket?.subject ??
                t("student.support.ticket.detail_title", "Support ticket")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close", "Close")}
            className="rounded-xl border border-gray-100 p-2 text-gray-500 transition-colors hover:bg-gray-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[72vh] overflow-y-auto px-5 py-5">
          {isLoading ? (
            <div className="space-y-4">
              <div className="h-4 w-40 animate-pulse rounded bg-gray-100" />
              <div className="rounded-xl bg-gray-50 p-4">
                <div className="h-3 w-full animate-pulse rounded bg-gray-200" />
                <div className="mt-2 h-3 w-5/6 animate-pulse rounded bg-gray-200" />
                <div className="mt-2 h-3 w-2/3 animate-pulse rounded bg-gray-200" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-gray-100 p-3"
                  >
                    <div className="h-3 w-16 animate-pulse rounded bg-gray-100" />
                    <div className="mt-2 h-4 w-28 animate-pulse rounded bg-gray-100" />
                  </div>
                ))}
              </div>
            </div>
          ) : isError || !ticket ? (
            <div className="rounded-2xl border border-red-100 bg-red-50 px-5 py-8 text-center">
              <AlertCircle className="mx-auto mb-3 h-9 w-9 text-red-300" />
              <p className="text-sm font-semibold text-red-800">
                {t(
                  "student.support.ticket.detail_load_error",
                  "This support ticket could not be loaded.",
                )}
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                disabled={isFetching}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100 disabled:opacity-60"
              >
                {isFetching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                {isFetching
                  ? t("common.retrying", "Retrying...")
                  : t("common.retry", "Retry")}
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusClass(
                    ticket.status,
                  )}`}
                >
                  {statusLabel(ticket.status, t)}
                </span>
                <span className="rounded-full bg-gray-50 px-2.5 py-1 text-xs font-bold text-gray-600">
                  {priorityLabel(ticket.priority, t)}
                </span>
                <span className="rounded-full bg-gray-50 px-2.5 py-1 text-xs font-bold text-gray-600">
                  {categoryLabel(ticket.category, t)}
                </span>
              </div>

              <div className="rounded-2xl bg-gray-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  {t("student.support.ticket.message", "Message")}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
                  {ticket.message}
                </p>
              </div>

              <dl className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-gray-100 p-3">
                  <dt className="text-xs font-bold uppercase tracking-wide text-gray-500">
                    {t("student.support.ticket.status", "Status")}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-gray-800">
                    {statusLabel(ticket.status, t)}
                  </dd>
                </div>
                <div className="rounded-xl border border-gray-100 p-3">
                  <dt className="text-xs font-bold uppercase tracking-wide text-gray-500">
                    {t("student.support.ticket.category", "Category")}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-gray-800">
                    {categoryLabel(ticket.category, t)}
                  </dd>
                </div>
                <div className="rounded-xl border border-gray-100 p-3">
                  <dt className="text-xs font-bold uppercase tracking-wide text-gray-500">
                    {t("student.support.ticket.created", "Created")}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-gray-800">
                    {formatDate(ticket.created_at)}
                  </dd>
                </div>
                <div className="rounded-xl border border-gray-100 p-3">
                  <dt className="text-xs font-bold uppercase tracking-wide text-gray-500">
                    {t("student.support.ticket.updated", "Updated")}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-gray-800">
                    {formatDate(ticket.updated_at)}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function HelpCenter() {
  const { t } = useTranslation();
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | undefined>();
  const { data: categories = [] } = useStudentHelpCategories();
  const {
    data: articles = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useStudentHelpArticles({
    q: query || undefined,
    category,
  });

  useEffect(() => {
    if (openSlug && !articles.some((article) => article.slug === openSlug)) {
      setOpenSlug(null);
    }
  }, [articles, openSlug]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-500 shadow-sm">
            <Headphones className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("student.support.help.title", "Help Center")}
            </h1>
            <p className="text-sm text-gray-500">
              {t(
                "student.support.help.subtitle",
                "Published guidance for student workflows",
              )}
            </p>
          </div>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            setQuery(search.trim());
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <label htmlFor="student-help-search" className="sr-only">
              {t("student.support.help.search_label", "Search help articles")}
            </label>
            <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              id="student-help-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label={t(
                "student.support.help.search_label",
                "Search help articles",
              )}
              className="w-full rounded-xl border border-gray-200 py-2.5 pe-4 ps-9 text-sm focus:border-lime-400 focus:outline-none focus:ring-2 focus:ring-lime-500/20"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-lime-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-lime-600"
          >
            {t("common.search", "Search")}
          </button>
        </form>

        {categories.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategory(undefined)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                !category
                  ? "bg-lime-500 text-white"
                  : "border border-gray-100 bg-white text-gray-500 hover:bg-gray-50"
              }`}
            >
              {t("student.support.help.all_categories", "All")}
            </button>
            {categories.map((item) => (
              <button
                key={item.category}
                type="button"
                onClick={() => setCategory(item.category)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold capitalize transition-colors ${
                  category === item.category
                    ? "bg-lime-500 text-white"
                    : "border border-gray-100 bg-white text-gray-500 hover:bg-gray-50"
                }`}
              >
                {t("student.support.help.category_count", "{{category}} ({{count}})", {
                  category: item.category,
                  count: item.article_count,
                })}
              </button>
            ))}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="animate-pulse rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
              >
                <div className="h-4 w-2/3 rounded bg-gray-200" />
                <div className="mt-3 h-3 w-full rounded bg-gray-100" />
                <div className="mt-2 h-3 w-4/5 rounded bg-gray-100" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-red-100 bg-white p-10 text-center shadow-sm">
            <AlertCircle className="mx-auto mb-3 h-10 w-10 text-red-300" />
            <p className="text-sm font-semibold text-gray-700">
              {t(
                "student.support.help.load_error",
                "Help articles could not be loaded",
              )}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-lime-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-lime-600 disabled:opacity-60"
            >
              {isFetching && <Loader2 className="h-4 w-4 animate-spin" />}
              {isFetching
                ? t("common.retrying", "Retrying...")
                : t("common.retry", "Retry")}
            </button>
          </div>
        ) : articles.length === 0 ? (
          <div className="rounded-2xl border border-gray-100 bg-white p-12 text-center shadow-sm">
            <BookOpen className="mx-auto mb-3 h-10 w-10 text-gray-200" />
            <p className="text-sm font-semibold text-gray-600">
              {t(
                "student.support.help.empty",
                "No help articles are published for students yet",
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {articles.map((article) => {
              const isOpen = openSlug === article.slug;

              return (
                <div
                  key={article.id}
                  className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => setOpenSlug(isOpen ? null : article.slug)}
                    className="flex w-full items-center justify-between px-5 py-4 text-start transition-colors hover:bg-gray-50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <BookOpen className="h-4 w-4 shrink-0 text-lime-500" />
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-gray-800">
                          {article.title}
                        </span>
                        {article.summary && (
                          <span className="mt-0.5 block truncate text-xs text-gray-500">
                            {article.summary}
                          </span>
                        )}
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-gray-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="border-t border-gray-50 px-5 pb-5 pt-4">
                      <HelpArticleDetail slug={article.slug} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function SubmitTicket() {
  const { t } = useTranslation();
  const [ticketPage, setTicketPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<SupportTicketStatus | "">("");
  const ticketFilters = useMemo(
    () => ({
      status: statusFilter || undefined,
      page: ticketPage,
      limit: studentSupportTicketPageLimit,
    }),
    [statusFilter, ticketPage],
  );
  const {
    data: ticketData,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useStudentSupportTickets(ticketFilters);
  const createTicket = useCreateStudentSupportTicket();
  const updateTicket = useUpdateStudentSupportTicket();
  const deleteTicket = useDeleteStudentSupportTicket();
  const [deleteTarget, setDeleteTarget] = useState<StudentSupportTicket | null>(
    null,
  );
  const [detailTicketId, setDetailTicketId] = useState<string | null>(null);
  const [editingTicketId, setEditingTicketId] = useState<string | null>(null);
  const tickets = useMemo(() => ticketData?.data ?? [], [ticketData]);
  const pagination = ticketData?.pagination ?? {
    page: ticketPage,
    limit: studentSupportTicketPageLimit,
    total: 0,
    totalPages: 0,
  };
  const totalTicketPages = Math.max(1, pagination.totalPages);
  const ticketRangeStart =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const ticketRangeEnd = Math.min(
    pagination.page * pagination.limit,
    pagination.total,
  );
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TicketFormValues>({
    resolver: zodResolver(ticketFormSchema),
    defaultValues: emptyTicketFormValues(),
  });
  const {
    register: registerEdit,
    handleSubmit: handleEditSubmit,
    reset: resetEdit,
    formState: { errors: editErrors, isSubmitting: isEditSubmitting },
  } = useForm<TicketEditFormValues>({
    resolver: zodResolver(ticketEditFormSchema),
    defaultValues: {
      ...emptyTicketFormValues(),
      status: "open",
    },
  });
  const isSaving = createTicket.isPending || isSubmitting;
  const isUpdating = updateTicket.isPending || isEditSubmitting;

  useEffect(() => {
    const nextPage = Math.max(1, ticketData?.pagination.totalPages ?? 1);
    if (ticketPage > nextPage) {
      setTicketPage(nextPage);
    }
  }, [ticketData?.pagination.totalPages, ticketPage]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createTicket.mutateAsync({
        subject: values.subject.trim(),
        category: values.category,
        priority: values.priority,
        message: values.message.trim(),
      });
      reset(emptyTicketFormValues());
      setStatusFilter("");
      setTicketPage(1);
      toast.success(
        t("student.support.ticket.submitted", "Support ticket submitted"),
      );
    } catch {
      toast.error(
        t(
          "student.support.ticket.submit_failed",
          "Could not submit support ticket",
        ),
      );
    }
  });

  const handleDelete = async () => {
    if (!deleteTarget) return;

    const deletedTicketId = deleteTarget.id;
    try {
      await deleteTicket.mutateAsync(deletedTicketId);
      toast.success(t("student.support.ticket.deleted", "Ticket deleted"));
      if (detailTicketId === deletedTicketId) {
        setDetailTicketId(null);
      }
      setDeleteTarget(null);
    } catch {
      toast.error(
        t("student.support.ticket.delete_failed", "Could not delete ticket"),
      );
    }
  };

  const startEditingTicket = (ticket: StudentSupportTicket) => {
    setEditingTicketId(ticket.id);
    resetEdit(ticketEditFormValues(ticket));
  };

  const cancelEditingTicket = () => {
    setEditingTicketId(null);
    resetEdit({
      ...emptyTicketFormValues(),
      status: "open",
    });
  };

  const onEditSubmit = handleEditSubmit(async (values) => {
    if (!editingTicketId) return;

    try {
      await updateTicket.mutateAsync({
        id: editingTicketId,
        subject: values.subject.trim(),
        category: values.category,
        priority: values.priority,
        message: values.message.trim(),
        status: values.status,
      });
      toast.success(t("student.support.ticket.updated", "Ticket updated"));
      cancelEditingTicket();
    } catch {
      toast.error(
        t("student.support.ticket.update_failed", "Could not update ticket"),
      );
    }
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto grid max-w-5xl gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm md:p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-500 shadow-sm">
              <MessageSquare className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                {t("student.support.ticket.title", "Submit a ticket")}
              </h1>
              <p className="text-sm text-gray-500">
                {t(
                  "student.support.ticket.subtitle",
                  "Send a school support request from your student account.",
                )}
              </p>
            </div>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="student-support-subject"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                {t("student.support.ticket.subject", "Subject")}
              </label>
              <input
                id="student-support-subject"
                type="text"
                {...register("subject")}
                className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:border-lime-400 focus:outline-none focus:ring-2 focus:ring-lime-500/20"
              />
              <FieldError
                message={
                  errors.subject
                    ? t(
                        "student.support.ticket.subject_error",
                        "Enter a subject between 3 and {{count}} characters.",
                        { count: studentSupportTicketSubjectMaxLength },
                      )
                    : undefined
                }
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="student-support-category"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  {t("student.support.ticket.category", "Category")}
                </label>
                <select
                  id="student-support-category"
                  {...register("category")}
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:border-lime-400 focus:outline-none focus:ring-2 focus:ring-lime-500/20"
                >
                  {studentSupportCategories.map((item) => (
                    <option key={item} value={item}>
                      {categoryLabel(item, t)}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.category?.message} />
              </div>

              <div>
                <label
                  htmlFor="student-support-priority"
                  className="mb-1.5 block text-sm font-medium text-gray-700"
                >
                  {t("student.support.ticket.priority", "Priority")}
                </label>
                <select
                  id="student-support-priority"
                  {...register("priority")}
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:border-lime-400 focus:outline-none focus:ring-2 focus:ring-lime-500/20"
                >
                  {studentSupportPriorities.map((item) => (
                    <option key={item} value={item}>
                      {priorityLabel(item, t)}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.priority?.message} />
              </div>
            </div>

            <div>
              <label
                htmlFor="student-support-message"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                {t("student.support.ticket.message", "Message")}
              </label>
              <textarea
                id="student-support-message"
                rows={6}
                {...register("message")}
                className="w-full resize-none rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:border-lime-400 focus:outline-none focus:ring-2 focus:ring-lime-500/20"
              />
              <FieldError
                message={
                  errors.message
                    ? t(
                        "student.support.ticket.message_error",
                        "Enter a message between 5 and {{count}} characters.",
                        { count: studentSupportTicketMessageMaxLength },
                      )
                    : undefined
                }
              />
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime-500 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-lime-600 disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {isSaving
                ? t("student.support.ticket.submitting", "Submitting")
                : t("student.support.ticket.submit", "Submit ticket")}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm md:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Ticket className="h-5 w-5 text-lime-500" />
              <div>
                <h2 className="font-bold text-gray-900">
                  {t("student.support.ticket.my_tickets", "My tickets")}
                </h2>
                <p className="text-xs text-gray-500">
                  {t(
                    "student.support.ticket.count",
                    "{{shown}} of {{total}} ticket(s)",
                    {
                      shown: tickets.length,
                      total: pagination.total,
                    },
                  )}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <label htmlFor="student-support-ticket-status-filter" className="sr-only">
                {t(
                  "student.support.ticket.status_filter",
                  "Filter tickets by status",
                )}
              </label>
              <select
                id="student-support-ticket-status-filter"
                data-testid="student-support-status-filter"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value as SupportTicketStatus | "");
                  setTicketPage(1);
                }}
                className="rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs font-bold text-gray-600 outline-none transition focus:border-lime-300 focus:ring-2 focus:ring-lime-500/20"
              >
                <option value="">
                  {t("student.support.ticket.all_statuses", "All statuses")}
                </option>
                {supportTicketStatuses.map((status) => (
                  <option key={status} value={status}>
                    {statusLabel(status, t)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void refetch()}
                disabled={isFetching}
                aria-label={t("common.refresh", "Refresh")}
                className="rounded-xl border border-gray-100 p-2 text-gray-500 hover:bg-gray-50 disabled:opacity-60"
              >
                {isFetching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="animate-pulse rounded-xl border border-gray-100 p-4"
                >
                  <div className="h-4 w-2/3 rounded bg-gray-100" />
                  <div className="mt-2 h-3 w-full rounded bg-gray-100" />
                  <div className="mt-3 h-3 w-1/3 rounded bg-gray-100" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-100 bg-red-50 px-6 py-12 text-center">
              <AlertCircle className="h-10 w-10 text-red-300" />
              <p className="text-sm font-semibold text-red-800">
                {t(
                  "student.support.ticket.load_error",
                  "Support tickets could not be loaded",
                )}
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"
              >
                <RefreshCw className="h-4 w-4" />
                {t("common.retry", "Retry")}
              </button>
            </div>
          ) : tickets.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 px-6 py-14 text-center text-gray-400">
              <Ticket className="h-10 w-10 text-lime-200" />
              <div>
                <p className="text-sm font-semibold text-gray-600">
                  {t("student.support.ticket.empty_title", "No tickets yet")}
                </p>
                <p className="mt-1 text-xs text-gray-400">
                  {t(
                    "student.support.ticket.empty_hint",
                    "Submitted tickets will appear here.",
                  )}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {tickets.map((ticket) => {
                const isEditing = editingTicketId === ticket.id;

                return (
                  <article
                    key={ticket.id}
                    className="group rounded-xl border border-gray-100 p-4 transition-colors hover:bg-gray-50"
                  >
                    {isEditing ? (
                      <form onSubmit={onEditSubmit} className="space-y-3">
                        <div>
                          <label
                            htmlFor={`student-support-edit-subject-${ticket.id}`}
                            className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-500"
                          >
                            {t("student.support.ticket.subject", "Subject")}
                          </label>
                          <input
                            id={`student-support-edit-subject-${ticket.id}`}
                            type="text"
                            {...registerEdit("subject")}
                            className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-lime-400 focus:outline-none focus:ring-2 focus:ring-lime-500/20"
                          />
                          <FieldError
                            message={
                              editErrors.subject
                                ? t(
                                    "student.support.ticket.subject_error",
                                    "Enter a subject between 3 and {{count}} characters.",
                                    {
                                      count:
                                        studentSupportTicketSubjectMaxLength,
                                    },
                                  )
                                : undefined
                            }
                          />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <div>
                            <label
                              htmlFor={`student-support-edit-category-${ticket.id}`}
                              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-500"
                            >
                              {t(
                                "student.support.ticket.category",
                                "Category",
                              )}
                            </label>
                            <select
                              id={`student-support-edit-category-${ticket.id}`}
                              {...registerEdit("category")}
                              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-lime-400 focus:outline-none focus:ring-2 focus:ring-lime-500/20"
                            >
                              {studentSupportCategories.map((item) => (
                                <option key={item} value={item}>
                                  {categoryLabel(item, t)}
                                </option>
                              ))}
                            </select>
                            <FieldError message={editErrors.category?.message} />
                          </div>

                          <div>
                            <label
                              htmlFor={`student-support-edit-priority-${ticket.id}`}
                              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-500"
                            >
                              {t(
                                "student.support.ticket.priority",
                                "Priority",
                              )}
                            </label>
                            <select
                              id={`student-support-edit-priority-${ticket.id}`}
                              {...registerEdit("priority")}
                              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-lime-400 focus:outline-none focus:ring-2 focus:ring-lime-500/20"
                            >
                              {studentSupportPriorities.map((item) => (
                                <option key={item} value={item}>
                                  {priorityLabel(item, t)}
                                </option>
                              ))}
                            </select>
                            <FieldError message={editErrors.priority?.message} />
                          </div>

                          <div>
                            <label
                              htmlFor={`student-support-edit-status-${ticket.id}`}
                              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-500"
                            >
                              {t("student.support.ticket.status", "Status")}
                            </label>
                            <select
                              id={`student-support-edit-status-${ticket.id}`}
                              {...registerEdit("status")}
                              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-lime-400 focus:outline-none focus:ring-2 focus:ring-lime-500/20"
                            >
                              {supportTicketStatuses.map((item) => (
                                <option key={item} value={item}>
                                  {statusLabel(item, t)}
                                </option>
                              ))}
                            </select>
                            <FieldError message={editErrors.status?.message} />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor={`student-support-edit-message-${ticket.id}`}
                            className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-gray-500"
                          >
                            {t("student.support.ticket.message", "Message")}
                          </label>
                          <textarea
                            id={`student-support-edit-message-${ticket.id}`}
                            rows={4}
                            {...registerEdit("message")}
                            className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-lime-400 focus:outline-none focus:ring-2 focus:ring-lime-500/20"
                          />
                          <FieldError
                            message={
                              editErrors.message
                                ? t(
                                    "student.support.ticket.message_error",
                                    "Enter a message between 5 and {{count}} characters.",
                                    {
                                      count:
                                        studentSupportTicketMessageMaxLength,
                                    },
                                  )
                                : undefined
                            }
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={cancelEditingTicket}
                            disabled={isUpdating}
                            className="inline-flex items-center gap-2 rounded-xl border border-gray-100 px-3 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-60"
                          >
                            <X className="h-3.5 w-3.5" />
                            {t("common.cancel", "Cancel")}
                          </button>
                          <button
                            type="submit"
                            disabled={isUpdating}
                            className="inline-flex items-center gap-2 rounded-xl bg-lime-500 px-3 py-2 text-xs font-bold text-white hover:bg-lime-600 disabled:opacity-60"
                          >
                            {isUpdating ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Save className="h-3.5 w-3.5" />
                            )}
                            {isUpdating
                              ? t(
                                  "student.support.ticket.saving",
                                  "Saving",
                                )
                              : t("common.save", "Save")}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-semibold text-gray-800">
                                {ticket.subject}
                              </p>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusClass(
                                  ticket.status,
                                )}`}
                              >
                                {statusLabel(ticket.status, t)}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-500">
                              {ticket.message}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1 opacity-100 transition-all md:opacity-0 md:group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => setDetailTicketId(ticket.id)}
                              disabled={isUpdating}
                              className="rounded-lg p-1.5 text-gray-400 transition-all hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60"
                              aria-label={t(
                                "student.support.ticket.view_ticket",
                                "View ticket",
                              )}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditingTicket(ticket)}
                              disabled={isUpdating}
                              className="rounded-lg p-1.5 text-gray-400 transition-all hover:bg-lime-50 hover:text-lime-700 disabled:opacity-60"
                              aria-label={t(
                                "student.support.ticket.edit_ticket",
                                "Edit ticket",
                              )}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(ticket)}
                              disabled={isUpdating}
                              className="rounded-lg p-1.5 text-gray-400 transition-all hover:bg-red-50 hover:text-red-600 disabled:opacity-60"
                              aria-label={t(
                                "student.support.ticket.delete_ticket",
                                "Delete ticket",
                              )}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-gray-400">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatDate(ticket.created_at)}
                          </span>
                          <span className="rounded bg-gray-50 px-1.5 py-0.5 text-gray-500">
                            {categoryLabel(ticket.category, t)}
                          </span>
                          <span className="rounded bg-gray-50 px-1.5 py-0.5 text-gray-500">
                            {priorityLabel(ticket.priority, t)}
                          </span>
                        </div>
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {!isLoading && !isError && pagination.total > 0 ? (
            <div className="mt-4 flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-semibold text-gray-500">
                {t(
                  "student.support.ticket.pagination_range",
                  "Showing {{start}}-{{end}} of {{total}}",
                  {
                    start: ticketRangeStart,
                    end: ticketRangeEnd,
                    total: pagination.total,
                  },
                )}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="student-support-page-prev"
                  onClick={() => setTicketPage((page) => Math.max(1, page - 1))}
                  disabled={pagination.page <= 1 || isFetching}
                  className="rounded-xl border border-gray-100 px-3 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  {t("common.previous", "Previous")}
                </button>
                <span className="rounded-xl bg-gray-50 px-3 py-2 text-xs font-bold text-gray-600">
                  {t(
                    "student.support.ticket.pagination_page",
                    "Page {{page}} of {{totalPages}}",
                    {
                      page: pagination.page,
                      totalPages: totalTicketPages,
                    },
                  )}
                </span>
                <button
                  type="button"
                  data-testid="student-support-page-next"
                  onClick={() =>
                    setTicketPage((page) =>
                      Math.min(totalTicketPages, page + 1),
                    )
                  }
                  disabled={pagination.page >= totalTicketPages || isFetching}
                  className="rounded-xl border border-gray-100 px-3 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  {t("common.next", "Next")}
                </button>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {detailTicketId ? (
        <SupportTicketDetailModal
          ticketId={detailTicketId}
          onClose={() => setDetailTicketId(null)}
        />
      ) : null}

      <ConfirmModal
        isOpen={deleteTarget !== null}
        title={t("student.support.ticket.confirm_delete_title", "Delete ticket")}
        message={t(
          "student.support.ticket.confirm_delete_message",
          "This support ticket will be removed from your student account.",
        )}
        confirmLabel={t(
          "student.support.ticket.confirm_delete",
          "Delete ticket",
        )}
        loading={deleteTicket.isPending}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}

export const studentSupportViewKeys = [
  "help-center",
  "submit-ticket",
] as const;
type StudentSupportViewKey = (typeof studentSupportViewKeys)[number];

const studentSupportViewKeySet: ReadonlySet<string> = new Set(
  studentSupportViewKeys,
);

function isStudentSupportViewKey(value: string): value is StudentSupportViewKey {
  return studentSupportViewKeySet.has(value);
}

const componentMap: Record<StudentSupportViewKey, ComponentType> = {
  "help-center": HelpCenter,
  "submit-ticket": SubmitTicket,
};

export default function StudentSupport() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentSupportViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentSupportViewKey(slug)) {
      navigate("/s/support/help-center", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
