import {
  AlertTriangle,
  Bell,
  Clock,
  Eye,
  Loader2,
  Megaphone,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useAnnouncements,
  useDeleteAnnouncement,
  useUpdateAnnouncement,
} from "../../../../hooks/admin-school/useAdminOps";
import type { Announcement } from "../../../../types";
import CreateAnnouncementModal from "./CreateAnnouncementModal";

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-gray-50 text-gray-600 border-gray-200",
  normal: "bg-blue-50 text-blue-700 border-blue-200",
  high: "bg-amber-50 text-amber-700 border-amber-200",
  urgent: "bg-rose-50 text-rose-700 border-rose-200",
};
const STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-50 text-gray-600 border-gray-200",
  published: "bg-emerald-50 text-emerald-700 border-emerald-200",
  archived: "bg-gray-100 text-gray-500 border-gray-200",
  sent: "bg-blue-50 text-blue-700 border-blue-200",
};
const AUDIENCE_ICONS: Record<string, string> = {
  all: "🏫",
  teachers: "👩‍🏫",
  parents: "👪",
  students: "🎓",
  staff: "👔",
};

const FILTER_TABS = [
  { key: "all", label: "All" },
  { key: "published", label: "Published" },
  { key: "draft", label: "Drafts" },
  { key: "archived", label: "Archived" },
];

export default function Announcements() {
  const { t } = useTranslation();
  const { data: announcements, isLoading, isError } = useAnnouncements();
  const updateAnnouncement = useUpdateAnnouncement();
  const deleteAnnouncement = useDeleteAnnouncement();

  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [detailItem, setDetailItem] = useState<Announcement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = (announcements ?? []).filter((a) => {
    const matchTab = activeTab === "all" || a.status === activeTab;
    const matchSearch =
      !search ||
      a.title?.toLowerCase().includes(search.toLowerCase()) ||
      a.content?.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  const stats = useMemo(
    () => ({
      total: announcements?.length ?? 0,
      published:
        announcements?.filter((a) => a.status === "published").length ?? 0,
      draft: announcements?.filter((a) => a.status === "draft").length ?? 0,
      archived:
        announcements?.filter((a) => a.status === "archived").length ?? 0,
    }),
    [announcements],
  );
  const summaryItems = [
    {
      key: "total",
      label: "Total",
      value: stats.total,
      icon: Megaphone,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "published",
      label: "Published",
      value: stats.published,
      icon: Bell,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "drafts",
      label: "Drafts",
      value: stats.draft,
      icon: Clock,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "archived",
      label: "Archived",
      value: stats.archived,
      icon: AlertTriangle,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ] as const;

  const handlePublish = async (id: string) => {
    try {
      await updateAnnouncement.mutateAsync({ id, status: "published" });
      toast.success("Published");
    } catch {
      toast.error("Failed");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAnnouncement.mutateAsync(deleteTarget);
      toast.success("Deleted");
      setDeleteTarget(null);
    } catch {
      toast.error("Failed to delete");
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
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      {/* Main Content Card */}
      <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {t("admin_ops.announcements", "Announcements")}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {stats.total} total &middot; {stats.published} published
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" /> New Announcement
          </button>
        </div>

        {/* Filter pills + Search */}
        <div className="flex flex-col sm:flex-row gap-3 mb-4 shrink-0">
          <div className="flex gap-1.5 flex-wrap">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${activeTab === tab.key ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 sm:max-w-xs sm:ms-auto">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search announcements..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full ps-10 pe-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-auto">
          <div className="space-y-3 pb-4">
            {filtered.length > 0 ? (
              filtered.map((a, idx) => (
                <motion.div
                  key={a.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.03 }}
                  className="border border-gray-100/80 rounded-2xl p-5 hover:border-indigo-200 hover:shadow-md transition-all bg-white group"
                >
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h3 className="text-base font-bold text-gray-900 truncate">
                          {a.title}
                        </h3>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium border ${PRIORITY_COLORS[a.priority] || PRIORITY_COLORS.normal}`}
                        >
                          {a.priority || "normal"}
                        </span>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium border ${STATUS_COLORS[a.status] || STATUS_COLORS.draft}`}
                        >
                          {a.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 line-clamp-2">
                        {a.content}
                      </p>
                    </div>
                    <div className="flex gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => setDetailItem(a)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                      >
                        <Eye className="w-4 h-4 text-gray-500" />
                      </button>
                      {a.status === "draft" && (
                        <button
                          onClick={() => handlePublish(a.id)}
                          className="p-1.5 hover:bg-emerald-50 rounded-lg"
                          title="Publish"
                        >
                          <Bell className="w-4 h-4 text-emerald-500" />
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteTarget(a.id)}
                        className="p-1.5 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-gray-400">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />{" "}
                      {AUDIENCE_ICONS[a.target_audience] || ""}{" "}
                      {a.target_audience || "all"}
                    </span>
                    <span>
                      {a.created_at
                        ? new Date(a.created_at).toLocaleDateString()
                        : "—"}
                    </span>
                    {a.expires_at && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> Expires{" "}
                        {new Date(a.expires_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </motion.div>
              ))
            ) : (
              <div className="py-16 text-center border-2 border-dashed border-gray-100 rounded-2xl">
                <Megaphone className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                <p className="text-sm text-gray-400">No announcements found</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Detail Side Panel */}
      <AnimatePresence>
        {detailItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex justify-end"
            onClick={() => setDetailItem(null)}
          >
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 border-b bg-gradient-to-r from-indigo-600 to-purple-600 text-white">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-lg font-bold">Announcement</h2>
                  <button
                    onClick={() => setDetailItem(null)}
                    className="p-2 hover:bg-white/10 rounded-xl"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="text-xl font-bold">{detailItem.title}</div>
              </div>
              <div className="p-6 space-y-4">
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${PRIORITY_COLORS[detailItem.priority]}`}
                  >
                    {detailItem.priority}
                  </span>
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[detailItem.status]}`}
                  >
                    {detailItem.status}
                  </span>
                  <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium border bg-gray-50 text-gray-600 border-gray-200">
                    {detailItem.target_audience}
                  </span>
                </div>
                <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-700 whitespace-pre-wrap">
                  {detailItem.content}
                </div>
                {detailItem.expires_at && (
                  <div className="text-xs text-gray-400">
                    Expires:{" "}
                    {new Date(detailItem.expires_at).toLocaleDateString()}
                  </div>
                )}
                <div className="text-xs text-gray-400">
                  Created:{" "}
                  {detailItem.created_at
                    ? new Date(detailItem.created_at).toLocaleDateString()
                    : "—"}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {showCreate && (
        <CreateAnnouncementModal
          isOpen={showCreate}
          onClose={() => setShowCreate(false)}
        />
      )}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Announcement"
        message="Are you sure? This cannot be undone."
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteAnnouncement.isPending}
      />
    </motion.div>
  );
}
