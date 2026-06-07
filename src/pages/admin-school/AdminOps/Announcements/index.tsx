import {
  AlertTriangle,
  Bell,
  Clock,
  Edit2,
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
  type Announcement,
  type AnnouncementAudience,
  type AnnouncementFilters,
  type AnnouncementPriority,
  type AnnouncementStatus,
} from "../../../../hooks/admin-school/useAdminOps";
import {
  adminAnnouncementAudiences,
  adminAnnouncementPriorities,
} from "../../../../../shared/admin-announcements";
import CreateAnnouncementModal from "./CreateAnnouncementModal";

const PRIORITY_COLORS: Record<AnnouncementPriority, string> = {
  low: "bg-gray-50 text-gray-600 border-gray-200",
  normal: "bg-blue-50 text-blue-700 border-blue-200",
  high: "bg-amber-50 text-amber-700 border-amber-200",
  urgent: "bg-rose-50 text-rose-700 border-rose-200",
};

const STATUS_COLORS: Record<AnnouncementStatus, string> = {
  draft: "bg-gray-50 text-gray-600 border-gray-200",
  published: "bg-emerald-50 text-emerald-700 border-emerald-200",
  archived: "bg-gray-100 text-gray-500 border-gray-200",
};

const FILTER_TABS: Array<{
  key: AnnouncementStatus | "all";
  labelKey: string;
  defaultValue: string;
}> = [
  { key: "all", labelKey: "common.all", defaultValue: "All" },
  {
    key: "published",
    labelKey: "announcements.status_published",
    defaultValue: "Published",
  },
  {
    key: "draft",
    labelKey: "announcements.status_draft",
    defaultValue: "Drafts",
  },
  {
    key: "archived",
    labelKey: "announcements.status_archived",
    defaultValue: "Archived",
  },
];

function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString();
}

function audienceLabel(
  audience: AnnouncementAudience | null,
  t: ReturnType<typeof useTranslation>["t"],
) {
  const normalized = audience ?? "all";
  return t(`announcements.audience_${normalized}`, {
    defaultValue:
      normalized === "all"
        ? "All"
        : normalized.charAt(0).toUpperCase() + normalized.slice(1),
  });
}

function priorityLabel(
  priority: AnnouncementPriority,
  t: ReturnType<typeof useTranslation>["t"],
) {
  return t(`announcements.priority_${priority}`, {
    defaultValue: priority.charAt(0).toUpperCase() + priority.slice(1),
  });
}

function statusLabel(
  status: AnnouncementStatus,
  t: ReturnType<typeof useTranslation>["t"],
) {
  return t(`announcements.status_${status}`, {
    defaultValue: status.charAt(0).toUpperCase() + status.slice(1),
  });
}

function isAnnouncementAudience(value: string): value is AnnouncementAudience {
  return adminAnnouncementAudiences.some((audience) => audience === value);
}

function isAnnouncementPriority(value: string): value is AnnouncementPriority {
  return adminAnnouncementPriorities.some((priority) => priority === value);
}

export default function Announcements() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<AnnouncementStatus | "all">("all");
  const [audienceFilter, setAudienceFilter] = useState<
    AnnouncementAudience | "any"
  >("any");
  const [priorityFilter, setPriorityFilter] = useState<
    AnnouncementPriority | "any"
  >("any");
  const [search, setSearch] = useState("");

  const activeAnnouncementFilters = useMemo<AnnouncementFilters>(() => {
    const filters: AnnouncementFilters = {};
    if (audienceFilter !== "any") {
      filters.target_audience = audienceFilter;
    }
    if (priorityFilter !== "any") {
      filters.priority = priorityFilter;
    }
    return filters;
  }, [audienceFilter, priorityFilter]);

  const {
    data: allAnnouncements,
    isLoading: allAnnouncementsLoading,
    isError: allAnnouncementsError,
    refetch: refetchAllAnnouncements,
  } = useAnnouncements();
  const {
    data: announcements,
    isLoading,
    isError,
    refetch,
  } = useAnnouncements(activeAnnouncementFilters);
  const updateAnnouncement = useUpdateAnnouncement();
  const deleteAnnouncement = useDeleteAnnouncement();

  const [showCreate, setShowCreate] = useState(false);
  const [editingItem, setEditingItem] = useState<Announcement | null>(null);
  const [detailItem, setDetailItem] = useState<Announcement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const isAudienceOrPriorityFiltered =
    audienceFilter !== "any" || priorityFilter !== "any";

  const filtered = (announcements ?? []).filter((announcement) => {
    const matchTab =
      activeTab === "all" || announcement.status === activeTab;
    const query = search.trim().toLowerCase();
    const matchSearch =
      !query ||
      announcement.title.toLowerCase().includes(query) ||
      announcement.content.toLowerCase().includes(query);
    return matchTab && matchSearch;
  });

  const stats = useMemo(
    () => ({
      total: allAnnouncements?.length ?? 0,
      published:
        allAnnouncements?.filter((item) => item.status === "published").length ??
        0,
      draft:
        allAnnouncements?.filter((item) => item.status === "draft").length ?? 0,
      archived:
        allAnnouncements?.filter((item) => item.status === "archived").length ??
        0,
    }),
    [allAnnouncements],
  );

  const summaryItems = [
    {
      key: "total",
      label: t("common.total", { defaultValue: "Total" }),
      value: stats.total,
      icon: Megaphone,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "published",
      label: t("announcements.status_published", {
        defaultValue: "Published",
      }),
      value: stats.published,
      icon: Bell,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "drafts",
      label: t("announcements.status_draft", { defaultValue: "Drafts" }),
      value: stats.draft,
      icon: Clock,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "archived",
      label: t("announcements.status_archived", {
        defaultValue: "Archived",
      }),
      value: stats.archived,
      icon: AlertTriangle,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ] as const;

  const openCreate = () => {
    setEditingItem(null);
    setShowCreate(true);
  };

  const openEdit = (announcement: Announcement) => {
    setEditingItem(announcement);
    setShowCreate(true);
  };

  const closeModal = () => {
    setShowCreate(false);
    setEditingItem(null);
  };

  const handlePublish = async (id: string) => {
    try {
      await updateAnnouncement.mutateAsync({ id, status: "published" });
      toast.success(
        t("announcements.published", { defaultValue: "Published" }),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("announcements.publish_failed", {
              defaultValue: "Failed to publish announcement",
            }),
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAnnouncement.mutateAsync(deleteTarget);
      toast.success(
        t("announcements.deleted", { defaultValue: "Announcement deleted" }),
      );
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("announcements.delete_failed", {
              defaultValue: "Failed to delete announcement",
            }),
      );
    }
  };

  const retryAnnouncements = async () => {
    await Promise.all([refetch(), refetchAllAnnouncements()]);
  };

  if (isLoading || (allAnnouncementsLoading && !allAnnouncements)) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (isError || allAnnouncementsError) {
    return (
      <ErrorState
        message={t("announcements.load_failed", {
          defaultValue: "Failed to load announcements.",
        })}
        onRetry={() => void retryAnnouncements()}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {t("admin_ops.announcements", "Announcements")}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {t("announcements.summary", {
                total: stats.total,
                published: stats.published,
                defaultValue: "{{total}} total, {{published}} published",
              })}
            </p>
          </div>
          <button
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            {t("announcements.new", { defaultValue: "New Announcement" })}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-4 shrink-0">
          <div className="flex gap-1.5 flex-wrap shrink-0">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  activeTab === tab.key
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {t(tab.labelKey, { defaultValue: tab.defaultValue })}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select
              value={audienceFilter}
              onChange={(event) => {
                const nextAudience = event.target.value;
                if (nextAudience === "any") {
                  setAudienceFilter("any");
                  return;
                }
                if (isAnnouncementAudience(nextAudience)) {
                  setAudienceFilter(nextAudience);
                }
              }}
              className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500"
              aria-label={t("announcements.target_audience", {
                defaultValue: "Target Audience",
              })}
            >
              <option value="any">
                {t("announcements.all_audiences", {
                  defaultValue: "All audiences",
                })}
              </option>
              {adminAnnouncementAudiences.map((audience) => (
                <option key={audience} value={audience}>
                  {audienceLabel(audience, t)}
                </option>
              ))}
            </select>
            <select
              value={priorityFilter}
              onChange={(event) => {
                const nextPriority = event.target.value;
                if (nextPriority === "any") {
                  setPriorityFilter("any");
                  return;
                }
                if (isAnnouncementPriority(nextPriority)) {
                  setPriorityFilter(nextPriority);
                }
              }}
              className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500"
              aria-label={t("announcements.priority", {
                defaultValue: "Priority",
              })}
            >
              <option value="any">
                {t("announcements.all_priorities", {
                  defaultValue: "All priorities",
                })}
              </option>
              {adminAnnouncementPriorities.map((priority) => (
                <option key={priority} value={priority}>
                  {priorityLabel(priority, t)}
                </option>
              ))}
            </select>
          </div>
          <div className="relative flex-1 sm:max-w-xs sm:ms-auto">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder={t("announcements.search_placeholder", {
                defaultValue: "Search announcements...",
              })}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full ps-10 pe-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-auto">
          <div className="space-y-3 pb-4">
            {filtered.length > 0 ? (
              filtered.map((announcement, index) => (
                <motion.div
                  key={announcement.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.03 }}
                  className="border border-gray-100/80 rounded-2xl p-5 hover:border-indigo-200 hover:shadow-md transition-all bg-white group"
                >
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h3 className="text-base font-bold text-gray-900 truncate">
                          {announcement.title}
                        </h3>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium border ${PRIORITY_COLORS[announcement.priority]}`}
                        >
                          {priorityLabel(announcement.priority, t)}
                        </span>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium border ${STATUS_COLORS[announcement.status]}`}
                        >
                          {statusLabel(announcement.status, t)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 line-clamp-2">
                        {announcement.content}
                      </p>
                    </div>
                    <div className="flex gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => setDetailItem(announcement)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                        title={t("common.view", { defaultValue: "View" })}
                      >
                        <Eye className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        onClick={() => openEdit(announcement)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                        title={t("common.edit", { defaultValue: "Edit" })}
                      >
                        <Edit2 className="w-4 h-4 text-gray-500" />
                      </button>
                      {announcement.status === "draft" && (
                        <button
                          onClick={() => void handlePublish(announcement.id)}
                          className="p-1.5 hover:bg-emerald-50 rounded-lg"
                          title={t("announcements.publish", {
                            defaultValue: "Publish",
                          })}
                        >
                          <Bell className="w-4 h-4 text-emerald-500" />
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteTarget(announcement.id)}
                        className="p-1.5 hover:bg-red-50 rounded-lg"
                        title={t("common.delete", { defaultValue: "Delete" })}
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-gray-400">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {audienceLabel(announcement.target_audience, t)}
                    </span>
                    <span>
                      {formatDate(announcement.created_at) ||
                        t("common.not_available", {
                          defaultValue: "Not available",
                        })}
                    </span>
                    {announcement.expires_at && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {t("announcements.expires_on", {
                          date: formatDate(announcement.expires_at),
                          defaultValue: "Expires {{date}}",
                        })}
                      </span>
                    )}
                  </div>
                </motion.div>
              ))
            ) : (
              <div className="py-16 text-center border-2 border-dashed border-gray-100 rounded-2xl">
                <Megaphone className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                <p className="text-sm text-gray-400">
                  {search
                    ? t("announcements.no_match", {
                        defaultValue: "No announcements match your search.",
                      })
                    : isAudienceOrPriorityFiltered
                      ? t("announcements.no_filtered_match", {
                          defaultValue:
                            "No announcements match these audience or priority filters.",
                        })
                    : t("announcements.empty", {
                        defaultValue: "No announcements found.",
                      })}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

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
              onClick={(event) => event.stopPropagation()}
            >
              <div className="p-6 border-b bg-gradient-to-r from-indigo-600 to-purple-600 text-white">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-lg font-bold">
                    {t("announcements.detail_title", {
                      defaultValue: "Announcement",
                    })}
                  </h2>
                  <button
                    onClick={() => setDetailItem(null)}
                    className="p-2 hover:bg-white/10 rounded-xl"
                    title={t("common.close", { defaultValue: "Close" })}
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
                    {priorityLabel(detailItem.priority, t)}
                  </span>
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[detailItem.status]}`}
                  >
                    {statusLabel(detailItem.status, t)}
                  </span>
                  <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium border bg-gray-50 text-gray-600 border-gray-200">
                    {audienceLabel(detailItem.target_audience, t)}
                  </span>
                </div>
                <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-700 whitespace-pre-wrap">
                  {detailItem.content}
                </div>
                {detailItem.expires_at && (
                  <div className="text-xs text-gray-400">
                    {t("announcements.expires_on", {
                      date: formatDate(detailItem.expires_at),
                      defaultValue: "Expires {{date}}",
                    })}
                  </div>
                )}
                <div className="text-xs text-gray-400">
                  {t("announcements.created_on", {
                    date: formatDate(detailItem.created_at),
                    defaultValue: "Created {{date}}",
                  })}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {showCreate && (
        <CreateAnnouncementModal
          isOpen={showCreate}
          announcement={editingItem}
          onClose={closeModal}
        />
      )}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("announcements.delete_title", {
          defaultValue: "Delete Announcement",
        })}
        message={t("announcements.delete_message", {
          defaultValue: "Are you sure? This cannot be undone.",
        })}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteAnnouncement.isPending}
      />
    </motion.div>
  );
}
