import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LifeBuoy, Search } from "lucide-react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { providerGet, providerPatch } from "../api";
import { useAuthSession } from "../../../lib/auth-session";
import {
  EmptyState,
  MetricCard,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatDateTime,
  formatNumber,
} from "../ui";

interface SupportSummary {
  open: number;
  inProgress: number;
  resolved: number;
  total: number;
  schoolTickets: number;
  individualTickets: number;
  unassigned: number;
}

interface TicketRow {
  id: string;
  subject: string;
  message: string;
  status: string;
  priority: string;
  audience: string;
  school_name?: string | null;
  individual_account_name?: string | null;
  user_name?: string | null;
  user_email?: string | null;
  assigned_provider_id?: string | null;
  assigned_provider_name?: string | null;
  created_at: string;
}

export default function ProviderSupport() {
  const { user } = useAuthSession();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [audience, setAudience] = useState("all");

  const summaryQuery = useQuery({
    queryKey: ["provider", "support", "summary"],
    queryFn: () => providerGet<SupportSummary>("/provider/support/summary"),
  });

  const ticketsQuery = useQuery({
    queryKey: ["provider", "support", search, status, audience],
    queryFn: () =>
      providerGet<TicketRow[]>("/provider/support/tickets", {
        q: search || undefined,
        status: status === "all" ? undefined : status,
        audience: audience === "all" ? undefined : audience,
      }),
  });

  const updateTicket = useMutation({
    mutationFn: (payload: { id: string; body: Record<string, unknown> }) =>
      providerPatch<TicketRow>(`/provider/support/tickets/${payload.id}`, payload.body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["provider", "support"] });
    },
    onError: () => toast.error("Unable to update ticket"),
  });

  const summary = summaryQuery.data;
  const tickets = ticketsQuery.data ?? [];

  const metricCards = useMemo(
    () =>
      summary
        ? [
            { label: "Open", value: summary.open, tone: "rose" as const },
            { label: "In Progress", value: summary.inProgress, tone: "cyan" as const },
            { label: "Resolved", value: summary.resolved, tone: "emerald" as const },
            { label: "Unassigned", value: summary.unassigned, tone: "gold" as const },
          ]
        : [],
    [summary],
  );

  if (summaryQuery.isLoading || ticketsQuery.isLoading) {
    return <PageLoader />;
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        {metricCards.map((card) => (
          <MetricCard
            key={card.label}
            label={card.label}
            value={formatNumber(card.value)}
            icon={LifeBuoy}
            tone={card.tone}
          />
        ))}
      </div>

      <SectionCard
        title="Provider Queue"
        subtitle="Cross-audience support flow with assignment and resolution control."
      >
        <div className="mb-4 flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search tickets"
              className="w-full rounded-2xl border border-white/10 bg-black/20 py-2.5 pr-3 pl-10 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            />
          </div>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none"
          >
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="in-progress">In progress</option>
            <option value="resolved">Resolved</option>
          </select>
          <select
            value={audience}
            onChange={(event) => setAudience(event.target.value)}
            className="rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none"
          >
            <option value="all">All audiences</option>
            <option value="school">Schools</option>
            <option value="individual">Individuals</option>
          </select>
        </div>

        {tickets.length === 0 ? (
          <EmptyState
            icon={LifeBuoy}
            title="Queue is clear"
            description="No tickets match the current filters."
          />
        ) : (
          <div className="space-y-3">
            {tickets.map((ticket) => (
              <div
                key={ticket.id}
                className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="text-sm font-medium text-[var(--app-text)]">
                        {ticket.subject}
                      </div>
                      <StatusBadge status={ticket.status} />
                      <StatusBadge status={ticket.priority} />
                    </div>
                    <div className="mt-2 text-sm text-[var(--app-text-muted)]">
                      {ticket.message}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-3 text-xs text-[var(--app-text-muted)]">
                      <span>{ticket.user_name || ticket.user_email}</span>
                      <span>{ticket.school_name || ticket.individual_account_name || ticket.audience}</span>
                      <span>{formatDateTime(ticket.created_at)}</span>
                      <span>
                        {ticket.assigned_provider_name
                          ? `Assigned to ${ticket.assigned_provider_name}`
                          : "Unassigned"}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateTicket.mutate({
                          id: ticket.id,
                          body: { assigned_provider_id: user.id },
                        })
                      }
                      className="rounded-2xl border border-white/10 bg-white/6 px-3 py-2 text-xs text-[var(--app-text)] transition hover:bg-white/10"
                    >
                      Assign to me
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateTicket.mutate({
                          id: ticket.id,
                          body: { status: "in-progress" },
                        })
                      }
                      className="rounded-2xl border border-cyan-300/20 bg-cyan-400/10 px-3 py-2 text-xs text-cyan-100"
                    >
                      In progress
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateTicket.mutate({
                          id: ticket.id,
                          body: {
                            status: "resolved",
                            resolution_notes: "Resolved from provider console.",
                          },
                        })
                      }
                      className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-100"
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
