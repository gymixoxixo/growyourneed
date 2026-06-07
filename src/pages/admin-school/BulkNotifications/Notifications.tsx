import { isAxiosError } from "axios";
import {
  AlertCircle,
  Ban,
  Bell,
  CheckCircle,
  Clock,
  Eye,
  Loader2,
  Mail,
  Megaphone,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";

import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { SummaryChipStrip } from "../../../components/SummaryChipStrip";
import {
  useBulkNotifications,
  useCreateBulkNotification,
  useDeleteBulkNotification,
  useSendBulkNotification,
  useUpdateBulkNotification,
  type BulkNotification,
  type BulkNotificationAudience,
  type BulkNotificationChannel,
  type BulkNotificationEditableStatus,
  type BulkNotificationFilters,
  type BulkNotificationStatus,
  type CreateBulkNotificationPayload,
  type UpdateBulkNotificationPayload,
} from "../../../hooks/admin-school/useBulkNotifications";
import {
  isBulkNotificationAudience,
  isBulkNotificationChannel,
} from "../../../../shared/bulk-notifications";

type BulkNotificationTab = "all" | BulkNotificationStatus;
type ChannelFilter = "all" | BulkNotificationChannel;

interface BulkNotificationFormState extends CreateBulkNotificationPayload {
  channel: BulkNotificationChannel;
  target_audience: BulkNotificationAudience;
  scheduled_at: string;
  status: BulkNotificationEditableStatus;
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

const emptyForm: BulkNotificationFormState = {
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

export default function Notifications() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<BulkNotificationTab>("all");
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>("all");
  const [search, setSearch] = useState("");

  const activeBulkNotificationFilters = useMemo<
    BulkNotificationFilters | undefined
  >(() => {
    const filters: BulkNotificationFilters = {};
    if (activeTab !== "all") {
      filters.status = activeTab;
    }
    if (channelFilter !== "all") {
      filters.channel = channelFilter;
    }
    return Object.keys(filters).length > 0 ? filters : undefined;
  }, [activeTab, channelFilter]);

  const listQuery = useBulkNotifications(activeBulkNotificationFilters);
  const statsQuery = useBulkNotifications();
  const create = useCreateBulkNotification();
  const update = useUpdateBulkNotification();
  const remove = useDeleteBulkNotification();
  const send = useSendBulkNotification();

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<BulkNotificationFormState>(emptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<BulkNotification | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BulkNotification | null>(null);

  const notifications = listQuery.data ?? [];
  const allNotifications = statsQuery.data ?? [];
  const searchTerm = search.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      notifications.filter(
        (notification) =>
          !searchTerm ||
          notification.title.toLowerCase().includes(searchTerm) ||
          notification.message.toLowerCase().includes(searchTerm),
      ),
    [notifications, searchTerm],
  );

  const stats = useMemo(
    () => ({
      sent: allNotifications.filter((notification) => notification.status === "sent")
        .length,
      drafts: allNotifications.filter((notification) => notification.status === "draft")
        .length,
      cancelled: allNotifications.filter(
        (notification) => notification.status === "cancelled",
      ).length,
      totalRecipients: allNotifications.reduce(
        (sum, notification) => sum + notification.recipient_count,
        0,
      ),
    }),
    [allNotifications],
  );

  const openCreate = () => {
    setEditId(null);
    setForm(emptyForm);
    setShowCreate(true);
  };

  const openEdit = (notification: BulkNotification) => {
    setEditId(notification.id);
    setForm({
      title: notification.title,
      message: notification.message,
      channel: notification.channel,
      target_audience: notification.target_audience,
      scheduled_at: toDateTimeLocalValue(notification.scheduled_at),
      status: notification.status === "cancelled" ? "cancelled" : "draft",
    });
    setShowCreate(true);
  };

  const closeForm = () => {
    setShowCreate(false);
    setEditId(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const title = form.title.trim();
    const message = form.message.trim();
    const scheduledAt = form.scheduled_at.trim();

    if (!title || !message) {
      toast.error(
        t(
          "admin_notifications.title_message_required",
          "Title and message are required.",
        ),
      );
      return;
    }

    const payload: CreateBulkNotificationPayload = {
      title,
      message,
      channel: form.channel,
      target_audience: form.target_audience,
      scheduled_at: scheduledAt,
    };

    try {
      if (editId) {
        const updatePayload: { id: string } & UpdateBulkNotificationPayload = {
          id: editId,
          ...payload,
          status: form.status,
        };
        await update.mutateAsync(updatePayload);
        toast.success(
          t("admin_notifications.updated", "Notification updated."),
        );
      } else {
        await create.mutateAsync(payload);
        toast.success(
          t("admin_notifications.created", "Notification created."),
        );
      }
      closeForm();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? mutationErrorMessage(
              error,
              t("admin_notifications.save_failed", "Failed to save notification."),
            )
          : t("admin_notifications.save_failed", "Failed to save notification."),
      );
    }
  };

  const handleSend = async (notification: BulkNotification) => {
    try {
      const result = await send.mutateAsync(notification.id);
      toast.success(
        t(
          "admin_notifications.sent_to_recipients",
          "Notification sent to {{count}} recipients.",
          {
            count: result.delivered_count,
          },
        ),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? mutationErrorMessage(
              error,
              t("admin_notifications.send_failed", "Failed to send notification."),
            )
          : t("admin_notifications.send_failed", "Failed to send notification."),
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const deletedId = await remove.mutateAsync(deleteTarget.id);
      toast.success(t("admin_notifications.deleted", "Notification deleted."));
      if (detailItem?.id === deletedId) {
        setDetailItem(null);
      }
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? mutationErrorMessage(
              error,
              t("admin_notifications.delete_failed", "Failed to delete notification."),
            )
          : t("admin_notifications.delete_failed", "Failed to delete notification."),
      );
    }
  };

  if (listQuery.isLoading || statsQuery.isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (listQuery.isError || statsQuery.isError) {
    return (
      <ErrorState
        message={t(
          "admin_notifications.load_failed",
          "Failed to load bulk notifications.",
        )}
        onRetry={() => {
          void listQuery.refetch();
          void statsQuery.refetch();
        }}
      />
    );
  }

  const summaryItems = [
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
  ] as const;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip
        items={summaryItems.map((item) => ({ ...item }))}
        leading={TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {t(tab.labelKey, tab.fallback)}
          </button>
        ))}
      />

      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 shrink-0">
          <h2 className="text-xl font-bold text-gray-900">
            {t("admin_notifications.bulk_notifications", "Bulk Notifications")}
          </h2>
          <button
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            {t("admin_notifications.compose", "Compose")}
          </button>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-3 shrink-0 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="relative">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder={t(
                "admin_notifications.search_placeholder",
                "Search notifications...",
              )}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={channelFilter}
            onChange={(event) => {
              const nextChannel = event.target.value;
              if (nextChannel === "all") {
                setChannelFilter("all");
                return;
              }
              if (isBulkNotificationChannel(nextChannel)) {
                setChannelFilter(nextChannel);
              }
            }}
            className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            aria-label={t(
              "admin_notifications.channel_filter",
              "Channel filter",
            )}
          >
            <option value="all">
              {t("admin_notifications.channels.all", "All channels")}
            </option>
            {CHANNEL_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.labelKey, option.fallback)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-h-0 overflow-auto space-y-3">
          {filtered.length > 0 ? (
            filtered.map((notification) => {
              const ChannelIcon = CHANNEL_ICON[notification.channel];
              const deliveredPercent =
                notification.recipient_count > 0
                  ? Math.round(
                      (notification.delivered_count /
                        notification.recipient_count) *
                        100,
                    )
                  : 0;

              return (
                <div
                  key={notification.id}
                  className="border border-gray-100 rounded-xl p-4 hover:bg-gray-50/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <ChannelIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-medium text-gray-900 text-sm truncate">
                            {notification.title}
                          </h3>
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_BADGE[notification.status]}`}
                          >
                            {t(
                              `admin_notifications.status.${notification.status}`,
                              formatStatus(notification.status),
                            )}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                          {notification.message}
                        </p>
                        <div className="flex items-center gap-3 mt-2 text-xs text-gray-400 flex-wrap">
                          <span>
                            {t("admin_notifications.channel", "Channel")}:{" "}
                            {t(
                              `admin_notifications.channels.${notification.channel}`,
                              notification.channel,
                            )}
                          </span>
                          <span>
                            {t("admin_notifications.audience", "Audience")}:{" "}
                            {t(
                              `admin_notifications.audience.${notification.target_audience}`,
                              notification.target_audience,
                            )}
                          </span>
                          <span>
                            {t("admin_notifications.recipients", "Recipients")}:{" "}
                            {notification.recipient_count.toLocaleString()}
                          </span>
                          {notification.sent_at && (
                            <span>
                              {t("admin_notifications.sent", "Sent")}:{" "}
                              {formatDateTime(
                                notification.sent_at,
                                t("common.empty_dash", "-"),
                              )}
                            </span>
                          )}
                          {notification.scheduled_at && !notification.sent_at && (
                            <span>
                              {t("admin_notifications.scheduled", "Scheduled")}:{" "}
                              {formatDateTime(
                                notification.scheduled_at,
                                t("common.empty_dash", "-"),
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => setDetailItem(notification)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                        aria-label={t("common.view", "View")}
                      >
                        <Eye className="w-4 h-4 text-gray-500" />
                      </button>
                      {canSendNotification(notification.status) && (
                        <button
                          onClick={() => void handleSend(notification)}
                          disabled={send.isPending}
                          className="p-1.5 hover:bg-emerald-50 rounded-lg disabled:opacity-50"
                          aria-label={t(
                            "admin_notifications.send_notification",
                            "Send notification",
                          )}
                        >
                          {send.isPending ? (
                            <Loader2 className="w-4 h-4 text-emerald-500 animate-spin" />
                          ) : (
                            <Send className="w-4 h-4 text-emerald-500" />
                          )}
                        </button>
                      )}
                      {canEditNotification(notification.status) && (
                        <button
                          onClick={() => openEdit(notification)}
                          className="p-1.5 hover:bg-indigo-50 rounded-lg"
                          aria-label={t("common.edit", "Edit")}
                        >
                          <Pencil className="w-4 h-4 text-indigo-500" />
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteTarget(notification)}
                        className="p-1.5 hover:bg-red-50 rounded-lg"
                        aria-label={t("common.delete", "Delete")}
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                  {notification.status === "sent" &&
                    notification.recipient_count > 0 && (
                      <div className="mt-3 flex items-center gap-2">
                        <div className="flex-1 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${deliveredPercent}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-400 shrink-0">
                          {t(
                            "admin_notifications.delivered_progress",
                            "{{delivered}}/{{total}} delivered",
                            {
                              delivered:
                                notification.delivered_count.toLocaleString(),
                              total: notification.recipient_count.toLocaleString(),
                            },
                          )}
                        </span>
                      </div>
                    )}
                </div>
              );
            })
          ) : (
            <div className="py-12 text-center text-gray-400 border border-dashed border-gray-200 rounded-xl">
              {channelFilter !== "all"
                ? t(
                    "admin_notifications.none_found_for_channel",
                    "No notifications match this channel.",
                  )
                : t("admin_notifications.none_found", "No notifications found")}
            </div>
          )}
        </div>
      </div>

      {detailItem && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">
                  {t(
                    "admin_notifications.notification_details",
                    "Notification Details",
                  )}
                </h2>
                <button
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                  aria-label={t("common.close", "Close")}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailItem.title}</div>
              <span className="inline-flex mt-2 px-2.5 py-1 rounded-full text-xs font-medium bg-white/20">
                {t(
                  `admin_notifications.status.${detailItem.status}`,
                  formatStatus(detailItem.status),
                )}
              </span>
            </div>
            <div className="p-6 space-y-5">
              <div>
                <span className="text-gray-400 text-xs uppercase block mb-1">
                  {t("admin_notifications.message", "Message")}
                </span>
                <p className="text-sm text-gray-700 bg-gray-50 p-4 rounded-xl whitespace-pre-wrap">
                  {detailItem.message}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                {[
                  {
                    label: t("admin_notifications.channel", "Channel"),
                    value: t(
                      `admin_notifications.channels.${detailItem.channel}`,
                      detailItem.channel,
                    ),
                  },
                  {
                    label: t("admin_notifications.target_audience", "Target Audience"),
                    value: t(
                      `admin_notifications.audience.${detailItem.target_audience}`,
                      detailItem.target_audience,
                    ),
                  },
                  {
                    label: t("admin_notifications.recipients", "Recipients"),
                    value: detailItem.recipient_count,
                  },
                  {
                    label: t("admin_notifications.delivered", "Delivered"),
                    value: detailItem.delivered_count,
                  },
                  {
                    label: t("admin_notifications.failed", "Failed"),
                    value: detailItem.failed_count,
                  },
                  {
                    label: t("admin_notifications.scheduled_at", "Scheduled At"),
                    value: formatDateTime(detailItem.scheduled_at, ""),
                  },
                  {
                    label: t("admin_notifications.sent_at", "Sent At"),
                    value: formatDateTime(detailItem.sent_at, ""),
                  },
                  {
                    label: t("admin_notifications.created_by", "Created By"),
                    value: detailItem.created_by ?? "",
                  },
                ]
                  .filter((field) => field.value !== null && field.value !== "")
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

      {showCreate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
              <h3 className="font-bold text-lg">
                {editId
                  ? t("admin_notifications.edit_notification", "Edit Notification")
                  : t(
                      "admin_notifications.compose_notification",
                      "Compose Notification",
                    )}
              </h3>
              <button
                type="button"
                onClick={closeForm}
                className="p-1 hover:bg-gray-100 rounded-lg"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("admin_notifications.title", "Title")} *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("admin_notifications.message", "Message")} *
                </label>
                <textarea
                  required
                  rows={4}
                  value={form.message}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      message: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("admin_notifications.channel", "Channel")}
                  </label>
                  <select
                    value={form.channel}
                    onChange={(event) => {
                      const nextChannel = event.target.value;
                      if (!isBulkNotificationChannel(nextChannel)) {
                        return;
                      }
                      setForm((current) => ({
                        ...current,
                        channel: nextChannel,
                      }));
                    }}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {CHANNEL_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.labelKey, option.fallback)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("admin_notifications.audience", "Audience")}
                  </label>
                  <select
                    value={form.target_audience}
                    onChange={(event) => {
                      const nextAudience = event.target.value;
                      if (!isBulkNotificationAudience(nextAudience)) {
                        return;
                      }
                      setForm((current) => ({
                        ...current,
                        target_audience: nextAudience,
                      }));
                    }}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {AUDIENCE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.labelKey, option.fallback)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {editId && (
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("admin_notifications.status_label", "Status")}
                  </label>
                  <select
                    value={form.status}
                    onChange={(event) => {
                      const nextStatus = event.target.value;
                      if (nextStatus !== "draft" && nextStatus !== "cancelled") {
                        return;
                      }
                      setForm((current) => ({
                        ...current,
                        status: nextStatus,
                      }));
                    }}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {EDITABLE_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.labelKey, option.fallback)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("admin_notifications.schedule_optional", "Schedule (optional)")}
                </label>
                <input
                  type="datetime-local"
                  value={form.scheduled_at}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      scheduled_at: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t sticky bottom-0 bg-white rounded-b-2xl">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={create.isPending || update.isPending}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 disabled:opacity-50 flex items-center gap-2"
              >
                {(create.isPending || update.isPending) && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {editId ? t("common.update", "Update") : t("common.create", "Create")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("admin_notifications.delete_notification", "Delete Notification")}
        message={t(
          "admin_notifications.delete_confirm",
          "This will permanently remove {{title}}.",
          {
            title: deleteTarget?.title ?? t("admin_notifications.this_notification", "this notification"),
          },
        )}
        confirmLabel={t("common.delete", "Delete")}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={remove.isPending}
      />
    </motion.div>
  );
}
