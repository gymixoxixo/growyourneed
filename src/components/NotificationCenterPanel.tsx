import {
  AlertTriangle,
  Bell,
  CheckCircle,
  Clock,
  Info,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useRealtimeNotifications,
} from "../hooks/admin-school/useNotifications";

const timeAgo = (dateStr: string) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

const getIcon = (type: string) => {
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

export default function NotificationCenterPanel({
  variant = "embedded",
  onClose,
}: {
  variant?: "embedded" | "drawer";
  onClose?: () => void;
}) {
  const { t } = useTranslation();
  const { data: notifications = [], isLoading } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  useRealtimeNotifications();

  const isDrawer = variant === "drawer";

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
              onClick={onClose}
              aria-label="Close notifications"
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
                Inbox
              </p>
              <h3 className="text-lg font-black tracking-tight text-slate-950">
                Notifications
              </h3>
            </div>
          </div>
        </div>
      )}

      <div className={`flex-1 overflow-y-auto p-4 ${isDrawer ? "space-y-4" : "space-y-3 bg-white/30"}`}>
        {isLoading ? (
          <div className="flex h-32 items-center justify-center text-gray-400">
            Loading...
          </div>
        ) : notifications.length > 0 ? (
          notifications.map((notification) => (
            <div
              key={notification.id}
              onClick={() => !notification.read && markRead.mutate(notification.id)}
              className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                notification.read
                  ? "border-white/20 bg-white/40 hover:bg-white/60 hover:shadow-md"
                  : "border-indigo-200/60 bg-white/90 shadow-[0_4px_20px_rgba(79,70,229,0.15)] hover:bg-white hover:scale-[1.01]"
              }`}
            >
              <div className="flex gap-4">
                <div className="mt-1 shrink-0">{getIcon(notification.type)}</div>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center justify-between">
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
                        aria-label="Unread"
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
            </div>
          ))
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-gray-400">
            <Bell className="h-12 w-12 opacity-20" />
            <p>{t("admin_ops.no_notifications")}</p>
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
          onClick={() => markAllRead.mutate()}
          disabled={markAllRead.isPending}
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
