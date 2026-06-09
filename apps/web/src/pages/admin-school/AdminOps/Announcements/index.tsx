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
import {
  adminAnnouncementAudiences,
  adminAnnouncementPriorities,
} from "../../../../../shared/admin-announcements";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type Announcement,
  type AnnouncementAudience,
  type AnnouncementFilters,
  type AnnouncementPriority,
  type AnnouncementStatus,
  useAnnouncements,
  useDeleteAnnouncement,
  useUpdateAnnouncement,
} from "../../../../hooks/admin-school/useAdminOps";
import CreateAnnouncementModal from "./CreateAnnouncementModal";

type Translate = ReturnType<typeof useTranslation>["t"];
type AnnouncementTab = AnnouncementStatus | "all";
type AudienceFilter = AnnouncementAudience | "any";
type PriorityFilter = AnnouncementPriority | "any";

interface AnnouncementStats {
  total: number;
  published: number;
  draft: number;
  archived: number;
}

interface AnnouncementFilterState {
  activeTab: AnnouncementTab;
  audienceFilter: AudienceFilter;
  priorityFilter: PriorityFilter;
  search: string;
}

interface AnnouncementFilterActions {
  setActiveTab: (value: AnnouncementTab) => void;
  setAudienceFilter: (value: AudienceFilter) => void;
  setPriorityFilter: (value: PriorityFilter) => void;
  setSearch: (value: string) => void;
}

interface AnnouncementModalState {
  showCreate: boolean;
  editingItem: Announcement | null;
  detailItem: Announcement | null;
  deleteTarget: string | null;
}

interface AnnouncementModalActions {
  openCreate: () => void;
  openEdit: (announcement: Announcement) => void;
  closeModal: () => void;
  showDetail: (announcement: Announcement) => void;
  closeDetail: () => void;
  confirmDelete: (id: string) => void;
  cancelDelete: () => void;
}

interface AnnouncementMutationActions {
  publish: (id: string) => void;
  deleteSelected: () => void;
  retry: () => void;
}

interface AnnouncementsPageModel {
  t: Translate;
  filters: AnnouncementFilterState;
  filterActions: AnnouncementFilterActions;
  modals: AnnouncementModalState;
  modalActions: AnnouncementModalActions;
  mutations: AnnouncementMutationActions;
  summaryItems: SummaryChipItem[];
  announcements: Announcement[];
  stats: AnnouncementStats;
  isLoading: boolean;
  isError: boolean;
  isAudienceOrPriorityFiltered: boolean;
  isDeleting: boolean;
}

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
  key: AnnouncementTab;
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

export default function Announcements() {
  const model = useAnnouncementsPageModel();

  if (model.isLoading) {
    return <AnnouncementsLoading />;
  }

  if (model.isError) {
    return (
      <ErrorState
        message={model.t("announcements.load_failed", {
          defaultValue: "Failed to load announcements.",
        })}
        onRetry={model.mutations.retry}
      />
    );
  }

  return <AnnouncementsView model={model} />;
}

function useAnnouncementsPageModel(): AnnouncementsPageModel {
  const { t } = useTranslation();
  const [filters, filterActions] = useAnnouncementFilters();
  const [modals, modalActions] = useAnnouncementModals();
  const queryFilters = useAnnouncementQueryFilters(filters);
  const allQuery = useAnnouncements();
  const listQuery = useAnnouncements(queryFilters);
  const updateAnnouncement = useUpdateAnnouncement();
  const deleteAnnouncement = useDeleteAnnouncement();

  const announcements = useFilteredAnnouncements(listQuery.data, filters);
  const stats = useAnnouncementStats(allQuery.data);
  const summaryItems = useSummaryItems(stats, t);
  const mutations = useAnnouncementMutations({
    t,
    deleteTarget: modals.deleteTarget,
    onDeleteComplete: modalActions.cancelDelete,
    refetch: listQuery.refetch,
    refetchAll: allQuery.refetch,
    publishAnnouncement: (id) => updateAnnouncement.mutateAsync({ id, status: "published" }),
    deleteAnnouncement: (id) => deleteAnnouncement.mutateAsync(id),
  });

  return {
    t,
    filters,
    filterActions,
    modals,
    modalActions,
    mutations,
    summaryItems,
    announcements,
    stats,
    isLoading: listQuery.isLoading || (allQuery.isLoading && !allQuery.data),
    isError: listQuery.isError || allQuery.isError,
    isAudienceOrPriorityFiltered:
      filters.audienceFilter !== "any" || filters.priorityFilter !== "any",
    isDeleting: deleteAnnouncement.isPending,
  };
}

function useAnnouncementFilters(): [AnnouncementFilterState, AnnouncementFilterActions] {
  const [activeTab, setActiveTab] = useState<AnnouncementTab>("all");
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>("any");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("any");
  const [search, setSearch] = useState("");

  return [
    { activeTab, audienceFilter, priorityFilter, search },
    { setActiveTab, setAudienceFilter, setPriorityFilter, setSearch },
  ];
}

function useAnnouncementModals(): [AnnouncementModalState, AnnouncementModalActions] {
  const [showCreate, setShowCreate] = useState(false);
  const [editingItem, setEditingItem] = useState<Announcement | null>(null);
  const [detailItem, setDetailItem] = useState<Announcement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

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

  return [
    { showCreate, editingItem, detailItem, deleteTarget },
    {
      openCreate,
      openEdit,
      closeModal,
      showDetail: setDetailItem,
      closeDetail: () => setDetailItem(null),
      confirmDelete: setDeleteTarget,
      cancelDelete: () => setDeleteTarget(null),
    },
  ];
}

function useAnnouncementQueryFilters(filters: AnnouncementFilterState) {
  return useMemo<AnnouncementFilters>(() => {
    const queryFilters: AnnouncementFilters = {};
    if (filters.audienceFilter !== "any") {
      queryFilters.target_audience = filters.audienceFilter;
    }
    if (filters.priorityFilter !== "any") {
      queryFilters.priority = filters.priorityFilter;
    }
    return queryFilters;
  }, [filters.audienceFilter, filters.priorityFilter]);
}

function useFilteredAnnouncements(
  announcements: Announcement[] | undefined,
  filters: AnnouncementFilterState,
) {
  return useMemo(
    () => filterAnnouncements(announcements ?? [], filters.activeTab, filters.search),
    [announcements, filters.activeTab, filters.search],
  );
}

function useAnnouncementStats(announcements: Announcement[] | undefined) {
  return useMemo(() => summarizeAnnouncements(announcements ?? []), [announcements]);
}

function useSummaryItems(stats: AnnouncementStats, t: Translate) {
  return useMemo<SummaryChipItem[]>(
    () => [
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
        label: t("announcements.status_published", { defaultValue: "Published" }),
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
        label: t("announcements.status_archived", { defaultValue: "Archived" }),
        value: stats.archived,
        icon: AlertTriangle,
        iconClassName: "text-violet-600",
        iconContainerClassName: "bg-violet-50",
        surfaceClassName: "ring-violet-100",
      },
    ],
    [stats.archived, stats.draft, stats.published, stats.total, t],
  );
}

function useAnnouncementMutations({
  t,
  deleteTarget,
  onDeleteComplete,
  refetch,
  refetchAll,
  publishAnnouncement,
  deleteAnnouncement,
}: {
  t: Translate;
  deleteTarget: string | null;
  onDeleteComplete: () => void;
  refetch: () => Promise<unknown>;
  refetchAll: () => Promise<unknown>;
  publishAnnouncement: (id: string) => Promise<unknown>;
  deleteAnnouncement: (id: string) => Promise<unknown>;
}): AnnouncementMutationActions {
  const publish = (id: string) => {
    publishAnnouncement(id)
      .then(() => toast.success(t("announcements.published", { defaultValue: "Published" })))
      .catch((error: unknown) => showMutationError(error, t, "publish_failed"));
  };
  const deleteSelected = () => {
    if (!deleteTarget) return;
    deleteAnnouncement(deleteTarget)
      .then(() => {
        toast.success(t("announcements.deleted", { defaultValue: "Announcement deleted" }));
        onDeleteComplete();
      })
      .catch((error: unknown) => showMutationError(error, t, "delete_failed"));
  };
  const retry = () => {
    refetch();
    refetchAll();
  };

  return { publish, deleteSelected, retry };
}

function showMutationError(error: unknown, t: Translate, fallbackKey: string) {
  const fallback =
    fallbackKey === "publish_failed"
      ? t("announcements.publish_failed", {
          defaultValue: "Failed to publish announcement",
        })
      : t("announcements.delete_failed", {
          defaultValue: "Failed to delete announcement",
        });
  toast.error(error instanceof Error ? error.message : fallback);
}

function filterAnnouncements(
  announcements: Announcement[],
  activeTab: AnnouncementTab,
  search: string,
) {
  const query = search.trim().toLowerCase();
  return announcements.filter((announcement) => {
    const matchesTab = activeTab === "all" || announcement.status === activeTab;
    const matchesSearch =
      !query ||
      announcement.title.toLowerCase().includes(query) ||
      announcement.content.toLowerCase().includes(query);
    return matchesTab && matchesSearch;
  });
}

function summarizeAnnouncements(announcements: Announcement[]): AnnouncementStats {
  const stats: AnnouncementStats = { total: 0, published: 0, draft: 0, archived: 0 };

  for (const announcement of announcements) {
    stats.total += 1;
    if (announcement.status === "published") stats.published += 1;
    if (announcement.status === "draft") stats.draft += 1;
    if (announcement.status === "archived") stats.archived += 1;
  }

  return stats;
}

function AnnouncementsLoading() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function AnnouncementsView({ model }: { model: AnnouncementsPageModel }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-3 md:gap-4"
    >
      <SummaryChipStrip items={model.summaryItems} />
      <AnnouncementsPanel model={model} />
      <AnnouncementDetailDrawer
        announcement={model.modals.detailItem}
        onClose={model.modalActions.closeDetail}
        t={model.t}
      />
      <AnnouncementCreateDialog model={model} />
      <AnnouncementDeleteConfirm model={model} />
    </motion.div>
  );
}

function AnnouncementsPanel({ model }: { model: AnnouncementsPageModel }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100/80 bg-white p-4 shadow-sm md:p-6 xl:p-8">
      <AnnouncementsHeader model={model} />
      <AnnouncementsToolbar model={model} />
      <AnnouncementsList model={model} />
    </div>
  );
}

function AnnouncementsHeader({ model }: { model: AnnouncementsPageModel }) {
  return (
    <div className="mb-5 flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h2 className="text-xl font-bold text-gray-900">
          {model.t("admin_ops.announcements", "Announcements")}
        </h2>
        <p className="mt-0.5 text-sm text-gray-500">
          {model.t("announcements.summary", {
            total: model.stats.total,
            published: model.stats.published,
            defaultValue: "{{total}} total, {{published}} published",
          })}
        </p>
      </div>
      <button
        type="button"
        onClick={model.modalActions.openCreate}
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
      >
        <Plus className="h-4 w-4" />
        {model.t("announcements.new", { defaultValue: "New Announcement" })}
      </button>
    </div>
  );
}

function AnnouncementsToolbar({ model }: { model: AnnouncementsPageModel }) {
  return (
    <div className="mb-4 flex shrink-0 flex-col gap-3 sm:flex-row">
      <AnnouncementTabs
        activeTab={model.filters.activeTab}
        onChange={model.filterActions.setActiveTab}
        t={model.t}
      />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <AudienceSelect
          value={model.filters.audienceFilter}
          onChange={model.filterActions.setAudienceFilter}
          t={model.t}
        />
        <PrioritySelect
          value={model.filters.priorityFilter}
          onChange={model.filterActions.setPriorityFilter}
          t={model.t}
        />
      </div>
      <AnnouncementSearch
        value={model.filters.search}
        onChange={model.filterActions.setSearch}
        t={model.t}
      />
    </div>
  );
}

function AnnouncementTabs({
  activeTab,
  onChange,
  t,
}: {
  activeTab: AnnouncementTab;
  onChange: (value: AnnouncementTab) => void;
  t: Translate;
}) {
  return (
    <div className="flex shrink-0 flex-wrap gap-1.5">
      {FILTER_TABS.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => onChange(tab.key)}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
            activeTab === tab.key
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          {t(tab.labelKey, { defaultValue: tab.defaultValue })}
        </button>
      ))}
    </div>
  );
}

function AudienceSelect({
  value,
  onChange,
  t,
}: {
  value: AudienceFilter;
  onChange: (value: AudienceFilter) => void;
  t: Translate;
}) {
  return (
    <select
      value={value}
      onChange={(event) => updateAudienceFilter(event.target.value, onChange)}
      className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500"
      aria-label={t("announcements.target_audience", { defaultValue: "Target Audience" })}
    >
      <option value="any">{t("announcements.all_audiences", "All audiences")}</option>
      {adminAnnouncementAudiences.map((audience) => (
        <option key={audience} value={audience}>
          {audienceLabel(audience, t)}
        </option>
      ))}
    </select>
  );
}

function PrioritySelect({
  value,
  onChange,
  t,
}: {
  value: PriorityFilter;
  onChange: (value: PriorityFilter) => void;
  t: Translate;
}) {
  return (
    <select
      value={value}
      onChange={(event) => updatePriorityFilter(event.target.value, onChange)}
      className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500"
      aria-label={t("announcements.priority", { defaultValue: "Priority" })}
    >
      <option value="any">{t("announcements.all_priorities", "All priorities")}</option>
      {adminAnnouncementPriorities.map((priority) => (
        <option key={priority} value={priority}>
          {priorityLabel(priority, t)}
        </option>
      ))}
    </select>
  );
}

function AnnouncementSearch({
  value,
  onChange,
  t,
}: {
  value: string;
  onChange: (value: string) => void;
  t: Translate;
}) {
  return (
    <div className="relative flex-1 sm:ms-auto sm:max-w-xs">
      <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        placeholder={t("announcements.search_placeholder", {
          defaultValue: "Search announcements...",
        })}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2 ps-10 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function AnnouncementsList({ model }: { model: AnnouncementsPageModel }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <div className="space-y-3 pb-4">
        {model.announcements.length > 0 ? (
          model.announcements.map((announcement, index) => (
            <AnnouncementCard
              key={announcement.id}
              announcement={announcement}
              index={index}
              model={model}
            />
          ))
        ) : (
          <AnnouncementsEmptyState model={model} />
        )}
      </div>
    </div>
  );
}

function AnnouncementCard({
  announcement,
  index,
  model,
}: {
  announcement: Announcement;
  index: number;
  model: AnnouncementsPageModel;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03 }}
      className="group rounded-2xl border border-gray-100/80 bg-white p-5 transition-all hover:border-indigo-200 hover:shadow-md"
    >
      <div className="mb-3 flex items-start justify-between gap-4">
        <AnnouncementCardBody announcement={announcement} t={model.t} />
        <AnnouncementCardActions announcement={announcement} model={model} />
      </div>
      <AnnouncementMeta announcement={announcement} t={model.t} />
    </motion.div>
  );
}

function AnnouncementCardBody({ announcement, t }: { announcement: Announcement; t: Translate }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <h3 className="truncate text-base font-bold text-gray-900">{announcement.title}</h3>
        <StatusBadge className={PRIORITY_COLORS[announcement.priority]}>
          {priorityLabel(announcement.priority, t)}
        </StatusBadge>
        <StatusBadge className={STATUS_COLORS[announcement.status]}>
          {statusLabel(announcement.status, t)}
        </StatusBadge>
      </div>
      <p className="line-clamp-2 text-sm text-gray-500">{announcement.content}</p>
    </div>
  );
}

function AnnouncementCardActions({
  announcement,
  model,
}: {
  announcement: Announcement;
  model: AnnouncementsPageModel;
}) {
  return (
    <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
      <IconAction
        label={model.t("common.view", { defaultValue: "View" })}
        onClick={() => model.modalActions.showDetail(announcement)}
      >
        <Eye className="h-4 w-4 text-gray-500" />
      </IconAction>
      <IconAction
        label={model.t("common.edit", { defaultValue: "Edit" })}
        onClick={() => model.modalActions.openEdit(announcement)}
      >
        <Edit2 className="h-4 w-4 text-gray-500" />
      </IconAction>
      <PublishAction announcement={announcement} model={model} />
      <IconAction
        label={model.t("common.delete", { defaultValue: "Delete" })}
        onClick={() => model.modalActions.confirmDelete(announcement.id)}
        className="hover:bg-red-50"
      >
        <Trash2 className="h-4 w-4 text-red-400" />
      </IconAction>
    </div>
  );
}

function PublishAction({
  announcement,
  model,
}: {
  announcement: Announcement;
  model: AnnouncementsPageModel;
}) {
  if (announcement.status !== "draft") return null;

  return (
    <IconAction
      label={model.t("announcements.publish", { defaultValue: "Publish" })}
      onClick={() => model.mutations.publish(announcement.id)}
      className="hover:bg-emerald-50"
    >
      <Bell className="h-4 w-4 text-emerald-500" />
    </IconAction>
  );
}

function IconAction({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`rounded-lg p-1.5 hover:bg-gray-100 ${className ?? ""}`}
    >
      {children}
    </button>
  );
}

function AnnouncementMeta({ announcement, t }: { announcement: Announcement; t: Translate }) {
  return (
    <div className="flex items-center gap-3 text-xs text-gray-400">
      <span className="flex items-center gap-1">
        <Users className="h-3 w-3" />
        {audienceLabel(announcement.target_audience, t)}
      </span>
      <span>{formatDate(announcement.created_at) || t("common.not_available")}</span>
      {announcement.expires_at ? <AnnouncementExpiry date={announcement.expires_at} t={t} /> : null}
    </div>
  );
}

function AnnouncementExpiry({ date, t }: { date: string; t: Translate }) {
  return (
    <span className="flex items-center gap-1">
      <Clock className="h-3 w-3" />
      {t("announcements.expires_on", {
        date: formatDate(date),
        defaultValue: "Expires {{date}}",
      })}
    </span>
  );
}

function StatusBadge({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${className}`}
    >
      {children}
    </span>
  );
}

function AnnouncementsEmptyState({ model }: { model: AnnouncementsPageModel }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-gray-100 py-16 text-center">
      <Megaphone className="mx-auto mb-3 h-10 w-10 text-gray-200" />
      <p className="text-sm text-gray-400">{emptyStateMessage(model)}</p>
    </div>
  );
}

function emptyStateMessage(model: AnnouncementsPageModel) {
  if (model.filters.search) {
    return model.t("announcements.no_match", {
      defaultValue: "No announcements match your search.",
    });
  }
  if (model.isAudienceOrPriorityFiltered) {
    return model.t("announcements.no_filtered_match", {
      defaultValue: "No announcements match these audience or priority filters.",
    });
  }
  return model.t("announcements.empty", { defaultValue: "No announcements found." });
}

function AnnouncementDetailDrawer({
  announcement,
  onClose,
  t,
}: {
  announcement: Announcement | null;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <AnimatePresence>
      {announcement ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-sm"
        >
          <button
            type="button"
            aria-label={t("common.close", { defaultValue: "Close" })}
            onClick={onClose}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <AnnouncementDetailPanel announcement={announcement} onClose={onClose} t={t} />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function AnnouncementDetailPanel({
  announcement,
  onClose,
  t,
}: {
  announcement: Announcement;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <motion.aside
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", damping: 30, stiffness: 300 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="announcement-detail-title"
      className="relative h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
    >
      <AnnouncementDetailHeader announcement={announcement} onClose={onClose} t={t} />
      <AnnouncementDetailContent announcement={announcement} t={t} />
    </motion.aside>
  );
}

function AnnouncementDetailHeader({
  announcement,
  onClose,
  t,
}: {
  announcement: Announcement;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <div className="border-b bg-gradient-to-r from-indigo-600 to-purple-600 p-6 text-white">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="announcement-detail-title" className="text-lg font-bold">
          {t("announcements.detail_title", { defaultValue: "Announcement" })}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("common.close", { defaultValue: "Close" })}
          className="rounded-xl p-2 hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="text-xl font-bold">{announcement.title}</div>
    </div>
  );
}

function AnnouncementDetailContent({
  announcement,
  t,
}: {
  announcement: Announcement;
  t: Translate;
}) {
  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap gap-2">
        <StatusBadge className={`px-2.5 py-1 text-xs ${PRIORITY_COLORS[announcement.priority]}`}>
          {priorityLabel(announcement.priority, t)}
        </StatusBadge>
        <StatusBadge className={`px-2.5 py-1 text-xs ${STATUS_COLORS[announcement.status]}`}>
          {statusLabel(announcement.status, t)}
        </StatusBadge>
        <StatusBadge className="bg-gray-50 px-2.5 py-1 text-xs text-gray-600 border-gray-200">
          {audienceLabel(announcement.target_audience, t)}
        </StatusBadge>
      </div>
      <div className="rounded-xl bg-gray-50 p-4 text-sm text-gray-700 whitespace-pre-wrap">
        {announcement.content}
      </div>
      {announcement.expires_at ? (
        <AnnouncementDetailExpiry date={announcement.expires_at} t={t} />
      ) : null}
      <div className="text-xs text-gray-400">
        {t("announcements.created_on", {
          date: formatDate(announcement.created_at),
          defaultValue: "Created {{date}}",
        })}
      </div>
    </div>
  );
}

function AnnouncementDetailExpiry({ date, t }: { date: string; t: Translate }) {
  return (
    <div className="text-xs text-gray-400">
      {t("announcements.expires_on", {
        date: formatDate(date),
        defaultValue: "Expires {{date}}",
      })}
    </div>
  );
}

function AnnouncementCreateDialog({ model }: { model: AnnouncementsPageModel }) {
  if (!model.modals.showCreate) return null;

  return (
    <CreateAnnouncementModal
      isOpen={model.modals.showCreate}
      announcement={model.modals.editingItem}
      onClose={model.modalActions.closeModal}
    />
  );
}

function AnnouncementDeleteConfirm({ model }: { model: AnnouncementsPageModel }) {
  return (
    <ConfirmModal
      isOpen={Boolean(model.modals.deleteTarget)}
      title={model.t("announcements.delete_title", { defaultValue: "Delete Announcement" })}
      message={model.t("announcements.delete_message", {
        defaultValue: "Are you sure? This cannot be undone.",
      })}
      onConfirm={model.mutations.deleteSelected}
      onCancel={model.modalActions.cancelDelete}
      loading={model.isDeleting}
    />
  );
}

function updateAudienceFilter(value: string, onChange: (value: AudienceFilter) => void) {
  if (value === "any") {
    onChange("any");
    return;
  }
  if (isAnnouncementAudience(value)) {
    onChange(value);
  }
}

function updatePriorityFilter(value: string, onChange: (value: PriorityFilter) => void) {
  if (value === "any") {
    onChange("any");
    return;
  }
  if (isAnnouncementPriority(value)) {
    onChange(value);
  }
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString();
}

function audienceLabel(audience: AnnouncementAudience | null, t: Translate) {
  const normalized = audience ?? "all";
  const defaultValue =
    normalized === "all" ? "All" : normalized.charAt(0).toUpperCase() + normalized.slice(1);

  return t(`announcements.audience_${normalized}`, { defaultValue });
}

function priorityLabel(priority: AnnouncementPriority, t: Translate) {
  return t(`announcements.priority_${priority}`, {
    defaultValue: priority.charAt(0).toUpperCase() + priority.slice(1),
  });
}

function statusLabel(status: AnnouncementStatus, t: Translate) {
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
