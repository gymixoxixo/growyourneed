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
  useDeleteTeacherNotification,
  useMarkAllTeacherNotificationsRead,
  useMarkTeacherNotificationRead,
  useTeacherNotifications,
} from "../../hooks/teacher";

interface TeacherNotificationCenterPanelProps {
  variant?: NotificationCenterVariant;
  onClose?: () => void;
}

type TeacherNotificationController = {
  closeDeleteModal: () => void;
  confirmDeleteNotification: () => void;
  deleteNotification: ReturnType<typeof useDeleteTeacherNotification>;
  isError: boolean;
  isLoading: boolean;
  markAllRead: ReturnType<typeof useMarkAllTeacherNotificationsRead>;
  markRead: ReturnType<typeof useMarkTeacherNotificationRead>;
  notificationToDelete: NotificationCenterItem | null;
  notifications: NotificationCenterItem[];
  openLinkedNotification: (href: string) => void;
  refetch: ReturnType<typeof useTeacherNotifications>["refetch"];
  setNotificationToDelete: (notification: NotificationCenterItem | null) => void;
};

function useTeacherNotificationController(
  onClose: TeacherNotificationCenterPanelProps["onClose"],
): TeacherNotificationController {
  const navigate = useNavigate();
  const [notificationToDelete, setNotificationToDelete] = useState<NotificationCenterItem | null>(
    null,
  );
  const { data: notifications = [], isLoading, isError, refetch } = useTeacherNotifications();
  const markRead = useMarkTeacherNotificationRead();
  const markAllRead = useMarkAllTeacherNotificationsRead();
  const deleteNotification = useDeleteTeacherNotification();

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

function TeacherNotificationPanelView({
  controller,
  emptyMessage,
  onClose,
  variant,
}: {
  controller: TeacherNotificationController;
  emptyMessage: string;
  onClose: TeacherNotificationCenterPanelProps["onClose"];
  variant: NotificationCenterVariant;
}) {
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
      onOpenLink={(_notification, href) => controller.openLinkedNotification(href)}
      onRetry={() => {
        controller.refetch();
      }}
      variant={variant}
    />
  );
}

function TeacherNotificationDeleteModal({
  controller,
  t,
}: {
  controller: TeacherNotificationController;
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

export default function TeacherNotificationCenterPanel({
  variant = "embedded",
  onClose,
}: TeacherNotificationCenterPanelProps) {
  const { t } = useTranslation();
  const controller = useTeacherNotificationController(onClose);

  return (
    <>
      <TeacherNotificationPanelView
        controller={controller}
        emptyMessage={t("notifications.teacherEmpty", "No teacher notifications yet")}
        onClose={onClose}
        variant={variant}
      />
      <TeacherNotificationDeleteModal controller={controller} t={t} />
    </>
  );
}
