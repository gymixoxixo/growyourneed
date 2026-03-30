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
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../components/ErrorState";
import {
  useAlumni,
  useAlumniDonations,
  useCreateAlumniDonation,
  type Alumni,
  type AlumniDonation,
  type CreateDonationPayload,
} from "../../../hooks/admin-school/useAlumni";

const STATUS_COLORS: Record<string, string> = {
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
};

const emptyForm: CreateDonationPayload = {
  amount: 0,
  purpose: "",
  date: new Date().toISOString().split("T")[0],
  payment_method: "bank_transfer",
  receipt_number: "",
  status: "completed",
};

export default function Donations() {
  const { t } = useTranslation();
  const { data: alumni, isLoading: alumniLoading, isError } = useAlumni();
  const [selectedAlumniId, setSelectedAlumniId] = useState("");
  const { data: donations, isLoading: donationsLoading } =
    useAlumniDonations(selectedAlumniId);
  const createDonation = useCreateAlumniDonation();

  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<CreateDonationPayload>(emptyForm);
  const [detailItem, setDetailItem] = useState<AlumniDonation | null>(null);

  const allDonations = donations ?? [];
  const filtered = allDonations.filter(
    (d: AlumniDonation) =>
      !search ||
      d.purpose?.toLowerCase().includes(search.toLowerCase()) ||
      d.alumni_name?.toLowerCase().includes(search.toLowerCase()),
  );

  const totalAmount = allDonations.reduce(
    (sum: number, d: AlumniDonation) => sum + (d.amount || 0),
    0,
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAlumniId) {
      toast.error("Select an alumni first");
      return;
    }
    try {
      await createDonation.mutateAsync({
        alumniId: selectedAlumniId,
        ...form,
      });
      toast.success("Donation recorded");
      setShowCreate(false);
      setForm(emptyForm);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to record donation",
      );
    }
  };

  if (alumniLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 bg-white rounded-2xl md:rounded-4xl p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden mx-1 sm:mx-2 md:mx-4"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            {t("alumni.donations", "Donations")}
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {allDonations.length} records
            {selectedAlumniId ? "" : " — select an alumni to view"}
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> Record Donation
        </button>
      </div>

      {/* Alumni selector + stats */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4 shrink-0">
        <select
          value={selectedAlumniId}
          onChange={(e) => setSelectedAlumniId(e.target.value)}
          className="flex-1 px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Select an Alumni...</option>
          {(alumni ?? []).map((a: Alumni) => (
            <option key={a.id} value={a.id}>
              {a.name} (Class of {a.graduation_year})
            </option>
          ))}
        </select>
        {selectedAlumniId && (
          <div className="flex gap-3">
            <div className="bg-emerald-50 text-emerald-700 px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2">
              <DollarSign className="w-4 h-4" /> ${totalAmount.toLocaleString()}
            </div>
            <div className="bg-indigo-50 text-indigo-700 px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2">
              <Receipt className="w-4 h-4" /> {allDonations.length} donations
            </div>
          </div>
        )}
      </div>

      {selectedAlumniId && (
        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search donations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      )}

      {/* Table */}
      <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
        {!selectedAlumniId ? (
          <div className="flex flex-col items-center justify-center h-full py-16 text-gray-400">
            <Users className="w-16 h-16 opacity-20 mb-4" />
            <p>Select an alumni above to view their donation history</p>
          </div>
        ) : donationsLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
          </div>
        ) : (
          <table className="w-full text-start border-collapse">
            <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Amount
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Purpose
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden md:table-cell">
                  Method
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Status
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  Date
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  View
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length > 0 ? (
                filtered.map((d: AlumniDonation) => (
                  <tr
                    key={d.id}
                    className="hover:bg-gray-50/50 transition-colors"
                  >
                    <td className="py-3 px-4 font-bold text-gray-900 text-sm">
                      ${(d.amount || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {d.purpose || "—"}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500 hidden md:table-cell capitalize">
                      {d.payment_method?.replace(/_/g, " ") || "—"}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[d.status] || "bg-gray-100 text-gray-600 border-gray-200"}`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-400 hidden lg:table-cell">
                      {d.date ? new Date(d.date).toLocaleDateString() : "—"}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => setDetailItem(d)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                      >
                        <Eye className="w-4 h-4 text-gray-500" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    No donations found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Detail slide-over */}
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
                <h2 className="text-lg font-bold">Donation Details</h2>
                <button
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-3xl font-bold">
                ${(detailItem.amount || 0).toLocaleString()}
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    Purpose
                  </span>
                  <span className="font-medium">
                    {detailItem.purpose || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    Status
                  </span>
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[detailItem.status]}`}
                  >
                    {detailItem.status}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    Payment Method
                  </span>
                  <span className="font-medium capitalize">
                    {detailItem.payment_method?.replace(/_/g, " ") || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    Date
                  </span>
                  <span className="font-medium">
                    {detailItem.date
                      ? new Date(detailItem.date).toLocaleDateString()
                      : "—"}
                  </span>
                </div>
                {detailItem.receipt_number && (
                  <div className="col-span-2">
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      Receipt #
                    </span>
                    <span className="font-medium">
                      {detailItem.receipt_number}
                    </span>
                  </div>
                )}
                {detailItem.alumni_name && (
                  <div className="col-span-2">
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      Donor
                    </span>
                    <span className="font-medium">
                      {detailItem.alumni_name}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">Record Donation</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {!selectedAlumniId && (
                <div className="bg-amber-50 text-amber-700 p-3 rounded-xl text-sm">
                  Please select an alumni from the dropdown first.
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Amount ($) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.01"
                  value={form.amount || ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      amount: parseFloat(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Purpose
                </label>
                <input
                  value={form.purpose}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, purpose: e.target.value }))
                  }
                  placeholder="e.g. Scholarship Fund, Building"
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, date: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={form.payment_method}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, payment_method: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="credit_card">Credit Card</option>
                    <option value="cash">Cash</option>
                    <option value="check">Check</option>
                    <option value="online">Online</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Receipt Number
                </label>
                <input
                  value={form.receipt_number}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, receipt_number: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createDonation.isPending || !selectedAlumniId}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {createDonation.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}{" "}
                Record
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
}
