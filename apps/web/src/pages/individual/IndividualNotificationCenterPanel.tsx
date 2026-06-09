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
  useDeleteIndividualNotification,
  useIndividualNotifications,
  useMarkAllIndividualNotificationsRead,
  useMarkIndividualNotificationRead,
} from "../../hooks/individual";

interface IndividualNotificationCenterPanelProps {
  variant?: NotificationCenterVariant;
  onClose?: () => void;
}

type IndividualNotificationController = {
  closeDeleteModal: () => void;
  confirmDeleteNotification: () => void;
  deleteNotification: ReturnType<typeof useDeleteIndividualNotification>;
  isError: boolean;
  isLoading: boolean;
  markAllRead: ReturnType<typeof useMarkAllIndividualNotificationsRead>;
  markRead: ReturnType<typeof useMarkIndividualNotificationRead>;
  notificationToDelete: NotificationCenterItem | null;
  notifications: NotificationCenterItem[];
  openLinkedNotification: (href: string) => void;
  refetch: ReturnType<typeof useIndividualNotifications>["refetch"];
  setNotificationToDelete: (notification: NotificationCenterItem | null) => void;
};

function useIndividualNotificationController(
  onClose: IndividualNotificationCenterPanelProps["onClose"],
): IndividualNotificationController {
  const navigate = useNavigate();
  const [notificationToDelete, setNotificationToDelete] = useState<NotificationCenterItem | null>(
    null,
  );
  const { data: notifications = [], isLoading, isError, refetch } = useIndividualNotifications();
  const markRead = useMarkIndividualNotificationRead();
  const markAllRead = useMarkAllIndividualNotificationsRead();
  const deleteNotification = useDeleteIndividualNotification();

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

function IndividualNotificationPanelView({
  controller,
  emptyMessage,
  onClose,
  variant,
}: {
  controller: IndividualNotificationController;
  emptyMessage: string;
  onClose: IndividualNotificationCenterPanelProps["onClose"];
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

function IndividualNotificationDeleteModal({
  controller,
  t,
}: {
  controller: IndividualNotificationController;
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

export default function IndividualNotificationCenterPanel({
  variant = "embedded",
  onClose,
}: IndividualNotificationCenterPanelProps) {
  const { t } = useTranslation();
  const controller = useIndividualNotificationController(onClose);

  return (
    <>
      <IndividualNotificationPanelView
        controller={controller}
        emptyMessage={t("notifications.individualEmpty", "No individual notifications yet")}
        onClose={onClose}
        variant={variant}
      />
      <IndividualNotificationDeleteModal controller={controller} t={t} />
    </>
  );
}
