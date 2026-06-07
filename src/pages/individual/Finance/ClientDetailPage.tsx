import {
  ArrowLeft,
  ArrowRight,
  DollarSign,
  FileText,
  Mail,
  Phone,
  Save,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useDeleteIndividualClient,
  useIndividualClient,
  useUpdateIndividualClient,
} from "../../../hooks/individual/useIndividualClients";
import { useCreateIndividualInvoice } from "../../../hooks/individual/useIndividualInvoices";
import { formatCurrency, formatDate } from "../ui";
import {
  createEmptyBillingAddress,
  financeStatusTone,
  parseBillingAddress,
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
} from "./shared";

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    data: client,
    isError,
    isLoading,
    refetch,
  } = useIndividualClient(id);
  const updateClient = useUpdateIndividualClient();
  const deleteClient = useDeleteIndividualClient();
  const createInvoice = useCreateIndividualInvoice();
  const [draft, setDraft] = useState({
    name: "",
    email: "",
    phone: "",
    billing_address: createEmptyBillingAddress(),
  });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteClientError, setDeleteClientError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!client) return;
    setDraft({
      name: client.name,
      email: client.email || "",
      phone: client.phone || "",
      billing_address: parseBillingAddress(client.billing_address_json),
    });
  }, [client]);

  const handleSave = async () => {
    if (!id) return;

    try {
      await updateClient.mutateAsync({ id, payload: draft });
      toast.success("Client updated.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update client.",
      );
    }
  };

  const handleCreateInvoice = async () => {
    if (!id) return;

    try {
      const created = await createInvoice.mutateAsync({
        client_id: id,
        currency: "USD",
        status: "draft",
      });
      toast.success("Draft invoice created.");
      navigate(`/i/finance/invoices/${created.id}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to create invoice.",
      );
    }
  };

  const handleDeleteClient = async () => {
    if (!id || !client) return;

    setDeleteClientError(null);
    try {
      await deleteClient.mutateAsync(id);
      toast.success("Client deleted.");
      setShowDeleteConfirm(false);
      navigate("/i/finance/clients", { replace: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to delete client.";
      setDeleteClientError(message);
      toast.error(message);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center overflow-y-auto px-1 sm:px-2 md:px-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-1 py-1 sm:px-2 sm:py-2 md:px-4">
        <FinanceHero
          eyebrow="Client Profile"
          title="Client unavailable"
          description="The client profile could not be loaded from the existing finance endpoint."
          actions={
            <>
              <Link to="/i/finance/clients" className={financeButtonSecondaryClass}>
                <ArrowLeft className="h-4 w-4" />
                Back
              </Link>
              <button
                type="button"
                className={financeButtonPrimaryClass}
                onClick={() => {
                  void refetch();
                }}
              >
                Retry client
              </button>
            </>
          }
        />
        <FinanceEmptyState
          icon={FileText}
          title="Client profile unavailable"
          description="Retry the client request before editing billing details or creating invoices from this profile."
        />
      </div>
    );
  }

  if (!client) {
    return (
      <div className="flex flex-1 flex-col overflow-y-auto px-1 py-1 sm:px-2 sm:py-2 md:px-4">
        <FinanceEmptyState
          icon={FileText}
          title="Client not found"
          description="This client either no longer exists or belongs to another individual account."
          action={
            <Link to="/i/finance/clients" className={financeButtonPrimaryClass}>
              Back to clients
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className={financePageClass}>
      <FinanceHero
        eyebrow="Client Profile"
        title={client.name}
        description="Update billing details, track outstanding balance, and jump straight into invoice activity for this client."
        actions={
          <>
            <Link to="/i/finance/clients" className={financeButtonSecondaryClass}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Link>
            <button
              type="button"
              className={financeButtonPrimaryClass}
              disabled={createInvoice.isPending}
              onClick={handleCreateInvoice}
            >
              <ArrowRight className="h-4 w-4" />
              {createInvoice.isPending ? "Creating" : "Create invoice"}
            </button>
            <button
              type="button"
              className={financeButtonDangerClass}
              disabled={deleteClient.isPending}
              onClick={() => {
                setDeleteClientError(null);
                setShowDeleteConfirm(true);
              }}
            >
              <Trash2 className="h-4 w-4" />
              {deleteClient.isPending ? "Deleting" : "Delete client"}
            </button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-4">
        <FinanceStatCard
          icon={FileText}
          label="Invoices"
          value={client.invoice_count}
          hint="Connected to this client"
        />
        <FinanceStatCard
          icon={DollarSign}
          label="Billed"
          value={formatCurrency(client.total_billed)}
          hint="Total revenue created"
          tone="sky"
        />
        <FinanceStatCard
          icon={DollarSign}
          label="Outstanding"
          value={formatCurrency(client.outstanding_total)}
          hint="Still open and unpaid"
          tone="amber"
        />
        <FinanceStatCard
          icon={Mail}
          label="Last invoice"
          value={client.last_invoice_at ? formatDate(client.last_invoice_at) : "None"}
          hint="Most recent billing activity"
          tone="indigo"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr,1.2fr]">
        <FinancePanel
          title="Client details"
          description="Everything your invoice workflow needs, all in one tidy profile."
          action={
            <button
              type="button"
              className={financeButtonPrimaryClass}
              disabled={updateClient.isPending}
              onClick={handleSave}
            >
              <Save className="h-4 w-4" />
              {updateClient.isPending ? "Saving" : "Save profile"}
            </button>
          }
        >
          <div className="space-y-4">
            <FinanceField label="Name">
              <input
                className={financeInputClass}
                value={draft.name}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, name: event.target.value }))
                }
              />
            </FinanceField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FinanceField label="Email">
                <input
                  className={financeInputClass}
                  value={draft.email}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, email: event.target.value }))
                  }
                />
              </FinanceField>
              <FinanceField label="Phone">
                <input
                  className={financeInputClass}
                  value={draft.phone}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, phone: event.target.value }))
                  }
                />
              </FinanceField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FinanceField label="Company">
                <input
                  className={financeInputClass}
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
            <div className="rounded-3xl bg-slate-50 p-4 text-sm text-slate-600">
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4" />
                <span>{client.email || "No billing email saved yet"}</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Phone className="h-4 w-4" />
                <span>{client.phone || "No phone number saved yet"}</span>
              </div>
              <div className="mt-3 text-sm text-slate-500">
                {[
                  draft.billing_address.company,
                  draft.billing_address.address_line1,
                  draft.billing_address.address_line2,
                  draft.billing_address.city,
                  draft.billing_address.region,
                  draft.billing_address.postal_code,
                  draft.billing_address.country,
                ]
                  .filter(Boolean)
                  .join(", ") || "No billing address saved yet"}
              </div>
            </div>
          </div>
        </FinancePanel>

        <FinancePanel
          title="Recent invoices"
          description="Jump from the relationship view into the specific invoice record that needs attention."
        >
          {client.recent_invoices.length === 0 ? (
            <FinanceEmptyState
              icon={FileText}
              title="No invoices for this client"
              description="Create a draft invoice to start the billing history for this relationship."
              action={
                <button
                  type="button"
                  className={financeButtonPrimaryClass}
                  disabled={createInvoice.isPending}
                  onClick={handleCreateInvoice}
                >
                  {createInvoice.isPending ? "Creating" : "Create invoice"}
                </button>
              }
            />
          ) : (
            <div className="space-y-4">
              {client.recent_invoices.map((invoice) => (
                <article
                  key={invoice.id}
                  className="rounded-3xl border border-slate-200 bg-slate-50/80 p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-lg font-black text-slate-950">
                          {invoice.invoice_number}
                        </h3>
                        <FinanceBadge
                          label={invoice.status}
                          tone={financeStatusTone(invoice.status)}
                        />
                      </div>
                      <p className="mt-2 text-sm text-slate-500">
                        Created {formatDate(invoice.created_at)}. Due{" "}
                        {invoice.due_date ? formatDate(invoice.due_date) : "whenever you decide"}.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="text-right">
                        <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">
                          Total
                        </p>
                        <p className="mt-1 text-2xl font-black text-slate-950">
                          {formatCurrency(invoice.total_amount, invoice.currency)}
                        </p>
                      </div>
                      <Link
                        to={`/i/finance/invoices/${invoice.id}`}
                        className={financeButtonSecondaryClass}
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
      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Delete client"
        message={`Delete ${client.name}? Existing invoices stay in your finance history, but this client link will be cleared from those invoices.${deleteClientError ? ` Last error: ${deleteClientError}` : ""}`}
        confirmLabel="Delete client"
        loading={deleteClient.isPending}
        onCancel={() => {
          if (!deleteClient.isPending) {
            setShowDeleteConfirm(false);
            setDeleteClientError(null);
          }
        }}
        onConfirm={() => {
          void handleDeleteClient();
        }}
      />
    </div>
  );
}
