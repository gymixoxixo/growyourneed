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
  useDeleteStudentNotification,
  useMarkAllStudentNotificationsRead,
  useMarkStudentNotificationRead,
  useStudentNotifications,
} from "../../hooks/student";

interface StudentNotificationCenterPanelProps {
  variant?: NotificationCenterVariant;
  onClose?: () => void;
}

type StudentNotificationController = {
  closeDeleteModal: () => void;
  confirmDeleteNotification: () => void;
  deleteNotification: ReturnType<typeof useDeleteStudentNotification>;
  isError: boolean;
  isLoading: boolean;
  markAllRead: ReturnType<typeof useMarkAllStudentNotificationsRead>;
  markRead: ReturnType<typeof useMarkStudentNotificationRead>;
  notificationToDelete: NotificationCenterItem | null;
  notifications: NotificationCenterItem[];
  openLinkedNotification: (href: string) => void;
  refetch: ReturnType<typeof useStudentNotifications>["refetch"];
  setNotificationToDelete: (notification: NotificationCenterItem | null) => void;
};

function useStudentNotificationController(
  onClose: StudentNotificationCenterPanelProps["onClose"],
): StudentNotificationController {
  const navigate = useNavigate();
  const [notificationToDelete, setNotificationToDelete] = useState<NotificationCenterItem | null>(
    null,
  );
  const { data: notifications = [], isLoading, isError, refetch } = useStudentNotifications();
  const markRead = useMarkStudentNotificationRead();
  const markAllRead = useMarkAllStudentNotificationsRead();
  const deleteNotification = useDeleteStudentNotification();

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

function StudentNotificationPanelView({
  controller,
  emptyMessage,
  onClose,
  variant,
}: {
  controller: StudentNotificationController;
  emptyMessage: string;
  onClose: StudentNotificationCenterPanelProps["onClose"];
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

function StudentNotificationDeleteModal({
  controller,
  t,
}: {
  controller: StudentNotificationController;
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

export default function StudentNotificationCenterPanel({
  variant = "embedded",
  onClose,
}: StudentNotificationCenterPanelProps) {
  const { t } = useTranslation();
  const controller = useStudentNotificationController(onClose);

  return (
    <>
      <StudentNotificationPanelView
        controller={controller}
        emptyMessage={t("notifications.studentEmpty", "No student notifications yet")}
        onClose={onClose}
        variant={variant}
      />
      <StudentNotificationDeleteModal controller={controller} t={t} />
    </>
  );
}
