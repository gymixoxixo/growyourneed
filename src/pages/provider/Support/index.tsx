import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock3,
  LifeBuoy,
  Save,
  Search,
  UserCheck,
  UserMinus,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  getProviderErrorMessage,
  providerGet,
  providerPatch,
} from "../api";
import { useAuthSession } from "../../../lib/auth-session";
import { useProviderSubroute } from "../routing";
import { useProviderRealtime } from "../useProviderRealtime";
import {
  EmptyState,
  MetricCard,
  PageErrorState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatDateTime,
  formatNumber,
  translateProviderToken,
} from "../ui";
import type {
  ProviderTicketPriority,
  ProviderTicketStatus,
  ProviderSupportAssigneeOption,
  ProviderSupportSummary,
  ProviderSupportTicketRow,
  ProviderUpdateSupportTicketRequest,
} from "../../../types/provider";

const supportViews = ["tickets", "resolution"] as const;
const supportStatusFilters = [
  "all",
  "open",
  "in-progress",
  "resolved",
  "closed",
] as const satisfies readonly ("all" | ProviderTicketStatus)[];
const supportAudienceFilters = ["all", "school", "individual"] as const;
const supportPriorityFilters = [
  "all",
  "Low",
  "Medium",
  "High",
  "Urgent",
] as const satisfies readonly ("all" | ProviderTicketPriority)[];

type SupportStatusFilter = (typeof supportStatusFilters)[number];
type SupportAudienceFilter = (typeof supportAudienceFilters)[number];
type SupportPriorityFilter = (typeof supportPriorityFilters)[number];

const isSupportStatusFilter = (value: string): value is SupportStatusFilter =>
  supportStatusFilters.some((item) => item === value);

const isSupportAudienceFilter = (value: string): value is SupportAudienceFilter =>
  supportAudienceFilters.some((item) => item === value);

const isSupportPriorityFilter = (value: string): value is SupportPriorityFilter =>
  supportPriorityFilters.some((item) => item === value);

const actionButtonClass =
  "inline-flex items-center gap-1.5 rounded-2xl border px-3 py-2 text-xs transition disabled:cursor-not-allowed disabled:opacity-50";

export default function ProviderSupport() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(supportViews, "tickets");
  useProviderRealtime();
  const { user } = useAuthSession();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<SupportStatusFilter>("all");
  const [audience, setAudience] = useState<SupportAudienceFilter>("all");
  const [priority, setPriority] = useState<SupportPriorityFilter>("all");
  const [resolutionDrafts, setResolutionDrafts] = useState<
    Record<string, string>
  >({});
  const providerUserId =
    typeof user.id === "string" && user.id.trim().length > 0
      ? user.id.trim()
      : null;

  const summaryQuery = useQuery({
    queryKey: ["provider", "support", "summary"],
    queryFn: () => providerGet<ProviderSupportSummary>("/provider/support/summary"),
    refetchOnMount: "always",
    retry: false,
  });

  const ticketsQuery = useQuery({
    queryKey: ["provider", "support", search, status, audience, priority],
    queryFn: () =>
      providerGet<ProviderSupportTicketRow[]>("/provider/support/tickets", {
        q: search || undefined,
        status: status === "all" ? undefined : status,
        audience: audience === "all" ? undefined : audience,
        priority: priority === "all" ? undefined : priority,
      }),
    refetchOnMount: "always",
    retry: false,
  });

  const assigneesQuery = useQuery({
    queryKey: ["provider", "support", "assignees"],
    queryFn: () =>
      providerGet<ProviderSupportAssigneeOption[]>(
        "/provider/support/assignees",
      ),
    refetchOnMount: "always",
    retry: false,
  });

  const updateTicket = useMutation({
    mutationFn: (payload: { id: string; body: ProviderUpdateSupportTicketRequest }) =>
      providerPatch<ProviderSupportTicketRow, ProviderUpdateSupportTicketRequest>(
        `/provider/support/tickets/${payload.id}`,
        payload.body,
      ),
    onSuccess: async () => {
      toast.success(t("provider.support.ticketUpdated"));
      await queryClient.invalidateQueries({ queryKey: ["provider", "support"] });
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(error, t("provider.support.updateError")),
      ),
  });

  const summary = summaryQuery.data;
  const tickets = ticketsQuery.data ?? [];
  const pendingTicketId = updateTicket.isPending
    ? updateTicket.variables?.id
    : null;

  const metricCards = useMemo(
    () =>
      summary
        ? [
            {
              label: t("provider.support.metricOpen"),
              value: summary.open,
              tone: "rose" as const,
            },
            {
              label: t("provider.support.metricInProgress"),
              value: summary.inProgress,
              tone: "cyan" as const,
            },
            {
              label: t("provider.support.metricResolved"),
              value: summary.resolved,
              tone: "emerald" as const,
            },
            {
              label: t("provider.support.metricUnassigned"),
              value: summary.unassigned,
              tone: "gold" as const,
            },
          ]
        : [],
    [summary, t],
  );

  const displayedTickets =
    activeView === "resolution"
      ? tickets.filter((ticket) => ticket.status !== "open")
      : tickets;

  if (summaryQuery.isLoading || ticketsQuery.isLoading || assigneesQuery.isLoading) {
    return <PageLoader />;
  }

  if (
    summaryQuery.isError ||
    summaryQuery.isRefetchError ||
    ticketsQuery.isError ||
    ticketsQuery.isRefetchError ||
    assigneesQuery.isError ||
    assigneesQuery.isRefetchError
  ) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.support.loadError")}
        onRetry={() => {
          void summaryQuery.refetch();
          void ticketsQuery.refetch();
          void assigneesQuery.refetch();
        }}
      />
    );
  }

  const updateResolutionDraft = (ticketId: string, value: string) => {
    setResolutionDrafts((current) => ({
      ...current,
      [ticketId]: value,
    }));
  };

  const getResolutionDraft = (ticket: ProviderSupportTicketRow) =>
    resolutionDrafts[ticket.id] ?? ticket.resolution_notes ?? "";
  const assignees = assigneesQuery.data ?? [];

  return (
    <div
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5"
      data-provider-view={`support-${activeView}`}
    >
      <SectionCard
        title={
          activeView === "tickets"
            ? t("provider.support.titleTickets")
            : t("provider.support.titleResolution")
        }
        subtitle={
          activeView === "tickets"
            ? t("provider.support.subtitleTickets")
            : t("provider.support.subtitleResolution")
        }
      >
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
      </SectionCard>

      {activeView === "resolution" && summary ? (
        <SectionCard
          title={t("provider.support.healthTitle")}
          subtitle={t("provider.support.healthSubtitle")}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <MetricValueCard
              label={t("provider.support.slaBreached")}
              value={formatNumber(summary.slaBreached)}
            />
            <MetricValueCard
              label={t("provider.support.dueWithin24Hours")}
              value={formatNumber(summary.dueWithin24Hours)}
            />
            <MetricValueCard
              label={t("provider.support.avgFirstResponse")}
              value={`${summary.averageFirstResponseHours.toFixed(1)}h`}
            />
            <MetricValueCard
              label={t("provider.support.avgResolution")}
              value={`${summary.averageResolutionHours.toFixed(1)}h`}
            />
          </div>
        </SectionCard>
      ) : null}

      <SectionCard
        title={
          activeView === "tickets"
            ? t("provider.support.filtersTitleTickets")
            : t("provider.support.filtersTitleResolution")
        }
        subtitle={
          activeView === "tickets"
            ? t("provider.support.filtersSubtitleTickets")
            : t("provider.support.filtersSubtitleResolution")
        }
      >
        <div className="mb-4 flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("provider.support.searchPlaceholder")}
              className="w-full rounded-2xl border border-white/10 bg-black/20 py-2.5 pe-3 ps-10 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            />
          </div>
          <select
            value={status}
            onChange={(event) => {
              if (isSupportStatusFilter(event.target.value)) {
                setStatus(event.target.value);
              }
            }}
            className="rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none"
          >
            <option value="all">{t("provider.support.allStatuses")}</option>
            <option value="open">{t("provider.status.open")}</option>
            <option value="in-progress">{t("provider.status.in_progress")}</option>
            <option value="resolved">{t("provider.status.resolved")}</option>
            <option value="closed">{t("provider.status.closed")}</option>
          </select>
          <select
            value={priority}
            onChange={(event) => {
              if (isSupportPriorityFilter(event.target.value)) {
                setPriority(event.target.value);
              }
            }}
            className="rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none"
          >
            <option value="all">{t("provider.support.allPriorities")}</option>
            <option value="Low">{translateProviderToken("status", "Low")}</option>
            <option value="Medium">
              {translateProviderToken("status", "Medium")}
            </option>
            <option value="High">{translateProviderToken("status", "High")}</option>
            <option value="Urgent">
              {translateProviderToken("status", "Urgent")}
            </option>
          </select>
          <select
            value={audience}
            onChange={(event) => {
              if (isSupportAudienceFilter(event.target.value)) {
                setAudience(event.target.value);
              }
            }}
            className="rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none"
          >
            <option value="all">{t("provider.support.allAudiences")}</option>
            <option value="school">{t("provider.audience.school")}</option>
            <option value="individual">{t("provider.audience.individual")}</option>
          </select>
        </div>

        {displayedTickets.length === 0 ? (
          <EmptyState
            icon={LifeBuoy}
            title={
              activeView === "tickets"
                ? t("provider.support.emptyQueueTitle")
                : t("provider.support.emptyResolutionTitle")
            }
            description={t("provider.support.emptyDescription")}
          />
        ) : (
          <div className="space-y-3">
            {displayedTickets.map((ticket) => {
              const resolutionDraft = getResolutionDraft(ticket);
              const trimmedResolutionDraft = resolutionDraft.trim();
              const currentResolutionNote = (
                ticket.resolution_notes ?? ""
              ).trim();
              const hasResolutionChange =
                trimmedResolutionDraft !== currentResolutionNote;
              const isTicketPending = pendingTicketId === ticket.id;
              const isAssignedToCurrentUser =
                providerUserId !== null &&
                ticket.assigned_provider_id === providerUserId;
              const hasAssignedProvider =
                typeof ticket.assigned_provider_id === "string" &&
                ticket.assigned_provider_id.trim().length > 0;
              const canResolve =
                ticket.status !== "closed" &&
                !isTicketPending &&
                (ticket.status !== "resolved" || hasResolutionChange);
              const canClose = ticket.status !== "closed" && !isTicketPending;
              const canSaveResolution =
                hasResolutionChange && !isTicketPending;
              return (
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
                        <span>
                          {ticket.school_name ||
                            ticket.individual_account_name ||
                            translateProviderToken("audience", ticket.audience)}
                        </span>
                        <span>{formatDateTime(ticket.created_at)}</span>
                        <span>
                          {ticket.assigned_provider_name
                            ? t("provider.support.assignedTo", {
                                name: ticket.assigned_provider_name,
                              })
                            : t("provider.support.unassigned")}
                        </span>
                      </div>

                      {activeView === "resolution" || ticket.resolution_notes ? (
                        <div className="mt-4 space-y-2">
                          <label className="block text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                            {t("provider.support.resolutionNotes")}
                          </label>
                          <textarea
                            value={resolutionDraft}
                            onChange={(event) =>
                              updateResolutionDraft(ticket.id, event.target.value)
                            }
                            placeholder={t(
                              "provider.support.resolutionNotesPlaceholder",
                            )}
                            className="min-h-[96px] w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                          />
                        </div>
                      ) : null}
                    </div>

                    <div className="flex w-full flex-col gap-3 lg:w-72">
                      <label className="space-y-1">
                        <span className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                          {t("provider.support.statusLabel")}
                        </span>
                        <select
                          value={ticket.status}
                          disabled={isTicketPending}
                          onChange={(event) => {
                            const nextStatus = event.target.value;
                            if (
                              isSupportStatusFilter(nextStatus) &&
                              nextStatus !== "all"
                            ) {
                              updateTicket.mutate({
                                id: ticket.id,
                                body: {
                                  status: nextStatus,
                                },
                              });
                            }
                          }}
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <option value="open">{t("provider.status.open")}</option>
                          <option value="in-progress">
                            {t("provider.status.in_progress")}
                          </option>
                          <option value="resolved">
                            {t("provider.status.resolved")}
                          </option>
                          <option value="closed">
                            {t("provider.status.closed")}
                          </option>
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                          {t("provider.support.priorityLabel")}
                        </span>
                        <select
                          value={ticket.priority}
                          disabled={isTicketPending}
                          onChange={(event) => {
                            const nextPriority = event.target.value;
                            if (
                              isSupportPriorityFilter(nextPriority) &&
                              nextPriority !== "all"
                            ) {
                              updateTicket.mutate({
                                id: ticket.id,
                                body: {
                                  priority: nextPriority,
                                },
                              });
                            }
                          }}
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <option value="Low">
                            {translateProviderToken("status", "Low")}
                          </option>
                          <option value="Medium">
                            {translateProviderToken("status", "Medium")}
                          </option>
                          <option value="High">
                            {translateProviderToken("status", "High")}
                          </option>
                          <option value="Urgent">
                            {translateProviderToken("status", "Urgent")}
                          </option>
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                          {t("provider.support.assigneeLabel")}
                        </span>
                        <select
                          value={ticket.assigned_provider_id ?? ""}
                          disabled={isTicketPending}
                          onChange={(event) =>
                            updateTicket.mutate({
                              id: ticket.id,
                              body: {
                                assigned_provider_id:
                                  event.target.value.trim().length > 0
                                    ? event.target.value
                                    : null,
                              },
                            })
                          }
                          className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <option value="">{t("provider.support.unassigned")}</option>
                          {assignees.map((assignee) => (
                            <option key={assignee.id} value={assignee.id}>
                              {assignee.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="flex flex-wrap gap-2">
                      {providerUserId ? (
                        <button
                          type="button"
                          disabled={isAssignedToCurrentUser || isTicketPending}
                          aria-busy={isTicketPending}
                          onClick={() =>
                            updateTicket.mutate({
                              id: ticket.id,
                              body: { assigned_provider_id: providerUserId },
                            })
                          }
                          className={`${actionButtonClass} border-white/10 bg-white/6 text-[var(--app-text)] hover:bg-white/10`}
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          {t("provider.support.assignToMe")}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={!hasAssignedProvider || isTicketPending}
                        aria-busy={isTicketPending}
                        onClick={() =>
                          updateTicket.mutate({
                            id: ticket.id,
                            body: { assigned_provider_id: null },
                          })
                        }
                        className={`${actionButtonClass} border-white/10 bg-white/6 text-[var(--app-text)] hover:bg-white/10`}
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        {t("provider.support.unassign")}
                      </button>
                      <button
                        type="button"
                        disabled={ticket.status === "in-progress" || isTicketPending}
                        aria-busy={isTicketPending}
                        onClick={() =>
                          updateTicket.mutate({
                            id: ticket.id,
                            body: { status: "in-progress" },
                          })
                        }
                        className={`${actionButtonClass} border-cyan-300/20 bg-cyan-400/10 text-cyan-100 hover:bg-cyan-400/15`}
                      >
                        <Clock3 className="h-3.5 w-3.5" />
                        {t("provider.support.markInProgress")}
                      </button>
                      <button
                        type="button"
                        disabled={!canResolve}
                        aria-busy={isTicketPending}
                        onClick={() =>
                          updateTicket.mutate({
                            id: ticket.id,
                            body: {
                              status: "resolved",
                              resolution_notes:
                                trimmedResolutionDraft.length > 0
                                  ? trimmedResolutionDraft
                                  : null,
                            },
                          })
                        }
                        className={`${actionButtonClass} border-emerald-300/20 bg-emerald-400/10 text-emerald-100 hover:bg-emerald-400/15`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t("provider.support.resolve")}
                      </button>
                      <button
                        type="button"
                        disabled={!canClose}
                        aria-busy={isTicketPending}
                        onClick={() =>
                          updateTicket.mutate({
                            id: ticket.id,
                            body: {
                              status: "closed",
                              resolution_notes:
                                trimmedResolutionDraft.length > 0
                                  ? trimmedResolutionDraft
                                  : null,
                            },
                          })
                        }
                        className={`${actionButtonClass} border-rose-300/20 bg-rose-400/10 text-rose-100 hover:bg-rose-400/15`}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        {t("provider.support.close")}
                      </button>
                      {activeView === "resolution" || ticket.resolution_notes ? (
                        <button
                          type="button"
                          disabled={!canSaveResolution}
                          aria-busy={isTicketPending}
                          onClick={() =>
                            updateTicket.mutate({
                              id: ticket.id,
                              body: {
                                resolution_notes:
                                  trimmedResolutionDraft.length > 0
                                    ? trimmedResolutionDraft
                                    : null,
                              },
                            })
                          }
                          className={`${actionButtonClass} border-white/10 bg-white/6 text-[var(--app-text)] hover:bg-white/10`}
                        >
                          <Save className="h-3.5 w-3.5" />
                          {t("provider.support.saveNotes")}
                        </button>
                      ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

function MetricValueCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
      <div className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold text-[var(--app-text)]">
        {value}
      </div>
    </div>
  );
}
