import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Save,
  Search,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import { z } from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  FormField,
  FormSection,
  SplitPaneEditor,
  TicketList,
} from "../../../components/individual";
import {
  useCreateIndividualSupportTicket,
  useDeleteIndividualSupportTicket,
  useIndividualHelpArticle,
  useIndividualHelpArticles,
  useIndividualHelpCategories,
  useIndividualSupportTicket,
  useIndividualSupportTickets,
  useUpdateIndividualSupportTicket,
} from "../../../hooks/individual";
import {
  EmptyState,
  SectionCard,
  SectionHeader,
  StatusPill,
  formatDateTime,
} from "../ui";
import {
  individualSupportCategories,
  individualSupportPriorities,
  individualHelpArticleQueryMaxLength,
  supportTicketStatuses,
  type IndividualSupportCategory,
  type IndividualSupportPriority,
  type IndividualSupportTicket,
  type SupportTicketStatus,
} from "../../../types/individual";

type SupportTab = "tickets" | "help";
type TicketStatusFilter = SupportTicketStatus | "all";

const TICKET_PAGE_SIZE = 10;

const getTab = (pathname: string): SupportTab => {
  const slug = pathname.split("/").filter(Boolean)[2];
  return slug === "help" ? "help" : "tickets";
};

const getTicketId = (pathname: string) => {
  const parts = pathname.split("/").filter(Boolean);
  return parts[1] === "support" && parts[2] === "tickets"
    ? parts[3] ?? null
    : null;
};

const getArticleSlug = (pathname: string) => {
  const parts = pathname.split("/").filter(Boolean);
  return parts[1] === "support" && parts[2] === "help"
    ? parts[3] ?? null
    : null;
};

const ticketSchema = z.object({
  subject: z.string().min(3, "Subject must be at least 3 characters"),
  category: z.enum(individualSupportCategories),
  priority: z.enum(individualSupportPriorities),
  message: z.string().min(10, "Please include a few more details"),
});

type TicketFormValues = z.infer<typeof ticketSchema>;
type TicketEditValues = TicketFormValues & { status: SupportTicketStatus };

const resolveTicketCategory = (category: string): IndividualSupportCategory =>
  individualSupportCategories.find((item) => item === category) ?? "general";

const buildTicketEditValues = (
  ticket: IndividualSupportTicket,
): TicketEditValues => ({
  subject: ticket.subject,
  category: resolveTicketCategory(ticket.category),
  priority: ticket.priority,
  message: ticket.message,
  status: ticket.status,
});

function SupportRetryButton({
  label,
  isBusy,
  onClick,
}: {
  label: string;
  isBusy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isBusy}
      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isBusy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <RefreshCw className="h-4 w-4" />
      )}
      {label}
    </button>
  );
}

export default function IndividualSupportPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tab = getTab(pathname);
  const selectedTicketId = getTicketId(pathname);
  const selectedArticleSlug = getArticleSlug(pathname);
  const [ticketStatusFilter, setTicketStatusFilter] =
    useState<TicketStatusFilter>("all");
  const [ticketPage, setTicketPage] = useState(1);
  const {
    data,
    isLoading,
    isError,
    isFetching: ticketsFetching,
    refetch: refetchTickets,
  } = useIndividualSupportTickets({
    status:
      ticketStatusFilter === "all" ? undefined : ticketStatusFilter,
    page: ticketPage,
    limit: TICKET_PAGE_SIZE,
  });
  const createTicket = useCreateIndividualSupportTicket();
  const updateTicket = useUpdateIndividualSupportTicket();
  const deleteTicket = useDeleteIndividualSupportTicket();
  const {
    data: selectedTicket,
    isLoading: selectedTicketLoading,
    isError: selectedTicketError,
    isFetching: selectedTicketFetching,
    refetch: refetchSelectedTicket,
  } = useIndividualSupportTicket(selectedTicketId);
  const [editingTicket, setEditingTicket] =
    useState<IndividualSupportTicket | null>(null);
  const [ticketToDelete, setTicketToDelete] =
    useState<IndividualSupportTicket | null>(null);
  const [editValues, setEditValues] = useState<TicketEditValues | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [articleQuery, setArticleQuery] = useState("");
  const [category, setCategory] = useState("");
  const articleFilters = useMemo(
    () => ({
      q: articleQuery || undefined,
      category: category || undefined,
    }),
    [articleQuery, category],
  );
  const {
    data: articles = [],
    isLoading: articlesLoading,
    isError: articlesError,
    isFetching: articlesFetching,
    refetch: refetchArticles,
  } = useIndividualHelpArticles(articleFilters);
  const {
    data: routeSelectedArticle,
    isLoading: routeSelectedArticleLoading,
    isError: routeSelectedArticleError,
    isFetching: routeSelectedArticleFetching,
    refetch: refetchRouteSelectedArticle,
  } = useIndividualHelpArticle(selectedArticleSlug);
  const {
    data: categorySummaries = [],
    isLoading: categoriesLoading,
    isError: categoriesError,
    isFetching: categoriesFetching,
    refetch: refetchCategories,
  } = useIndividualHelpCategories();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TicketFormValues>({
    resolver: zodResolver(ticketSchema),
    defaultValues: {
      subject: "",
      category: "general",
      priority: "normal",
      message: "",
    },
  });

  useEffect(() => {
    if (tab !== "help" || articlesLoading || articlesError) {
      return;
    }

    if (articles.length === 0) {
      return;
    }

    if (!selectedArticleSlug) {
      navigate(`/i/support/help/${articles[0].slug}`, { replace: true });
    }
  }, [
    articles,
    articlesError,
    articlesLoading,
    navigate,
    selectedArticleSlug,
    tab,
  ]);

  const selectedArticleFromList = useMemo(
    () =>
      articles.find((article) => article.slug === selectedArticleSlug) || null,
    [articles, selectedArticleSlug],
  );
  const selectedArticle = useMemo(
    () => selectedArticleFromList ?? routeSelectedArticle ?? null,
    [routeSelectedArticle, selectedArticleFromList],
  );

  const categoryCounts = useMemo(
    () =>
      Object.fromEntries(
        categorySummaries.map((item) => [item.category, item.article_count]),
      ),
    [categorySummaries],
  );
  const categories = useMemo(
    () => {
      const routeBackedCategories = categorySummaries.map(
        (item) => item.category,
      );

      if (routeBackedCategories.length > 0 || !categoriesError) {
        return routeBackedCategories;
      }

      return Array.from(
        new Set(articles.map((article) => article.category)),
      ).sort();
    },
    [articles, categoriesError, categorySummaries],
  );
  const categoryLabels: Record<IndividualSupportCategory, string> = {
    general: "General",
    billing: "Billing",
    documents: "Documents",
    ai: "AI Assistant",
    account: "Account",
  };
  const priorityLabels: Record<IndividualSupportPriority, string> = {
    low: "Low",
    normal: "Normal",
    high: "High",
    urgent: "Urgent",
  };
  const statusOptions = supportTicketStatuses.map((status) => ({
    value: status,
    label:
      status === "in-progress"
        ? "In Progress"
        : status.charAt(0).toUpperCase() + status.slice(1),
  }));
  const pagination = data?.pagination;

  useEffect(() => {
    if (!pagination) {
      return;
    }

    if (pagination.totalPages > 0 && ticketPage > pagination.totalPages) {
      setTicketPage(pagination.totalPages);
    }
  }, [pagination, ticketPage]);

  const openTicketEditor = (ticket: IndividualSupportTicket) => {
    setEditingTicket(ticket);
    setEditValues(buildTicketEditValues(ticket));
    setEditError(null);
  };

  const closeTicketEditor = () => {
    if (updateTicket.isPending) {
      return;
    }

    setEditingTicket(null);
    setEditValues(null);
    setEditError(null);
  };

  const handleSaveTicketEdit = async () => {
    if (!editingTicket || !editValues) {
      return;
    }

    const parsed = ticketSchema.safeParse({
      subject: editValues.subject,
      category: editValues.category,
      priority: editValues.priority,
      message: editValues.message,
    });

    if (!parsed.success) {
      setEditError(
        parsed.error.errors[0]?.message ?? "Ticket details are incomplete.",
      );
      return;
    }

    try {
      await updateTicket.mutateAsync({
        id: editingTicket.id,
        ...parsed.data,
        status: editValues.status,
      });
      setEditingTicket(null);
      setEditValues(null);
      setEditError(null);
    } catch (error) {
      setEditError(
        error instanceof Error ? error.message : "Unable to update ticket.",
      );
    }
  };

  const handleConfirmDeleteTicket = () => {
    if (!ticketToDelete) {
      return;
    }

    setDeleteError(null);
    deleteTicket.mutate(ticketToDelete.id, {
      onSuccess: () => {
        if (ticketToDelete.id === selectedTicketId) {
          navigate("/i/support/tickets");
        }
        setTicketToDelete(null);
      },
      onError: (error) => {
        setDeleteError(
          error.response?.data?.message ??
            error.message ??
            "Unable to delete ticket.",
        );
      },
    });
  };

  if (tab === "help") {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        <SectionCard>
          <SectionHeader
            title="Help Center"
            subtitle="Search the knowledge base that powers the individual self-service experience."
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr,auto]">
            <div className="relative">
              <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={articleQuery}
                onChange={(event) => setArticleQuery(event.target.value)}
                maxLength={individualHelpArticleQueryMaxLength}
                className="w-full rounded-2xl border border-slate-200 px-10 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                placeholder="Search help articles"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setCategory("")}
                className={`rounded-full px-4 py-2 text-xs font-black uppercase tracking-[0.16em] transition ${
                  category === ""
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-white text-slate-500"
                }`}
                disabled={categoriesLoading && categories.length === 0}
              >
                All
              </button>
              {categories.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(item)}
                  className={`rounded-full px-4 py-2 text-xs font-black uppercase tracking-[0.16em] transition ${
                    category === item
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-200 bg-white text-slate-500"
                  }`}
                  disabled={categoriesLoading && categories.length === 0}
                >
                  {item}
                  {categoryCounts[item] ? ` (${categoryCounts[item]})` : ""}
                </button>
              ))}
            </div>
          </div>

          {categoriesLoading && categories.length === 0 ? (
            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-sm font-semibold text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
              Loading help categories...
            </div>
          ) : categoriesError ? (
            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-black text-amber-800">
                  Category filters are using current results
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  The full help category list could not be loaded. Retry the
                  category endpoint before relying on the filter list.
                </p>
              </div>
              <SupportRetryButton
                label="Retry categories"
                isBusy={categoriesFetching}
                onClick={() => {
                  void refetchCategories();
                }}
              />
            </div>
          ) : null}
        </SectionCard>

        {articlesLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
          </div>
        ) : articlesError ? (
          <EmptyState
            title="Couldn't load help articles"
            description="Refresh the help center and try the search again."
            action={
              <SupportRetryButton
                label="Retry articles"
                isBusy={articlesFetching}
                onClick={() => {
                  void refetchArticles();
                }}
              />
            }
          />
        ) : articles.length === 0 ? (
          <EmptyState
            title="No help articles found"
            description="Try a different search query or clear the category filter."
          />
        ) : (
          <SplitPaneEditor
            master={
              <SectionCard>
                <SectionHeader
                  title="Articles"
                  subtitle={`${articles.length} matching article${articles.length === 1 ? "" : "s"}`}
                />
                <div className="space-y-3">
                  {articles.map((article) => (
                    <button
                      key={article.id}
                      type="button"
                      onClick={() => navigate(`/i/support/help/${article.slug}`)}
                      aria-current={
                        article.slug === selectedArticleSlug
                          ? "true"
                          : undefined
                      }
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        article.slug === selectedArticleSlug
                          ? "border-indigo-200 bg-indigo-50/80 shadow-sm"
                          : "border-slate-100 bg-slate-50/70 hover:border-slate-200"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill label={article.category} tone="indigo" />
                        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                          Updated {formatDateTime(article.updated_at)}
                        </span>
                      </div>
                      <h3 className="mt-3 text-base font-black tracking-tight text-slate-900">
                        {article.title}
                      </h3>
                      {article.summary ? (
                        <p className="mt-2 text-sm leading-6 text-slate-600">
                          {article.summary}
                        </p>
                      ) : null}
                    </button>
                  ))}
                </div>
              </SectionCard>
            }
            detail={
              <SectionCard>
                {selectedArticle ? (
                  <>
                    <SectionHeader
                      title={selectedArticle.title}
                      subtitle={selectedArticle.summary || "Knowledge article"}
                      action={
                        <StatusPill
                          label={selectedArticle.category}
                          tone="indigo"
                        />
                      }
                    />
                    <div className="prose prose-slate max-w-none prose-headings:font-heading prose-headings:tracking-tight prose-p:text-slate-600 prose-li:text-slate-600">
                      <ReactMarkdown>{selectedArticle.body_markdown}</ReactMarkdown>
                    </div>
                  </>
                ) : selectedArticleSlug && routeSelectedArticleLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
                  </div>
                ) : selectedArticleSlug && routeSelectedArticleError ? (
                  <EmptyState
                    title="Help article unavailable"
                    description="This help article could not be loaded. It may have been unpublished or the link may be stale."
                    action={
                      <SupportRetryButton
                        label="Retry article"
                        isBusy={routeSelectedArticleFetching}
                        onClick={() => {
                          void refetchRouteSelectedArticle();
                        }}
                      />
                    }
                  />
                ) : (
                  <EmptyState
                    title="Select an article"
                    description="Choose a help article from the list to read the full guidance."
                  />
                )}
              </SectionCard>
            }
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      {selectedTicketId ? (
        <SectionCard>
          <SectionHeader
            title={selectedTicket?.subject ?? "Support ticket"}
            subtitle="Review and manage this ticket from the scoped ticket endpoint."
            action={
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate("/i/support/tickets")}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to tickets
                </button>
                {selectedTicket ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openTicketEditor(selectedTicket)}
                      disabled={updateTicket.isPending}
                      className="inline-flex items-center justify-center rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTicketToDelete(selectedTicket);
                        setDeleteError(null);
                      }}
                      disabled={deleteTicket.isPending}
                      className="inline-flex items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </>
                ) : null}
              </div>
            }
          />

          {selectedTicketLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
            </div>
          ) : selectedTicketError || !selectedTicket ? (
            <EmptyState
              title="Ticket unavailable"
              description="This ticket could not be loaded. It may have been deleted, or it may belong to another individual account."
              action={
                <SupportRetryButton
                  label="Retry ticket"
                  isBusy={selectedTicketFetching}
                  onClick={() => {
                    void refetchSelectedTicket();
                  }}
                />
              }
            />
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill
                  label={
                    selectedTicket.status === "in-progress"
                      ? "In Progress"
                      : selectedTicket.status.charAt(0).toUpperCase() +
                        selectedTicket.status.slice(1)
                  }
                  tone={
                    selectedTicket.status === "resolved"
                      ? "emerald"
                      : selectedTicket.status === "closed"
                        ? "slate"
                        : selectedTicket.status === "in-progress"
                          ? "amber"
                          : "indigo"
                  }
                />
                <StatusPill
                  label={categoryLabels[resolveTicketCategory(selectedTicket.category)]}
                  tone="indigo"
                />
                <StatusPill
                  label={priorityLabels[selectedTicket.priority]}
                  tone={selectedTicket.priority === "urgent" ? "rose" : "slate"}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                    Created
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    {formatDateTime(selectedTicket.created_at)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                    Updated
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    {formatDateTime(selectedTicket.updated_at)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                  <label className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                    Status
                  </label>
                  <select
                    value={selectedTicket.status}
                    disabled={
                      updateTicket.isPending &&
                      updateTicket.variables?.id === selectedTicket.id
                    }
                    onChange={(event) => {
                      const nextStatus = statusOptions.find(
                        (option) => option.value === event.target.value,
                      )?.value;

                      if (nextStatus) {
                        updateTicket.mutate({
                          id: selectedTicket.id,
                          status: nextStatus,
                        });
                      }
                    }}
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100 disabled:opacity-50"
                  >
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white p-5">
                <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                  Message
                </p>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-700">
                  {selectedTicket.message}
                </p>
              </div>
            </div>
          )}
        </SectionCard>
      ) : (
        <>
      <FormSection
        title="Open a Support Ticket"
        description="Send a real request straight from your individual workspace."
      >
        <form
          className="grid grid-cols-1 gap-4 lg:grid-cols-2"
          onSubmit={handleSubmit(async (values) => {
            await createTicket.mutateAsync(values);
            setTicketStatusFilter("all");
            setTicketPage(1);
            reset();
          })}
        >
          <FormField label="Subject" error={errors.subject?.message}>
            <input
              {...register("subject")}
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
              placeholder="What do you need help with?"
            />
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Category" error={errors.category?.message}>
              <select
                {...register("category")}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
              >
                <option value="general">General</option>
                <option value="billing">Billing</option>
                <option value="documents">Documents</option>
                <option value="ai">AI Assistant</option>
                <option value="account">Account</option>
              </select>
            </FormField>

            <FormField label="Priority" error={errors.priority?.message}>
              <select
                {...register("priority")}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </FormField>
          </div>

          <div className="lg:col-span-2">
            <FormField label="Message" error={errors.message?.message}>
              <textarea
                {...register("message")}
                className="min-h-32 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                placeholder="Describe the issue, what you expected, and any steps you've already tried."
              />
            </FormField>
          </div>

          <div className="flex justify-end lg:col-span-2">
            <button
              type="submit"
              disabled={createTicket.isPending}
              className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {createTicket.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Submit ticket
            </button>
          </div>
        </form>
      </FormSection>

      <SectionCard>
        <SectionHeader
          title="Your Tickets"
          subtitle="Track support requests tied to your workspace."
          action={
            <div className="flex items-center gap-2">
              <select
                value={ticketStatusFilter}
                onChange={(event) => {
                  const value = event.target.value;
                  const nextStatus =
                    value === "all"
                      ? "all"
                      : statusOptions.find((option) => option.value === value)
                          ?.value;

                  if (nextStatus) {
                    setTicketStatusFilter(nextStatus);
                    setTicketPage(1);
                  }
                }}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black uppercase tracking-[0.14em] text-slate-600 outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                aria-label="Filter support tickets by status"
              >
                <option value="all">All statuses</option>
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          }
        />

        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
          </div>
        ) : isError || !data ? (
          <EmptyState
            title="Couldn't load tickets"
            description="The support ticket endpoint did not return a usable ticket list. Retry before changing filters or ticket statuses."
            action={
              <SupportRetryButton
                label="Retry tickets"
                isBusy={ticketsFetching}
                onClick={() => {
                  void refetchTickets();
                }}
              />
            }
          />
        ) : (
          <div className="space-y-4">
            <TicketList
              tickets={data.data}
              categoryLabels={categoryLabels}
              priorityLabels={priorityLabels}
              statusOptions={statusOptions}
              onOpen={(ticket) => navigate(`/i/support/tickets/${ticket.id}`)}
              onEdit={openTicketEditor}
              onDelete={(ticketId) => {
                const ticket = data.data.find((item) => item.id === ticketId);
                if (ticket) {
                  setTicketToDelete(ticket);
                  setDeleteError(null);
                }
              }}
              onStatusChange={(ticketId, status) =>
                updateTicket.mutate({
                  id: ticketId,
                  status,
                })
              }
              updatingTicketId={
                updateTicket.isPending
                  ? updateTicket.variables?.id
                  : null
              }
              deletingTicketId={
                deleteTicket.isPending ? deleteTicket.variables : null
              }
            />

            {pagination && pagination.total > 0 ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Showing page {pagination.page} of{" "}
                  {Math.max(1, pagination.totalPages)} for {pagination.total}{" "}
                  ticket{pagination.total === 1 ? "" : "s"}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setTicketPage((current) => Math.max(1, current - 1))
                    }
                    disabled={pagination.page <= 1}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTicketPage((current) =>
                        Math.min(pagination.totalPages, current + 1),
                      )
                    }
                    disabled={pagination.page >= pagination.totalPages}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </SectionCard>

      <SectionCard>
        <SectionHeader
          title="Self-Service Tips"
          subtitle="Short reminders for getting faster support responses."
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {[
            "Include the page you were using and the action you took just before the issue appeared.",
            "For billing questions, mention the plan or invoice number if you have it.",
            "For AI issues, say whether the problem came from chat answers, knowledge ingestion, or training jobs.",
          ].map((item) => (
            <div
              key={item}
              className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 text-sm text-slate-600"
            >
              <div className="mb-3 inline-flex rounded-xl bg-indigo-100 p-2 text-indigo-600">
                <Sparkles className="h-4 w-4" />
              </div>
              <p>{item}</p>
            </div>
          ))}
        </div>
      </SectionCard>
        </>
      )}

      {editingTicket && editValues ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeTicketEditor();
            }
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="individual-ticket-edit-title"
            className="w-full max-w-3xl rounded-3xl border border-white/50 bg-white p-5 shadow-2xl"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSaveTicketEdit();
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.16em] text-indigo-500">
                  Support ticket
                </p>
                <h2
                  id="individual-ticket-edit-title"
                  className="mt-1 text-xl font-black tracking-tight text-slate-950"
                >
                  Edit ticket details
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  Update the request details and status while keeping the ticket
                  tied to your individual workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={closeTicketEditor}
                disabled={updateTicket.isPending}
                className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 disabled:opacity-50"
                aria-label="Close ticket editor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editError ? (
              <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                {editError}
              </div>
            ) : null}

            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <FormField label="Subject">
                <input
                  value={editValues.subject}
                  onChange={(event) =>
                    setEditValues((current) =>
                      current
                        ? { ...current, subject: event.target.value }
                        : current,
                    )
                  }
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                />
              </FormField>

              <FormField label="Status">
                <select
                  value={editValues.status}
                  onChange={(event) => {
                    const nextStatus = supportTicketStatuses.find(
                      (status) => status === event.target.value,
                    );
                    if (nextStatus) {
                      setEditValues((current) =>
                        current ? { ...current, status: nextStatus } : current,
                      );
                    }
                  }}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                >
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Category">
                <select
                  value={editValues.category}
                  onChange={(event) => {
                    const nextCategory = individualSupportCategories.find(
                      (item) => item === event.target.value,
                    );
                    if (nextCategory) {
                      setEditValues((current) =>
                        current
                          ? { ...current, category: nextCategory }
                          : current,
                      );
                    }
                  }}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                >
                  {individualSupportCategories.map((item) => (
                    <option key={item} value={item}>
                      {categoryLabels[item]}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Priority">
                <select
                  value={editValues.priority}
                  onChange={(event) => {
                    const nextPriority = individualSupportPriorities.find(
                      (item) => item === event.target.value,
                    );
                    if (nextPriority) {
                      setEditValues((current) =>
                        current
                          ? { ...current, priority: nextPriority }
                          : current,
                      );
                    }
                  }}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                >
                  {individualSupportPriorities.map((item) => (
                    <option key={item} value={item}>
                      {priorityLabels[item]}
                    </option>
                  ))}
                </select>
              </FormField>

              <div className="lg:col-span-2">
                <FormField label="Message">
                  <textarea
                    value={editValues.message}
                    onChange={(event) =>
                      setEditValues((current) =>
                        current
                          ? { ...current, message: event.target.value }
                          : current,
                      )
                    }
                    className="min-h-32 w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                  />
                </FormField>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeTicketEditor}
                disabled={updateTicket.isPending}
                className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateTicket.isPending}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {updateTicket.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save ticket
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmModal
        isOpen={!!ticketToDelete}
        title="Delete support ticket"
        message={
          ticketToDelete
            ? `Delete "${ticketToDelete.subject}"? This removes the ticket from your individual support history.${deleteError ? ` Last error: ${deleteError}` : ""}`
            : ""
        }
        confirmLabel="Delete ticket"
        loading={deleteTicket.isPending}
        onCancel={() => {
          if (!deleteTicket.isPending) {
            setTicketToDelete(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDeleteTicket}
      />
    </div>
  );
}
