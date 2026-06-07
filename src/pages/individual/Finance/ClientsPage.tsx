import {
  ArrowUpRight,
  Clock3,
  DollarSign,
  Mail,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useCreateIndividualClient,
  useDeleteIndividualClient,
  useIndividualClients,
} from "../../../hooks/individual/useIndividualClients";
import { exportToCSV } from "../../../lib/export-csv";
import type { IndividualFinanceClientListParams } from "../../../types/individual";
import { formatCurrency, formatDate, formatRelativeTime, join } from "../ui";
import { createEmptyBillingAddress } from "./helpers";
import {
  FinanceEmptyState,
  FinanceField,
  FinanceFilterChip,
  FinanceHero,
  FinanceInsightCard,
  FinancePanel,
  FinancePagination,
  FinanceStatCard,
  financeButtonDangerClass,
  financeButtonPrimaryClass,
  financeButtonSecondaryClass,
  financeInputClass,
  financePageClass,
} from "./shared";

const emptyDraft = {
  name: "",
  email: "",
  phone: "",
  billing_address: createEmptyBillingAddress(),
};

type ClientView = "all" | "attention" | "uninvoiced";

export default function ClientsPage() {
  const createClient = useCreateIndividualClient();
  const deleteClient = useDeleteIndividualClient();
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<ClientView>("all");
  const [page, setPage] = useState(1);
  const [clientToDelete, setClientToDelete] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const clientParams = useMemo<IndividualFinanceClientListParams>(
    () => ({
      search: query.trim() || undefined,
      view,
      page,
      limit: 6,
      sortBy:
        view === "attention"
          ? ("outstanding_total" as const)
          : view === "uninvoiced"
            ? ("name" as const)
            : ("updated_at" as const),
      sortDir: "desc" as const,
    }),
    [page, query, view],
  );

  const {
    data: clientResponse,
    isError,
    isLoading,
    refetch,
  } = useIndividualClients(clientParams);
  const clients = clientResponse?.data ?? [];
  const pagination = clientResponse?.pagination;
  const summary = clientResponse?.summary ?? {
    total_clients: 0,
    total_invoices: 0,
    total_billed: 0,
    outstanding_total: 0,
    attention_count: 0,
    uninvoiced_count: 0,
  };
  const spotlightClients = clientResponse?.spotlight ?? [];
  const hasActiveFilters = Boolean(query.trim()) || view !== "all";

  useEffect(() => {
    if (!isError && !isLoading && !hasActiveFilters && summary.total_clients === 0) {
      setShowForm(true);
    }
  }, [hasActiveFilters, isError, isLoading, summary.total_clients]);

  useEffect(() => {
    setPage(1);
  }, [query, view]);

  useEffect(() => {
    if (pagination && pagination.totalPages > 0 && page > pagination.totalPages) {
      setPage(pagination.totalPages);
    }
  }, [page, pagination]);

  const handleCreate = async () => {
    if (!draft.name.trim()) {
      toast.error("Client name is required.");
      return;
    }

    try {
      await createClient.mutateAsync({
        name: draft.name,
        email: draft.email,
        phone: draft.phone,
        billing_address: draft.billing_address,
      });
      toast.success("Client created.");
      setDraft(emptyDraft);
      setShowForm(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to create client.",
      );
    }
  };

  const handleDelete = async () => {
    if (!clientToDelete) {
      return;
    }
    try {
      await deleteClient.mutateAsync(clientToDelete.id);
      toast.success("Client deleted.");
      setClientToDelete(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete client.",
      );
    }
  };

  if (isError) {
    return (
      <div className={financePageClass}>
        <FinanceHero
          eyebrow="Individual Finance"
          title="Clients"
          description="Manage the people and companies behind your revenue with faster scanning and clearer follow-up cues."
          actions={
            <button
              type="button"
              className={financeButtonPrimaryClass}
              onClick={() => {
                void refetch();
              }}
            >
              Retry clients
            </button>
          }
        />
        <FinanceEmptyState
          icon={Users}
          title="Client directory unavailable"
          description="The client directory could not be loaded from the existing finance endpoint. Retry before creating, filtering, exporting, or deleting client records."
        />
      </div>
    );
  }

  return (
    <div className={financePageClass}>
      <FinanceHero
        eyebrow="Individual Finance"
        title="Clients"
        description="Manage the people and companies behind your revenue with faster scanning and clearer follow-up cues."
        actions={
          <>
            <button
              type="button"
              className={financeButtonSecondaryClass}
              disabled={clients.length === 0}
              onClick={() =>
                exportToCSV(
                  clients.map((client) => ({
                    name: client.name,
                    email: client.email,
                    phone: client.phone,
                    invoices: client.invoice_count,
                    total_billed: client.total_billed,
                    outstanding_total: client.outstanding_total,
                    last_invoice_at: client.last_invoice_at,
                  })),
                  "individual-finance-clients.csv",
                )
              }
            >
              Export CSV
            </button>
            <button
              type="button"
              className={financeButtonPrimaryClass}
              onClick={() => setShowForm((value) => !value)}
            >
              <Plus className="h-4 w-4" />
              {showForm ? "Hide composer" : "Create client"}
            </button>
          </>
        }
        aside={
          <FinanceInsightCard
            icon={Sparkles}
            label="Focus"
            title={
              summary.attention_count > 0
                ? `${summary.attention_count} client${summary.attention_count === 1 ? "" : "s"} need follow-up`
                : "Your client book is clear"
            }
            description={
              summary.attention_count > 0
                ? "Outstanding balances surface right away, so the accounts needing action are visible without digging."
                : "No open balances are demanding attention right now."
            }
            tone={summary.attention_count > 0 ? "amber" : "emerald"}
          />
        }
      />

      <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-4">
        <FinanceStatCard
          icon={Users}
          label="Client directory"
          value={summary.total_clients}
          hint={`${summary.total_invoices} linked invoices`}
        />
        <FinanceStatCard
          icon={DollarSign}
          label="Total billed"
          value={formatCurrency(summary.total_billed)}
          hint="Lifetime billed volume"
          tone="sky"
        />
        <FinanceStatCard
          icon={DollarSign}
          label="Outstanding"
          value={formatCurrency(summary.outstanding_total)}
          hint="Awaiting collection"
          tone="amber"
        />
        <FinanceStatCard
          icon={Clock3}
          label="Needs attention"
          value={summary.attention_count}
          hint="Open balance follow-up"
          tone="rose"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.94fr,1.06fr]">
        <div className="space-y-4">
          <FinancePanel
            title="Client composer"
            description="Add a billing profile you can reuse across invoices, reports, and reminders."
          >
            {showForm ? (
              <div className="space-y-3.5">
                <FinanceField label="Name">
                  <input
                    className={financeInputClass}
                    placeholder="Name"
                    value={draft.name}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                  />
                </FinanceField>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FinanceField label="Email">
                    <input
                      className={financeInputClass}
                      placeholder="Email"
                      value={draft.email}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          email: event.target.value,
                        }))
                      }
                    />
                  </FinanceField>
                  <FinanceField label="Phone">
                    <input
                      className={financeInputClass}
                      placeholder="Phone"
                      value={draft.phone}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          phone: event.target.value,
                        }))
                      }
                    />
                  </FinanceField>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FinanceField label="Company">
                    <input
                      className={financeInputClass}
                      placeholder="Company"
                      value={draft.billing_address.company ?? ""}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          billing_address: {
                            ...current.billing_address,
                            company: event.target.value,
                          },
                        }))
                      }
                    />
                  </FinanceField>
                  <FinanceField label="Billing contact">
                    <input
                      className={financeInputClass}
                      placeholder="Contact name"
                      value={draft.billing_address.contact_name ?? ""}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          billing_address: {
                            ...current.billing_address,
                            contact_name: event.target.value,
                          },
                        }))
                      }
                    />
                  </FinanceField>
                </div>
                <FinanceField label="Address line 1">
                  <input
                    className={financeInputClass}
                    placeholder="Street address"
                    value={draft.billing_address.address_line1 ?? ""}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        billing_address: {
                          ...current.billing_address,
                          address_line1: event.target.value,
                        },
                      }))
                    }
                  />
                </FinanceField>
                <FinanceField label="Address line 2">
                  <input
                    className={financeInputClass}
                    placeholder="Suite, floor, or unit"
                    value={draft.billing_address.address_line2 ?? ""}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        billing_address: {
                          ...current.billing_address,
                          address_line2: event.target.value,
                        },
                      }))
                    }
                  />
                </FinanceField>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <FinanceField label="City">
                    <input
                      className={financeInputClass}
                      value={draft.billing_address.city ?? ""}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          billing_address: {
                            ...current.billing_address,
                            city: event.target.value,
                          },
                        }))
                      }
                    />
                  </FinanceField>
                  <FinanceField label="Region">
                    <input
                      className={financeInputClass}
                      value={draft.billing_address.region ?? ""}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          billing_address: {
                            ...current.billing_address,
                            region: event.target.value,
                          },
                        }))
                      }
                    />
                  </FinanceField>
                  <FinanceField label="Postal code">
                    <input
                      className={financeInputClass}
                      value={draft.billing_address.postal_code ?? ""}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          billing_address: {
                            ...current.billing_address,
                            postal_code: event.target.value,
                          },
                        }))
                      }
                    />
                  </FinanceField>
                  <FinanceField label="Country">
                    <input
                      className={financeInputClass}
                      value={draft.billing_address.country ?? ""}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          billing_address: {
                            ...current.billing_address,
                            country: event.target.value,
                          },
                        }))
                      }
                    />
                  </FinanceField>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    className={financeButtonPrimaryClass}
                    disabled={createClient.isPending}
                    onClick={handleCreate}
                  >
                    {createClient.isPending ? "Creating" : "Create client"}
                  </button>
                  <button
                    type="button"
                    className={financeButtonSecondaryClass}
                    onClick={() => setDraft(emptyDraft)}
                  >
                    Reset
                  </button>
                </div>
              </div>
            ) : (
              <FinanceEmptyState
                icon={Plus}
                title="Ready for the next client"
                description="Open the composer only when you need a new billing profile."
                action={
                  <button
                    type="button"
                    className={financeButtonPrimaryClass}
                    onClick={() => setShowForm(true)}
                  >
                    Open composer
                  </button>
                }
              />
            )}
          </FinancePanel>

          <FinancePanel
            title="Priority board"
            description="See which relationships deserve the next billing or collection touch."
          >
            {spotlightClients.length === 0 ? (
              <FinanceEmptyState
                icon={Sparkles}
                title="No standout accounts yet"
                description="High-value and higher-risk accounts will surface here as invoice activity grows."
              />
            ) : (
              <div className="space-y-2.5">
                {spotlightClients.map((client, index) => (
                  <div
                    key={client.id}
                    className="rounded-[22px] border border-slate-200 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(241,245,249,0.88))] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
                          Spot {index + 1}
                        </p>
                        <p className="mt-1 text-lg font-black text-slate-950">
                          {client.name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                          {client.invoice_count} invoices / updated{" "}
                          {formatRelativeTime(client.updated_at)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">
                          Outstanding
                        </p>
                        <p className="mt-1 text-xl font-black text-slate-950">
                          {formatCurrency(client.outstanding_total)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </FinancePanel>
        </div>

        <FinancePanel
          title="Client book"
          description="Search and filter your roster without losing context."
          action={
            <div className="flex flex-wrap gap-2">
              <FinanceFilterChip
                label="All"
                active={view === "all"}
                onClick={() => setView("all")}
              />
              <FinanceFilterChip
                label="Attention"
                active={view === "attention"}
                onClick={() => setView("attention")}
              />
              <FinanceFilterChip
                label="Uninvoiced"
                active={view === "uninvoiced"}
                onClick={() => setView("uninvoiced")}
              />
            </div>
          }
        >
          <div className="mb-4">
            <label className="relative block">
              <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className={join(financeInputClass, "ps-11")}
                value={query}
                placeholder="Search clients by name, email, or phone"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
            </div>
          ) : clients.length === 0 ? (
            <FinanceEmptyState
              icon={Users}
              title={
                !hasActiveFilters && summary.total_clients === 0
                  ? "No clients yet"
                  : "No clients match this view"
              }
              description={
                !hasActiveFilters && summary.total_clients === 0
                  ? "Create your first client to unlock faster invoice creation, cleaner follow-up, and clearer reporting."
                  : "Try another filter or search term to bring the right client back into view."
              }
            />
          ) : (
            <div className="space-y-3">
              {clients.map((client) => {
                const hasOutstanding = Number(client.outstanding_total ?? 0) > 0;
                const noInvoices = Number(client.invoice_count ?? 0) === 0;

                return (
                  <article
                    key={client.id}
                    className={join(
                      "rounded-[24px] border p-4 shadow-[0_12px_24px_rgba(15,23,42,0.05)]",
                      hasOutstanding
                        ? "border-amber-200 bg-[linear-gradient(135deg,rgba(255,251,235,0.92),rgba(255,255,255,0.98))]"
                        : "border-slate-200 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,250,252,0.92))]",
                    )}
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="text-lg font-black tracking-tight text-slate-950 sm:text-xl">
                            {client.name}
                          </h3>
                          {hasOutstanding ? (
                            <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-amber-700">
                              Needs follow-up
                            </span>
                          ) : null}
                          {noInvoices ? (
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-slate-600">
                              Not invoiced yet
                            </span>
                          ) : null}
                        </div>

                        <p className="text-sm text-slate-500">
                          Added {formatDate(client.created_at)} / updated{" "}
                          {formatRelativeTime(client.updated_at)}
                        </p>

                        <div className="flex flex-wrap gap-2.5 text-sm text-slate-600">
                          <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5">
                            <Mail className="h-4 w-4" />
                            {client.email || "No email yet"}
                          </span>
                          <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5">
                            <Phone className="h-4 w-4" />
                            {client.phone || "No phone yet"}
                          </span>
                        </div>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-3">
                        <div className="rounded-2xl bg-white/75 px-3.5 py-3">
                          <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                            Invoices
                          </p>
                          <p className="mt-1.5 text-xl font-black text-slate-950">
                            {client.invoice_count}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-white/75 px-3.5 py-3">
                          <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                            Billed
                          </p>
                          <p className="mt-1.5 text-xl font-black text-slate-950">
                            {formatCurrency(client.total_billed)}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-white/75 px-3.5 py-3">
                          <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                            Last invoice
                          </p>
                          <p className="mt-1.5 text-sm font-black text-slate-950">
                            {client.last_invoice_at
                              ? formatDate(client.last_invoice_at)
                              : "None yet"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3.5">
                      <p className="text-sm text-slate-500">
                        Outstanding balance{" "}
                        <span className="font-black text-slate-800">
                          {formatCurrency(client.outstanding_total)}
                        </span>
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <Link
                          to={`/i/finance/clients/${client.id}`}
                          className={financeButtonSecondaryClass}
                        >
                          View details
                        </Link>
                        <Link
                          to={`/i/finance/invoices?client=${client.id}`}
                          className={financeButtonPrimaryClass}
                        >
                          <ArrowUpRight className="h-4 w-4" />
                          New invoice
                        </Link>
                        <button
                          type="button"
                          className={financeButtonDangerClass}
                          onClick={() =>
                            setClientToDelete({ id: client.id, name: client.name })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <FinancePagination
            page={pagination?.page ?? 1}
            totalPages={pagination?.totalPages ?? 0}
            onPrevious={() => setPage((current) => Math.max(1, current - 1))}
            onNext={() => {
              const totalPages = pagination?.totalPages ?? 0;
              setPage((current) =>
                totalPages > 0 ? Math.min(totalPages, current + 1) : current,
              );
            }}
          />
        </FinancePanel>
      </div>
      <ConfirmModal
        isOpen={Boolean(clientToDelete)}
        title="Delete client"
        message={
          clientToDelete
            ? `Delete ${clientToDelete.name}? Existing invoices will stay linked as history.`
            : ""
        }
        confirmLabel="Delete client"
        loading={deleteClient.isPending}
        onCancel={() => setClientToDelete(null)}
        onConfirm={() => {
          void handleDelete();
        }}
      />
    </div>
  );
}
