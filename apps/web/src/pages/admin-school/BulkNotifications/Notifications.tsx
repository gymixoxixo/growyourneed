import { isAxiosError } from "axios";
import {
  AlertCircle,
  Ban,
  Bell,
  CheckCircle,
  Clock,
  Eye,
  Loader2,
  type LucideIcon,
  Mail,
  Megaphone,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  isBulkNotificationAudience,
  isBulkNotificationChannel,
} from "../../../../shared/bulk-notifications";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { SummaryChipStrip } from "../../../components/SummaryChipStrip";
import {
  type BulkNotification,
  type BulkNotificationAudience,
  type BulkNotificationChannel,
  type BulkNotificationEditableStatus,
  type BulkNotificationFilters,
  type BulkNotificationStatus,
  type CreateBulkNotificationPayload,
  type UpdateBulkNotificationPayload,
  useBulkNotifications,
  useCreateBulkNotification,
  useDeleteBulkNotification,
  useSendBulkNotification,
  useUpdateBulkNotification,
} from "../../../hooks/admin-school/useBulkNotifications";

type BulkNotificationTab = "all" | BulkNotificationStatus;
type ChannelFilter = "all" | BulkNotificationChannel;
type Translate = ReturnType<typeof useTranslation>["t"];

interface BulkNotificationFormState extends CreateBulkNotificationPayload {
  channel: BulkNotificationChannel;
  target_audience: BulkNotificationAudience;
  scheduled_at: string;
  status: BulkNotificationEditableStatus;
}

interface BulkNotificationStats {
  sent: number;
  drafts: number;
  cancelled: number;
  totalRecipients: number;
}

interface DetailField {
  label: string;
  value: string | number | null;
}

interface SubmitFormOptions {
  model: NotificationsPageModel;
  event: FormEvent<HTMLFormElement>;
}

const TABS: Array<{
  key: BulkNotificationTab;
  labelKey: string;
  fallback: string;
  icon: LucideIcon;
}> = [
  { key: "all", labelKey: "admin_notifications.tabs.all", fallback: "All", icon: Bell },
  {
    key: "draft",
    labelKey: "admin_notifications.status.draft",
    fallback: "Drafts",
    icon: Clock,
  },
  {
    key: "sending",
    labelKey: "admin_notifications.status.sending",
    fallback: "Sending",
    icon: Clock,
  },
  {
    key: "sent",
    labelKey: "admin_notifications.status.sent",
    fallback: "Sent",
    icon: CheckCircle,
  },
  {
    key: "failed",
    labelKey: "admin_notifications.status.failed",
    fallback: "Failed",
    icon: AlertCircle,
  },
  {
    key: "cancelled",
    labelKey: "admin_notifications.status.cancelled",
    fallback: "Cancelled",
    icon: Ban,
  },
];

const STATUS_BADGE: Record<BulkNotificationStatus, string> = {
  draft: "bg-gray-100 text-gray-600 border-gray-200",
  sending: "bg-amber-50 text-amber-700 border-amber-200",
  sent: "bg-emerald-50 text-emerald-700 border-emerald-200",
  failed: "bg-red-50 text-red-600 border-red-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200",
};

const CHANNEL_ICON: Record<BulkNotificationChannel, typeof Mail> = {
  email: Mail,
  sms: MessageSquare,
  both: Megaphone,
};

const CHANNEL_OPTIONS: Array<{
  value: BulkNotificationChannel;
  labelKey: string;
  fallback: string;
}> = [
  { value: "email", labelKey: "admin_notifications.channels.email", fallback: "Email" },
  { value: "sms", labelKey: "admin_notifications.channels.sms", fallback: "SMS" },
  {
    value: "both",
    labelKey: "admin_notifications.channels.both",
    fallback: "Email + SMS",
  },
];

const AUDIENCE_OPTIONS: Array<{
  value: BulkNotificationAudience;
  labelKey: string;
  fallback: string;
}> = [
  { value: "all", labelKey: "admin_notifications.audience.all", fallback: "Everyone" },
  {
    value: "students",
    labelKey: "admin_notifications.audience.students",
    fallback: "Students",
  },
  {
    value: "teachers",
    labelKey: "admin_notifications.audience.teachers",
    fallback: "Teachers",
  },
  {
    value: "parents",
    labelKey: "admin_notifications.audience.parents",
    fallback: "Parents",
  },
  { value: "staff", labelKey: "admin_notifications.audience.staff", fallback: "Staff" },
];

const EDITABLE_STATUS_OPTIONS: Array<{
  value: BulkNotificationEditableStatus;
  labelKey: string;
  fallback: string;
}> = [
  { value: "draft", labelKey: "admin_notifications.status.draft", fallback: "Draft" },
  {
    value: "cancelled",
    labelKey: "admin_notifications.status.cancelled",
    fallback: "Cancelled",
  },
];

const EMPTY_FORM: BulkNotificationFormState = {
  title: "",
  message: "",
  channel: "email",
  target_audience: "all",
  scheduled_at: "",
  status: "draft",
};

function formatStatus(status: BulkNotificationStatus) {
  return status
    .split("_")
    .join(" ")
    .split("-")
    .join(" ")
    .replace(/\b\w/g, (match) => match.toUpperCase());
}

function formatDateTime(value: string | null, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleString();
}

function toDateTimeLocalValue(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function mutationErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return fallback;
}

function canEditNotification(status: BulkNotificationStatus) {
  return status === "draft" || status === "cancelled";
}

function canSendNotification(status: BulkNotificationStatus) {
  return status === "draft" || status === "failed";
}

function computeStats(notifications: BulkNotification[]): BulkNotificationStats {
  return notifications.reduce(
    (stats, notification) => {
      if (notification.status === "sent") stats.sent += 1;
      if (notification.status === "draft") stats.drafts += 1;
      if (notification.status === "cancelled") stats.cancelled += 1;
      stats.totalRecipients += notification.recipient_count;
      return stats;
    },
    { sent: 0, drafts: 0, cancelled: 0, totalRecipients: 0 },
  );
}

function notificationMatchesSearch(notification: BulkNotification, searchTerm: string) {
  return (
    !searchTerm ||
    notification.title.toLowerCase().includes(searchTerm) ||
    notification.message.toLowerCase().includes(searchTerm)
  );
}

function buildSummaryItems(t: Translate, stats: BulkNotificationStats) {
  return [
    {
      key: "sent",
      label: t("admin_notifications.total_sent", "Total Sent"),
      value: stats.sent,
      icon: Send,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "drafts",
      label: t("admin_notifications.status.draft", "Drafts"),
      value: stats.drafts,
      icon: Clock,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "cancelled",
      label: t("admin_notifications.status.cancelled", "Cancelled"),
      value: stats.cancelled,
      icon: Ban,
      iconClassName: "text-slate-600",
      iconContainerClassName: "bg-slate-50",
      surfaceClassName: "ring-slate-100",
    },
    {
      key: "recipients",
      label: t("admin_notifications.total_recipients", "Total Recipients"),
      value: stats.totalRecipients.toLocaleString(),
      icon: Bell,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
  ];
}

function formFromNotification(notification: BulkNotification): BulkNotificationFormState {
  return {
    title: notification.title,
    message: notification.message,
    channel: notification.channel,
    target_audience: notification.target_audience,
    scheduled_at: toDateTimeLocalValue(notification.scheduled_at),
    status: notification.status === "cancelled" ? "cancelled" : "draft",
  };
}

function buildNotificationPayload(form: BulkNotificationFormState): CreateBulkNotificationPayload {
  return {
    title: form.title.trim(),
    message: form.message.trim(),
    channel: form.channel,
    target_audience: form.target_audience,
    scheduled_at: form.scheduled_at.trim(),
  };
}

function useNotificationFormState() {
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<BulkNotificationFormState>(EMPTY_FORM);
  const [editId, setEditId] = useState<string | null>(null);
  const updateFormField = <Field extends keyof BulkNotificationFormState>(
    field: Field,
    value: BulkNotificationFormState[Field],
  ) => setForm((current) => ({ ...current, [field]: value }));
  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY_FORM);
    setShowCreate(true);
  };
  const openEdit = (notification: BulkNotification) => {
    setEditId(notification.id);
    setForm(formFromNotification(notification));
    setShowCreate(true);
  };
  const closeForm = () => {
    setShowCreate(false);
    setEditId(null);
    setForm(EMPTY_FORM);
  };

  return { closeForm, editId, form, openCreate, openEdit, showCreate, updateFormField };
}

function useNotificationsPageModel() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<BulkNotificationTab>("all");
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>("all");
  const [search, setSearch] = useState("");
  const [detailItem, setDetailItem] = useState<BulkNotification | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BulkNotification | null>(null);
  const formState = useNotificationFormState();
  const activeBulkNotificationFilters = useMemo<BulkNotificationFilters | undefined>(() => {
    const filters: BulkNotificationFilters = {};
    if (activeTab !== "all") filters.status = activeTab;
    if (channelFilter !== "all") filters.channel = channelFilter;
    return Object.keys(filters).length > 0 ? filters : undefined;
  }, [activeTab, channelFilter]);
  const listQuery = useBulkNotifications(activeBulkNotificationFilters);
  const statsQuery = useBulkNotifications();
  const create = useCreateBulkNotification();
  const update = useUpdateBulkNotification();
  const remove = useDeleteBulkNotification();
  const send = useSendBulkNotification();
  const notifications = listQuery.data ?? [];
  const allNotifications = statsQuery.data ?? [];
  const searchTerm = search.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      notifications.filter((notification) => notificationMatchesSearch(notification, searchTerm)),
    [notifications, searchTerm],
  );
  const stats = useMemo(() => computeStats(allNotifications), [allNotifications]);
  const summaryItems = useMemo(() => buildSummaryItems(t, stats), [stats, t]);

  return {
    ...formState,
    activeTab,
    channelFilter,
    create,
    deleteTarget,
    detailItem,
    filtered,
    listQuery,
    remove,
    search,
    send,
    setActiveTab,
    setChannelFilter,
    setDeleteTarget,
    setDetailItem,
    setSearch,
    statsQuery,
    summaryItems,
    t,
    update,
  };
}

type NotificationsPageModel = ReturnType<typeof useNotificationsPageModel>;

export default function Notifications() {
  const model = useNotificationsPageModel();
  if (model.listQuery.isLoading || model.statsQuery.isLoading) return <LoadingState />;
  if (model.listQuery.isError || model.statsQuery.isError) return <LoadErrorState model={model} />;
  return <NotificationsLayout model={model} />;
}

function LoadingState() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function LoadErrorState({ model }: { model: NotificationsPageModel }) {
  return (
    <ErrorState
      message={model.t("admin_notifications.load_failed", "Failed to load bulk notifications.")}
      onRetry={() => retryNotifications(model)}
    />
  );
}

function retryNotifications(model: NotificationsPageModel) {
  Promise.all([model.listQuery.refetch(), model.statsQuery.refetch()]).catch((error: Error) => {
    toast.error(
      mutationErrorMessage(
        error,
        model.t("admin_notifications.load_failed", "Failed to load bulk notifications."),
      ),
    );
  });
}

function NotificationsLayout({ model }: { model: NotificationsPageModel }) {
  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
      initial={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
    >
      <SummaryChipStrip items={model.summaryItems} leading={<NotificationTabs model={model} />} />
      <NotificationWorkspace model={model} />
      <NotificationDetailDrawer model={model} />
      <NotificationFormModal model={model} />
      <DeleteNotificationConfirm model={model} />
    </motion.div>
  );
}

function NotificationTabs({ model }: { model: NotificationsPageModel }) {
  return (
    <>
      {TABS.map((tab) => (
        <button
          type="button"
          className={`flex items-center gap-2 rounded-full px-4 py-2 font-medium text-sm transition-all ${
            model.activeTab === tab.key
              ? "bg-indigo-600 text-white shadow-indigo-500/25 shadow-md"
              : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
          }`}
          key={tab.key}
          onClick={() => model.setActiveTab(tab.key)}
        >
          <tab.icon className="h-4 w-4" />
          {model.t(tab.labelKey, tab.fallback)}
        </button>
      ))}
    </>
  );
}

function NotificationWorkspace({ model }: { model: NotificationsPageModel }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
      <WorkspaceHeader model={model} />
      <NotificationFilters model={model} />
      <NotificationList model={model} />
    </div>
  );
}

function WorkspaceHeader({ model }: { model: NotificationsPageModel }) {
  return (
    <div className="mb-4 flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <h2 className="font-bold text-gray-900 text-xl">
        {model.t("admin_notifications.bulk_notifications", "Bulk Notifications")}
      </h2>
      <button
        type="button"
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 font-medium text-sm text-white shadow-indigo-500/25 shadow-lg hover:bg-indigo-700"
        onClick={model.openCreate}
      >
        <Plus className="h-4 w-4" />
        {model.t("admin_notifications.compose", "Compose")}
      </button>
    </div>
  );
}

function NotificationFilters({ model }: { model: NotificationsPageModel }) {
  return (
    <div className="mb-4 grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
      <div className="relative">
        <Search className="-translate-y-1/2 absolute top-1/2 inset-s-3 h-4 w-4 text-gray-400" />
        <input
          className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 ps-10 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          onChange={(event) => model.setSearch(event.target.value)}
          placeholder={model.t("admin_notifications.search_placeholder", "Search notifications...")}
          type="text"
          value={model.search}
        />
      </div>
      <select
        aria-label={model.t("admin_notifications.channel_filter", "Channel filter")}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        onChange={(event) => updateChannelFilter(event.target.value, model)}
        value={model.channelFilter}
      >
        <option value="all">{model.t("admin_notifications.channels.all", "All channels")}</option>
        {CHANNEL_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {model.t(option.labelKey, option.fallback)}
          </option>
        ))}
      </select>
    </div>
  );
}

function updateChannelFilter(value: string, model: NotificationsPageModel) {
  if (value === "all") {
    model.setChannelFilter("all");
    return;
  }
  if (isBulkNotificationChannel(value)) model.setChannelFilter(value);
}

function NotificationList({ model }: { model: NotificationsPageModel }) {
  if (model.filtered.length === 0) return <EmptyNotificationList model={model} />;

  return (
    <div className="min-h-0 flex-1 space-y-3 overflow-auto">
      {model.filtered.map((notification) => (
        <NotificationCard key={notification.id} model={model} notification={notification} />
      ))}
    </div>
  );
}

function EmptyNotificationList({ model }: { model: NotificationsPageModel }) {
  const emptyMessage =
    model.channelFilter !== "all"
      ? model.t(
          "admin_notifications.none_found_for_channel",
          "No notifications match this channel.",
        )
      : model.t("admin_notifications.none_found", "No notifications found");

  return (
    <div className="rounded-xl border border-gray-200 border-dashed py-12 text-center text-gray-400">
      {emptyMessage}
    </div>
  );
}

function NotificationCard({
  model,
  notification,
}: {
  model: NotificationsPageModel;
  notification: BulkNotification;
}) {
  const ChannelIcon = CHANNEL_ICON[notification.channel];
  return (
    <div className="rounded-xl border border-gray-100 p-4 transition-colors hover:bg-gray-50/50">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <ChannelIcon className="h-4 w-4" />
          </div>
          <NotificationCardBody model={model} notification={notification} />
        </div>
        <NotificationCardActions model={model} notification={notification} />
      </div>
      <DeliveryProgress model={model} notification={notification} />
    </div>
  );
}

function NotificationCardBody({
  model,
  notification,
}: {
  model: NotificationsPageModel;
  notification: BulkNotification;
}) {
  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="truncate font-medium text-gray-900 text-sm">{notification.title}</h3>
        <StatusBadge model={model} status={notification.status} />
      </div>
      <p className="mt-1 line-clamp-2 text-gray-500 text-xs">{notification.message}</p>
      <NotificationMeta model={model} notification={notification} />
    </div>
  );
}

function StatusBadge({
  model,
  status,
}: {
  model: NotificationsPageModel;
  status: BulkNotificationStatus;
}) {
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 font-medium text-xs ${STATUS_BADGE[status]}`}
    >
      {model.t(`admin_notifications.status.${status}`, formatStatus(status))}
    </span>
  );
}

function NotificationMeta({
  model,
  notification,
}: {
  model: NotificationsPageModel;
  notification: BulkNotification;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3 text-gray-400 text-xs">
      <span>
        {model.t("admin_notifications.channel", "Channel")}:{" "}
        {model.t(`admin_notifications.channels.${notification.channel}`, notification.channel)}
      </span>
      <span>
        {model.t("admin_notifications.audience", "Audience")}:{" "}
        {model.t(
          `admin_notifications.audience.${notification.target_audience}`,
          notification.target_audience,
        )}
      </span>
      <span>
        {model.t("admin_notifications.recipients", "Recipients")}:{" "}
        {notification.recipient_count.toLocaleString()}
      </span>
      <SentOrScheduledMeta model={model} notification={notification} />
    </div>
  );
}

function SentOrScheduledMeta({
  model,
  notification,
}: {
  model: NotificationsPageModel;
  notification: BulkNotification;
}) {
  if (notification.sent_at) {
    return (
      <span>
        {model.t("admin_notifications.sent", "Sent")}:{" "}
        {formatDateTime(notification.sent_at, model.t("common.empty_dash", "-"))}
      </span>
    );
  }
  if (!notification.scheduled_at) return null;
  return (
    <span>
      {model.t("admin_notifications.scheduled", "Scheduled")}:{" "}
      {formatDateTime(notification.scheduled_at, model.t("common.empty_dash", "-"))}
    </span>
  );
}

function NotificationCardActions({
  model,
  notification,
}: {
  model: NotificationsPageModel;
  notification: BulkNotification;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <IconAction
        label={model.t("common.view", "View")}
        onClick={() => model.setDetailItem(notification)}
      >
        <Eye className="h-4 w-4 text-gray-500" />
      </IconAction>
      {canSendNotification(notification.status) && (
        <SendAction model={model} notification={notification} />
      )}
      {canEditNotification(notification.status) && (
        <IconAction
          label={model.t("common.edit", "Edit")}
          onClick={() => model.openEdit(notification)}
        >
          <Pencil className="h-4 w-4 text-indigo-500" />
        </IconAction>
      )}
      <IconAction
        label={model.t("common.delete", "Delete")}
        onClick={() => model.setDeleteTarget(notification)}
      >
        <Trash2 className="h-4 w-4 text-red-400" />
      </IconAction>
    </div>
  );
}

function IconAction({
  children,
  disabled = false,
  label,
  onClick,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className="rounded-lg p-1.5 hover:bg-gray-100 disabled:opacity-50"
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function SendAction({
  model,
  notification,
}: {
  model: NotificationsPageModel;
  notification: BulkNotification;
}) {
  return (
    <IconAction
      disabled={model.send.isPending}
      label={model.t("admin_notifications.send_notification", "Send notification")}
      onClick={() => {
        sendNotification(notification, model);
      }}
    >
      {model.send.isPending ? (
        <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
      ) : (
        <Send className="h-4 w-4 text-emerald-500" />
      )}
    </IconAction>
  );
}

function sendNotification(notification: BulkNotification, model: NotificationsPageModel) {
  model.send
    .mutateAsync(notification.id)
    .then((result) => {
      toast.success(
        model.t(
          "admin_notifications.sent_to_recipients",
          "Notification sent to {{count}} recipients.",
          { count: result.delivered_count },
        ),
      );
    })
    .catch((error: Error) => {
      toast.error(
        mutationErrorMessage(
          error,
          model.t("admin_notifications.send_failed", "Failed to send notification."),
        ),
      );
    });
}

function DeliveryProgress({
  model,
  notification,
}: {
  model: NotificationsPageModel;
  notification: BulkNotification;
}) {
  if (notification.status !== "sent" || notification.recipient_count <= 0) return null;
  const deliveredPercent = Math.round(
    (notification.delivered_count / notification.recipient_count) * 100,
  );
  return (
    <div className="mt-3 flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100">
        <div
          className="h-full rounded-full bg-emerald-500"
          style={{ width: `${deliveredPercent}%` }}
        />
      </div>
      <span className="shrink-0 text-gray-400 text-xs">
        {model.t("admin_notifications.delivered_progress", "{{delivered}}/{{total}} delivered", {
          delivered: notification.delivered_count.toLocaleString(),
          total: notification.recipient_count.toLocaleString(),
        })}
      </span>
    </div>
  );
}

function NotificationDetailDrawer({ model }: { model: NotificationsPageModel }) {
  const item = model.detailItem;
  if (!item) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        className="absolute inset-0 h-full w-full cursor-default"
        onClick={() => model.setDetailItem(null)}
      />
      <aside className="relative h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl">
        <DetailHeader item={item} model={model} />
        <DetailBody item={item} model={model} />
      </aside>
    </div>
  );
}

function DetailHeader({ item, model }: { item: BulkNotification; model: NotificationsPageModel }) {
  return (
    <div className="border-b bg-linear-to-r from-indigo-600 to-purple-600 p-6 text-white">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-bold text-lg">
          {model.t("admin_notifications.notification_details", "Notification Details")}
        </h2>
        <button
          type="button"
          aria-label={model.t("common.close", "Close")}
          className="rounded-xl p-2 hover:bg-white/10"
          onClick={() => model.setDetailItem(null)}
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="font-bold text-xl">{item.title}</div>
      <span className="mt-2 inline-flex rounded-full bg-white/20 px-2.5 py-1 font-medium text-xs">
        {model.t(`admin_notifications.status.${item.status}`, formatStatus(item.status))}
      </span>
    </div>
  );
}

function DetailBody({ item, model }: { item: BulkNotification; model: NotificationsPageModel }) {
  return (
    <div className="space-y-5 p-6">
      <div>
        <span className="mb-1 block text-gray-400 text-xs uppercase">
          {model.t("admin_notifications.message", "Message")}
        </span>
        <p className="whitespace-pre-wrap rounded-xl bg-gray-50 p-4 text-gray-700 text-sm">
          {item.message}
        </p>
      </div>
      <DetailFieldGrid fields={detailFields(item, model)} />
    </div>
  );
}

function detailFields(item: BulkNotification, model: NotificationsPageModel): DetailField[] {
  return [
    {
      label: model.t("admin_notifications.channel", "Channel"),
      value: model.t(`admin_notifications.channels.${item.channel}`, item.channel),
    },
    {
      label: model.t("admin_notifications.target_audience", "Target Audience"),
      value: model.t(`admin_notifications.audience.${item.target_audience}`, item.target_audience),
    },
    { label: model.t("admin_notifications.recipients", "Recipients"), value: item.recipient_count },
    { label: model.t("admin_notifications.delivered", "Delivered"), value: item.delivered_count },
    { label: model.t("admin_notifications.failed", "Failed"), value: item.failed_count },
    {
      label: model.t("admin_notifications.scheduled_at", "Scheduled At"),
      value: formatDateTime(item.scheduled_at, ""),
    },
    {
      label: model.t("admin_notifications.sent_at", "Sent At"),
      value: formatDateTime(item.sent_at, ""),
    },
    { label: model.t("admin_notifications.created_by", "Created By"), value: item.created_by },
  ];
}

function DetailFieldGrid({ fields }: { fields: DetailField[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 text-sm">
      {fields
        .filter((field) => field.value !== null && field.value !== "")
        .map(({ label, value }) => (
          <div key={label}>
            <span className="mb-1 block text-gray-400 text-xs uppercase">{label}</span>
            <span className="font-medium text-gray-900">{value}</span>
          </div>
        ))}
    </div>
  );
}

function NotificationFormModal({ model }: { model: NotificationsPageModel }) {
  if (!model.showCreate) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        className="absolute inset-0 h-full w-full cursor-default"
        onClick={model.closeForm}
      />
      <form
        className="relative max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-white shadow-xl"
        onSubmit={(event) => submitNotificationForm({ event, model })}
      >
        <FormHeader model={model} />
        <FormFields model={model} />
        <FormFooter model={model} />
      </form>
    </div>
  );
}

function FormHeader({ model }: { model: NotificationsPageModel }) {
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-2xl border-b bg-white p-5">
      <h3 className="font-bold text-lg">
        {model.editId
          ? model.t("admin_notifications.edit_notification", "Edit Notification")
          : model.t("admin_notifications.compose_notification", "Compose Notification")}
      </h3>
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        className="rounded-lg p-1 hover:bg-gray-100"
        onClick={model.closeForm}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function FormFields({ model }: { model: NotificationsPageModel }) {
  return (
    <div className="space-y-4 p-5">
      <TextField
        required
        id="bulk-notification-title"
        label={`${model.t("admin_notifications.title", "Title")} *`}
        onChange={(value) => model.updateFormField("title", value)}
        value={model.form.title}
      />
      <MessageField model={model} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ChannelField model={model} />
        <AudienceField model={model} />
      </div>
      {model.editId && <EditableStatusField model={model} />}
      <TextField
        id="bulk-notification-schedule"
        label={model.t("admin_notifications.schedule_optional", "Schedule (optional)")}
        onChange={(value) => model.updateFormField("scheduled_at", value)}
        type="datetime-local"
        value={model.form.scheduled_at}
      />
    </div>
  );
}

function TextField({
  id,
  label,
  onChange,
  required = false,
  type = "text",
  value,
}: {
  id: string;
  label: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: "datetime-local" | "text";
  value: string;
}) {
  return (
    <div>
      <label className="mb-1 block font-medium text-gray-600 text-xs" htmlFor={id}>
        {label}
      </label>
      <input
        required={required}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        type={type}
        value={value}
      />
    </div>
  );
}

function MessageField({ model }: { model: NotificationsPageModel }) {
  return (
    <div>
      <label
        className="mb-1 block font-medium text-gray-600 text-xs"
        htmlFor="bulk-notification-message"
      >
        {model.t("admin_notifications.message", "Message")} *
      </label>
      <textarea
        required
        className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        id="bulk-notification-message"
        onChange={(event) => model.updateFormField("message", event.target.value)}
        rows={4}
        value={model.form.message}
      />
    </div>
  );
}

function ChannelField({ model }: { model: NotificationsPageModel }) {
  return (
    <SelectField
      id="bulk-notification-channel"
      label={model.t("admin_notifications.channel", "Channel")}
      onChange={(value) => {
        if (isBulkNotificationChannel(value)) model.updateFormField("channel", value);
      }}
      value={model.form.channel}
    >
      {CHANNEL_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {model.t(option.labelKey, option.fallback)}
        </option>
      ))}
    </SelectField>
  );
}

function AudienceField({ model }: { model: NotificationsPageModel }) {
  return (
    <SelectField
      id="bulk-notification-audience"
      label={model.t("admin_notifications.audience", "Audience")}
      onChange={(value) => {
        if (isBulkNotificationAudience(value)) model.updateFormField("target_audience", value);
      }}
      value={model.form.target_audience}
    >
      {AUDIENCE_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {model.t(option.labelKey, option.fallback)}
        </option>
      ))}
    </SelectField>
  );
}

function EditableStatusField({ model }: { model: NotificationsPageModel }) {
  return (
    <SelectField
      id="bulk-notification-status"
      label={model.t("admin_notifications.status_label", "Status")}
      onChange={(value) => {
        if (value === "draft" || value === "cancelled") model.updateFormField("status", value);
      }}
      value={model.form.status}
    >
      {EDITABLE_STATUS_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {model.t(option.labelKey, option.fallback)}
        </option>
      ))}
    </SelectField>
  );
}

function SelectField({
  children,
  id,
  label,
  onChange,
  value,
}: {
  children: React.ReactNode;
  id: string;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <div>
      <label className="mb-1 block font-medium text-gray-600 text-xs" htmlFor={id}>
        {label}
      </label>
      <select
        className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {children}
      </select>
    </div>
  );
}

function FormFooter({ model }: { model: NotificationsPageModel }) {
  return (
    <div className="sticky bottom-0 flex justify-end gap-3 rounded-b-2xl border-t bg-white p-5">
      <button
        type="button"
        className="rounded-xl px-4 py-2 font-medium text-gray-600 text-sm hover:bg-gray-100"
        onClick={model.closeForm}
      >
        {model.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2 font-medium text-sm text-white shadow-indigo-500/25 shadow-lg hover:bg-indigo-700 disabled:opacity-50"
        disabled={model.create.isPending || model.update.isPending}
      >
        {(model.create.isPending || model.update.isPending) && (
          <Loader2 className="h-4 w-4 animate-spin" />
        )}
        {model.editId ? model.t("common.update", "Update") : model.t("common.create", "Create")}
      </button>
    </div>
  );
}

function submitNotificationForm({ event, model }: SubmitFormOptions) {
  event.preventDefault();
  const payload = buildNotificationPayload(model.form);

  if (!(payload.title && payload.message)) {
    toast.error(
      model.t("admin_notifications.title_message_required", "Title and message are required."),
    );
    return;
  }
  if (model.editId) {
    updateNotification(model, { id: model.editId, ...payload, status: model.form.status });
    return;
  }
  createNotification(model, payload);
}

function createNotification(model: NotificationsPageModel, payload: CreateBulkNotificationPayload) {
  model.create
    .mutateAsync(payload)
    .then(() => {
      toast.success(model.t("admin_notifications.created", "Notification created."));
      model.closeForm();
    })
    .catch((error: Error) => {
      toast.error(
        mutationErrorMessage(
          error,
          model.t("admin_notifications.save_failed", "Failed to save notification."),
        ),
      );
    });
}

function updateNotification(
  model: NotificationsPageModel,
  payload: { id: string } & UpdateBulkNotificationPayload,
) {
  model.update
    .mutateAsync(payload)
    .then(() => {
      toast.success(model.t("admin_notifications.updated", "Notification updated."));
      model.closeForm();
    })
    .catch((error: Error) => {
      toast.error(
        mutationErrorMessage(
          error,
          model.t("admin_notifications.save_failed", "Failed to save notification."),
        ),
      );
    });
}

function DeleteNotificationConfirm({ model }: { model: NotificationsPageModel }) {
  const remove = model.remove;
  return (
    <ConfirmModal
      confirmLabel={model.t("common.delete", "Delete")}
      isOpen={Boolean(model.deleteTarget)}
      loading={remove.isPending}
      message={model.t(
        "admin_notifications.delete_confirm",
        "This will permanently remove {{title}}.",
        {
          title:
            model.deleteTarget?.title ??
            model.t("admin_notifications.this_notification", "this notification"),
        },
      )}
      title={model.t("admin_notifications.delete_notification", "Delete Notification")}
      onCancel={() => model.setDeleteTarget(null)}
      onConfirm={() => deleteNotification(model)}
    />
  );
}

function deleteNotification(model: NotificationsPageModel) {
  if (!model.deleteTarget) return;
  model.remove
    .mutateAsync(model.deleteTarget.id)
    .then((deletedId) => {
      toast.success(model.t("admin_notifications.deleted", "Notification deleted."));
      if (model.detailItem?.id === deletedId) model.setDetailItem(null);
      model.setDeleteTarget(null);
    })
    .catch((error: Error) => {
      toast.error(
        mutationErrorMessage(
          error,
          model.t("admin_notifications.delete_failed", "Failed to delete notification."),
        ),
      );
    });
}
