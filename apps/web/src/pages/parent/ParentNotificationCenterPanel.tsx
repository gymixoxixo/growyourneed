import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import ConfirmModal from "../../components/ConfirmModal";
import {
  getSafeNotificationLink,
  isExternalNotificationLink,
  type NotificationCenterItem,
  NotificationCenterPanelView,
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

type ParentNotificationController = {
  closeDeleteModal: () => void;
  confirmDeleteNotification: () => void;
  deleteNotification: ReturnType<typeof useDeleteParentNotification>;
  isError: boolean;
  isLoading: boolean;
  markAllRead: ReturnType<typeof useMarkAllParentNotificationsRead>;
  markRead: ReturnType<typeof useMarkParentNotificationRead>;
  notificationToDelete: NotificationCenterItem | null;
  notifications: NotificationCenterItem[];
  openLinkedNotification: (href: string) => void;
  refetch: ReturnType<typeof useParentNotifications>["refetch"];
  setNotificationToDelete: (notification: NotificationCenterItem | null) => void;
};

function useParentNotificationController(
  onClose: ParentNotificationCenterPanelProps["onClose"],
): ParentNotificationController {
  const navigate = useNavigate();
  const [notificationToDelete, setNotificationToDelete] = useState<NotificationCenterItem | null>(
    null,
  );
  const { data: notifications = [], isLoading, isError, refetch } = useParentNotifications();
  const markRead = useMarkParentNotificationRead();
  const markAllRead = useMarkAllParentNotificationsRead();
  const deleteNotification = useDeleteParentNotification();

  function closeDeleteModal() {
    if (!deleteNotification.isPending) {
      setNotificationToDelete(null);
    }
  }

  function confirmDeleteNotification() {
    if (!notificationToDelete) {
      return;
    }

    deleteNotification.mutate(notificationToDelete.id, {
      onSuccess: () => {
        setNotificationToDelete(null);
      },
    });
  }

  function openLinkedNotification(href: string) {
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
  }

  return {
    closeDeleteModal,
    confirmDeleteNotification,
    deleteNotification,
    isError,
    isLoading,
    markAllRead,
    markRead,
    notificationToDelete,
    notifications,
    openLinkedNotification,
    refetch,
    setNotificationToDelete,
  };
}

function ParentNotificationPanelView({
  controller,
  emptyMessage,
  onClose,
  variant,
}: {
  controller: ParentNotificationController;
  emptyMessage: string;
  onClose: ParentNotificationCenterPanelProps["onClose"];
  variant: NotificationCenterVariant;
}) {
  const { openLinkedNotification } = controller;

  return (
    <NotificationCenterPanelView
      deletePendingId={
        controller.deleteNotification.isPending
          ? (controller.deleteNotification.variables ?? null)
          : null
      }
      emptyMessage={emptyMessage}
      isError={controller.isError}
      isLoading={controller.isLoading}
      markAllReadPending={controller.markAllRead.isPending}
      markReadPendingId={
        controller.markRead.isPending ? (controller.markRead.variables ?? null) : null
      }
      notifications={controller.notifications}
      onClose={onClose}
      onDelete={(notification) => controller.setNotificationToDelete(notification)}
      onMarkAllRead={() => controller.markAllRead.mutate()}
      onMarkRead={(id) => controller.markRead.mutate(id)}
      onOpenLink={(_notification, href) => openLinkedNotification(href)}
      onRetry={() => {
        controller.refetch();
      }}
      variant={variant}
    />
  );
}

function ParentNotificationDeleteModal({
  controller,
  t,
}: {
  controller: ParentNotificationController;
  t: ReturnType<typeof useTranslation>["t"];
}) {
  return (
    <ConfirmModal
      confirmLabel={t("notifications.deleteConfirm", "Delete notification")}
      isOpen={Boolean(controller.notificationToDelete)}
      loading={controller.deleteNotification.isPending}
      message={t("notifications.deleteMessage", {
        title: controller.notificationToDelete?.title ?? "",
        defaultValue: "Delete this notification? This removes it from your notification center.",
      })}
      onCancel={controller.closeDeleteModal}
      onConfirm={controller.confirmDeleteNotification}
      title={t("notifications.deleteTitle", "Delete notification")}
    />
  );
}

export default function ParentNotificationCenterPanel({
  variant = "embedded",
  onClose,
}: ParentNotificationCenterPanelProps) {
  const { t } = useTranslation();
  const controller = useParentNotificationController(onClose);

  return (
    <>
      <ParentNotificationPanelView
        controller={controller}
        emptyMessage={t("notifications.parentEmpty", "No parent notifications yet")}
        onClose={onClose}
        variant={variant}
      />
      <ParentNotificationDeleteModal controller={controller} t={t} />
    </>
  );
}
