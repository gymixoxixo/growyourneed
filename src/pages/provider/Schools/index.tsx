import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  CreditCard,
  Plus,
  Search,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { providerGet, providerPost } from "../api";
import {
  EmptyState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatCurrency,
  formatDate,
  formatNumber,
} from "../ui";

interface SchoolRow {
  id: string;
  name: string;
  email?: string | null;
  admin_email: string;
  plan: string;
  status: string;
  is_active: number;
  student_count: number;
  user_count: number;
  revenue_total: number;
  outstanding_amount: number;
  created_at: string;
}

interface SchoolDetail extends SchoolRow {
  max_students: number;
  max_teachers: number;
  trial_ends_at?: string | null;
  usage: {
    student_count: number;
    teacher_count: number;
    course_count: number;
    assignment_count: number;
  };
  student_utilization: number;
  teacher_utilization: number;
  recent_activity: Array<{
    id: string;
    action: string;
    details?: string | null;
    created_at: string;
  }>;
}

interface CreatedSchool extends SchoolDetail {
  temporary_admin_password?: string | null;
}

interface SchoolBilling {
  summary: {
    invoice_count: number;
    amount_due: number;
    amount_paid: number;
    amount_remaining: number;
    overdue_count: number;
  };
  events: Array<{
    id: string;
    event_type: string;
    notes?: string | null;
    old_value?: string | null;
    new_value?: string | null;
    created_at: string;
  }>;
  invoices: Array<{
    id: string;
    status: string;
    amount_due: number;
    amount_paid: number;
    amount_remaining: number;
    created_at: string;
  }>;
}

const initialForm = {
  name: "",
  email: "",
  admin_name: "",
  admin_email: "",
  plan: "starter",
};

export default function ProviderSchools() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") || "");
  const [form, setForm] = useState(initialForm);
  const [trialEndsAt, setTrialEndsAt] = useState("");
  const [lastCreatedSchool, setLastCreatedSchool] = useState<CreatedSchool | null>(
    null,
  );
  const selectedId = params.get("school");

  const schoolsQuery = useQuery({
    queryKey: ["provider", "schools", search],
    queryFn: () =>
      providerGet<SchoolRow[]>("/provider/schools", { q: search || undefined }),
  });

  const detailQuery = useQuery({
    queryKey: ["provider", "school", selectedId],
    queryFn: () =>
      providerGet<SchoolDetail>(`/provider/schools/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const billingQuery = useQuery({
    queryKey: ["provider", "school", selectedId, "billing"],
    queryFn: () =>
      providerGet<SchoolBilling>(`/provider/schools/${selectedId}/billing`),
    enabled: Boolean(selectedId),
  });

  useEffect(() => {
    if (!selectedId && schoolsQuery.data && schoolsQuery.data.length > 0) {
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.set("school", schoolsQuery.data[0].id);
        return next;
      });
    }
  }, [selectedId, schoolsQuery.data, setParams]);

  useEffect(() => {
    if (detailQuery.data?.trial_ends_at) {
      setTrialEndsAt(detailQuery.data.trial_ends_at.slice(0, 10));
    }
  }, [detailQuery.data?.trial_ends_at]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["provider", "schools"] });
    await queryClient.invalidateQueries({ queryKey: ["provider", "school"] });
  };

  const createSchool = useMutation({
    mutationFn: () => providerPost<CreatedSchool>("/provider/schools", form),
    onSuccess: async (created) => {
      toast.success("School created");
      setForm(initialForm);
      setLastCreatedSchool(created);
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.set("school", created.id);
        return next;
      });
      await refresh();
    },
    onError: () => toast.error("Unable to create school"),
  });

  const lifecycleMutation = useMutation({
    mutationFn: (action: "activate" | "suspend" | "cancel") =>
      providerPost<SchoolDetail>(`/provider/schools/${selectedId}/${action}`),
    onSuccess: async () => {
      toast.success("School lifecycle updated");
      await refresh();
    },
    onError: () => toast.error("Unable to update lifecycle"),
  });

  const planMutation = useMutation({
    mutationFn: (plan: string) =>
      providerPost<SchoolDetail>(`/provider/schools/${selectedId}/plan`, {
        plan,
      }),
    onSuccess: async () => {
      toast.success("Plan updated");
      await refresh();
    },
    onError: () => toast.error("Unable to update plan"),
  });

  const trialMutation = useMutation({
    mutationFn: () =>
      providerPost<SchoolDetail>(`/provider/schools/${selectedId}/trial`, {
        trial_ends_at: trialEndsAt,
      }),
    onSuccess: async () => {
      toast.success("Trial extended");
      await refresh();
    },
    onError: () => toast.error("Unable to extend trial"),
  });

  const schools = schoolsQuery.data ?? [];
  const selectedSchool = detailQuery.data;
  const schoolBilling = billingQuery.data;

  const planOptions = useMemo(
    () => [
      { id: "starter", label: "Starter" },
      { id: "professional", label: "Professional" },
      { id: "enterprise", label: "Enterprise" },
    ],
    [],
  );

  if (schoolsQuery.isLoading) {
    return <PageLoader />;
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.95fr,1.35fr]">
        <div className="space-y-5">
          <SectionCard
            title="School Portfolio"
            subtitle="Create, select, and monitor school tenants."
          >
            <div className="mb-4 flex items-center gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search schools"
                  className="w-full rounded-2xl border border-white/10 bg-black/20 py-2.5 pr-3 pl-10 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  queryClient.invalidateQueries({ queryKey: ["provider", "schools"] })
                }
                className="rounded-2xl border border-white/10 bg-white/6 px-4 py-2.5 text-sm text-[var(--app-text)] transition hover:bg-white/10"
              >
                Refresh
              </button>
            </div>

            <div className="space-y-3">
              {schools.map((school) => (
                <button
                  key={school.id}
                  type="button"
                  onClick={() =>
                    setParams((current) => {
                      const next = new URLSearchParams(current);
                      next.set("school", school.id);
                      if (search) next.set("q", search);
                      return next;
                    })
                  }
                  className={`w-full rounded-[1.5rem] border p-4 text-start transition ${
                    selectedId === school.id
                      ? "border-cyan-300/30 bg-cyan-400/10"
                      : "border-white/6 bg-white/[0.03] hover:bg-white/[0.05]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--app-text)]">
                        {school.name}
                      </div>
                      <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                        {school.admin_email}
                      </div>
                    </div>
                    <StatusBadge status={school.status} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-[var(--app-text-muted)]">
                    <div>{formatNumber(school.student_count)} students</div>
                    <div>{formatCurrency(school.revenue_total)} revenue</div>
                    <div>{formatNumber(school.user_count)} members</div>
                    <div>{formatCurrency(school.outstanding_amount)} due</div>
                  </div>
                </button>
              ))}
            </div>

            {schools.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={Building2}
                  title="No schools yet"
                  description="Create the first school tenant from the form below."
                />
              </div>
            ) : null}
          </SectionCard>

          <SectionCard
            title="Create School"
            subtitle="Provision a school and the first school-admin credential."
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="School name"
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
              <input
                value={form.email}
                onChange={(event) =>
                  setForm((current) => ({ ...current, email: event.target.value }))
                }
                placeholder="School billing email"
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
              <input
                value={form.admin_name}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    admin_name: event.target.value,
                  }))
                }
                placeholder="Admin name"
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
              <input
                value={form.admin_email}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    admin_email: event.target.value,
                  }))
                }
                placeholder="Admin email"
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
            </div>
            <div className="mt-3 flex items-center gap-3">
              <select
                value={form.plan}
                onChange={(event) =>
                  setForm((current) => ({ ...current, plan: event.target.value }))
                }
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              >
                {planOptions.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => createSchool.mutate()}
                disabled={createSchool.isPending}
                className="inline-flex items-center gap-2 rounded-2xl bg-[var(--app-primary)] px-5 py-3 text-sm font-medium text-slate-950 transition hover:brightness-110 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                Create school
              </button>
            </div>

            {lastCreatedSchool ? (
              <div className="mt-4 rounded-[1.5rem] border border-emerald-300/20 bg-emerald-400/10 p-4">
                <div className="text-xs tracking-[0.18em] text-emerald-100 uppercase">
                  School Provisioned
                </div>
                <div className="mt-2 text-sm font-medium text-[var(--app-text)]">
                  {lastCreatedSchool.name}
                </div>
                <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                  Admin login: {lastCreatedSchool.admin_email}
                </div>
                <div className="mt-3 text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                  One-time admin password
                </div>
                <div className="mt-2 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 font-mono text-sm text-[var(--app-text)]">
                  {lastCreatedSchool.temporary_admin_password || "Unavailable"}
                </div>
                <div className="mt-2 text-xs text-[var(--app-text-muted)]">
                  Share it now. This create response is the only place the temporary credential is exposed.
                </div>
              </div>
            ) : null}
          </SectionCard>
        </div>

        <div className="space-y-5">
          {detailQuery.isLoading && selectedId ? (
            <PageLoader />
          ) : selectedSchool ? (
            <>
              <SectionCard
                title={selectedSchool.name}
                subtitle={`${selectedSchool.plan} plan · created ${formatDate(selectedSchool.created_at)}`}
                action={<StatusBadge status={selectedSchool.status} />}
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
                    <div className="mb-2 flex items-center gap-2 text-sm font-medium text-[var(--app-text)]">
                      <TrendingUp className="h-4 w-4 text-[var(--app-primary)]" />
                      Capacity
                    </div>
                    <div className="space-y-3">
                      <div>
                        <div className="mb-1 flex items-center justify-between text-xs text-[var(--app-text-muted)]">
                          <span>Students</span>
                          <span>
                            {formatNumber(selectedSchool.usage.student_count)} /{" "}
                            {formatNumber(selectedSchool.max_students)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/6">
                          <div
                            className="h-2 rounded-full bg-cyan-300"
                            style={{
                              width: `${Math.min(selectedSchool.student_utilization, 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="mb-1 flex items-center justify-between text-xs text-[var(--app-text-muted)]">
                          <span>Faculty</span>
                          <span>
                            {formatNumber(selectedSchool.usage.teacher_count)} /{" "}
                            {formatNumber(selectedSchool.max_teachers)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/6">
                          <div
                            className="h-2 rounded-full bg-amber-200"
                            style={{
                              width: `${Math.min(selectedSchool.teacher_utilization, 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
                    <div className="mb-3 flex items-center gap-2 text-sm font-medium text-[var(--app-text)]">
                      <CreditCard className="h-4 w-4 text-[var(--app-primary)]" />
                      Billing posture
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <div className="text-[var(--app-text-muted)]">Paid</div>
                        <div className="mt-1 text-lg font-semibold text-[var(--app-text)]">
                          {formatCurrency(schoolBilling?.summary.amount_paid)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[var(--app-text-muted)]">Outstanding</div>
                        <div className="mt-1 text-lg font-semibold text-[var(--app-text)]">
                          {formatCurrency(schoolBilling?.summary.amount_remaining)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[var(--app-text-muted)]">Invoices</div>
                        <div className="mt-1 text-lg font-semibold text-[var(--app-text)]">
                          {formatNumber(schoolBilling?.summary.invoice_count)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[var(--app-text-muted)]">Overdue</div>
                        <div className="mt-1 text-lg font-semibold text-[var(--app-text)]">
                          {formatNumber(schoolBilling?.summary.overdue_count)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <select
                    value={selectedSchool.plan}
                    onChange={(event) => planMutation.mutate(event.target.value)}
                    className="rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none"
                  >
                    {planOptions.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={trialEndsAt}
                    onChange={(event) => setTrialEndsAt(event.target.value)}
                    className="rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => trialMutation.mutate()}
                    className="rounded-2xl border border-white/10 bg-white/6 px-4 py-2.5 text-sm text-[var(--app-text)] transition hover:bg-white/10"
                  >
                    Extend trial
                  </button>
                  <button
                    type="button"
                    onClick={() => lifecycleMutation.mutate("activate")}
                    className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-4 py-2.5 text-sm text-emerald-100 transition hover:bg-emerald-400/20"
                  >
                    Activate
                  </button>
                  <button
                    type="button"
                    onClick={() => lifecycleMutation.mutate("suspend")}
                    className="rounded-2xl border border-amber-300/20 bg-amber-400/10 px-4 py-2.5 text-sm text-amber-100 transition hover:bg-amber-400/20"
                  >
                    Suspend
                  </button>
                  <button
                    type="button"
                    onClick={() => lifecycleMutation.mutate("cancel")}
                    className="rounded-2xl border border-rose-300/20 bg-rose-400/10 px-4 py-2.5 text-sm text-rose-100 transition hover:bg-rose-400/20"
                  >
                    Cancel
                  </button>
                </div>
              </SectionCard>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <SectionCard
                  title="Billing Timeline"
                  subtitle="Manual events, plan changes, and payment notes."
                >
                  <div className="space-y-3">
                    {(schoolBilling?.events ?? []).slice(0, 8).map((event) => (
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
                        <p className="mt-2 text-sm text-[var(--app-text)]">
                          {event.notes || `${event.old_value || "—"} → ${event.new_value || "—"}`}
                        </p>
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard
                  title="Recent Activity"
                  subtitle="Latest audit events tied to this school tenant."
                >
                  <div className="space-y-3">
                    {selectedSchool.recent_activity.slice(0, 8).map((item) => (
                      <div
                        key={item.id}
                        className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="text-sm font-medium text-[var(--app-text)]">
                            {item.action.replace(/_/g, " ")}
                          </div>
                          <span className="text-xs text-[var(--app-text-muted)]">
                            {formatDate(item.created_at)}
                          </span>
                        </div>
                        {item.details ? (
                          <p className="mt-2 text-sm text-[var(--app-text-muted)]">
                            {item.details}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </div>
            </>
          ) : (
            <SectionCard title="School Detail" subtitle="Select a school to inspect lifecycle, capacity, and billing.">
              <EmptyState
                icon={ShieldCheck}
                title="No school selected"
                description="Choose a tenant from the list to open its operating profile."
              />
            </SectionCard>
          )}
        </div>
      </div>
    </div>
  );
}
