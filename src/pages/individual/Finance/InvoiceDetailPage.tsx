import {
  ArrowLeft,
  CheckCircle2,
  CircleDollarSign,
  FileText,
  Mail,
  Plus,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import ConfirmModal from "../../../components/ConfirmModal";
import { useIndividualClients } from "../../../hooks/individual/useIndividualClients";
import { useIndividualFinanceTemplates } from "../../../hooks/individual/useIndividualFinanceTemplates";
import {
  useCreateInvoiceLineItem,
  useDeleteIndividualInvoice,
  useDeleteInvoiceLineItem,
  useIndividualInvoice,
  useMarkPaidInvoice,
  useRecordInvoicePayment,
  useSendInvoice,
  useUpdateIndividualInvoice,
  useUpdateInvoiceLineItem,
} from "../../../hooks/individual/useIndividualInvoices";
import type {
  IndividualFinancePaymentEntryType,
  IndividualFinanceInvoiceStatus,
  IndividualFinanceLineItem,
  IndividualFinanceLineItemInput,
} from "../../../types/individual";
import { formatCurrency, formatDate } from "../ui";
import {
  buildInvoiceMetadata,
  financeDeliveryTone,
  financeStatusTone,
  getInvoiceMetadata,
} from "./helpers";
import {
  FinanceBadge,
  FinanceEmptyState,
  FinanceField,
  FinanceHero,
  FinancePanel,
  FinanceStatCard,
  financeButtonDangerClass,
  financeButtonPrimaryClass,
  financeButtonSecondaryClass,
  financeInputClass,
  financePageClass,
  financeTextareaClass,
} from "./shared";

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

function EditableLineItemCard({
  item,
  currency,
  onSave,
  onDelete,
}: {
  item: IndividualFinanceLineItem;
  currency: string;
  onSave: (patch: Partial<IndividualFinanceLineItemInput>) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [draft, setDraft] = useState({
    description: item.description,
    quantity: String(item.quantity),
    unit_amount: String(item.unit_amount),
    tax_amount: String(item.tax_amount),
  });

  useEffect(() => {
    setDraft({
      description: item.description,
      quantity: String(item.quantity),
      unit_amount: String(item.unit_amount),
      tax_amount: String(item.tax_amount),
    });
  }, [item]);

  return (
    <article className="rounded-3xl border border-slate-200 bg-slate-50/80 p-4">
      <div className="grid gap-4 lg:grid-cols-[1.5fr,0.6fr,0.7fr,0.7fr,auto]">
        <FinanceField label="Description">
          <input
            className={financeInputClass}
            value={draft.description}
            onChange={(event) =>
              setDraft((current) => ({ ...current, description: event.target.value }))
            }
          />
        </FinanceField>
        <FinanceField label="Qty">
          <input
            className={financeInputClass}
            value={draft.quantity}
            onChange={(event) =>
              setDraft((current) => ({ ...current, quantity: event.target.value }))
            }
          />
        </FinanceField>
        <FinanceField label="Unit amount">
          <input
            className={financeInputClass}
            value={draft.unit_amount}
            onChange={(event) =>
              setDraft((current) => ({ ...current, unit_amount: event.target.value }))
            }
          />
        </FinanceField>
        <FinanceField label="Tax amount">
          <input
            className={financeInputClass}
            value={draft.tax_amount}
            onChange={(event) =>
              setDraft((current) => ({ ...current, tax_amount: event.target.value }))
            }
          />
        </FinanceField>
        <div className="flex items-end gap-2">
          <button
            type="button"
            className={financeButtonSecondaryClass}
            onClick={() =>
              onSave({
                description: draft.description,
                quantity: Number(draft.quantity || 0),
                unit_amount: Number(draft.unit_amount || 0),
                tax_amount: Number(draft.tax_amount || 0),
              })
            }
          >
            Save
          </button>
          <button
            type="button"
            className={financeButtonDangerClass}
            onClick={onDelete}
          >
            Delete
          </button>
        </div>
      </div>
      <p className="mt-3 text-sm text-slate-500">
        Line total {formatCurrency(item.line_total, currency)}
      </p>
    </article>
  );
}

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: invoice, isLoading } = useIndividualInvoice(id);
  const { data: clientDirectoryResponse } = useIndividualClients({
    limit: 100,
    sortBy: "name",
    sortDir: "asc",
  });
  const { data: templates = [] } = useIndividualFinanceTemplates();
  const updateInvoice = useUpdateIndividualInvoice();
  const deleteInvoice = useDeleteIndividualInvoice();
  const sendInvoice = useSendInvoice();
  const markPaid = useMarkPaidInvoice();
  const recordPayment = useRecordInvoicePayment();
  const createLineItem = useCreateInvoiceLineItem();
  const updateLineItem = useUpdateInvoiceLineItem();
  const deleteLineItem = useDeleteInvoiceLineItem();

  const [clientId, setClientId] = useState("");
  const [status, setStatus] = useState<IndividualFinanceInvoiceStatus>("draft");
  const [currency, setCurrency] = useState("USD");
  const [dueDate, setDueDate] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [note, setNote] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [lineItemDraft, setLineItemDraft] = useState({
    description: "",
    quantity: "1",
    unit_amount: "0",
    tax_amount: "0",
  });
  const [paymentDraft, setPaymentDraft] = useState({
    entry_type: "payment" as IndividualFinancePaymentEntryType,
    amount: "",
    payment_date: new Date().toISOString().slice(0, 10),
    reference: "",
    note: "",
  });
  const clients = clientDirectoryResponse?.data ?? [];

  useEffect(() => {
    if (!invoice) return;
    const metadata = getInvoiceMetadata(invoice.metadata_json);
    setClientId(invoice.client_id || "");
    setStatus(invoice.status);
    setCurrency(invoice.currency || "USD");
    setDueDate(invoice.due_date ? invoice.due_date.slice(0, 10) : "");
    setTemplateId(metadata.template_id || "");
    setNote(metadata.note || "");
  }, [invoice]);

  const handleSaveInvoice = async () => {
    if (!id) return;

    try {
      await updateInvoice.mutateAsync({
        id,
        patch: {
          client_id: clientId || null,
          status,
          currency,
          due_date: dueDate || null,
          metadata_json: buildInvoiceMetadata({ templateId, note }),
        },
      });
      toast.success("Invoice updated.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update invoice.",
      );
    }
  };

  const handleCreateLineItem = async () => {
    if (!id || !lineItemDraft.description.trim()) {
      toast.error("Line item description is required.");
      return;
    }

    try {
      await createLineItem.mutateAsync({
        invoiceId: id,
        payload: {
          description: lineItemDraft.description,
          quantity: Number(lineItemDraft.quantity || 0),
          unit_amount: Number(lineItemDraft.unit_amount || 0),
          tax_amount: Number(lineItemDraft.tax_amount || 0),
        },
      });
      toast.success("Line item added.");
      setLineItemDraft({
        description: "",
        quantity: "1",
        unit_amount: "0",
        tax_amount: "0",
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to add line item.",
      );
    }
  };

  const handleDeleteInvoice = async () => {
    if (!id || !invoice) return;

    try {
      await deleteInvoice.mutateAsync(id);
      toast.success("Invoice deleted.");
      setShowDeleteConfirm(false);
      navigate("/i/finance/invoices");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete invoice.",
      );
    }
  };

  const handleSend = async () => {
    if (!id) return;
    try {
      const result = await sendInvoice.mutateAsync(id);
      if (result.delivery.status === "failed") {
        toast.error(result.message);
      } else if (result.delivery.status === "recorded") {
        toast.success(result.message);
      } else {
        toast.success(result.message);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to send invoice.");
    }
  };

  const handleMarkPaid = async () => {
    if (!id) return;
    try {
      const result = await markPaid.mutateAsync(id);
      toast.success(result.message);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to mark invoice as paid.",
      );
    }
  };

  const handleRecordPayment = async () => {
    if (!id) return;

    const amount = Number(paymentDraft.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a valid payment amount.");
      return;
    }

    try {
      const result = await recordPayment.mutateAsync({
        invoiceId: id,
        payload: {
          entry_type: paymentDraft.entry_type,
          amount,
          payment_date: paymentDraft.payment_date || null,
          reference: paymentDraft.reference || null,
          note: paymentDraft.note || null,
        },
      });
      toast.success(result.message);
      setPaymentDraft({
        entry_type: "payment",
        amount: "",
        payment_date: new Date().toISOString().slice(0, 10),
        reference: "",
        note: "",
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to record invoice payment.",
      );
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center overflow-y-auto px-1 sm:px-2 md:px-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="flex flex-1 flex-col overflow-y-auto px-1 py-1 sm:px-2 sm:py-2 md:px-4">
        <FinanceEmptyState
          icon={FileText}
          title="Invoice not found"
          description="This invoice either no longer exists or belongs to a different individual account."
          action={
            <Link to="/i/finance/invoices" className={financeButtonPrimaryClass}>
              Back to invoices
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className={financePageClass}>
      <FinanceHero
        eyebrow="Invoice Record"
        title={invoice.invoice_number}
        description="Refine invoice details, manage line items, and move the record through send and collection without losing context."
        actions={
          <>
            <Link to="/i/finance/invoices" className={financeButtonSecondaryClass}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Link>
            <button
              type="button"
              className={financeButtonPrimaryClass}
              onClick={handleSaveInvoice}
            >
              <Save className="h-4 w-4" />
              Save invoice
            </button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-4">
        <FinanceStatCard
          icon={FileText}
          label="Status"
          value={invoice.overdue ? "Overdue" : invoice.status}
          hint={invoice.client_name || "No client attached"}
          tone={
            invoice.overdue
              ? "rose"
              : invoice.status === "paid"
                ? "emerald"
                : invoice.status === "draft"
                  ? "amber"
                  : "indigo"
          }
        />
        <FinanceStatCard
          icon={CheckCircle2}
          label="Paid"
          value={formatCurrency(invoice.paid_amount, invoice.currency)}
          hint={`${invoice.payment_count} ledger entr${invoice.payment_count === 1 ? "y" : "ies"}`}
          tone="emerald"
        />
        <FinanceStatCard
          icon={CircleDollarSign}
          label="Balance due"
          value={formatCurrency(invoice.balance_due, invoice.currency)}
          hint={invoice.due_date ? `Due ${formatDate(invoice.due_date)}` : "No due date"}
          tone="amber"
        />
        <FinanceStatCard
          icon={Mail}
          label="Delivery"
          value={invoice.delivery_status || "None yet"}
          hint={invoice.last_sent_at ? `Last attempt ${formatDate(invoice.last_sent_at)}` : "No delivery recorded"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr,1.25fr]">
        <FinancePanel
          title="Invoice settings"
          description="Keep the core metadata accurate before you send or collect."
          action={
            <div className="flex flex-wrap gap-3">
              {invoice.status !== "sent" && invoice.status !== "paid" ? (
                <button
                  type="button"
                  className={financeButtonSecondaryClass}
                  onClick={handleSend}
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              ) : null}
              {invoice.status !== "paid" && invoice.status !== "cancelled" ? (
                <button
                  type="button"
                  className={financeButtonSecondaryClass}
                  onClick={handleMarkPaid}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Mark paid
                </button>
              ) : null}
              <button
                type="button"
                className={financeButtonDangerClass}
                onClick={() => setShowDeleteConfirm(true)}
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FinanceField label="Client">
                <select
                  className={financeInputClass}
                  value={clientId}
                  onChange={(event) => setClientId(event.target.value)}
                >
                  <option value="">(No client)</option>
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

            <div className="grid gap-4 sm:grid-cols-3">
              <FinanceField label="Currency">
                <input
                  className={financeInputClass}
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value.toUpperCase())}
                />
              </FinanceField>
              <FinanceField label="Due date">
                <input
                  className={financeInputClass}
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                />
              </FinanceField>
              <FinanceField label="Template">
                <select
                  className={financeInputClass}
                  value={templateId}
                  onChange={(event) => setTemplateId(event.target.value)}
                >
                  <option value="">No template</option>
                  {templates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                    </option>
                  ))}
                </select>
              </FinanceField>
            </div>

            <FinanceField label="Internal note">
              <textarea
                className={financeTextareaClass}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </FinanceField>

            <div className="rounded-3xl bg-slate-50 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <FinanceBadge
                  label={invoice.overdue ? "overdue" : invoice.status}
                  tone={invoice.overdue ? "rose" : financeStatusTone(invoice.status)}
                />
                {invoice.client ? (
                  <Link
                    to={`/i/finance/clients/${invoice.client.id}`}
                    className="text-sm font-semibold text-indigo-600 hover:text-indigo-500"
                  >
                    Open client profile
                  </Link>
                ) : null}
                {invoice.template ? (
                  <span className="text-sm text-slate-500">
                    Template: {invoice.template.name}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </FinancePanel>

        <FinancePanel
          title="Line items"
          description="Shape the invoice value line by line. Totals recalculate on the backend after every change."
        >
          <div className="space-y-4">
            <article className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/80 p-4">
              <div className="grid gap-4 lg:grid-cols-[1.5fr,0.6fr,0.7fr,0.7fr,auto]">
                <FinanceField label="Description">
                  <input
                    className={financeInputClass}
                    value={lineItemDraft.description}
                    onChange={(event) =>
                      setLineItemDraft((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                  />
                </FinanceField>
                <FinanceField label="Qty">
                  <input
                    className={financeInputClass}
                    value={lineItemDraft.quantity}
                    onChange={(event) =>
                      setLineItemDraft((current) => ({
                        ...current,
                        quantity: event.target.value,
                      }))
                    }
                  />
                </FinanceField>
                <FinanceField label="Unit amount">
                  <input
                    className={financeInputClass}
                    value={lineItemDraft.unit_amount}
                    onChange={(event) =>
                      setLineItemDraft((current) => ({
                        ...current,
                        unit_amount: event.target.value,
                      }))
                    }
                  />
                </FinanceField>
                <FinanceField label="Tax amount">
                  <input
                    className={financeInputClass}
                    value={lineItemDraft.tax_amount}
                    onChange={(event) =>
                      setLineItemDraft((current) => ({
                        ...current,
                        tax_amount: event.target.value,
                      }))
                    }
                  />
                </FinanceField>
                <div className="flex items-end">
                  <button
                    type="button"
                    className={financeButtonPrimaryClass}
                    onClick={handleCreateLineItem}
                  >
                    <Plus className="h-4 w-4" />
                    Add item
                  </button>
                </div>
              </div>
            </article>

            {invoice.line_items.length === 0 ? (
              <FinanceEmptyState
                icon={Plus}
                title="No line items yet"
                description="Add the first line item and the backend will immediately recalculate the invoice total."
              />
            ) : (
              invoice.line_items.map((item) => (
                <EditableLineItemCard
                  key={item.id}
                  item={item}
                  currency={invoice.currency}
                  onSave={(patch) =>
                    updateLineItem
                      .mutateAsync({ invoiceId: invoice.id, itemId: item.id, patch })
                      .then(() => {
                        toast.success("Line item updated.");
                      })
                      .catch((error) => {
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Unable to update line item.",
                        );
                      })
                  }
                  onDelete={() =>
                    deleteLineItem
                      .mutateAsync({ invoiceId: invoice.id, itemId: item.id })
                      .then(() => {
                        toast.success("Line item deleted.");
                      })
                      .catch((error) => {
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Unable to delete line item.",
                        );
                      })
                  }
                />
              ))
            )}
          </div>
        </FinancePanel>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.05fr,0.95fr]">
        <FinancePanel
          title="Payments ledger"
          description="Record payments and refunds against the invoice instead of flipping status by hand."
        >
          <div className="space-y-4">
            <article className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/80 p-4">
              <div className="grid gap-4 lg:grid-cols-2">
                <FinanceField label="Entry type">
                  <select
                    className={financeInputClass}
                    value={paymentDraft.entry_type}
                    onChange={(event) =>
                      setPaymentDraft((current) => ({
                        ...current,
                        entry_type: event.target.value === "refund" ? "refund" : "payment",
                      }))
                    }
                  >
                    <option value="payment">Payment</option>
                    <option value="refund">Refund</option>
                  </select>
                </FinanceField>
                <FinanceField label="Amount">
                  <input
                    className={financeInputClass}
                    value={paymentDraft.amount}
                    onChange={(event) =>
                      setPaymentDraft((current) => ({
                        ...current,
                        amount: event.target.value,
                      }))
                    }
                  />
                </FinanceField>
                <FinanceField label="Payment date">
                  <input
                    className={financeInputClass}
                    type="date"
                    value={paymentDraft.payment_date}
                    onChange={(event) =>
                      setPaymentDraft((current) => ({
                        ...current,
                        payment_date: event.target.value,
                      }))
                    }
                  />
                </FinanceField>
                <FinanceField label="Reference">
                  <input
                    className={financeInputClass}
                    value={paymentDraft.reference}
                    onChange={(event) =>
                      setPaymentDraft((current) => ({
                        ...current,
                        reference: event.target.value,
                      }))
                    }
                  />
                </FinanceField>
              </div>
              <div className="mt-4 grid gap-4 lg:grid-cols-[1fr,auto]">
                <FinanceField label="Note">
                  <textarea
                    className={financeTextareaClass}
                    value={paymentDraft.note}
                    onChange={(event) =>
                      setPaymentDraft((current) => ({
                        ...current,
                        note: event.target.value,
                      }))
                    }
                  />
                </FinanceField>
                <div className="flex items-end">
                  <button
                    type="button"
                    className={financeButtonPrimaryClass}
                    disabled={recordPayment.isPending}
                    onClick={handleRecordPayment}
                  >
                    Save entry
                  </button>
                </div>
              </div>
            </article>

            {invoice.payments.length === 0 ? (
              <FinanceEmptyState
                icon={CircleDollarSign}
                title="No ledger entries yet"
                description="Payments and refunds recorded here will drive the real balance due and invoice status."
              />
            ) : (
              <div className="space-y-3">
                {invoice.payments.map((payment) => (
                  <article
                    key={payment.id}
                    className="rounded-[22px] border border-slate-200 bg-slate-50/80 p-4"
                  >
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <FinanceBadge
                            label={payment.entry_type}
                            tone={payment.entry_type === "refund" ? "rose" : "emerald"}
                          />
                          <p className="text-sm text-slate-500">
                            {formatDate(payment.payment_date)}
                          </p>
                        </div>
                        <p className="mt-2 text-sm text-slate-600">
                          {payment.reference || "No reference"}{payment.note ? ` / ${payment.note}` : ""}
                        </p>
                      </div>
                      <p className="text-xl font-black text-slate-950">
                        {payment.entry_type === "refund" ? "-" : ""}
                        {formatCurrency(payment.amount, payment.currency)}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </FinancePanel>

        <FinancePanel
          title="Delivery history"
          description="Every send attempt is recorded with the rendered subject and delivery outcome."
        >
          {invoice.deliveries.length === 0 ? (
            <FinanceEmptyState
              icon={Send}
              title="No delivery attempts yet"
              description="Use Send to record the invoice delivery and track whether it was dispatched or just recorded."
            />
          ) : (
            <div className="space-y-3">
              {invoice.deliveries.map((delivery) => (
                <article
                  key={delivery.id}
                  className="rounded-[22px] border border-slate-200 bg-slate-50/80 p-4"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <FinanceBadge
                          label={delivery.status}
                          tone={financeDeliveryTone(delivery.status)}
                        />
                        <span className="text-sm text-slate-500">
                          {delivery.recipient_email}
                        </span>
                      </div>
                      <span className="text-sm text-slate-500">
                        {formatDate(delivery.sent_at || delivery.created_at)}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-black text-slate-950">
                        {delivery.subject}
                      </p>
                      <p className="mt-2 line-clamp-3 text-sm text-slate-600">
                        {delivery.body_html.replace(/<[^>]+>/g, " ")}
                      </p>
                      {delivery.failure_message ? (
                        <p className="mt-2 text-sm text-rose-600">
                          {delivery.failure_message}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </FinancePanel>
      </div>
      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Delete invoice"
        message={
          invoice
            ? `Delete ${invoice.invoice_number}? This will remove the invoice and its line items.`
            : ""
        }
        confirmLabel="Delete invoice"
        loading={deleteInvoice.isPending}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={() => {
          void handleDeleteInvoice();
        }}
      />
    </div>
  );
}
