import { isAxiosError } from "axios";
import type { TFunction } from "i18next";
import { DollarSign, Eye, Loader2, Plus, Receipt, Search, Users, X } from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, type ReactNode, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminAlumniDonationStatus,
  type AdminAlumniPaymentMethod,
  adminAlumniPaymentMethods,
} from "../../../../shared/admin-alumni";
import ErrorState from "../../../components/ErrorState";
import {
  type Alumni,
  type AlumniDonation,
  type CreateDonationPayload,
  useAlumni,
  useAlumniDonations,
  useCreateAlumniDonation,
} from "../../../hooks/admin-school/useAlumni";

type DonationFormField = keyof CreateDonationPayload;

const STATUS_COLORS: Record<AdminAlumniDonationStatus, string> = {
  pledged: "bg-amber-50 text-amber-700 border-amber-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-rose-50 text-rose-700 border-rose-200",
};

function createEmptyForm(): CreateDonationPayload {
  return {
    amount: 0,
    purpose: "",
    date: new Date().toISOString().split("T")[0],
    payment_method: "bank_transfer",
    receipt_number: "",
    status: "completed",
  };
}

function getErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error.message || fallback;
}

function isPaymentMethod(value: string): value is AdminAlumniPaymentMethod {
  return adminAlumniPaymentMethods.some((method) => method === value);
}

export default function Donations() {
  const controller = useDonationsController();

  if (controller.alumniLoading) {
    return <DonationsLoadingState t={controller.t} />;
  }

  if (controller.isError) {
    return (
      <ErrorState
        message={controller.t(
          "alumni.donations.alumni_load_failed",
          "Failed to load alumni for donations.",
        )}
        onRetry={controller.retryAlumni}
      />
    );
  }

  return <DonationsWorkspace controller={controller} />;
}

function useDonationsController() {
  const { t } = useTranslation();
  const selection = useDonationSelection();
  const alumniQuery = useAlumni();
  const {
    data: donations,
    isLoading: donationsLoading,
    isError: donationsError,
    refetch: refetchDonations,
  } = useAlumniDonations(selection.selectedAlumniId);
  const createDonation = useCreateAlumniDonation();
  const modalState = useDonationModalState();
  const allDonations = donations ?? [];
  const selectedAlumni = (alumniQuery.data ?? []).find(
    (item) => item.id === selection.selectedAlumniId,
  );
  const labels = useDonationLabels(t);
  const filtered = useFilteredDonations(allDonations, selection.search);
  const totalAmount = getTotalDonationAmount(allDonations);
  const currencyFormatter = useCurrencyFormatter();
  const handleCreate = useDonationCreateAction(
    t,
    selection.selectedAlumniId,
    modalState,
    createDonation,
  );
  const retryAlumni = useRetryAction(alumniQuery.refetch);
  const retryDonations = useRetryAction(refetchDonations);

  return {
    t,
    alumni: alumniQuery.data ?? [],
    alumniLoading: alumniQuery.isLoading,
    isError: alumniQuery.isError,
    selectedAlumni,
    donationsLoading,
    donationsError,
    retryAlumni,
    retryDonations,
    createDonation,
    handleCreate,
    allDonations,
    filtered,
    totalAmount,
    currencyFormatter,
    ...labels,
    ...selection,
    ...modalState,
  };
}

function useDonationSelection() {
  const [selectedAlumniId, setSelectedAlumniId] = useState("");
  const [search, setSearch] = useState("");
  const selectAlumni = (alumniId: string) => {
    setSelectedAlumniId(alumniId);
    setSearch("");
  };

  return { selectedAlumniId, selectAlumni, search, setSearch };
}

function useDonationModalState() {
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<CreateDonationPayload>(createEmptyForm);
  const [detailItem, setDetailItem] = useState<AlumniDonation | null>(null);
  const closeCreate = () => {
    setShowCreate(false);
    setForm(createEmptyForm());
  };
  const updateFormField = (field: DonationFormField, value: string | number) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  return {
    showCreate,
    setShowCreate,
    form,
    detailItem,
    setDetailItem,
    closeCreate,
    updateFormField,
  };
}

function useDonationCreateAction(
  t: TFunction,
  selectedAlumniId: string,
  modalState: ReturnType<typeof useDonationModalState>,
  createDonation: ReturnType<typeof useCreateAlumniDonation>,
) {
  return async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedAlumniId) {
      toast.error(t("alumni.donations.select_alumni_error", "Select an alumni first"));
      return;
    }
    try {
      await createDonation.mutateAsync({
        alumniId: selectedAlumniId,
        ...modalState.form,
      });
      toast.success(t("alumni.donations.recorded", "Donation recorded"));
      modalState.closeCreate();
    } catch (error) {
      const fallback = t("alumni.donations.record_failed", "Failed to record donation");
      toast.error(error instanceof Error ? getErrorMessage(error, fallback) : fallback);
    }
  };
}

function useRetryAction<T>(refetch: () => Promise<T>) {
  return async () => {
    await refetch();
  };
}

function useDonationLabels(t: TFunction) {
  const notAvailable = t("common.not_available", "-");
  const statusLabel = (status: AdminAlumniDonationStatus) =>
    t(`alumni.donations.status.${status}`, status);
  const paymentMethodLabel = (method: AdminAlumniPaymentMethod | null) => {
    if (!method) {
      return notAvailable;
    }
    return t(`alumni.donations.payment_method.${method}`, method.replace(/_/g, " "));
  };

  return { notAvailable, statusLabel, paymentMethodLabel };
}

function useFilteredDonations(donations: AlumniDonation[], search: string) {
  return useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return donations;
    }
    return donations.filter(
      (donation) =>
        (donation.purpose ?? "").toLowerCase().includes(term) ||
        (donation.alumni_name ?? "").toLowerCase().includes(term),
    );
  }, [donations, search]);
}

function useCurrencyFormatter() {
  return useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }),
    [],
  );
}

function getTotalDonationAmount(donations: AlumniDonation[]) {
  return donations.reduce((sum, donation) => sum + donation.amount, 0);
}

type DonationsController = ReturnType<typeof useDonationsController>;

function DonationsLoadingState({ t }: { t: TFunction }) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2
        className="h-8 w-8 animate-spin text-indigo-500"
        aria-label={t("common.loading", "Loading")}
      />
    </div>
  );
}

function DonationsWorkspace({ controller }: { controller: DonationsController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="mx-1 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white p-4 shadow-sm sm:mx-2 md:mx-4 md:rounded-4xl md:p-6 xl:p-8"
    >
      <DonationsHeader controller={controller} />
      <DonationsControls controller={controller} />
      <DonationsSearch controller={controller} />
      <DonationsContent controller={controller} />
      <DonationDetailDrawer controller={controller} />
      <DonationCreateModal controller={controller} />
    </motion.div>
  );
}

function DonationsHeader({ controller }: { controller: DonationsController }) {
  return (
    <div className="mb-5 flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h2 className="text-xl font-bold text-gray-900">
          {controller.t("alumni.donations.title", "Donations")}
        </h2>
        <DonationsHeaderSummary controller={controller} />
      </div>
      <button
        type="button"
        onClick={() => controller.setShowCreate(true)}
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
      >
        <Plus className="h-4 w-4" />
        {controller.t("alumni.donations.record_donation", "Record donation")}
      </button>
    </div>
  );
}

function DonationsHeaderSummary({ controller }: { controller: DonationsController }) {
  return (
    <p className="mt-0.5 text-sm text-gray-500">
      {controller.t("alumni.donations.records_count", "{{count}} records", {
        count: controller.allDonations.length,
      })}
      {!controller.selectedAlumniId
        ? ` ${controller.t("alumni.donations.select_to_view", "- select an alumni to view")}`
        : ""}
    </p>
  );
}

function DonationsControls({ controller }: { controller: DonationsController }) {
  return (
    <div className="mb-4 flex shrink-0 flex-col gap-3 sm:flex-row">
      <AlumniSelect controller={controller} />
      {controller.selectedAlumniId ? <DonationSummaryChips controller={controller} /> : null}
    </div>
  );
}

function AlumniSelect({ controller }: { controller: DonationsController }) {
  return (
    <select
      value={controller.selectedAlumniId}
      onChange={(event) => controller.selectAlumni(event.target.value)}
      className="flex-1 cursor-pointer rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      aria-label={controller.t("alumni.donations.select_alumni", "Select an alumni")}
    >
      <option value="">{controller.t("alumni.donations.select_alumni", "Select an alumni")}</option>
      {controller.alumni.map((item) => (
        <AlumniOption key={item.id} alumni={item} t={controller.t} />
      ))}
    </select>
  );
}

function AlumniOption({ alumni, t }: { alumni: Alumni; t: TFunction }) {
  return (
    <option value={alumni.id}>
      {t("alumni.donations.alumni_option", "{{name}} (Class of {{year}})", {
        name: alumni.name,
        year: alumni.graduation_year,
      })}
    </option>
  );
}

function DonationSummaryChips({ controller }: { controller: DonationsController }) {
  return (
    <div className="flex gap-3">
      <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700">
        <DollarSign className="h-4 w-4" />
        {controller.currencyFormatter.format(controller.totalAmount)}
      </div>
      <div className="flex items-center gap-2 rounded-xl bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700">
        <Receipt className="h-4 w-4" />
        {controller.t("alumni.donations.count_label", "{{count}} donations", {
          count: controller.allDonations.length,
        })}
      </div>
    </div>
  );
}

function DonationsSearch({ controller }: { controller: DonationsController }) {
  if (!controller.selectedAlumniId) {
    return null;
  }

  return (
    <div className="relative mb-4 shrink-0">
      <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        placeholder={controller.t("alumni.donations.search_placeholder", "Search donations")}
        value={controller.search}
        onChange={(event) => controller.setSearch(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 ps-10 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function DonationsContent({ controller }: { controller: DonationsController }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
      <DonationsContentBody controller={controller} />
    </div>
  );
}

function DonationsContentBody({ controller }: { controller: DonationsController }) {
  if (!controller.selectedAlumniId) {
    return <SelectAlumniEmptyState t={controller.t} />;
  }

  if (controller.donationsLoading) {
    return <DonationListLoading />;
  }

  if (controller.donationsError) {
    return (
      <ErrorState
        message={controller.t("alumni.donations.load_failed", "Failed to load donations.")}
        onRetry={controller.retryDonations}
      />
    );
  }

  return <DonationsTable controller={controller} />;
}

function SelectAlumniEmptyState({ t }: { t: TFunction }) {
  return (
    <div className="flex h-full flex-col items-center justify-center py-16 text-gray-400">
      <Users className="mb-4 h-16 w-16 opacity-20" />
      <p>
        {t(
          "alumni.donations.empty_select",
          "Select an alumni above to view their donation history",
        )}
      </p>
    </div>
  );
}

function DonationListLoading() {
  return (
    <div className="flex justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
    </div>
  );
}

function DonationsTable({ controller }: { controller: DonationsController }) {
  return (
    <table className="w-full border-collapse text-start">
      <DonationsTableHead t={controller.t} />
      <tbody className="divide-y divide-gray-100">
        {controller.filtered.length > 0 ? (
          controller.filtered.map((donation) => (
            <DonationRow key={donation.id} donation={donation} controller={controller} />
          ))
        ) : (
          <DonationsEmptyRow t={controller.t} />
        )}
      </tbody>
    </table>
  );
}

function DonationsTableHead({ t }: { t: TFunction }) {
  return (
    <thead className="sticky top-0 z-10 bg-gray-50/50 backdrop-blur-sm">
      <tr>
        <TableHeader>{t("alumni.donations.amount", "Amount")}</TableHeader>
        <TableHeader>{t("alumni.donations.purpose", "Purpose")}</TableHeader>
        <TableHeader className="hidden md:table-cell">
          {t("alumni.donations.method", "Method")}
        </TableHeader>
        <TableHeader>{t("common.status", "Status")}</TableHeader>
        <TableHeader className="hidden lg:table-cell">{t("common.date", "Date")}</TableHeader>
        <TableHeader>{t("common.view", "View")}</TableHeader>
      </tr>
    </thead>
  );
}

function TableHeader({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <th
      className={`border-b border-gray-100 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 ${className}`}
    >
      {children}
    </th>
  );
}

function DonationRow({
  donation,
  controller,
}: {
  donation: AlumniDonation;
  controller: DonationsController;
}) {
  return (
    <tr className="transition-colors hover:bg-gray-50/50">
      <td className="px-4 py-3 text-sm font-bold text-gray-900">
        {controller.currencyFormatter.format(donation.amount)}
      </td>
      <td className="px-4 py-3 text-sm text-gray-600">
        {donation.purpose || controller.notAvailable}
      </td>
      <td className="hidden px-4 py-3 text-sm text-gray-500 capitalize md:table-cell">
        {controller.paymentMethodLabel(donation.payment_method)}
      </td>
      <td className="px-4 py-3">
        <DonationStatusBadge status={donation.status} statusLabel={controller.statusLabel} />
      </td>
      <td className="hidden px-4 py-3 text-xs text-gray-400 lg:table-cell">
        {formatDonationDate(donation.date, controller.notAvailable)}
      </td>
      <td className="px-4 py-3">
        <button
          type="button"
          onClick={() => controller.setDetailItem(donation)}
          className="rounded-lg p-1.5 hover:bg-gray-100"
          aria-label={controller.t("common.view", "View")}
        >
          <Eye className="h-4 w-4 text-gray-500" />
        </button>
      </td>
    </tr>
  );
}

function DonationStatusBadge({
  status,
  statusLabel,
}: {
  status: AdminAlumniDonationStatus;
  statusLabel: (status: AdminAlumniDonationStatus) => string;
}) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_COLORS[status]}`}
    >
      {statusLabel(status)}
    </span>
  );
}

function DonationsEmptyRow({ t }: { t: TFunction }) {
  return (
    <tr>
      <td colSpan={6} className="py-12 text-center text-gray-400">
        {t("alumni.donations.empty", "No donations found")}
      </td>
    </tr>
  );
}

function DonationDetailDrawer({ controller }: { controller: DonationsController }) {
  const detailItem = controller.detailItem;

  if (!detailItem) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        onClick={() => controller.setDetailItem(null)}
        aria-label={controller.t("common.close", "Close")}
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        className="relative h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
      >
        <DonationDetailHeader donation={detailItem} controller={controller} />
        <DonationDetailBody donation={detailItem} controller={controller} />
      </motion.aside>
    </div>
  );
}

function DonationDetailHeader({
  donation,
  controller,
}: {
  donation: AlumniDonation;
  controller: DonationsController;
}) {
  return (
    <div className="border-b bg-linear-to-r from-emerald-600 to-teal-600 p-6 text-white">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-bold">
          {controller.t("alumni.donations.details_title", "Donation details")}
        </h2>
        <button
          type="button"
          onClick={() => controller.setDetailItem(null)}
          className="rounded-xl p-2 hover:bg-white/10"
          aria-label={controller.t("common.close", "Close")}
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="text-3xl font-bold">
        {controller.currencyFormatter.format(donation.amount)}
      </div>
    </div>
  );
}

function DonationDetailBody({
  donation,
  controller,
}: {
  donation: AlumniDonation;
  controller: DonationsController;
}) {
  const donorName = donation.alumni_name ?? controller.selectedAlumni?.name;

  return (
    <div className="space-y-4 p-6">
      <div className="grid grid-cols-2 gap-4 text-sm">
        <DonationFact
          label={controller.t("alumni.donations.purpose", "Purpose")}
          value={donation.purpose || controller.notAvailable}
        />
        <DonationStatusFact donation={donation} controller={controller} />
        <DonationFact
          label={controller.t("alumni.donations.payment_method", "Payment method")}
          value={controller.paymentMethodLabel(donation.payment_method)}
          capitalize
        />
        <DonationFact
          label={controller.t("common.date", "Date")}
          value={formatDonationDate(donation.date, controller.notAvailable)}
        />
        {donation.receipt_number ? (
          <DonationFact
            label={controller.t("alumni.donations.receipt_number", "Receipt number")}
            value={donation.receipt_number}
            className="col-span-2"
          />
        ) : null}
        {donorName ? (
          <DonationFact
            label={controller.t("alumni.donations.donor", "Donor")}
            value={donorName}
            className="col-span-2"
          />
        ) : null}
      </div>
    </div>
  );
}

function DonationStatusFact({
  donation,
  controller,
}: {
  donation: AlumniDonation;
  controller: DonationsController;
}) {
  return (
    <div>
      <p className="mb-1 block text-xs uppercase text-gray-400">
        {controller.t("common.status", "Status")}
      </p>
      <DonationStatusBadge status={donation.status} statusLabel={controller.statusLabel} />
    </div>
  );
}

function DonationFact({
  label,
  value,
  capitalize = false,
  className = "",
}: {
  label: string;
  value: string;
  capitalize?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="mb-1 block text-xs uppercase text-gray-400">{label}</p>
      <span className={`font-medium ${capitalize ? "capitalize" : ""}`}>{value}</span>
    </div>
  );
}

function DonationCreateModal({ controller }: { controller: DonationsController }) {
  if (!controller.showCreate) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={controller.handleCreate}
        role="dialog"
        aria-modal="true"
        aria-label={controller.t("alumni.donations.record_donation", "Record donation")}
        className="w-full max-w-lg rounded-2xl bg-white shadow-xl"
      >
        <DonationCreateHeader controller={controller} />
        <DonationCreateFields controller={controller} />
        <DonationCreateActions controller={controller} />
      </form>
    </div>
  );
}

function DonationCreateHeader({ controller }: { controller: DonationsController }) {
  return (
    <div className="flex items-center justify-between border-b p-5">
      <h3 className="text-lg font-bold">
        {controller.t("alumni.donations.record_donation", "Record donation")}
      </h3>
      <button
        type="button"
        onClick={controller.closeCreate}
        className="rounded-lg p-1 hover:bg-gray-100"
        aria-label={controller.t("common.close", "Close")}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function DonationCreateFields({ controller }: { controller: DonationsController }) {
  return (
    <div className="space-y-4 p-5">
      {!controller.selectedAlumniId ? <SelectBeforeRecordingNotice t={controller.t} /> : null}
      <DonationAmountField controller={controller} />
      <TextInputField
        id="donation-purpose"
        label={controller.t("alumni.donations.purpose", "Purpose")}
        value={controller.form.purpose ?? ""}
        onChange={(value) => controller.updateFormField("purpose", value)}
      />
      <DonationDateMethodFields controller={controller} />
      <TextInputField
        id="donation-receipt-number"
        label={controller.t("alumni.donations.receipt_number", "Receipt number")}
        value={controller.form.receipt_number ?? ""}
        onChange={(value) => controller.updateFormField("receipt_number", value)}
      />
    </div>
  );
}

function SelectBeforeRecordingNotice({ t }: { t: TFunction }) {
  return (
    <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
      {t(
        "alumni.donations.select_before_recording",
        "Please select an alumni from the dropdown first.",
      )}
    </div>
  );
}

function DonationAmountField({ controller }: { controller: DonationsController }) {
  return (
    <div>
      <label htmlFor="donation-amount" className="mb-1 block text-xs font-medium text-gray-600">
        {controller.t("alumni.donations.amount_required", "Amount ($) *")}
      </label>
      <input
        id="donation-amount"
        type="number"
        required
        min={1}
        step="0.01"
        value={controller.form.amount || ""}
        onChange={(event) => {
          controller.updateFormField("amount", Number.parseFloat(event.target.value) || 0);
        }}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function TextInputField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function DonationDateMethodFields({ controller }: { controller: DonationsController }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <DonationDateField controller={controller} />
      <DonationPaymentMethodField controller={controller} />
    </div>
  );
}

function DonationDateField({ controller }: { controller: DonationsController }) {
  return (
    <div>
      <label htmlFor="donation-date" className="mb-1 block text-xs font-medium text-gray-600">
        {controller.t("common.date", "Date")}
      </label>
      <input
        id="donation-date"
        type="date"
        value={controller.form.date}
        onChange={(event) => controller.updateFormField("date", event.target.value)}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function DonationPaymentMethodField({ controller }: { controller: DonationsController }) {
  return (
    <div>
      <label
        htmlFor="donation-payment-method"
        className="mb-1 block text-xs font-medium text-gray-600"
      >
        {controller.t("alumni.donations.payment_method", "Payment method")}
      </label>
      <select
        id="donation-payment-method"
        value={controller.form.payment_method ?? "bank_transfer"}
        onChange={(event) => {
          const next = event.target.value;
          if (isPaymentMethod(next)) {
            controller.updateFormField("payment_method", next);
          }
        }}
        className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
      >
        {adminAlumniPaymentMethods.map((method) => (
          <option key={method} value={method}>
            {controller.paymentMethodLabel(method)}
          </option>
        ))}
      </select>
    </div>
  );
}

function DonationCreateActions({ controller }: { controller: DonationsController }) {
  return (
    <div className="flex justify-end gap-3 border-t p-5">
      <button
        type="button"
        onClick={controller.closeCreate}
        className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
      >
        {controller.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={controller.createDonation.isPending || !controller.selectedAlumniId}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {controller.createDonation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {controller.t("alumni.donations.record", "Record")}
      </button>
    </div>
  );
}

function formatDonationDate(value: string, fallback: string) {
  return value ? new Date(value).toLocaleDateString() : fallback;
}
