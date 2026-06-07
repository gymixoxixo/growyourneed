import {
  DollarSign,
  Eye,
  Loader2,
  Plus,
  Receipt,
  Search,
  Users,
  X,
} from "lucide-react";
import { isAxiosError } from "axios";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminAlumniPaymentMethods,
  type AdminAlumniDonationStatus,
  type AdminAlumniPaymentMethod,
} from "../../../../shared/admin-alumni";
import ErrorState from "../../../components/ErrorState";
import {
  useAlumni,
  useAlumniDonations,
  useCreateAlumniDonation,
  type AlumniDonation,
  type CreateDonationPayload,
} from "../../../hooks/admin-school/useAlumni";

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
  const { t } = useTranslation();
  const {
    data: alumni,
    isLoading: alumniLoading,
    isError,
    refetch: refetchAlumni,
  } = useAlumni();
  const [selectedAlumniId, setSelectedAlumniId] = useState("");
  const {
    data: donations,
    isLoading: donationsLoading,
    isError: donationsError,
    refetch: refetchDonations,
  } = useAlumniDonations(selectedAlumniId);
  const createDonation = useCreateAlumniDonation();

  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<CreateDonationPayload>(createEmptyForm);
  const [detailItem, setDetailItem] = useState<AlumniDonation | null>(null);

  const allDonations = donations ?? [];
  const selectedAlumni = (alumni ?? []).find(
    (item) => item.id === selectedAlumniId,
  );
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return allDonations;
    }
    return allDonations.filter(
      (donation) =>
        (donation.purpose ?? "").toLowerCase().includes(term) ||
        (donation.alumni_name ?? "").toLowerCase().includes(term),
    );
  }, [allDonations, search]);

  const totalAmount = allDonations.reduce(
    (sum, donation) => sum + donation.amount,
    0,
  );

  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }),
    [],
  );

  const notAvailable = t("common.not_available", "-");

  const statusLabel = (status: AdminAlumniDonationStatus) =>
    t(`alumni.donations.status.${status}`, status);

  const paymentMethodLabel = (method: AdminAlumniPaymentMethod | null) => {
    if (!method) {
      return notAvailable;
    }
    return t(
      `alumni.donations.payment_method.${method}`,
      method.replace(/_/g, " "),
    );
  };

  const closeCreate = () => {
    setShowCreate(false);
    setForm(createEmptyForm());
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAlumniId) {
      toast.error(
        t("alumni.donations.select_alumni_error", "Select an alumni first"),
      );
      return;
    }
    try {
      await createDonation.mutateAsync({
        alumniId: selectedAlumniId,
        ...form,
      });
      toast.success(
        t("alumni.donations.recorded", "Donation recorded"),
      );
      closeCreate();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? getErrorMessage(
              error,
              t("alumni.donations.record_failed", "Failed to record donation"),
            )
          : t("alumni.donations.record_failed", "Failed to record donation"),
      );
    }
  };

  if (alumniLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2
          className="w-8 h-8 text-indigo-500 animate-spin"
          aria-label={t("common.loading", "Loading")}
        />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={t(
          "alumni.donations.alumni_load_failed",
          "Failed to load alumni for donations.",
        )}
        onRetry={() => void refetchAlumni()}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 bg-white rounded-2xl md:rounded-4xl p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden mx-1 sm:mx-2 md:mx-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            {t("alumni.donations.title", "Donations")}
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {t("alumni.donations.records_count", "{{count}} records", {
              count: allDonations.length,
            })}
            {!selectedAlumniId &&
              ` ${t(
                "alumni.donations.select_to_view",
                "- select an alumni to view",
              )}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          {t("alumni.donations.record_donation", "Record donation")}
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-4 shrink-0">
        <select
          value={selectedAlumniId}
          onChange={(e) => {
            setSelectedAlumniId(e.target.value);
            setSearch("");
          }}
          className="flex-1 px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">
            {t("alumni.donations.select_alumni", "Select an alumni")}
          </option>
          {(alumni ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {t("alumni.donations.alumni_option", "{{name}} (Class of {{year}})", {
                name: item.name,
                year: item.graduation_year,
              })}
            </option>
          ))}
        </select>
        {selectedAlumniId && (
          <div className="flex gap-3">
            <div className="bg-emerald-50 text-emerald-700 px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2">
              <DollarSign className="w-4 h-4" />
              {currencyFormatter.format(totalAmount)}
            </div>
            <div className="bg-indigo-50 text-indigo-700 px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2">
              <Receipt className="w-4 h-4" />
              {t("alumni.donations.count_label", "{{count}} donations", {
                count: allDonations.length,
              })}
            </div>
          </div>
        )}
      </div>

      {selectedAlumniId && (
        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t(
              "alumni.donations.search_placeholder",
              "Search donations",
            )}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
        {!selectedAlumniId ? (
          <div className="flex flex-col items-center justify-center h-full py-16 text-gray-400">
            <Users className="w-16 h-16 opacity-20 mb-4" />
            <p>
              {t(
                "alumni.donations.empty_select",
                "Select an alumni above to view their donation history",
              )}
            </p>
          </div>
        ) : donationsLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
          </div>
        ) : donationsError ? (
          <ErrorState
            message={t(
              "alumni.donations.load_failed",
              "Failed to load donations.",
            )}
            onRetry={() => void refetchDonations()}
          />
        ) : (
          <table className="w-full text-start border-collapse">
            <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("alumni.donations.amount", "Amount")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("alumni.donations.purpose", "Purpose")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden md:table-cell">
                  {t("alumni.donations.method", "Method")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("common.status", "Status")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  {t("common.date", "Date")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("common.view", "View")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length > 0 ? (
                filtered.map((donation) => (
                  <tr
                    key={donation.id}
                    className="hover:bg-gray-50/50 transition-colors"
                  >
                    <td className="py-3 px-4 font-bold text-gray-900 text-sm">
                      {currencyFormatter.format(donation.amount)}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {donation.purpose || notAvailable}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500 hidden md:table-cell capitalize">
                      {paymentMethodLabel(donation.payment_method)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[donation.status]}`}
                      >
                        {statusLabel(donation.status)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-400 hidden lg:table-cell">
                      {donation.date
                        ? new Date(donation.date).toLocaleDateString()
                        : notAvailable}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setDetailItem(donation)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                        aria-label={t("common.view", "View")}
                      >
                        <Eye className="w-4 h-4 text-gray-500" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    {t("alumni.donations.empty", "No donations found")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {detailItem && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b bg-linear-to-r from-emerald-600 to-teal-600 text-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">
                  {t("alumni.donations.details_title", "Donation details")}
                </h2>
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                  aria-label={t("common.close", "Close")}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-3xl font-bold">
                {currencyFormatter.format(detailItem.amount)}
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("alumni.donations.purpose", "Purpose")}
                  </span>
                  <span className="font-medium">
                    {detailItem.purpose || notAvailable}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("common.status", "Status")}
                  </span>
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[detailItem.status]}`}
                  >
                    {statusLabel(detailItem.status)}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("alumni.donations.payment_method", "Payment method")}
                  </span>
                  <span className="font-medium capitalize">
                    {paymentMethodLabel(detailItem.payment_method)}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("common.date", "Date")}
                  </span>
                  <span className="font-medium">
                    {detailItem.date
                      ? new Date(detailItem.date).toLocaleDateString()
                      : notAvailable}
                  </span>
                </div>
                {detailItem.receipt_number && (
                  <div className="col-span-2">
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("alumni.donations.receipt_number", "Receipt number")}
                    </span>
                    <span className="font-medium">
                      {detailItem.receipt_number}
                    </span>
                  </div>
                )}
                {(detailItem.alumni_name || selectedAlumni?.name) && (
                  <div className="col-span-2">
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("alumni.donations.donor", "Donor")}
                    </span>
                    <span className="font-medium">
                      {detailItem.alumni_name ?? selectedAlumni?.name}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {t("alumni.donations.record_donation", "Record donation")}
              </h3>
              <button
                type="button"
                onClick={closeCreate}
                className="p-1 hover:bg-gray-100 rounded-lg"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {!selectedAlumniId && (
                <div className="bg-amber-50 text-amber-700 p-3 rounded-xl text-sm">
                  {t(
                    "alumni.donations.select_before_recording",
                    "Please select an alumni from the dropdown first.",
                  )}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("alumni.donations.amount_required", "Amount ($) *")}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.01"
                  value={form.amount || ""}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      amount: Number.parseFloat(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("alumni.donations.purpose", "Purpose")}
                </label>
                <input
                  value={form.purpose ?? ""}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      purpose: e.target.value,
                    }))
                  }
                  placeholder={t(
                    "alumni.donations.purpose_placeholder",
                    "Scholarship fund, building project, or other purpose",
                  )}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.date", "Date")}
                  </label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) =>
                      setForm((current) => ({
                        ...current,
                        date: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("alumni.donations.payment_method", "Payment method")}
                  </label>
                  <select
                    value={form.payment_method ?? "bank_transfer"}
                    onChange={(e) => {
                      const next = e.target.value;
                      if (isPaymentMethod(next)) {
                        setForm((current) => ({
                          ...current,
                          payment_method: next,
                        }));
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {adminAlumniPaymentMethods.map((method) => (
                      <option key={method} value={method}>
                        {paymentMethodLabel(method)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("alumni.donations.receipt_number", "Receipt number")}
                </label>
                <input
                  value={form.receipt_number ?? ""}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      receipt_number: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={closeCreate}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={createDonation.isPending || !selectedAlumniId}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {createDonation.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {t("alumni.donations.record", "Record")}
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
}
