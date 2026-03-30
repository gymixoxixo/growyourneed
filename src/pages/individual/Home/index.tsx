import {
  Bell,
  Brain,
  Clock3,
  CreditCard,
  FileText,
  LifeBuoy,
  Loader2,
} from "lucide-react";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "../../../hooks/admin-school/useNotifications";
import { useIndividualOverview } from "../../../hooks/individual";
import {
  EmptyState,
  formatDate,
  formatRelativeTime,
  MetricCard,
  SectionCard,
  SectionHeader,
  StatusPill,
} from "../ui";

type HomeTab = "overview" | "activity" | "notifications";

const getTab = (): HomeTab => {
  const slug = window.location.pathname.split("/").filter(Boolean)[2];
  if (slug === "activity" || slug === "notifications") {
    return slug;
  }
  return "overview";
};

const statusToneMap = {
  active: "emerald",
  trial: "amber",
  suspended: "rose",
  cancelled: "slate",
} as const;

export default function IndividualHome() {
  const tab = getTab();
  const { data, isLoading, isError } = useIndividualOverview();
  const { data: notifications = [], isLoading: notificationsLoading } =
    useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <EmptyState
          title="Home is unavailable"
          description="We couldn't load your dashboard right now. Refresh the page to try again."
        />
      </div>
    );
  }

  const unreadCount = notifications.filter((item) => !item.read).length;

  if (tab === "activity") {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        <SectionCard>
          <SectionHeader
            title="Recent Activity"
            subtitle="Everything that changed in your workspace, newest first."
          />

          {data.recent_activity.length === 0 ? (
            <EmptyState
              title="No activity yet"
              description="Your timeline will fill in as you upload documents, use the AI assistant, and manage support tickets."
            />
          ) : (
            <div className="space-y-3">
              {data.recent_activity.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">
                        {item.action.replace(/_/g, " ")}
                      </p>
                      <p className="mt-1 text-sm text-slate-700">
                        {item.details || "A workspace event was recorded."}
                      </p>
                    </div>
                    <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                      {formatRelativeTime(item.created_at)}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <StatusPill
                      label={item.entity_type || "event"}
                      tone="slate"
                    />
                    <span>{formatDate(item.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    );
  }

  if (tab === "notifications") {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        <SectionCard>
          <SectionHeader
            title="Notifications"
            subtitle="Important account, billing, and AI updates for your personal dashboard."
            action={
              unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={() => markAllRead.mutate()}
                  disabled={markAllRead.isPending}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  Mark all read
                </button>
              ) : null
            }
          />

          {notificationsLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
            </div>
          ) : notifications.length === 0 ? (
            <EmptyState
              title="No notifications"
              description="When something important happens in your workspace, it will show up here."
            />
          ) : (
            <div className="space-y-3">
              {notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (!item.read) {
                      markRead.mutate(item.id);
                    }
                  }}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    item.read
                      ? "border-slate-100 bg-white hover:border-slate-200"
                      : "border-indigo-100 bg-indigo-50/70 shadow-sm"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {item.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {item.message}
                      </p>
                    </div>
                    <div className="shrink-0 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                      {formatRelativeTime(item.created_at)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={FileText}
          label="Documents"
          value={data.counts.documents}
          hint="Files and notes in your workspace"
          tone="indigo"
        />
        <MetricCard
          icon={LifeBuoy}
          label="Open Tickets"
          value={data.counts.open_tickets}
          hint="Support requests still in progress"
          tone="amber"
        />
        <MetricCard
          icon={Bell}
          label="Unread Alerts"
          value={data.counts.unread_notifications}
          hint="Notifications waiting for you"
          tone="rose"
        />
        <MetricCard
          icon={Brain}
          label="AI Chats"
          value={data.counts.ai_conversations}
          hint="Saved assistant conversations"
          tone="emerald"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.4fr,0.9fr]">
        <SectionCard>
          <SectionHeader
            title="Account Snapshot"
            subtitle="Your personal self-service environment uses the same production shell as the admin suite, tailored for an individual account."
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-indigo-500">
                Account
              </p>
              <h3 className="mt-2 text-xl font-black tracking-tight text-slate-900">
                {data.account.display_name}
              </h3>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <StatusPill
                  label={data.account.plan}
                  tone="indigo"
                />
                <StatusPill
                  label={data.account.status}
                  tone={statusToneMap[data.account.status]}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                Membership
              </p>
              <div className="mt-2 text-2xl font-black tracking-tight text-slate-900">
                {data.member_since.days} day{data.member_since.days === 1 ? "" : "s"}
              </div>
              <p className="mt-2 text-sm text-slate-500">
                Joined on {formatDate(data.member_since.created_at)}
              </p>
            </div>
          </div>
        </SectionCard>

        <SectionCard>
          <SectionHeader
            title="Quick Facts"
            subtitle="Useful account details at a glance."
          />

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                Primary Email
              </p>
              <p className="mt-2 text-sm font-semibold text-slate-900">
                {data.account.billing_email}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                Training Sources
              </p>
              <p className="mt-2 text-sm font-semibold text-slate-900">
                {data.counts.training_sources}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">
                Billing Status
              </p>
              <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CreditCard className="h-4 w-4 text-indigo-500" />
                {data.account.plan} plan, {data.account.status}
              </div>
            </div>
          </div>
        </SectionCard>
      </div>

      <SectionCard>
        <SectionHeader
          title="Latest Activity"
          subtitle="A quick feed of what just happened in your account."
        />

        {data.recent_activity.length === 0 ? (
          <EmptyState
            title="No recent activity"
            description="Once you start using your dashboard, your latest actions will appear here."
          />
        ) : (
          <div className="space-y-3">
            {data.recent_activity.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill
                      label={item.action.replace(/_/g, " ")}
                      tone="slate"
                    />
                    {item.entity_type ? (
                      <span className="text-xs font-medium text-slate-500">
                        {item.entity_type}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-sm text-slate-700">
                    {item.details || "A workspace event was recorded."}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                  <Clock3 className="h-4 w-4" />
                  {formatRelativeTime(item.created_at)}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
