import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Search, Send, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import ReactMarkdown from "react-markdown";
import { z } from "zod";
import {
  FormField,
  FormSection,
  SplitPaneEditor,
  TicketList,
} from "../../../components/individual";
import { useIndividualHelpArticles } from "../../../hooks/individual";
import {
  useCreateIndividualSupportTicket,
  useDeleteIndividualSupportTicket,
  useIndividualSupportTickets,
  useUpdateIndividualSupportTicketStatus,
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
  supportTicketStatuses,
  type IndividualSupportCategory,
  type IndividualSupportPriority,
  type SupportTicketStatus,
} from "../../../types/individual";

type SupportTab = "tickets" | "help";

const getTab = (): SupportTab => {
  const slug = window.location.pathname.split("/").filter(Boolean)[2];
  return slug === "help" ? "help" : "tickets";
};

const ticketSchema = z.object({
  subject: z.string().min(3, "Subject must be at least 3 characters"),
  category: z.enum(individualSupportCategories),
  priority: z.enum(individualSupportPriorities),
  message: z.string().min(10, "Please include a few more details"),
});

type TicketFormValues = z.infer<typeof ticketSchema>;

export default function IndividualSupportPage() {
  const tab = getTab();
  const { data, isLoading, isError } = useIndividualSupportTickets();
  const createTicket = useCreateIndividualSupportTicket();
  const updateTicketStatus = useUpdateIndividualSupportTicketStatus();
  const deleteTicket = useDeleteIndividualSupportTicket();

  const [articleQuery, setArticleQuery] = useState("");
  const [category, setCategory] = useState("");
  const { data: articles = [], isLoading: articlesLoading } =
    useIndividualHelpArticles({
      q: articleQuery || undefined,
      category: category || undefined,
    });
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);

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
    if (articles.length === 0) {
      setSelectedArticleId(null);
      return;
    }

    if (!selectedArticleId || !articles.some((item) => item.id === selectedArticleId)) {
      setSelectedArticleId(articles[0].id);
    }
  }, [articles, selectedArticleId]);

  const selectedArticle = useMemo(
    () => articles.find((article) => article.id === selectedArticleId) || null,
    [articles, selectedArticleId],
  );

  const categories = useMemo(
    () => Array.from(new Set(articles.map((article) => article.category))).sort(),
    [articles],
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
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={articleQuery}
                onChange={(event) => setArticleQuery(event.target.value)}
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
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </SectionCard>

        {articlesLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
          </div>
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
                      onClick={() => setSelectedArticleId(article.id)}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        article.id === selectedArticleId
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
                      action={<StatusPill label={selectedArticle.category} tone="indigo" />}
                    />
                    <div className="prose prose-slate max-w-none prose-headings:font-heading prose-headings:tracking-tight prose-p:text-slate-600 prose-li:text-slate-600">
                      <ReactMarkdown>{selectedArticle.body_markdown}</ReactMarkdown>
                    </div>
                  </>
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
      <FormSection
        title="Open a Support Ticket"
        description="Send a real request straight from your individual workspace."
      >
        <form
          className="grid grid-cols-1 gap-4 lg:grid-cols-2"
          onSubmit={handleSubmit(async (values) => {
            await createTicket.mutateAsync(values);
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
        />

        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
          </div>
        ) : isError ? (
          <EmptyState
            title="Couldn't load tickets"
            description="Refresh the page to try again."
          />
        ) : (
          <TicketList
            tickets={data?.data ?? []}
            categoryLabels={categoryLabels}
            priorityLabels={priorityLabels}
            statusOptions={statusOptions}
            onDelete={(ticketId) => deleteTicket.mutate(ticketId)}
            onStatusChange={(ticketId, status) =>
              updateTicketStatus.mutate({
                id: ticketId,
                status: status as SupportTicketStatus,
              })
            }
            updatingTicketId={
              updateTicketStatus.isPending ? updateTicketStatus.variables?.id : null
            }
            deletingTicketId={deleteTicket.isPending ? deleteTicket.variables : null}
          />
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
    </div>
  );
}
