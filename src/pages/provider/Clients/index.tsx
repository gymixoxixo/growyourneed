import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeft, Search, UserRound, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { providerGet, providerPatch, providerPost } from "../api";
import {
  EmptyState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatCurrency,
  formatDate,
  formatNumber,
} from "../ui";

interface ClientSummary {
  total: number;
  providers: number;
  admins: number;
  teachers: number;
  parents: number;
  students: number;
  individuals: number;
  activeThisMonth: number;
}

interface DirectoryUser {
  id: string;
  name?: string | null;
  email: string;
  role: string;
  audience: string;
  school_name?: string | null;
  account_name?: string | null;
  individual_account_id?: string | null;
  is_active: number;
  created_at: string;
}

interface IndividualSummary {
  id: string;
  display_name: string;
  user_name?: string | null;
  user_email: string;
  status: string;
  plan: string;
  revenue_total: number;
  open_ticket_count: number;
  created_at: string;
}

interface IndividualDetail extends IndividualSummary {
  billing_email: string;
  timezone: string;
  country?: string | null;
  is_active: number;
  user_phone?: string | null;
  recent_activity: Array<{
    id: string;
    action: string;
    details?: string | null;
    created_at: string;
  }>;
}

interface CreatedIndividual extends IndividualDetail {
  onboarding_mode: "invite" | "temp_password";
  temporary_password?: string | null;
  activation_sent?: boolean;
  activation_expires_at?: string | null;
  activation_preview_url?: string | null;
}

interface IndividualBilling {
  history: Array<{
    id: string;
    event_type: string;
    notes?: string | null;
    created_at: string;
  }>;
  invoices: Array<{
    id: string;
    status: string;
    amount_due: number;
    amount_remaining: number;
    created_at: string;
  }>;
}

interface SupportTicket {
  id: string;
  subject: string;
  status: string;
  priority: string;
  created_at: string;
}

const initialForm = {
  name: "",
  email: "",
  billing_email: "",
  plan: "starter",
  onboarding_mode: "invite" as "invite" | "temp_password",
};

export default function ProviderClients() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(initialForm);
  const [selectedPlan, setSelectedPlan] = useState("starter");
  const [lastCreatedIndividual, setLastCreatedIndividual] =
    useState<CreatedIndividual | null>(null);
  const selectedId = params.get("individual");

  const summaryQuery = useQuery({
    queryKey: ["provider", "clients", "summary"],
    queryFn: () => providerGet<ClientSummary>("/provider/clients/summary"),
  });

  const clientsQuery = useQuery({
    queryKey: ["provider", "clients", "directory", search],
    queryFn: () =>
      providerGet<DirectoryUser[]>("/provider/clients", { q: search || undefined }),
  });

  const individualsQuery = useQuery({
    queryKey: ["provider", "individuals", search],
    queryFn: () =>
      providerGet<IndividualSummary[]>("/provider/individuals", {
        q: search || undefined,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ["provider", "individual", selectedId],
    queryFn: () => providerGet<IndividualDetail>(`/provider/individuals/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const billingQuery = useQuery({
    queryKey: ["provider", "individual", selectedId, "billing"],
    queryFn: () =>
      providerGet<IndividualBilling>(`/provider/individuals/${selectedId}/billing`),
    enabled: Boolean(selectedId),
  });

  const supportQuery = useQuery({
    queryKey: ["provider", "individual", selectedId, "support"],
    queryFn: () =>
      providerGet<SupportTicket[]>(`/provider/individuals/${selectedId}/support`),
    enabled: Boolean(selectedId),
  });

  useEffect(() => {
    if (!selectedId && individualsQuery.data && individualsQuery.data.length > 0) {
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.set("individual", individualsQuery.data[0].id);
        return next;
      });
    }
  }, [individualsQuery.data, selectedId, setParams]);

  useEffect(() => {
    if (detailQuery.data?.plan) {
      setSelectedPlan(detailQuery.data.plan);
    }
  }, [detailQuery.data?.plan]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["provider", "clients"] });
    await queryClient.invalidateQueries({ queryKey: ["provider", "individual"] });
    await queryClient.invalidateQueries({ queryKey: ["provider", "individuals"] });
  };

  const createIndividual = useMutation({
    mutationFn: () =>
      providerPost<CreatedIndividual>("/provider/individuals", form),
    onSuccess: async (created) => {
      toast.success(
        form.onboarding_mode === "invite"
          ? "Invite sent"
          : "Individual account created",
      );
      setForm(initialForm);
      setLastCreatedIndividual(created);
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.set("individual", created.id);
        return next;
      });
      await invalidate();
    },
    onError: () => toast.error("Unable to create individual account"),
  });

  const lifecycleMutation = useMutation({
    mutationFn: (action: "activate" | "suspend" | "cancel") =>
      providerPost<IndividualDetail>(`/provider/individuals/${selectedId}/${action}`),
    onSuccess: async () => {
      toast.success("Lifecycle updated");
      await invalidate();
    },
    onError: () => toast.error("Unable to update lifecycle"),
  });

  const planMutation = useMutation({
    mutationFn: () =>
      providerPost<IndividualDetail>(`/provider/individuals/${selectedId}/plan`, {
        plan: selectedPlan,
      }),
    onSuccess: async () => {
      toast.success("Plan updated");
      await invalidate();
    },
    onError: () => toast.error("Unable to update plan"),
  });

  const profileMutation = useMutation({
    mutationFn: (payload: Record<string, string>) =>
      providerPatch<IndividualDetail>(`/provider/individuals/${selectedId}`, payload),
    onSuccess: async () => {
      toast.success("Profile updated");
      await invalidate();
    },
    onError: () => toast.error("Unable to update profile"),
  });

  const directory = clientsQuery.data ?? [];
  const individuals = individualsQuery.data ?? [];
  const summary = summaryQuery.data;
  const selected = detailQuery.data;

  const metricCards = useMemo(
    () =>
      summary
        ? [
            { label: "Managed Identities", value: summary.total },
            { label: "Direct Individuals", value: summary.individuals },
            { label: "School Admins", value: summary.admins },
            { label: "Active This Month", value: summary.activeThisMonth },
          ]
        : [],
    [summary],
  );

  if (summaryQuery.isLoading || clientsQuery.isLoading || individualsQuery.isLoading) {
    return <PageLoader />;
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {metricCards.map((card) => (
          <div
            key={card.label}
            className="rounded-[2rem] border border-white/6 bg-white/[0.03] p-5"
          >
            <div className="text-[10px] tracking-[0.2em] text-[var(--app-text-muted)] uppercase">
              {card.label}
            </div>
            <div className="mt-3 text-3xl font-semibold text-[var(--app-text)]">
              {formatNumber(card.value)}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.9fr,1.4fr]">
        <div className="space-y-5">
          <SectionCard
            title="Identity Directory"
            subtitle="Search everyone the provider console can reach."
          >
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by person, school, or account"
                className="w-full rounded-2xl border border-white/10 bg-black/20 py-2.5 pr-3 pl-10 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
            </div>
            <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
              {directory.slice(0, 40).map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => {
                    const accountId = user.individual_account_id;
                    if (user.audience === "individual" && accountId) {
                      setParams((current) => {
                        const next = new URLSearchParams(current);
                        next.set("individual", accountId);
                        return next;
                      });
                    }
                  }}
                  className="w-full rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4 text-start transition hover:bg-white/[0.06]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--app-text)]">
                        {user.name || user.account_name || "Unknown identity"}
                      </div>
                      <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                        {user.email}
                      </div>
                    </div>
                    <StatusBadge status={user.role} />
                  </div>
                  <div className="mt-2 text-xs text-[var(--app-text-muted)]">
                    {user.school_name || user.account_name || user.audience}
                  </div>
                </button>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="Create Individual"
            subtitle="Invite a direct customer or issue a one-time temporary password."
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="Full name"
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
              <input
                value={form.email}
                onChange={(event) =>
                  setForm((current) => ({ ...current, email: event.target.value }))
                }
                placeholder="Login email"
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
              <input
                value={form.billing_email}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    billing_email: event.target.value,
                  }))
                }
                placeholder="Billing email"
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
              <select
                value={form.plan}
                onChange={(event) =>
                  setForm((current) => ({ ...current, plan: event.target.value }))
                }
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none"
              >
                <option value="starter">Starter</option>
                <option value="professional">Professional</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <select
                value={form.onboarding_mode}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    onboarding_mode: event.target.value as "invite" | "temp_password",
                  }))
                }
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none"
              >
                <option value="invite">Invite flow</option>
                <option value="temp_password">Temp password</option>
              </select>
              <button
                type="button"
                onClick={() => createIndividual.mutate()}
                disabled={createIndividual.isPending}
                className="rounded-2xl bg-[var(--app-primary)] px-5 py-3 text-sm font-medium text-slate-950 transition hover:brightness-110 disabled:opacity-60"
              >
                Create account
              </button>
            </div>

            {lastCreatedIndividual ? (
              <div className="mt-4 rounded-[1.5rem] border border-cyan-300/20 bg-cyan-400/10 p-4">
                <div className="text-xs tracking-[0.18em] text-cyan-100 uppercase">
                  Onboarding Result
                </div>
                <div className="mt-2 text-sm font-medium text-[var(--app-text)]">
                  {lastCreatedIndividual.user_email}
                </div>
                <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                  Mode: {lastCreatedIndividual.onboarding_mode.replace("_", " ")}
                </div>

                {lastCreatedIndividual.temporary_password ? (
                  <>
                    <div className="mt-3 text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                      One-time temporary password
                    </div>
                    <div className="mt-2 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 font-mono text-sm text-[var(--app-text)]">
                      {lastCreatedIndividual.temporary_password}
                    </div>
                  </>
                ) : null}

                {lastCreatedIndividual.activation_sent ? (
                  <div className="mt-3 text-sm text-[var(--app-text)]">
                    Activation issued
                    {lastCreatedIndividual.activation_expires_at
                      ? ` until ${formatDate(lastCreatedIndividual.activation_expires_at)}`
                      : ""}
                    .
                  </div>
                ) : null}

                {lastCreatedIndividual.activation_preview_url ? (
                  <>
                    <div className="mt-3 text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                      Preview activation link
                    </div>
                    <a
                      href={lastCreatedIndividual.activation_preview_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 block break-all rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-cyan-100 underline decoration-cyan-300/40 underline-offset-4"
                    >
                      {lastCreatedIndividual.activation_preview_url}
                    </a>
                  </>
                ) : null}
              </div>
            ) : null}
          </SectionCard>
        </div>

        <div className="space-y-5">
          {detailQuery.isLoading && selectedId ? (
            <PageLoader />
          ) : selected ? (
            <>
              <SectionCard
                title={selected.display_name}
                subtitle={`${selected.user_email} · ${selected.billing_email}`}
                action={<StatusBadge status={selected.status} />}
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
                    <div className="text-xs text-[var(--app-text-muted)]">Plan</div>
                    <div className="mt-2 text-lg font-semibold text-[var(--app-text)]">
                      {selected.plan}
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <select
                        value={selectedPlan}
                        onChange={(event) => setSelectedPlan(event.target.value)}
                        className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-[var(--app-text)] focus:outline-none"
                      >
                        <option value="starter">Starter</option>
                        <option value="professional">Professional</option>
                        <option value="enterprise">Enterprise</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => planMutation.mutate()}
                        className="rounded-2xl border border-white/10 bg-white/6 px-3 py-2 text-sm text-[var(--app-text)] transition hover:bg-white/10"
                      >
                        Save
                      </button>
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
                    <div className="text-xs text-[var(--app-text-muted)]">Revenue</div>
                    <div className="mt-2 text-lg font-semibold text-[var(--app-text)]">
                      {formatCurrency(selected.revenue_total)}
                    </div>
                    <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                      {formatNumber(selected.open_ticket_count)} open tickets
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
                    <div className="text-xs text-[var(--app-text-muted)]">Lifecycle</div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => lifecycleMutation.mutate("activate")}
                        className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-100"
                      >
                        Activate
                      </button>
                      <button
                        type="button"
                        onClick={() => lifecycleMutation.mutate("suspend")}
                        className="rounded-2xl border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-xs text-amber-100"
                      >
                        Suspend
                      </button>
                      <button
                        type="button"
                        onClick={() => lifecycleMutation.mutate("cancel")}
                        className="rounded-2xl border border-rose-300/20 bg-rose-400/10 px-3 py-2 text-xs text-rose-100"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      profileMutation.mutate({ display_name: `${selected.display_name}` })
                    }
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/6 px-4 py-2.5 text-sm text-[var(--app-text)] transition hover:bg-white/10"
                  >
                    <ArrowRightLeft className="h-4 w-4" />
                    Sync profile
                  </button>
                  <span className="text-sm text-[var(--app-text-muted)]">
                    Joined {formatDate(selected.created_at)}
                  </span>
                </div>
              </SectionCard>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <SectionCard
                  title="Billing History"
                  subtitle="Invoices and lifecycle events for this direct customer."
                >
                  <div className="space-y-3">
                    {(billingQuery.data?.history ?? []).slice(0, 6).map((event) => (
                      <div
                        key={event.id}
                        className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <StatusBadge status={event.event_type} />
                          <span className="text-xs text-[var(--app-text-muted)]">
                            {formatDate(event.created_at)}
                          </span>
                        </div>
                        <div className="mt-2 text-sm text-[var(--app-text)]">
                          {event.notes || event.event_type}
                        </div>
                      </div>
                    ))}
                    {(billingQuery.data?.invoices ?? []).slice(0, 4).map((invoice) => (
                      <div
                        key={invoice.id}
                        className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <StatusBadge status={invoice.status} />
                          <span className="text-xs text-[var(--app-text-muted)]">
                            {formatDate(invoice.created_at)}
                          </span>
                        </div>
                        <div className="mt-2 text-sm text-[var(--app-text-muted)]">
                          Due {formatCurrency(invoice.amount_due)} · Remaining{" "}
                          {formatCurrency(invoice.amount_remaining)}
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard
                  title="Support + Activity"
                  subtitle="Recent support load and account movement."
                >
                  <div className="space-y-3">
                    {(supportQuery.data ?? []).slice(0, 4).map((ticket) => (
                      <div
                        key={ticket.id}
                        className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="text-sm font-medium text-[var(--app-text)]">
                            {ticket.subject}
                          </div>
                          <StatusBadge status={ticket.status} />
                        </div>
                        <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                          {ticket.priority} · {formatDate(ticket.created_at)}
                        </div>
                      </div>
                    ))}
                    {selected.recent_activity.slice(0, 4).map((item) => (
                      <div
                        key={item.id}
                        className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
                      >
                        <div className="text-sm font-medium text-[var(--app-text)]">
                          {item.action.replace(/_/g, " ")}
                        </div>
                        {item.details ? (
                          <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                            {item.details}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </div>
            </>
          ) : (
            <SectionCard title="Individual Detail" subtitle="Choose a direct individual account to inspect billing and lifecycle.">
              <EmptyState
                icon={UserRound}
                title="No individual selected"
                description="Select a direct individual from the list to open the service-owner view."
              />
            </SectionCard>
          )}
        </div>
      </div>

      <SectionCard title="Direct Individual Accounts" subtitle="Provider-owned accounts across personal plans.">
        {individuals.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No direct individuals yet"
            description="Create an account above to start managing direct customer lifecycle from the provider console."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {individuals.map((account) => (
              <button
                key={account.id}
                type="button"
                onClick={() =>
                  setParams((current) => {
                    const next = new URLSearchParams(current);
                    next.set("individual", account.id);
                    return next;
                  })
                }
                className={`rounded-[1.5rem] border p-4 text-start transition ${
                  selectedId === account.id
                    ? "border-cyan-300/30 bg-cyan-400/10"
                    : "border-white/6 bg-white/[0.03] hover:bg-white/[0.06]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-[var(--app-text)]">
                      {account.display_name}
                    </div>
                    <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                      {account.user_email}
                    </div>
                  </div>
                  <StatusBadge status={account.status} />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-[var(--app-text-muted)]">
                  <div>{account.plan}</div>
                  <div>{formatCurrency(account.revenue_total)}</div>
                  <div>{formatNumber(account.open_ticket_count)} tickets</div>
                  <div>{formatDate(account.created_at)}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
