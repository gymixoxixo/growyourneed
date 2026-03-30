import {
  AlertCircle,
  Archive,
  CheckCircle,
  Clock,
  Eye,
  Inbox,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Search,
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
  useCreateInquiry,
  useDeleteInquiry,
  useInquiries,
  useUpdateInquiryStatus,
} from "../../../../hooks/admin-school/useInquiries";
import type { Inquiry } from "../../../../types";

const STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-50 text-blue-700 border-blue-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  "in-progress": "bg-purple-50 text-purple-700 border-purple-200",
  responded: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-gray-100 text-gray-500 border-gray-200",
  archived: "bg-gray-100 text-gray-400 border-gray-200",
};

const TABS = [
  { key: "all", label: "All", icon: Inbox },
  { key: "new", label: "New", icon: AlertCircle },
  { key: "pending", label: "Pending", icon: Clock },
  { key: "in-progress", label: "In Progress", icon: MessageSquare },
  { key: "responded", label: "Responded", icon: CheckCircle },
  { key: "closed", label: "Closed", icon: Archive },
];

interface FormData {
  name: string;
  email: string;
  phone: string;
  message: string;
  source: string;
  grade_interested: string;
}
const emptyForm: FormData = {
  name: "",
  email: "",
  phone: "",
  message: "",
  source: "website",
  grade_interested: "",
};

export default function Inquiries() {
  const { t } = useTranslation();
  const { data: inquiries, isLoading, isError } = useInquiries();
  const createInquiry = useCreateInquiry();
  const updateStatus = useUpdateInquiryStatus();
  const deleteInquiry = useDeleteInquiry();

  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [detailItem, setDetailItem] = useState<Inquiry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = (inquiries ?? []).filter((i) => {
    const matchTab = activeTab === "all" || i.status === activeTab;
    const matchSearch =
      !search ||
      i.name?.toLowerCase().includes(search.toLowerCase()) ||
      i.email?.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  const stats = useMemo(
    () => ({
      total: inquiries?.length ?? 0,
      new: inquiries?.filter((i) => i.status === "new").length ?? 0,
      pending: inquiries?.filter((i) => i.status === "pending").length ?? 0,
    }),
    [inquiries],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createInquiry.mutateAsync(form);
      toast.success("Inquiry created");
      setShowCreate(false);
      setForm(emptyForm);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create inquiry",
      );
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await updateStatus.mutateAsync({ id, status });
      toast.success(`Status → ${status}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update status",
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteInquiry.mutateAsync(deleteTarget);
      toast.success("Deleted");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete inquiry",
      );
    }
  };

  if (isLoading)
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
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-indigo-500 to-indigo-700 p-5 text-white shadow-lg shadow-indigo-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                All Inquiries
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.total}</p>
            </div>
            <Inbox className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-blue-500 to-blue-700 p-5 text-white shadow-lg shadow-blue-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                New
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.new}</p>
            </div>
            <AlertCircle className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-amber-500 to-orange-600 p-5 text-white shadow-lg shadow-amber-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Pending
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.pending}</p>
            </div>
            <Clock className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-purple-500 to-indigo-600 p-5 text-white shadow-lg shadow-purple-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Response Rate
              </p>
              <p className="text-2xl font-semibold mt-1">
                {stats.total > 0
                  ? Math.round(
                      ((stats.total - stats.new - stats.pending) /
                        stats.total) *
                        100,
                    )
                  : 0}
                %
              </p>
            </div>
            <CheckCircle className="w-8 h-8 text-white/40" />
          </div>
        </div>
      </div>

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {TABS.map((tab) => (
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {t("admissions.inquiries", "Inquiries")}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {stats.total} inquiries &middot; {stats.new} new &middot;{" "}
              {stats.pending} pending
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" /> New Inquiry
          </button>
        </div>

        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-auto space-y-3">
          {filtered.length > 0 ? (
            filtered.map((inq) => (
              <div
                key={inq.id}
                className="border border-gray-100 rounded-xl p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="font-semibold text-gray-900 text-sm">
                        {inq.name}
                      </h3>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_COLORS[inq.status] || "bg-gray-50 text-gray-600 border-gray-200"}`}
                      >
                        {inq.status}
                      </span>
                      {inq.grade_interested && (
                        <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
                          Grade {inq.grade_interested}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-xs text-gray-400 mb-2">
                      {inq.email && (
                        <span className="flex items-center gap-1">
                          <Mail className="w-3 h-3" /> {inq.email}
                        </span>
                      )}
                      {inq.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {inq.phone}
                        </span>
                      )}
                      {inq.source && (
                        <span className="capitalize">{inq.source}</span>
                      )}
                    </div>
                    {inq.message && (
                      <p className="text-sm text-gray-600 line-clamp-2">
                        {inq.message}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      onClick={() => setDetailItem(inq)}
                      className="p-1.5 hover:bg-gray-100 rounded-lg"
                    >
                      <Eye className="w-4 h-4 text-gray-500" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(inq.id)}
                      className="p-1.5 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400 text-sm">
              No inquiries found
            </div>
          )}
        </div>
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
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">Inquiry Details</h2>
                <button
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailItem.name}</div>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    Email
                  </label>
                  <span className="font-medium">{detailItem.email || "—"}</span>
                </div>
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    Phone
                  </label>
                  <span className="font-medium">{detailItem.phone || "—"}</span>
                </div>
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    Grade Interest
                  </label>
                  <span className="font-medium">
                    {detailItem.grade_interested || "—"}
                  </span>
                </div>
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    Source
                  </label>
                  <span className="font-medium capitalize">
                    {detailItem.source || "—"}
                  </span>
                </div>
              </div>
              {detailItem.message && (
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    Message
                  </label>
                  <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-700 whitespace-pre-wrap">
                    {detailItem.message}
                  </div>
                </div>
              )}
              <div>
                <label className="text-xs text-gray-400 uppercase block mb-2">
                  Change Status
                </label>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      "new",
                      "pending",
                      "in-progress",
                      "responded",
                      "closed",
                      "archived",
                    ] as const
                  )
                    .filter((s) => s !== detailItem.status)
                    .map((s) => (
                      <button
                        key={s}
                        onClick={() => {
                          handleStatusChange(detailItem.id, s);
                          setDetailItem({ ...detailItem, status: s });
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${STATUS_COLORS[s] || "bg-gray-100 text-gray-600 border-gray-200"} hover:opacity-80 cursor-pointer capitalize`}
                      >
                        {s}
                      </button>
                    ))}
                </div>
              </div>
              <div className="text-xs text-gray-400">
                Created:{" "}
                {detailItem.created_at
                  ? new Date(detailItem.created_at).toLocaleDateString()
                  : "—"}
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
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl">
              <h3 className="font-bold text-lg">New Inquiry</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, email: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Phone
                  </label>
                  <input
                    value={form.phone}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, phone: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Source
                  </label>
                  <select
                    value={form.source}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, source: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="website">Website</option>
                    <option value="referral">Referral</option>
                    <option value="social">Social Media</option>
                    <option value="walk-in">Walk-in</option>
                    <option value="phone">Phone</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Grade Interested
                  </label>
                  <input
                    value={form.grade_interested}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        grade_interested: e.target.value,
                      }))
                    }
                    placeholder="e.g. 5th, 10th"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Message
                </label>
                <textarea
                  rows={4}
                  value={form.message}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, message: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t sticky bottom-0 bg-white rounded-b-2xl">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createInquiry.isPending}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {createInquiry.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}{" "}
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Inquiry"
        message="This will permanently remove this inquiry."
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteInquiry.isPending}
      />
    </motion.div>
  );
}
