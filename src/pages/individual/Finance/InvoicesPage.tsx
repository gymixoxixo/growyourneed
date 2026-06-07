import {
  CheckCircle2,
  Clock3,
  DollarSign,
  FileText,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import ConfirmModal from "../../../components/ConfirmModal";
import { useIndividualClients } from "../../../hooks/individual/useIndividualClients";
import {
  useCreateIndividualInvoice,
  useDeleteIndividualInvoice,
  useIndividualInvoices,
  useMarkPaidInvoice,
  useSendInvoice,
} from "../../../hooks/individual/useIndividualInvoices";
import { useIndividualFinanceTemplates } from "../../../hooks/individual/useIndividualFinanceTemplates";
import { exportToCSV } from "../../../lib/export-csv";
import type {
  IndividualFinanceInvoiceListParams,
  IndividualFinanceInvoiceStatus,
} from "../../../types/individual";
import { formatCurrency, formatDate, formatRelativeTime, join } from "../ui";
import { buildInvoiceMetadata, financeStatusTone } from "./helpers";
import {
  FinanceBadge,
  FinanceEmptyState,
  FinanceField,
  FinanceFilterChip,
  FinanceHero,
  FinanceInsightCard,
  FinancePagination,
  FinancePanel,
  FinanceStatCard,
  financeButtonDangerClass,
  financeButtonPrimaryClass,
  financeButtonSecondaryClass,
  financeInputClass,
  financePageClass,
  financeTextareaClass,
} from "./shared";

type InvoiceView = "all" | "draft" | "sent" | "paid" | "overdue";

const invoiceStatusOptions: ReadonlyArray<IndividualFinanceInvoiceStatus> = [
  "draft",
  "sent",
  "paid",
  "cancelled",
];

function isInvoiceStatus(
  value: string,
): value is IndividualFinanceInvoiceStatus {
  return invoiceStatusOptions.some((option) => option === value);
}

export default function InvoicesPage() {
  const createInvoice = useCreateIndividualInvoice();
  const sendInvoice = useSendInvoice();
  const markPaid = useMarkPaidInvoice();
  const deleteInvoice = useDeleteIndividualInvoice();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [showForm, setShowForm] = useState(false);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<InvoiceView>("all");
  const [page, setPage] = useState(1);
  const [clientId, setClientId] = useState("");
  const [clientFilterId, setClientFilterId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [amount, setAmount] = useState("125");
  const [currency, setCurrency] = useState("USD");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<IndividualFinanceInvoiceStatus>("draft");
  const [invoiceToDelete, setInvoiceToDelete] = useState<{
    id: string;
    invoiceNumber: string;
  } | null>(null);

  const invoiceParams = useMemo<IndividualFinanceInvoiceListParams>(
    () => ({
      search: query.trim() || undefined,
      status: view,
      client_id: clientFilterId || undefined,
      page,
      limit: 6,
      sortBy:
        view === "overdue"
          ? ("due_date" as const)
          : view === "paid"
            ? ("updated_at" as const)
            : ("created_at" as const),
      sortDir: view === "overdue" ? "asc" : "desc",
    }),
    [clientFilterId, page, query, view],
  );

  const {
    data: invoiceResponse,
    isError: isInvoiceListError,
    isLoading,
    refetch: refetchInvoices,
  } = useIndividualInvoices(invoiceParams);
  const {
    data: clientDirectoryResponse,
    isError: isClientDirectoryError,
    isLoading: isClientDirectoryLoading,
    refetch: refetchClientDirectory,
  } = useIndividualClients({
    limit: 100,
    sortBy: "name",
    sortDir: "asc",
  });
  const {
    data: templates = [],
    isError: isTemplateDirectoryError,
    isLoading: isTemplateDirectoryLoading,
    refetch: refetchTemplateDirectory,
  } = useIndividualFinanceTemplates();
  const invoices = invoiceResponse?.data ?? [];
  const pagination = invoiceResponse?.pagination;
  const metrics = invoiceResponse?.summary ?? {
    total: 0,
    draft: 0,
    sent: 0,
    paid: 0,
    cancelled: 0,
    overdue: 0,
    outstanding_total: 0,
    collected_total: 0,
  };
  const clients = clientDirectoryResponse?.data ?? [];
  const hasActiveFilters =
    Boolean(query.trim()) || view !== "all" || Boolean(clientFilterId);
  const referenceDataLoading =
    isClientDirectoryLoading || isTemplateDirectoryLoading;
  const referenceDataError =
    isClientDirectoryError || isTemplateDirectoryError;

  useEffect(() => {
    const preselectedClient = searchParams.get("client");
    if (preselectedClient) {
      setClientId(preselectedClient);
      setClientFilterId(preselectedClient);
      setShowForm(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (
      !isInvoiceListError &&
      !isLoading &&
      !hasActiveFilters &&
      metrics.total === 0
    ) {
      setShowForm(true);
    }
  }, [hasActiveFilters, isInvoiceListError, isLoading, metrics.total]);

  useEffect(() => {
    setPage(1);
  }, [clientFilterId, query, view]);

  useEffect(() => {
    if (pagination && pagination.totalPages > 0 && page > pagination.totalPages) {
      setPage(pagination.totalPages);
    }
  }, [page, pagination]);

  const collectionSpotlight = useMemo(() => {
    if (metrics.sent === 0 && metrics.overdue === 0) {
      return {
        title: "Collection runway is calm",
        description:
          "There are no sent or overdue invoices demanding urgent action right now.",
        tone: "emerald" as const,
      };
    }

    if (metrics.overdue > 0) {
      return {
        title: `${metrics.overdue} invoice${metrics.overdue === 1 ? "" : "s"} overdue`,
        description:
          "Overdue invoices are now easier to isolate so you can chase cash without scanning the whole pipeline.",
        tone: "rose" as const,
      };
    }

    return {
      title: `${metrics.sent} invoice${metrics.sent === 1 ? "" : "s"} awaiting payment`,
      description:
        "Sent invoices remain open. Review due dates and move the right ones to paid as cash lands.",
      tone: "amber" as const,
    };
  }, [metrics.overdue, metrics.sent]);

  const handleCreate = async () => {
    try {
      const created = await createInvoice.mutateAsync({
        client_id: clientId || null,
        total_amount: Number(amount || 0),
        currency,
        due_date: dueDate || null,
        status,
        metadata_json: buildInvoiceMetadata({ templateId, note }),
      });
      toast.success("Invoice created.");
      setAmount("125");
      setCurrency("USD");
      setDueDate("");
      setTemplateId("");
      setNote("");
      setStatus("draft");
      setShowForm(false);
      navigate(`/i/finance/invoices/${created.id}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to create invoice.",
      );
    }
  };

  const handleSend = async (id: string) => {
    try {
      await sendInvoice.mutateAsync({ id });
      toast.success("Invoice marked as sent.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to send invoice.",
      );
    }
  };

  const handleMarkPaid = async (id: string) => {
    try {
      await markPaid.mutateAsync(id);
      toast.success("Invoice marked as paid.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to mark invoice as paid.",
      );
    }
  };

  const handleDelete = async () => {
    if (!invoiceToDelete) {
      return;
    }

    try {
      await deleteInvoice.mutateAsync(invoiceToDelete.id);
      toast.success("Invoice deleted.");
      setInvoiceToDelete(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete invoice.",
      );
    }
  };

  if (isInvoiceListError) {
    return (
      <div className={financePageClass}>
        <FinanceHero
          eyebrow="Revenue Ops"
          title="Invoices"
          description="Run the billing pipeline from one cleaner surface with faster drafting and clearer overdue visibility."
          actions={
            <button
              type="button"
              className={financeButtonPrimaryClass}
              onClick={() => {
                void refetchInvoices();
              }}
            >
              Retry invoices
            </button>
          }
        />
        <FinanceEmptyState
          icon={FileText}
          title="Invoice pipeline unavailable"
          description="The invoice list could not be loaded from the existing finance endpoint. Retry before filtering, exporting, sending, or deleting invoice records."
        />
      </div>
    );
  }

  return (
    <div className={financePageClass}>
      <FinanceHero
        eyebrow="Revenue Ops"
        title="Invoices"
        description="Run the billing pipeline from one cleaner surface with faster drafting and clearer overdue visibility."
        actions={
          <>
            <button
              type="button"
              className={financeButtonSecondaryClass}
              disabled={invoices.length === 0}
              onClick={() =>
                exportToCSV(
                  invoices.map((invoice) => ({
                    invoice_number: invoice.invoice_number,
                    client: invoice.client_name,
                    status: invoice.status,
                    total_amount: invoice.total_amount,
                    currency: invoice.currency,
                    due_date: invoice.due_date,
                    created_at: invoice.created_at,
                  })),
                  "individual-finance-invoices.csv",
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
              {showForm ? "Hide composer" : "New invoice"}
            </button>
          </>
        }
        aside={
          <FinanceInsightCard
            icon={Sparkles}
            label="Collection pulse"
            title={collectionSpotlight.title}
            description={collectionSpotlight.description}
            tone={collectionSpotlight.tone}
          />
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <FinanceStatCard
          icon={FileText}
          label="Invoices"
          value={metrics.total}
          hint={`${metrics.sent} currently sent`}
        />
        <FinanceStatCard
          icon={Plus}
          label="Drafts"
          value={metrics.draft}
          hint="Still being prepared"
          tone="amber"
        />
        <FinanceStatCard
          icon={Clock3}
          label="Overdue"
          value={metrics.overdue}
          hint="Need follow-up"
          tone="rose"
        />
        <FinanceStatCard
          icon={DollarSign}
          label="Outstanding"
          value={formatCurrency(metrics.outstanding_total)}
          hint="Draft and sent, not yet paid"
          tone="sky"
        />
        <FinanceStatCard
          icon={CheckCircle2}
          label="Collected"
          value={formatCurrency(metrics.collected_total)}
          hint={`${metrics.paid} settled`}
          tone="emerald"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.92fr,1.08fr]">
        <FinancePanel
          title="Invoice composer"
          description="Start a new draft without pushing the active pipeline out of sight."
        >
          {showForm ? (
            <div className="space-y-4">
              {referenceDataError ? (
                <FinanceEmptyState
                  icon={FileText}
                  title="Invoice reference data unavailable"
                  description="The invoice pipeline is loaded, but client or template reference data could not be loaded for the composer."
                  action={
                    <div className="flex flex-wrap justify-center gap-3">
                      {isClientDirectoryError ? (
                        <button
                          type="button"
                          className={financeButtonSecondaryClass}
                          onClick={() => {
                            void refetchClientDirectory();
                          }}
                        >
                          Retry clients
                        </button>
                      ) : null}
                      {isTemplateDirectoryError ? (
                        <button
                          type="button"
                          className={financeButtonSecondaryClass}
                          onClick={() => {
                            void refetchTemplateDirectory();
                          }}
                        >
                          Retry templates
                        </button>
                      ) : null}
                    </div>
                  }
                />
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                <FinanceField label="Client">
                  <select
                    className={financeInputClass}
                    disabled={isClientDirectoryError || isClientDirectoryLoading}
                    value={clientId}
                    onChange={(event) => setClientId(event.target.value)}
                  >
                    <option value="">
                      {isClientDirectoryError
                        ? "Client directory unavailable"
                        : isClientDirectoryLoading
                          ? "Loading clients"
                          : "(No client)"}
                    </option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.name}
                      </option>
                    ))}
                  </select>
                </FinanceField>
                <FinanceField label="Template">
                  <select
                    className={financeInputClass}
                    disabled={isTemplateDirectoryError || isTemplateDirectoryLoading}
                    value={templateId}
                    onChange={(event) => setTemplateId(event.target.value)}
                  >
                    <option value="">
                      {isTemplateDirectoryError
                        ? "Templates unavailable"
                        : isTemplateDirectoryLoading
                          ? "Loading templates"
                          : "No template"}
                    </option>
                    {templates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </select>
                </FinanceField>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <FinanceField label="Amount">
                  <input
                    className={financeInputClass}
                    placeholder="Amount"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                  />
                </FinanceField>
                <FinanceField label="Currency">
                  <input
                    className={financeInputClass}
                    value={currency}
                    onChange={(event) =>
                      setCurrency(event.target.value.toUpperCase())
                    }
                  />
                </FinanceField>
                <FinanceField label="Status">
                  <select
                    className={financeInputClass}
                    value={status}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      if (isInvoiceStatus(nextValue)) {
                        setStatus(nextValue);
                      }
                    }}
                  >
                    <option value="draft">Draft</option>
                    <option value="sent">Sent</option>
                    <option value="paid">Paid</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </FinanceField>
              </div>

              <FinanceField label="Due date">
                <input
                  className={financeInputClass}
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                />
              </FinanceField>

              <FinanceField label="Internal note">
                <textarea
                  className={financeTextareaClass}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </FinanceField>

              <div className="rounded-[22px] border border-slate-200 bg-slate-50/70 p-3.5 text-sm text-slate-600">
                Drafts stay lightweight here. Use the detail page for line items and deeper edits.
              </div>

              <button
                type="button"
                className={financeButtonPrimaryClass}
                disabled={
                  createInvoice.isPending ||
                  referenceDataLoading ||
                  referenceDataError
                }
                onClick={handleCreate}
              >
                {createInvoice.isPending ? "Creating" : "Create invoice"}
              </button>
            </div>
          ) : (
            <FinanceEmptyState
              icon={Plus}
              title="Composer tucked away"
              description="The pipeline stays in focus by default. Open the composer when you are ready for the next billing record."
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
          title="Invoice pipeline"
          description="Search, filter, and act on invoices without leaving the page."
          action={
            <div className="flex flex-wrap gap-2">
              <FinanceFilterChip
                label="All"
                active={view === "all"}
                onClick={() => setView("all")}
              />
              <FinanceFilterChip
                label="Draft"
                active={view === "draft"}
                onClick={() => setView("draft")}
              />
              <FinanceFilterChip
                label="Sent"
                active={view === "sent"}
                onClick={() => setView("sent")}
              />
              <FinanceFilterChip
                label="Paid"
                active={view === "paid"}
                onClick={() => setView("paid")}
              />
              <FinanceFilterChip
                label="Overdue"
                active={view === "overdue"}
                onClick={() => setView("overdue")}
              />
              {clientFilterId ? (
                <FinanceFilterChip
                  label="Clear client"
                  onClick={() => setClientFilterId("")}
                />
              ) : null}
            </div>
          }
        >
          <div className="mb-4 grid gap-3 md:grid-cols-[minmax(0,1fr),240px]">
            <label className="relative block">
              <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className={join(financeInputClass, "ps-11")}
                value={query}
                placeholder="Search by invoice number, client, or status"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <select
              className={financeInputClass}
              disabled={isClientDirectoryError || isClientDirectoryLoading}
              value={clientFilterId}
              onChange={(event) => setClientFilterId(event.target.value)}
            >
              <option value="">
                {isClientDirectoryError
                  ? "Client filters unavailable"
                  : isClientDirectoryLoading
                    ? "Loading clients"
                    : "All clients"}
              </option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
          </div>
          {isClientDirectoryError ? (
            <FinanceEmptyState
              icon={Users}
              title="Client filters unavailable"
              description="Invoices are loaded, but the client directory filter could not be loaded from the existing clients endpoint."
              action={
                <button
                  type="button"
                  className={financeButtonSecondaryClass}
                  onClick={() => {
                    void refetchClientDirectory();
                  }}
                >
                  Retry clients
                </button>
              }
            />
          ) : null}

          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
            </div>
          ) : invoices.length === 0 ? (
            <FinanceEmptyState
              icon={FileText}
              title={
                !hasActiveFilters && metrics.total === 0
                  ? "No invoices yet"
                  : "No invoices match this view"
              }
              description={
                !hasActiveFilters && metrics.total === 0
                  ? "Create your first invoice and the pipeline view will immediately start tracking draft, sent, paid, and overdue work."
                  : "Try another filter or search term to bring the right invoices back into view."
              }
            />
          ) : (
            <div className="space-y-3">
              {invoices.map((invoice) => (
                <article
                  key={invoice.id}
                  className={join(
                    "rounded-[24px] border p-4 shadow-[0_12px_24px_rgba(15,23,42,0.05)]",
                    invoice.overdue
                      ? "border-rose-200 bg-[linear-gradient(135deg,rgba(255,241,242,0.94),rgba(255,255,255,0.98))]"
                      : invoice.status === "paid"
                        ? "border-emerald-200 bg-[linear-gradient(135deg,rgba(236,253,245,0.94),rgba(255,255,255,0.98))]"
                        : "border-slate-200 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,250,252,0.92))]",
                  )}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-lg font-black text-slate-950 sm:text-xl">
                          {invoice.invoice_number}
                        </h3>
                        <FinanceBadge
                          label={invoice.overdue ? "overdue" : invoice.status}
                          tone={
                            invoice.overdue
                              ? "rose"
                              : financeStatusTone(invoice.status)
                          }
                        />
                      </div>
                      <p className="mt-2 text-sm text-slate-500">
                        {invoice.client_name || "No client"} / created{" "}
                        {formatRelativeTime(invoice.created_at)} / due{" "}
                        {invoice.due_date
                          ? formatDate(invoice.due_date)
                          : "not scheduled"}
                      </p>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <div className="rounded-2xl bg-white/75 px-3.5 py-3">
                        <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                          Total
                        </p>
                        <p className="mt-1.5 text-xl font-black text-slate-950">
                          {formatCurrency(invoice.total_amount, invoice.currency)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/75 px-3.5 py-3">
                        <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                          Status
                        </p>
                        <p className="mt-1.5 text-sm font-black text-slate-950">
                          {invoice.overdue ? "Overdue" : invoice.status}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/75 px-3.5 py-3">
                        <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                          Updated
                        </p>
                        <p className="mt-1.5 text-sm font-black text-slate-950">
                          {formatRelativeTime(invoice.updated_at)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3.5">
                    <p className="text-sm text-slate-500">
                      {invoice.overdue
                        ? "Payment deadline has passed."
                        : invoice.status === "paid"
                          ? "This invoice is already settled."
                          : "Use quick actions here, then open the record for line items and deeper edits."}
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <Link
                        to={`/i/finance/invoices/${invoice.id}`}
                        className={financeButtonSecondaryClass}
                      >
                        View
                      </Link>
                      {invoice.status === "draft" ? (
                        <button
                          type="button"
                          className={financeButtonSecondaryClass}
                          onClick={() => handleSend(invoice.id)}
                        >
                          <Send className="h-4 w-4" />
                          Send
                        </button>
                      ) : null}
                      {invoice.status !== "paid" &&
                      invoice.status !== "cancelled" ? (
                        <button
                          type="button"
                          className={financeButtonPrimaryClass}
                          onClick={() => handleMarkPaid(invoice.id)}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Mark paid
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className={financeButtonDangerClass}
                        onClick={() =>
                          setInvoiceToDelete({
                            id: invoice.id,
                            invoiceNumber: invoice.invoice_number,
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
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
        isOpen={Boolean(invoiceToDelete)}
        title="Delete invoice"
        message={
          invoiceToDelete
            ? `Delete ${invoiceToDelete.invoiceNumber}? This removes its line items, payment ledger, and delivery history.`
            : ""
        }
        confirmLabel="Delete invoice"
        loading={deleteInvoice.isPending}
        onCancel={() => setInvoiceToDelete(null)}
        onConfirm={() => {
          void handleDelete();
        }}
      />
    </div>
  );
}
