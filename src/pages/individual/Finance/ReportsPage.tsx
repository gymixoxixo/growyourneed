import {
  BarChart3,
  CircleDollarSign,
  FilePlus2,
  FileText,
  Filter,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useIndividualClients } from "../../../hooks/individual/useIndividualClients";
import {
  useExportIndividualFinanceReport,
  useIndividualFinanceReports,
} from "../../../hooks/individual/useIndividualFinanceReports";
import type { IndividualFinanceInvoiceListStatus } from "../../../types/individual";
import { formatCurrency, formatDate, join } from "../ui";
import { financeStatusTone } from "./helpers";
import {
  FinanceBadge,
  FinanceEmptyState,
  FinanceField,
  FinanceHero,
  FinanceInsightCard,
  FinancePanel,
  FinanceStatCard,
  financeInputClass,
  financeButtonPrimaryClass,
  financeButtonSecondaryClass,
  financePageClass,
} from "./shared";

const reportStatuses: IndividualFinanceInvoiceListStatus[] = [
  "all",
  "draft",
  "sent",
  "paid",
  "cancelled",
  "overdue",
];

function isReportStatus(value: string): value is IndividualFinanceInvoiceListStatus {
  return reportStatuses.some((status) => status === value);
}

export default function ReportsPage() {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [clientId, setClientId] = useState("");
  const [status, setStatus] = useState<IndividualFinanceInvoiceListStatus>("all");
  const filters = useMemo(
    () => ({
      start_date: startDate || undefined,
      end_date: endDate || undefined,
      client_id: clientId || undefined,
      status,
    }),
    [clientId, endDate, startDate, status],
  );
  const {
    data: reports,
    isLoading,
    isError,
    refetch,
  } = useIndividualFinanceReports(filters);
  const exportReport = useExportIndividualFinanceReport();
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
  const clients = clientDirectoryResponse?.data ?? [];

  const overview = useMemo(() => {
    if (!reports) {
      return null;
    }

    const collectionRate =
      reports.summary.total_invoiced > 0
        ? (reports.summary.total_collected / reports.summary.total_invoiced) * 100
        : 0;

    return {
      collectionRate,
      strongestClient: reports.top_clients[0] ?? null,
      averageInvoiceValue: reports.summary.average_invoice_value,
    };
  }, [reports]);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center overflow-y-auto px-1 sm:px-2 md:px-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-1 flex-col overflow-y-auto px-1 py-1 sm:px-2 sm:py-2 md:px-4">
        <FinanceEmptyState
          icon={BarChart3}
          title="Reports unavailable"
          description="The finance analytics payload could not be loaded for this individual account."
          action={
            <button
              type="button"
              className={financeButtonSecondaryClass}
              onClick={() => {
                void refetch();
              }}
            >
              Retry reports
            </button>
          }
        />
      </div>
    );
  }

  if (!reports || !overview) {
    return (
      <div className="flex flex-1 flex-col overflow-y-auto px-1 py-1 sm:px-2 sm:py-2 md:px-4">
        <FinanceEmptyState
          icon={BarChart3}
          title="Reports unavailable"
          description="The finance analytics payload could not be loaded for this individual account."
        />
      </div>
    );
  }

  const maxMonthly = Math.max(
    1,
    ...reports.monthly_trend.map((point) =>
      Math.max(point.invoiced_total, point.collected_total),
    ),
  );

  return (
    <div className={financePageClass}>
      <FinanceHero
        eyebrow="Finance Analytics"
        title="Reports"
        description="Read revenue, collections, client concentration, and invoice status with the core metrics surfaced sooner."
        actions={
          <>
            <button
              type="button"
              className={financeButtonSecondaryClass}
              disabled={exportReport.isPending}
              onClick={() =>
                void exportReport
                  .mutateAsync(filters)
                  .then(() => {
                    toast.success("Report export downloaded.");
                  })
                  .catch((error) => {
                    toast.error(
                      error instanceof Error
                        ? error.message
                        : "Unable to export report.",
                    );
                  })
              }
            >
              Export report
            </button>
            <Link to="/i/finance/invoices" className={financeButtonPrimaryClass}>
              Open invoices
            </Link>
          </>
        }
        aside={
          <FinanceInsightCard
            icon={Sparkles}
            label="Performance pulse"
            title={`${Math.round(overview.collectionRate)}% collection rate`}
            description={
              overview.collectionRate >= 75
                ? "Collections are keeping up well with invoiced volume."
                : "Collections are lagging behind invoiced volume. Review sent and overdue invoices next."
            }
            tone={overview.collectionRate >= 75 ? "emerald" : "amber"}
          />
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <FinanceStatCard
          icon={CircleDollarSign}
          label="Total invoiced"
          value={formatCurrency(reports.summary.total_invoiced)}
          hint={`${reports.summary.invoice_count} invoices total`}
          tone="sky"
        />
        <FinanceStatCard
          icon={CircleDollarSign}
          label="Collected"
          value={formatCurrency(reports.summary.total_collected)}
          hint={`${reports.summary.paid_invoice_count} paid invoices`}
          tone="emerald"
        />
        <FinanceStatCard
          icon={FileText}
          label="Outstanding"
          value={formatCurrency(reports.summary.outstanding_total)}
          hint={`${reports.summary.sent_invoice_count} sent invoices pending`}
          tone="amber"
        />
        <FinanceStatCard
          icon={TrendingUp}
          label="Average value"
          value={formatCurrency(reports.summary.average_invoice_value)}
          hint="Mean invoice size"
        />
        <FinanceStatCard
          icon={Users}
          label="Clients"
          value={reports.summary.client_count}
          hint={`${reports.summary.template_count} templates in rotation`}
        />
      </div>

      <FinancePanel
        title="Filters"
        description="Scope the report to a date window, client, or status before reviewing or exporting."
        action={
          <button
            type="button"
            className={financeButtonSecondaryClass}
            onClick={() => {
              setStartDate("");
              setEndDate("");
              setClientId("");
              setStatus("all");
            }}
          >
            <Filter className="h-4 w-4" />
            Reset filters
          </button>
        }
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <FinanceField label="Start date">
            <input
              className={financeInputClass}
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </FinanceField>
          <FinanceField label="End date">
            <input
              className={financeInputClass}
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </FinanceField>
          <FinanceField label="Client">
            <select
              className={financeInputClass}
              disabled={isClientDirectoryError || isClientDirectoryLoading}
              value={clientId}
              onChange={(event) => setClientId(event.target.value)}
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
          </FinanceField>
          <FinanceField label="Status">
            <select
              className={financeInputClass}
              value={status}
              onChange={(event) => {
                const nextValue = event.target.value;
                if (isReportStatus(nextValue)) {
                  setStatus(nextValue);
                }
              }}
            >
              {reportStatuses.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </FinanceField>
        </div>
        {isClientDirectoryError ? (
          <FinanceEmptyState
            icon={Users}
            title="Client filters unavailable"
            description="Reports are loaded, but the client directory filter could not be loaded from the existing clients endpoint."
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
      </FinancePanel>

      <div className="grid gap-5 xl:grid-cols-[1.14fr,0.86fr]">
        <FinancePanel
          title="Monthly trend"
          description="Follow how billed and collected volume move over time."
        >
          {reports.monthly_trend.length === 0 ? (
            <FinanceEmptyState
              icon={BarChart3}
              title="No monthly history yet"
              description="Once invoices start moving through the system, the trend view will chart invoiced and collected totals here."
            />
          ) : (
            <div className="space-y-3">
              {reports.monthly_trend.map((point) => (
                <article
                  key={point.month}
                  className="rounded-[22px] border border-slate-200 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,250,252,0.92))] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-lg font-black text-slate-950">
                        {point.month_label}
                      </p>
                      <p className="text-sm text-slate-500">
                        {point.invoice_count} invoices created
                      </p>
                    </div>
                    <div className="grid gap-2 text-right text-sm text-slate-500">
                      <span>Invoiced {formatCurrency(point.invoiced_total)}</span>
                      <span>Collected {formatCurrency(point.collected_total)}</span>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 lg:grid-cols-2">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                        <span>Invoiced</span>
                        <span>
                          {Math.round((point.invoiced_total / maxMonthly) * 100)}%
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-slate-200">
                        <div
                          className="h-3 rounded-full bg-gradient-to-r from-indigo-500 to-sky-500"
                          style={{
                            width: `${Math.max(
                              6,
                              Math.round((point.invoiced_total / maxMonthly) * 100),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                        <span>Collected</span>
                        <span>
                          {Math.round((point.collected_total / maxMonthly) * 100)}%
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-slate-200">
                        <div
                          className="h-3 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
                          style={{
                            width: `${Math.max(
                              6,
                              Math.round((point.collected_total / maxMonthly) * 100),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </FinancePanel>

        <FinancePanel
          title="Status breakdown"
          description="See how your pipeline is distributed right now."
        >
          {reports.status_breakdown.length === 0 ? (
            <FinanceEmptyState
              icon={FileText}
              title="No status data yet"
              description="Create invoices to unlock a breakdown by draft, sent, paid, and cancelled status."
            />
          ) : (
            <div className="space-y-2.5">
              {reports.status_breakdown.map((row) => (
                <div
                  key={row.status}
                  className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-slate-50/80 px-4 py-3.5"
                >
                  <div className="flex items-center gap-3">
                    <FinanceBadge
                      label={row.status}
                      tone={financeStatusTone(row.status)}
                    />
                    <span className="text-sm text-slate-500">
                      {row.count} invoices
                    </span>
                  </div>
                  <span className="text-lg font-black text-slate-950">
                    {formatCurrency(row.total_amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </FinancePanel>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr,1fr]">
        <FinancePanel
          title="Top clients"
          description="Your highest-value relationships, ranked by total billed volume."
        >
          {reports.top_clients.length === 0 ? (
            <FinanceEmptyState
              icon={Users}
              title="No client rankings yet"
              description="Client revenue concentration appears here as soon as invoice activity starts accumulating."
            />
          ) : (
            <div className="space-y-3">
              {reports.top_clients.map((client, index) => (
                <article
                  key={client.client_id}
                  className={join(
                    "rounded-[22px] border p-3.5",
                    index === 0
                      ? "border-indigo-200 bg-[linear-gradient(135deg,rgba(238,242,255,0.9),rgba(255,255,255,0.98))]"
                      : "border-slate-200 bg-slate-50/80",
                  )}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
                        Rank {index + 1}
                      </p>
                      <p className="mt-1 text-lg font-black text-slate-950">
                        {client.client_name}
                      </p>
                      <p className="text-sm text-slate-500">
                        {client.invoice_count} invoices / last activity{" "}
                        {client.last_invoice_at
                          ? formatDate(client.last_invoice_at)
                          : "none"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-slate-500">
                        Outstanding {formatCurrency(client.outstanding_total)}
                      </p>
                      <p className="text-2xl font-black text-slate-950">
                        {formatCurrency(client.total_billed)}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </FinancePanel>

        <FinancePanel
          title="Recent invoices"
          description="The newest invoice records generated by your workspace."
          action={
            <Link to="/i/finance/invoices" className={financeButtonSecondaryClass}>
              All invoices
            </Link>
          }
        >
          {reports.recent_invoices.length === 0 ? (
            <FinanceEmptyState
              icon={FilePlus2}
              title="No recent invoices"
              description="Create an invoice and it will appear here immediately."
            />
          ) : (
            <div className="space-y-3">
              {reports.recent_invoices.map((invoice) => (
                <article
                  key={invoice.id}
                  className="rounded-[22px] border border-slate-200 bg-slate-50/80 p-3.5"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="text-lg font-black text-slate-950">
                          {invoice.invoice_number}
                        </p>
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
                        {formatDate(invoice.created_at)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-black text-slate-950">
                        {formatCurrency(invoice.total_amount, invoice.currency)}
                      </p>
                      <Link
                        to={`/i/finance/invoices/${invoice.id}`}
                        className="text-sm font-semibold text-indigo-600 hover:text-indigo-500"
                      >
                        Open invoice
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </FinancePanel>
      </div>
    </div>
  );
}
