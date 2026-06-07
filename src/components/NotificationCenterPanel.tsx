import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CheckCircle,
  Clock,
  Info,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import ConfirmModal from "./ConfirmModal";
import {
  useDeleteNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useRealtimeNotifications,
} from "../hooks/admin-school/useNotifications";
import type { NotificationItem } from "../../shared/notifications";

export type NotificationCenterVariant = "embedded" | "drawer";

export type NotificationCenterItem = NotificationItem;

interface NotificationCenterPanelViewProps {
  variant?: NotificationCenterVariant;
  onClose?: () => void;
  notifications: NotificationCenterItem[];
  isLoading: boolean;
  isError: boolean;
  markReadPendingId: string | null;
  markAllReadPending: boolean;
  deletePendingId?: string | null;
  onRetry: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDelete?: (notification: NotificationCenterItem) => void;
  onOpenLink?: (notification: NotificationCenterItem, href: string) => void;
  emptyMessage?: string;
}

const timeAgo = (dateStr: string) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

const getIcon = (type: NotificationCenterItem["type"]) => {
  switch (type) {
    case "success":
      return <CheckCircle className="h-5 w-5 text-green-500" />;
    case "warning":
      return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
    case "error":
      return <X className="h-5 w-5 text-red-500" />;
    default:
      return <Info className="h-5 w-5 text-blue-500" />;
  }
};

export const getSafeNotificationLink = (
  link: string | null | undefined,
): string | null => {
  const trimmed = link?.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return null;
  }

  return null;
};

export const isExternalNotificationLink = (href: string) =>
  href.startsWith("http://") || href.startsWith("https://");

const openNotificationLink = (href: string) => {
  if (isExternalNotificationLink(href)) {
    window.open(href, "_blank", "noopener,noreferrer");
    return;
  }

  window.location.assign(href);
};

export default function NotificationCenterPanel({
  variant = "embedded",
  onClose,
}: {
  variant?: NotificationCenterVariant;
  onClose?: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [notificationToDelete, setNotificationToDelete] =
    useState<NotificationCenterItem | null>(null);
  const {
    data: notifications = [],
    isLoading,
    isError,
    refetch,
  } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const deleteNotification = useDeleteNotification();

  useRealtimeNotifications();

  const closeDeleteModal = () => {
    if (!deleteNotification.isPending) {
      setNotificationToDelete(null);
    }
  };

  const confirmDeleteNotification = () => {
    if (!notificationToDelete) {
      return;
    }

    deleteNotification.mutate(notificationToDelete.id, {
      onSuccess: () => {
        setNotificationToDelete(null);
      },
    });
  };

  const openLinkedNotification = (href: string) => {
    const safeHref = getSafeNotificationLink(href);
    if (!safeHref) {
      return;
    }

    if (isExternalNotificationLink(safeHref)) {
      window.open(safeHref, "_blank", "noopener,noreferrer");
      return;
    }

    onClose?.();
    navigate(safeHref);
  };

  return (
    <>
      <NotificationCenterPanelView
        variant={variant}
        onClose={onClose}
        notifications={notifications}
        isLoading={isLoading}
        isError={isError}
        markReadPendingId={
          markRead.isPending ? markRead.variables ?? null : null
        }
        markAllReadPending={markAllRead.isPending}
        deletePendingId={
          deleteNotification.isPending
            ? deleteNotification.variables ?? null
            : null
        }
        onRetry={() => {
          void refetch();
        }}
        onMarkRead={(id) => markRead.mutate(id)}
        onMarkAllRead={() => markAllRead.mutate()}
        onDelete={(notification) => setNotificationToDelete(notification)}
        onOpenLink={(_notification, href) => openLinkedNotification(href)}
      />
      <ConfirmModal
        isOpen={Boolean(notificationToDelete)}
        title={t("notifications.deleteTitle", "Delete notification")}
        message={t("notifications.deleteMessage", {
          title: notificationToDelete?.title ?? "",
          defaultValue:
            "Delete this notification? This removes it from your notification center.",
        })}
        confirmLabel={t("notifications.deleteConfirm", "Delete notification")}
        loading={deleteNotification.isPending}
        onConfirm={confirmDeleteNotification}
        onCancel={closeDeleteModal}
      />
    </>
  );
}

export function NotificationCenterPanelView({
  variant = "embedded",
  onClose,
  notifications,
  isLoading,
  isError,
  markReadPendingId,
  markAllReadPending,
  deletePendingId = null,
  onRetry,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onOpenLink,
  emptyMessage,
}: NotificationCenterPanelViewProps) {
  const { t } = useTranslation();
  const isDrawer = variant === "drawer";
  const hasUnreadNotifications = notifications.some(
    (notification) => !notification.read,
  );

  return (
    <div className="flex h-full flex-col">
      {isDrawer ? (
        <div className="flex items-center justify-between border-b border-white/20 bg-white/40 p-6 text-indigo-950 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Bell className="h-6 w-6 text-indigo-600 drop-shadow-sm" />
            <h2 className="text-xl font-bold">{t("subnav.notifications")}</h2>
          </div>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label={t("notifications.close", "Close notifications")}
              className="btn-magnetic rounded-full bg-white/20 p-2 shadow-sm transition-colors hover:bg-white/60"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : (
        <div className="border-b border-slate-200/80 bg-white/80 px-6 py-5 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                {t("notifications.inbox", "Inbox")}
              </p>
              <h3 className="text-lg font-black tracking-tight text-slate-950">
                {t("subnav.notifications", "Notifications")}
              </h3>
            </div>
          </div>
        </div>
      )}

      <div className={`flex-1 overflow-y-auto p-4 ${isDrawer ? "space-y-4" : "space-y-3 bg-white/30"}`}>
        {isLoading ? (
          <div className="flex h-32 items-center justify-center text-gray-400">
            {t("common.loading", "Loading...")}
          </div>
        ) : isError ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center text-gray-500">
            <Bell className="h-12 w-12 opacity-20" />
            <div>
              <p className="text-sm font-semibold text-gray-700">
                {t(
                  "notifications.unavailable",
                  "Notifications are unavailable",
                )}
              </p>
              <p className="mt-1 text-xs text-gray-400">
                {t(
                  "notifications.tryAgain",
                  "Refresh the panel to try again.",
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 transition hover:bg-gray-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {t("common.retry", "Retry")}
            </button>
          </div>
        ) : notifications.length > 0 ? (
          notifications.map((notification) => (
            <NotificationCard
              key={notification.id}
              notification={notification}
              markReadPendingId={markReadPendingId}
              deletePendingId={deletePendingId}
              onMarkRead={onMarkRead}
              onDelete={onDelete}
              onOpenLink={onOpenLink}
            />
          ))
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-gray-400">
            <Bell className="h-12 w-12 opacity-20" />
            <p>{emptyMessage || t("admin_ops.no_notifications")}</p>
          </div>
        )}
      </div>

      <div
        className={`border-t p-4 ${
          isDrawer
            ? "border-white/30 bg-white/20 backdrop-blur-sm"
            : "border-slate-200/80 bg-white/70"
        }`}
      >
        <button
          type="button"
          onClick={onMarkAllRead}
          disabled={markAllReadPending || !hasUnreadNotifications}
          className={`btn-magnetic w-full rounded-xl py-3 font-bold transition-all disabled:opacity-50 ${
            isDrawer
              ? "border border-white/60 bg-white/80 text-indigo-700 shadow-sm hover:bg-white hover:shadow-md"
              : "bg-slate-900 text-white shadow-sm hover:bg-slate-800"
          }`}
        >
          {t("notifications.markAllRead", "Mark All Read")}
        </button>
      </div>
    </div>
  );
}

function NotificationContent({
  notification,
}: {
  notification: NotificationCenterItem;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex gap-4">
      <div className="mt-1 shrink-0">{getIcon(notification.type)}</div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center justify-between gap-3">
          <h3
            className={`truncate font-semibold ${
              notification.read ? "text-gray-700" : "text-gray-900"
            }`}
          >
            {notification.title}
          </h3>
          {!notification.read ? (
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-blue-500"
              aria-label={t(
                "notifications.unread",
                "Unread notification",
              )}
            />
          ) : null}
        </div>
        <p className="mb-2 line-clamp-2 text-sm text-gray-500">
          {notification.message}
        </p>
        <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-gray-400">
          <Clock className="h-3 w-3" />
          {timeAgo(notification.created_at)}
        </div>
      </div>
    </div>
  );
}

function NotificationCard({
  notification,
  markReadPendingId,
  deletePendingId,
  onMarkRead,
  onDelete,
  onOpenLink,
}: {
  notification: NotificationCenterItem;
  markReadPendingId: string | null;
  deletePendingId: string | null;
  onMarkRead: (id: string) => void;
  onDelete?: (notification: NotificationCenterItem) => void;
  onOpenLink?: (notification: NotificationCenterItem, href: string) => void;
}) {
  const { t } = useTranslation();
  const isMarkingRead = markReadPendingId === notification.id;
  const isDeleting = deletePendingId === notification.id;
  const safeLink = getSafeNotificationLink(notification.link);
  const deleteLabel = t("notifications.deleteOne", {
    title: notification.title,
    defaultValue: `Delete ${notification.title}`,
  });
  const openLabel = t("notifications.openLink", {
    title: notification.title,
    defaultValue: `Open ${notification.title}`,
  });
  const cardClass = notification.read
    ? "rounded-2xl border border-white/20 bg-white/40 p-4 transition-all hover:bg-white/60 hover:shadow-md"
    : "rounded-2xl border border-indigo-200/60 bg-white/90 p-4 shadow-[0_4px_20px_rgba(79,70,229,0.15)] transition-all hover:scale-[1.01] hover:bg-white";

  return (
    <div className={cardClass}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {notification.read ? (
            <NotificationContent notification={notification} />
          ) : (
            <button
              type="button"
              onClick={() => onMarkRead(notification.id)}
              disabled={isMarkingRead || isDeleting}
              className="w-full cursor-pointer text-left disabled:cursor-wait disabled:opacity-70"
            >
              <NotificationContent notification={notification} />
            </button>
          )}
        </div>
        {safeLink || onDelete ? (
          <div className="mt-0.5 flex shrink-0 flex-col items-center gap-2">
            {safeLink ? (
              <button
                type="button"
                aria-label={openLabel}
                title={openLabel}
                onClick={() => {
                  if (!notification.read) {
                    onMarkRead(notification.id);
                  }

                  if (onOpenLink) {
                    onOpenLink(notification, safeLink);
                  } else {
                    openNotificationLink(safeLink);
                  }
                }}
                disabled={isDeleting}
                className="btn-magnetic inline-flex h-8 w-8 items-center justify-center rounded-full border border-indigo-100 bg-white/80 text-indigo-500 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-wait disabled:opacity-60"
              >
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                aria-label={deleteLabel}
                title={deleteLabel}
                onClick={() => onDelete(notification)}
                disabled={isDeleting}
                className="btn-magnetic inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/70 text-slate-400 shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-wait disabled:opacity-60"
              >
                {isDeleting ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
