import {
  AlertCircle,
  CheckCircle,
  Clock,
  DollarSign,
  Download,
  Eye,
  Filter,
  Inbox,
  Loader2,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useDeleteInvoice,
  useInvoices,
  useUpdateInvoice,
  type Invoice,
} from "../../../../hooks/admin-school/useInvoices";
import { exportToCSV } from "../../../../lib/export-csv";
import CreateInvoiceModal from "./CreateInvoiceModal";

export default function Invoices() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("Sent");
  const { data: invoices, isLoading, isError } = useInvoices();
  const updateInvoice = useUpdateInvoice();
  const deleteInvoice = useDeleteInvoice();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [createModalType, setCreateModalType] = useState<"received" | "sent">(
    "received",
  );
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [detailInvoice, setDetailInvoice] = useState<Invoice | null>(null);

  const [searchQuery, setSearchQuery] = useState("");

  // Computed stats for bento grid
  const stats = useMemo(() => {
    const all = invoices ?? [];
    const totalAmount = all.reduce((s, inv) => s + (inv.amount || 0), 0);
    const paidAmount = all
      .filter((inv) => inv.status === "paid")
      .reduce((s, inv) => s + (inv.amount || 0), 0);
    const pendingAmount = all
      .filter((inv) => inv.status === "pending")
      .reduce((s, inv) => s + (inv.amount || 0), 0);
    const overdueCount = all.filter((inv) => inv.status === "overdue").length;
    return {
      total: all.length,
      totalAmount,
      paidAmount,
      pendingAmount,
      overdueCount,
      paidCount: all.filter((inv) => inv.status === "paid").length,
    };
  }, [invoices]);

  // Filter invoices by type
  const sentInvoices = (invoices ?? []).filter((inv) => inv.type === "sent");
  const receivedInvoices = (invoices ?? []).filter(
    (inv) => inv.type === "received",
  );
  const overdueInvoices = (invoices ?? []).filter(
    (inv) => inv.status === "overdue",
  );

  // Apply search filter
  const filterBySearch = (list: Invoice[]) => {
    let filtered = list;
    if (filterStatus !== "all") {
      filtered = filtered.filter((inv) => inv.status === filterStatus);
    }
    if (!searchQuery.trim()) return filtered;
    const q = searchQuery.toLowerCase();
    return filtered.filter(
      (inv) =>
        inv.invoice_number?.toLowerCase().includes(q) ||
        inv.student_name?.toLowerCase().includes(q) ||
        inv.vendor_name?.toLowerCase().includes(q) ||
        inv.amount?.toString().includes(q),
    );
  };

  const openCreateModal = (type: "received" | "sent") => {
    setCreateModalType(type);
    setIsCreateModalOpen(true);
  };

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex-1 flex items-center justify-center min-h-0">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        </div>
      );
    }

    switch (activeTab) {
      case "Sent":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">Sent Invoices</h2>
              <button
                onClick={() => openCreateModal("sent")}
                className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Create Invoice
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 mb-6 shrink-0">
              <div className="relative flex-1">
                <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by invoice number, client, or amount..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                />
              </div>
              <button
                onClick={() =>
                  setFilterStatus(filterStatus === "all" ? "paid" : "all")
                }
                className={`flex items-center justify-center gap-2 px-4 py-2.5 border rounded-xl text-sm font-medium transition-colors ${filterStatus !== "all" ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"}`}
              >
                <Filter className="w-4 h-4" />
                {filterStatus !== "all" ? `Status: ${filterStatus}` : "Filters"}
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                  <tr>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Invoice
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Client / Student
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Amount
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Date Sent
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Status
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filterBySearch(sentInvoices).length > 0 ? (
                    filterBySearch(sentInvoices).map((inv, i) => (
                      <tr
                        key={inv.id || i}
                        className="hover:bg-gray-50/50 transition-colors group"
                      >
                        <td className="py-4 px-6 font-medium text-indigo-600 cursor-pointer hover:underline">
                          {inv.invoice_number || `INV-${inv.id.slice(0, 8)}`}
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-900">
                          {inv.student_name || inv.student_id || "-"}
                        </td>
                        <td className="py-4 px-6 text-sm font-semibold text-gray-900">
                          $
                          {inv.amount?.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-500">
                          {inv.created_at
                            ? new Date(inv.created_at).toLocaleDateString()
                            : "-"}
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border capitalize ${
                              inv.status === "paid"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                                : inv.status === "pending"
                                  ? "bg-amber-50 text-amber-700 border-amber-100"
                                  : "bg-gray-50 text-gray-700 border-gray-200"
                            }`}
                          >
                            {inv.status === "paid" && (
                              <CheckCircle className="w-3 h-3" />
                            )}
                            {inv.status === "pending" && (
                              <Clock className="w-3 h-3" />
                            )}
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-end">
                          <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() =>
                                exportToCSV(
                                  [inv],
                                  `invoice-${inv.invoice_number || inv.id.slice(0, 8)}.csv`,
                                  [
                                    {
                                      key: "invoice_number",
                                      label: "Invoice Number",
                                    },
                                    { key: "student_name", label: "Client" },
                                    { key: "amount", label: "Amount" },
                                    { key: "status", label: "Status" },
                                    { key: "created_at", label: "Date" },
                                  ],
                                )
                              }
                              className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                              title="Download PDF"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDetailInvoice(inv)}
                              className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(inv.id)}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-gray-500"
                      >
                        No sent invoices found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      case "Overdue":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                Overdue Invoices
              </h2>
              <button
                onClick={() => {
                  const count = overdueInvoices.length;
                  if (!count) {
                    toast.error("No overdue invoices");
                    return;
                  }
                  overdueInvoices.forEach((inv) =>
                    updateInvoice.mutate({ id: inv.id, status: "overdue" }),
                  );
                  toast.success(
                    `Flagged ${count} overdue invoice(s) for follow-up`,
                  );
                }}
                className="bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                Send Reminders
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                  <tr>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Invoice
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Client / Student
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Amount
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Due Date
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Days Overdue
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {overdueInvoices.length > 0 ? (
                    overdueInvoices.map((inv, i) => {
                      const dueDate = inv.due_date
                        ? new Date(inv.due_date)
                        : new Date();
                      const today = new Date();
                      const diffTime = Math.abs(
                        today.getTime() - dueDate.getTime(),
                      );
                      const diffDays = Math.ceil(
                        diffTime / (1000 * 60 * 60 * 24),
                      );

                      return (
                        <tr
                          key={inv.id || i}
                          className="hover:bg-gray-50/50 transition-colors group"
                        >
                          <td className="py-4 px-6 font-medium text-indigo-600 cursor-pointer hover:underline">
                            {inv.invoice_number || `INV-${inv.id.slice(0, 8)}`}
                          </td>
                          <td className="py-4 px-6 text-sm text-gray-900">
                            {inv.type === "received"
                              ? inv.vendor_name || "-"
                              : inv.student_name || inv.student_id || "-"}
                          </td>
                          <td className="py-4 px-6 text-sm font-semibold text-gray-900">
                            $
                            {inv.amount?.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="py-4 px-6 text-sm text-gray-500">
                            {inv.due_date
                              ? new Date(inv.due_date).toLocaleDateString()
                              : "-"}
                          </td>
                          <td className="py-4 px-6">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-100">
                              {diffDays} Days
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-gray-500"
                      >
                        No overdue invoices found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      case "Received":
      default:
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                Received Invoices
              </h2>
              <button
                onClick={() => openCreateModal("received")}
                className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Log Invoice
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 mb-6 shrink-0">
              <div className="relative flex-1">
                <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by vendor, invoice number, or amount..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                />
              </div>
              <button
                onClick={() =>
                  setFilterStatus(filterStatus === "all" ? "pending" : "all")
                }
                className={`flex items-center justify-center gap-2 px-4 py-2.5 border rounded-xl text-sm font-medium transition-colors ${filterStatus !== "all" ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"}`}
              >
                <Filter className="w-4 h-4" />
                {filterStatus !== "all" ? `Status: ${filterStatus}` : "Filters"}
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                  <tr>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Vendor
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Invoice #
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Amount
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Due Date
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Status
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filterBySearch(receivedInvoices).length > 0 ? (
                    filterBySearch(receivedInvoices).map((inv, i) => (
                      <tr
                        key={inv.id || i}
                        className="hover:bg-gray-50/50 transition-colors group"
                      >
                        <td className="py-4 px-6 font-medium text-gray-900">
                          {inv.vendor_name || "-"}
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-500">
                          {inv.invoice_number || `INV-${inv.id.slice(0, 8)}`}
                        </td>
                        <td className="py-4 px-6 text-sm font-semibold text-gray-900">
                          $
                          {inv.amount?.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-500">
                          {inv.due_date
                            ? new Date(inv.due_date).toLocaleDateString()
                            : "-"}
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border capitalize ${
                              inv.status === "paid"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                                : inv.status === "pending"
                                  ? "bg-amber-50 text-amber-700 border-amber-100"
                                  : inv.status === "overdue"
                                    ? "bg-rose-50 text-rose-700 border-rose-100"
                                    : "bg-gray-50 text-gray-700 border-gray-200"
                            }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-end">
                          <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() =>
                                exportToCSV(
                                  [inv],
                                  `invoice-${inv.invoice_number || inv.id.slice(0, 8)}.csv`,
                                  [
                                    {
                                      key: "invoice_number",
                                      label: "Invoice Number",
                                    },
                                    { key: "vendor_name", label: "Vendor" },
                                    { key: "amount", label: "Amount" },
                                    { key: "status", label: "Status" },
                                    { key: "due_date", label: "Due Date" },
                                  ],
                                )
                              }
                              className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                              title="Download Document"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDetailInvoice(inv)}
                              className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                              title="View Details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(inv.id)}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-gray-500"
                      >
                        No received invoices found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
    }
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-indigo-500 to-indigo-700 p-5 text-white shadow-lg shadow-indigo-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Total Revenue
              </p>
              <p className="text-2xl font-semibold mt-1">
                $
                {stats.totalAmount.toLocaleString(undefined, {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}
              </p>
              <span className="text-xs text-white/60">
                {stats.total} invoices
              </span>
            </div>
            <DollarSign className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-emerald-500 to-emerald-700 p-5 text-white shadow-lg shadow-emerald-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Collected
              </p>
              <p className="text-2xl font-semibold mt-1">
                $
                {stats.paidAmount.toLocaleString(undefined, {
                  maximumFractionDigits: 0,
                })}
              </p>
              <span className="text-xs text-white/60">
                {stats.paidCount} paid
              </span>
            </div>
            <CheckCircle className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-amber-500 to-orange-600 p-5 text-white shadow-lg shadow-amber-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Pending
              </p>
              <p className="text-2xl font-semibold mt-1">
                $
                {stats.pendingAmount.toLocaleString(undefined, {
                  maximumFractionDigits: 0,
                })}
              </p>
              <span className="text-xs text-white/60">awaiting</span>
            </div>
            <Clock className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-rose-500 to-red-700 p-5 text-white shadow-lg shadow-rose-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Overdue
              </p>
              <p className="text-2xl font-semibold mt-1">
                {stats.overdueCount}
              </p>
              <span className="text-xs text-white/60">attention needed</span>
            </div>
            <AlertCircle className="w-8 h-8 text-white/40" />
          </div>
        </div>
      </div>

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { key: "Received", icon: Inbox, label: "Received" },
          { key: "Sent", icon: Send, label: "Sent" },
          { key: "Overdue", icon: AlertCircle, label: "Overdue" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center justify-between mb-4 shrink-0">
          <h1 className="text-xl md:text-2xl font-black text-gray-900">
            {t("subnav.invoices")}
          </h1>
        </div>
        {renderContent()}
      </div>

      <CreateInvoiceModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        type={createModalType}
      />

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Invoice"
        message="Are you sure you want to delete this invoice? This action cannot be undone."
        onConfirm={() => {
          if (deleteTarget)
            deleteInvoice.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success("Invoice deleted");
              },
              onError: () => toast.error("Failed to delete"),
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Invoice Detail Panel */}
      {detailInvoice && (
        <>
          <div
            className="fixed inset-0 bg-black/20 z-40"
            onClick={() => setDetailInvoice(null)}
          />
          <div className="fixed inset-y-0 inset-e-0 w-full max-w-md bg-white shadow-2xl z-50 flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                Invoice Details
              </h2>
              <button
                onClick={() => setDetailInvoice(null)}
                className="p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100">
                <p className="text-xs text-indigo-600 font-semibold uppercase tracking-wider mb-1">
                  Invoice Number
                </p>
                <p className="text-xl font-bold text-gray-900">
                  {detailInvoice.invoice_number ||
                    `INV-${detailInvoice.id.slice(0, 8)}`}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                    Amount
                  </p>
                  <p className="text-lg font-bold text-gray-900">
                    $
                    {detailInvoice.amount?.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                    })}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                    Status
                  </p>
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border capitalize ${
                      detailInvoice.status === "paid"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                        : detailInvoice.status === "pending"
                          ? "bg-amber-50 text-amber-700 border-amber-100"
                          : detailInvoice.status === "overdue"
                            ? "bg-rose-50 text-rose-700 border-rose-100"
                            : "bg-gray-50 text-gray-700 border-gray-200"
                    }`}
                  >
                    {detailInvoice.status}
                  </span>
                </div>
              </div>
              {detailInvoice.student_name && (
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                    Client / Student
                  </p>
                  <p className="text-sm font-medium text-gray-900">
                    {detailInvoice.student_name}
                  </p>
                </div>
              )}
              {detailInvoice.vendor_name && (
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                    Vendor
                  </p>
                  <p className="text-sm font-medium text-gray-900">
                    {detailInvoice.vendor_name}
                  </p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                    Created
                  </p>
                  <p className="text-sm text-gray-700">
                    {detailInvoice.created_at
                      ? new Date(detailInvoice.created_at).toLocaleDateString()
                      : "—"}
                  </p>
                </div>
                {detailInvoice.due_date && (
                  <div>
                    <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                      Due Date
                    </p>
                    <p className="text-sm text-gray-700">
                      {new Date(detailInvoice.due_date).toLocaleDateString()}
                    </p>
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-1">
                  Type
                </p>
                <p className="text-sm text-gray-700 capitalize">
                  {detailInvoice.type}
                </p>
              </div>
            </div>
            <div className="p-6 border-t border-gray-100 flex gap-3">
              <button
                onClick={() => {
                  exportToCSV(
                    [detailInvoice],
                    `invoice-${detailInvoice.invoice_number || detailInvoice.id.slice(0, 8)}.csv`,
                    [
                      { key: "invoice_number", label: "Invoice Number" },
                      { key: "amount", label: "Amount" },
                      { key: "status", label: "Status" },
                      { key: "created_at", label: "Date" },
                    ],
                  );
                }}
                className="flex-1 bg-gray-50 hover:bg-gray-100 text-gray-700 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" /> Export
              </button>
              {detailInvoice.status === "pending" && (
                <button
                  onClick={() => {
                    updateInvoice.mutate({
                      id: detailInvoice.id,
                      status: "paid",
                    });
                    setDetailInvoice(null);
                    toast.success("Marked as paid");
                  }}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <CheckCircle className="w-4 h-4" /> Mark Paid
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </motion.div>
  );
}
