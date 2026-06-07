import { DataTable } from "./DataTable";
import type { IndividualInvoice } from "../../types/individual";
import {
  EmptyState,
  formatCurrency,
  formatDate,
  formatDateTime,
} from "../../pages/individual/ui";

const formatMoney = (amount: number | null, currency: string | null) => {
  if (amount == null || !currency) return "-";
  return formatCurrency(amount, currency);
};

export function InvoiceList({ invoices }: { invoices: IndividualInvoice[] }) {
  return (
    <DataTable
      rows={invoices}
      getRowKey={(invoice) => invoice.id}
      emptyState={
        <EmptyState
          title="No invoices yet"
          description="Invoices, payment attempts, and downloadable receipts will appear here."
        />
      }
      columns={[
        {
          key: "created",
          header: "Invoice",
          cell: (invoice) => (
            <div>
              <p className="font-semibold text-slate-900">
                {invoice.provider_invoice_id}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {formatDate(invoice.created_at)}
              </p>
            </div>
          ),
        },
        {
          key: "reason",
          header: "Reason",
          cell: (invoice) => invoice.billing_reason || "Subscription cycle",
        },
        {
          key: "amounts",
          header: "Amounts",
          cell: (invoice) => (
            <div>
              <p className="font-semibold text-slate-900">
                Due {formatMoney(invoice.amount_due, invoice.currency)}
              </p>
              <p className="text-xs text-slate-500">
                Paid {formatMoney(invoice.amount_paid, invoice.currency)}
              </p>
            </div>
          ),
        },
        {
          key: "status",
          header: "Status",
          cell: (invoice) => (
            <div>
              <p className="font-semibold capitalize text-slate-900">
                {invoice.status}
              </p>
              <p className="text-xs text-slate-500">
                {invoice.paid_at
                  ? `Paid ${formatDateTime(invoice.paid_at)}`
                  : "Awaiting payment"}
              </p>
            </div>
          ),
        },
        {
          key: "actions",
          header: "Actions",
          cell: (invoice) => (
            <div className="flex flex-wrap gap-2">
              {invoice.hosted_invoice_url ? (
                <a
                  href={invoice.hosted_invoice_url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  View
                </a>
              ) : null}
              {invoice.invoice_pdf ? (
                <a
                  href={invoice.invoice_pdf}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
                >
                  PDF
                </a>
              ) : null}
            </div>
          ),
        },
      ]}
    />
  );
}
