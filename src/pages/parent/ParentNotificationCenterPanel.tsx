import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import ConfirmModal from "../../components/ConfirmModal";
import {
  getSafeNotificationLink,
  isExternalNotificationLink,
  NotificationCenterPanelView,
  type NotificationCenterItem,
  type NotificationCenterVariant,
} from "../../components/NotificationCenterPanel";
import {
  useDeleteParentNotification,
  useMarkAllParentNotificationsRead,
  useMarkParentNotificationRead,
  useParentNotifications,
} from "../../hooks/parent";

interface ParentNotificationCenterPanelProps {
  variant?: NotificationCenterVariant;
  onClose?: () => void;
}

export default function ParentNotificationCenterPanel({
  variant = "embedded",
  onClose,
}: ParentNotificationCenterPanelProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [notificationToDelete, setNotificationToDelete] =
    useState<NotificationCenterItem | null>(null);
  const {
    data: notifications = [],
    isLoading,
    isError,
    refetch,
  } = useParentNotifications();
  const markRead = useMarkParentNotificationRead();
  const markAllRead = useMarkAllParentNotificationsRead();
  const deleteNotification = useDeleteParentNotification();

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
        emptyMessage={t(
          "notifications.parentEmpty",
          "No parent notifications yet",
        )}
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
