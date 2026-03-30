import {
  AlertCircle,
  Bell,
  CheckCircle,
  Clock,
  Eye,
  Loader2,
  Mail,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

import toast from "react-hot-toast";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  useBulkNotifications,
  useCreateBulkNotification,
  useDeleteBulkNotification,
  useSendBulkNotification,
  useUpdateBulkNotification,
  type BulkNotification,
  type CreateBulkNotificationPayload,
} from "../../../hooks/admin-school/useBulkNotifications";

const TABS = [
  { key: "all", label: "All", icon: Bell },
  { key: "draft", label: "Drafts", icon: Clock },
  { key: "sent", label: "Sent", icon: CheckCircle },
  { key: "scheduled", label: "Scheduled", icon: Clock },
  { key: "failed", label: "Failed", icon: AlertCircle },
];

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600 border-gray-200",
  scheduled: "bg-amber-50 text-amber-700 border-amber-200",
  sent: "bg-emerald-50 text-emerald-700 border-emerald-200",
  failed: "bg-red-50 text-red-600 border-red-200",
};
const CHANNEL_ICON: Record<string, typeof Mail> = {
  email: Mail,
  sms: MessageSquare,
  push: Bell,
  all: Megaphone,
};

const emptyForm: CreateBulkNotificationPayload = {
  title: "",
  message: "",
  channel: "email",
  target_audience: "all",
  scheduled_at: "",
};

export default function Notifications() {
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const {
    data: notifications,
    isLoading,
    isError,
  } = useBulkNotifications(
    activeTab === "all" ? undefined : { status: activeTab },
  );
  const create = useCreateBulkNotification();
  const update = useUpdateBulkNotification();
  const remove = useDeleteBulkNotification();
  const send = useSendBulkNotification();

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<CreateBulkNotificationPayload>(emptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<BulkNotification | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = (notifications ?? []).filter(
    (n: BulkNotification) =>
      !search ||
      n.title?.toLowerCase().includes(search.toLowerCase()) ||
      n.message?.toLowerCase().includes(search.toLowerCase()),
  );

  const openEdit = (n: BulkNotification) => {
    setEditId(n.id);
    setForm({
      title: n.title,
      message: n.message,
      channel: n.channel,
      target_audience: n.target_audience,
      scheduled_at: n.scheduled_at ?? "",
    });
    setShowCreate(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editId) {
        await update.mutateAsync({ id: editId, ...form });
        toast.success("Notification updated");
      } else {
        await create.mutateAsync(form);
        toast.success("Notification created");
      }
      setShowCreate(false);
      setForm(emptyForm);
      setEditId(null);
    } catch {
      toast.error("Failed");
    }
  };

  const handleSend = async (id: string) => {
    try {
      await send.mutateAsync(id);
      toast.success("Notification sent");
    } catch {
      toast.error("Failed to send");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await remove.mutateAsync(deleteTarget);
      toast.success("Deleted");
      setDeleteTarget(null);
    } catch {
      toast.error("Failed");
    }
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  const sentCount = (notifications ?? []).filter(
    (n: BulkNotification) => n.status === "sent",
  ).length;
  const draftCount = (notifications ?? []).filter(
    (n: BulkNotification) => n.status === "draft",
  ).length;
  const totalRecipients = (notifications ?? []).reduce(
    (s: number, n: BulkNotification) => s + (n.recipient_count || 0),
    0,
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 shrink-0">
        {[
          {
            label: "Total Sent",
            value: sentCount,
            icon: Send,
            from: "from-emerald-500",
            to: "to-emerald-700",
            shadow: "shadow-emerald-500/20",
          },
          {
            label: "Drafts",
            value: draftCount,
            icon: Clock,
            from: "from-amber-500",
            to: "to-amber-700",
            shadow: "shadow-amber-500/20",
          },
          {
            label: "Total Recipients",
            value: totalRecipients.toLocaleString(),
            icon: Bell,
            from: "from-indigo-500",
            to: "to-indigo-700",
            shadow: "shadow-indigo-500/20",
          },
        ].map((s, i) => (
          <div
            key={i}
            className={`bg-linear-to-br ${s.from} ${s.to} rounded-2xl p-5 text-white shadow-lg ${s.shadow} relative overflow-hidden`}
          >
            <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
            <p className="text-sm font-medium text-white/80">{s.label}</p>
            <p className="text-2xl font-bold mt-1">{s.value}</p>
            <s.icon className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 shrink-0">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${activeTab === tab.key ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25" : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"}`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 shrink-0">
          <h2 className="text-xl font-bold text-gray-900">
            Bulk Notifications
          </h2>
          <button
            onClick={() => {
              setEditId(null);
              setForm(emptyForm);
              setShowCreate(true);
            }}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" /> Compose
          </button>
        </div>

        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search notifications..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* List */}
        <div className="flex-1 min-h-0 overflow-auto space-y-3">
          {filtered.length > 0 ? (
            filtered.map((n: BulkNotification) => {
              const ChIcon = CHANNEL_ICON[n.channel] || Bell;
              return (
                <div
                  key={n.id}
                  className="border border-gray-100 rounded-xl p-4 hover:bg-gray-50/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <ChIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-medium text-gray-900 text-sm truncate">
                            {n.title}
                          </h3>
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_BADGE[n.status] || "bg-gray-100 text-gray-600 border-gray-200"}`}
                          >
                            {n.status}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                          {n.message}
                        </p>
                        <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                          <span>Channel: {n.channel}</span>
                          <span>Audience: {n.target_audience}</span>
                          {n.recipient_count > 0 && (
                            <span>Recipients: {n.recipient_count}</span>
                          )}
                          {n.sent_at && (
                            <span>
                              Sent: {new Date(n.sent_at).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => setDetailItem(n)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                      >
                        <Eye className="w-4 h-4 text-gray-500" />
                      </button>
                      {n.status === "draft" && (
                        <button
                          onClick={() => handleSend(n.id)}
                          disabled={send.isPending}
                          className="p-1.5 hover:bg-emerald-50 rounded-lg"
                        >
                          <Send className="w-4 h-4 text-emerald-500" />
                        </button>
                      )}
                      {n.status === "draft" && (
                        <button
                          onClick={() => openEdit(n)}
                          className="p-1.5 hover:bg-gray-100 rounded-lg text-xs text-indigo-600 font-medium"
                        >
                          Edit
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteTarget(n.id)}
                        className="p-1.5 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                  {n.status === "sent" && n.recipient_count > 0 && (
                    <div className="mt-3 flex items-center gap-2">
                      <div className="flex-1 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{
                            width: `${Math.round(((n.delivered_count || 0) / n.recipient_count) * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="text-xs text-gray-400 shrink-0">
                        {n.delivered_count}/{n.recipient_count} delivered
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="py-12 text-center text-gray-400">
              No notifications found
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
                <h2 className="text-lg font-bold">Notification Details</h2>
                <button
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailItem.title}</div>
              <span
                className={`inline-flex mt-2 px-2.5 py-1 rounded-full text-xs font-medium bg-white/20`}
              >
                {detailItem.status}
              </span>
            </div>
            <div className="p-6 space-y-5">
              <div>
                <span className="text-gray-400 text-xs uppercase block mb-1">
                  Message
                </span>
                <p className="text-sm text-gray-700 bg-gray-50 p-4 rounded-xl whitespace-pre-wrap">
                  {detailItem.message}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                {[
                  { label: "Channel", value: detailItem.channel },
                  {
                    label: "Target Audience",
                    value: detailItem.target_audience,
                  },
                  { label: "Recipients", value: detailItem.recipient_count },
                  { label: "Delivered", value: detailItem.delivered_count },
                  { label: "Failed", value: detailItem.failed_count },
                  {
                    label: "Scheduled At",
                    value: detailItem.scheduled_at
                      ? new Date(detailItem.scheduled_at).toLocaleString()
                      : null,
                  },
                  {
                    label: "Sent At",
                    value: detailItem.sent_at
                      ? new Date(detailItem.sent_at).toLocaleString()
                      : null,
                  },
                  { label: "Created By", value: detailItem.created_by },
                ]
                  .filter((f) => f.value != null && f.value !== 0)
                  .map(({ label, value }) => (
                    <div key={label}>
                      <span className="text-gray-400 text-xs uppercase block mb-1">
                        {label}
                      </span>
                      <span className="font-medium text-gray-900">{value}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
              <h3 className="font-bold text-lg">
                {editId ? "Edit Notification" : "Compose Notification"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setEditId(null);
                }}
                className="p-1 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Title *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Message *
                </label>
                <textarea
                  required
                  rows={4}
                  value={form.message}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, message: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Channel
                  </label>
                  <select
                    value={form.channel}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, channel: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="email">Email</option>
                    <option value="sms">SMS</option>
                    <option value="push">Push</option>
                    <option value="all">All Channels</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Audience
                  </label>
                  <select
                    value={form.target_audience}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        target_audience: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="all">Everyone</option>
                    <option value="students">Students</option>
                    <option value="teachers">Teachers</option>
                    <option value="parents">Parents</option>
                    <option value="staff">Staff</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Schedule (optional)
                </label>
                <input
                  type="datetime-local"
                  value={form.scheduled_at}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, scheduled_at: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t sticky bottom-0 bg-white rounded-b-2xl">
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setEditId(null);
                }}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={create.isPending || update.isPending}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 disabled:opacity-50 flex items-center gap-2"
              >
                {(create.isPending || update.isPending) && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}{" "}
                {editId ? "Update" : "Create"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Notification"
        message="This will permanently remove this notification."
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
