import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Brain,
  CheckCircle2,
  Clock3,
  CreditCard,
  FileText,
  LifeBuoy,
  Lightbulb,
  Loader2,
  RefreshCw,
  Target,
  TrendingUp,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ElementType } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  getSafeNotificationLink,
  isExternalNotificationLink,
} from "../../../components/NotificationCenterPanel";
import {
  useDeleteIndividualNotification,
  useIndividualDigitalTwin,
  useIndividualNotifications,
  useIndividualOverview,
  useMarkAllIndividualNotificationsRead,
  useMarkIndividualNotificationRead,
} from "../../../hooks/individual";
import type {
  IndividualNotification,
  IndividualDigitalTwinData,
  IndividualTwinRecommendationPriority,
  IndividualTwinScoreId,
  IndividualTwinScoreStatus,
} from "../../../types/individual";
import {
  EmptyState,
  formatDate,
  formatDateTime,
  formatRelativeTime,
  MetricCard,
  SectionCard,
  SectionHeader,
  StatusPill,
} from "../ui";

type HomeTab =
  | "overview"
  | "today"
  | "insights"
  | "recommendations"
  | "activity"
  | "timeline"
  | "notifications";
type StatusTone = "indigo" | "emerald" | "amber" | "rose" | "sky" | "slate";

const getTab = (pathname: string): HomeTab => {
  const slug = pathname.split("/").filter(Boolean)[2];
  if (
    slug === "today" ||
    slug === "insights" ||
    slug === "recommendations" ||
    slug === "activity" ||
    slug === "timeline" ||
    slug === "notifications"
  ) {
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

const scoreToneMap: Record<IndividualTwinScoreStatus, StatusTone> = {
  strong: "emerald",
  steady: "indigo",
  attention: "amber",
  critical: "rose",
};

const priorityToneMap: Record<IndividualTwinRecommendationPriority, StatusTone> = {
  critical: "rose",
  high: "amber",
  medium: "indigo",
  low: "slate",
};

const scoreIconMap: Record<IndividualTwinScoreId, ElementType> = {
  focus: Target,
  growth: TrendingUp,
  consistency: Activity,
  achievement: CheckCircle2,
  engagement: Brain,
};

function HomeRetryButton({
  label,
  isBusy,
  onClick,
}: {
  label: string;
  isBusy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isBusy}
      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isBusy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <RefreshCw className="h-4 w-4" />
      )}
      {label}
    </button>
  );
}

export default function IndividualHome() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [notificationToDelete, setNotificationToDelete] =
    useState<IndividualNotification | null>(null);
  const tab = getTab(pathname);
  const selectedNotificationId = useMemo(() => {
    const value = new URLSearchParams(search).get("notification")?.trim();
    return value && value.length > 0 ? value : null;
  }, [search]);
  const selectedNotificationRef = useRef<HTMLDivElement>(null);
  const overviewQuery = useIndividualOverview();
  const twinQuery = useIndividualDigitalTwin();
  const {
    data: notifications = [],
    isLoading: notificationsLoading,
    isError: notificationsError,
    isFetching: notificationsFetching,
    refetch: refetchNotifications,
  } = useIndividualNotifications();
  const markRead = useMarkIndividualNotificationRead();
  const markAllRead = useMarkAllIndividualNotificationsRead();
  const deleteNotification = useDeleteIndividualNotification();
  const unreadCount = notifications.filter((item) => !item.read).length;
  useEffect(() => {
    if (tab !== "notifications" || notificationsLoading || !selectedNotificationId) {
      return;
    }

    selectedNotificationRef.current?.scrollIntoView({
      block: "center",
      behavior: "smooth",
    });
  }, [
    notifications.length,
    notificationsLoading,
    selectedNotificationId,
    tab,
  ]);
  const closeNotificationDelete = () => {
    if (!deleteNotification.isPending) {
      setNotificationToDelete(null);
    }
  };
  const confirmNotificationDelete = () => {
    if (!notificationToDelete) {
      return;
    }

    deleteNotification.mutate(notificationToDelete.id, {
      onSuccess: () => {
        setNotificationToDelete(null);
      },
    });
  };
  const openNotificationLink = (notification: IndividualNotification) => {
    const href = getSafeNotificationLink(notification.link);
    if (!href) {
      return;
    }

    if (!notification.read) {
      markRead.mutate(notification.id);
    }

    if (isExternalNotificationLink(href)) {
      window.open(href, "_blank", "noopener,noreferrer");
      return;
    }

    navigate(href);
  };
  const renderTwinContent = (
    render: (twin: IndividualDigitalTwinData) => JSX.Element,
  ) => {
    if (twinQuery.isLoading) {
      return <TwinLoadingState />;
    }

    if (twinQuery.isError || !twinQuery.data) {
      return (
        <EmptyState
          title="Digital twin is unavailable"
          description="We couldn't compute your personal operating-system signals right now."
          action={
            <HomeRetryButton
              label="Retry twin"
              isBusy={twinQuery.isFetching}
              onClick={() => {
                void twinQuery.refetch();
              }}
            />
          }
        />
      );
    }

    return render(twinQuery.data);
  };

  if (tab === "notifications") {
    return (
      <>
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
            ) : notificationsError ? (
              <EmptyState
                title="Notifications are unavailable"
                description="We couldn't load your notifications right now."
                action={
                  <HomeRetryButton
                    label="Retry notifications"
                    isBusy={notificationsFetching}
                    onClick={() => {
                      void refetchNotifications();
                    }}
                  />
                }
              />
            ) : notifications.length === 0 ? (
              <EmptyState
                title="No notifications"
                description="When something important happens in your workspace, it will show up here."
              />
            ) : (
              <div className="space-y-3">
                {notifications.map((item) => {
                  const isMarkingRead =
                    markRead.isPending && markRead.variables === item.id;
                  const isDeleting =
                    deleteNotification.isPending &&
                    deleteNotification.variables === item.id;
                  const safeLink = getSafeNotificationLink(item.link);
                  const isSelectedNotification =
                    item.id === selectedNotificationId;

                  return (
                    <div
                      key={item.id}
                      ref={
                        isSelectedNotification
                          ? selectedNotificationRef
                          : undefined
                      }
                      aria-current={
                        isSelectedNotification ? "true" : undefined
                      }
                      data-selected-notification={
                        isSelectedNotification ? "true" : undefined
                      }
                      className={`rounded-2xl border p-4 transition ${
                        isSelectedNotification
                          ? "border-indigo-300 bg-indigo-100/80 shadow-md ring-2 ring-indigo-200"
                          : item.read
                            ? "border-slate-100 bg-white hover:border-slate-200"
                            : "border-indigo-100 bg-indigo-50/70 shadow-sm"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        {item.read ? (
                          <div className="min-w-0 flex-1 text-start">
                            <p className="text-sm font-bold text-slate-900">
                              {item.title}
                            </p>
                            <p className="mt-1 text-sm text-slate-600">
                              {item.message}
                            </p>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => markRead.mutate(item.id)}
                            disabled={isMarkingRead || isDeleting}
                            className="min-w-0 flex-1 text-start disabled:cursor-wait disabled:opacity-70"
                          >
                            <p className="text-sm font-bold text-slate-900">
                              {item.title}
                            </p>
                            <p className="mt-1 text-sm text-slate-600">
                              {item.message}
                            </p>
                          </button>
                        )}
                        <div className="flex shrink-0 items-start gap-3">
                          <div className="pt-1 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                            {formatRelativeTime(item.created_at)}
                          </div>
                          {safeLink ? (
                            <button
                              type="button"
                              aria-label={`Open ${item.title}`}
                              onClick={() => openNotificationLink(item)}
                              disabled={isDeleting}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-100 bg-white text-indigo-500 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-wait disabled:opacity-60"
                            >
                              <ArrowUpRight
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            aria-label={`Delete ${item.title}`}
                            onClick={() => setNotificationToDelete(item)}
                            disabled={isDeleting}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-wait disabled:opacity-60"
                          >
                            {isDeleting ? (
                              <Loader2
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Trash2
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>
        <ConfirmModal
          isOpen={Boolean(notificationToDelete)}
          title="Delete notification"
          message={`Delete "${notificationToDelete?.title ?? "this notification"}"? This removes it from your notification center.`}
          confirmLabel="Delete notification"
          loading={deleteNotification.isPending}
          onConfirm={confirmNotificationDelete}
          onCancel={closeNotificationDelete}
        />
      </>
    );
  }

  if (tab === "today") {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        {renderTwinContent((twin) => (
          <TodayCommandCenter
            twin={twin}
            onNavigate={navigate}
          />
        ))}
      </div>
    );
  }

  if (tab === "insights") {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        {renderTwinContent((twin) => (
          <InsightsCommandCenter twin={twin} />
        ))}
      </div>
    );
  }

  if (tab === "recommendations") {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        {renderTwinContent((twin) => (
          <RecommendationsCommandCenter
            twin={twin}
            onNavigate={navigate}
          />
        ))}
      </div>
    );
  }

  if (tab === "timeline") {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        {renderTwinContent((twin) => (
          <TimelineCommandCenter twin={twin} />
        ))}
      </div>
    );
  }

  if (overviewQuery.isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (overviewQuery.isError || !overviewQuery.data) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <EmptyState
          title="Home is unavailable"
          description="We couldn't load your dashboard summary from the existing overview endpoint."
          action={
            <HomeRetryButton
              label="Retry overview"
              isBusy={overviewQuery.isFetching}
              onClick={() => {
                void overviewQuery.refetch();
              }}
            />
          }
        />
      </div>
    );
  }

  const data = overviewQuery.data;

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
                      <p className="mt-1 text-sm text-slate-600">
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

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      {renderTwinContent((twin) => (
        <DigitalTwinOverview
          twin={twin}
          onNavigate={navigate}
        />
      ))}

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

function TwinLoadingState() {
  return (
    <SectionCard>
      <div className="flex items-center justify-center py-12">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
          <p className="text-sm font-semibold text-slate-500">
            Computing personal operating-system signals...
          </p>
        </div>
      </div>
    </SectionCard>
  );
}

function DigitalTwinOverview({
  twin,
  onNavigate,
}: {
  twin: IndividualDigitalTwinData;
  onNavigate: (route: string) => void;
}) {
  const topRecommendations = twin.recommendations.slice(0, 3);

  return (
    <SectionCard className="overflow-hidden border-indigo-100 bg-gradient-to-br from-white via-indigo-50/40 to-sky-50/50">
      <SectionHeader
        title="AI Command Center"
        subtitle={`Generated ${formatDateTime(twin.generated_at)} from real workspace signals across the last ${twin.window_days} days.`}
        action={
          <StatusPill
            label={`${twin.signals.active_days_7d} active days`}
            tone="indigo"
          />
        }
      />

      <TwinScoreGrid twin={twin} />

      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-[1fr,0.9fr]">
        <div className="rounded-2xl border border-white/80 bg-white/80 p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            <h3 className="text-sm font-black uppercase tracking-[0.16em] text-slate-600">
              Smart Suggestions
            </h3>
          </div>
          <div className="mt-4 space-y-3">
            {topRecommendations.map((recommendation) => (
              <button
                key={recommendation.id}
                type="button"
                onClick={() => onNavigate(recommendation.route)}
                className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-4 text-start transition hover:border-indigo-200 hover:bg-white hover:shadow-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill
                      label={recommendation.priority}
                      tone={priorityToneMap[recommendation.priority]}
                    />
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                      {recommendation.category}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-slate-900">
                    {recommendation.title}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {recommendation.reason}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-indigo-500" />
              </button>
            ))}
          </div>
        </div>

        <PredictionPanel twin={twin} />
      </div>
    </SectionCard>
  );
}

function TwinScoreGrid({ twin }: { twin: IndividualDigitalTwinData }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
      {twin.scores.map((score) => {
        const Icon = scoreIconMap[score.id];
        return (
          <div
            key={score.id}
            className="rounded-2xl border border-white/80 bg-white/85 p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="rounded-2xl bg-indigo-50 p-3 text-indigo-600">
                <Icon className="h-5 w-5" />
              </div>
              <StatusPill
                label={score.status}
                tone={scoreToneMap[score.status]}
              />
            </div>
            <div className="mt-4 text-3xl font-black tracking-tight text-slate-900">
              {score.value}
            </div>
            <p className="mt-1 text-sm font-bold text-slate-700">
              {score.label}
            </p>
            <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">
              {score.description}
            </p>
          </div>
        );
      })}
    </div>
  );
}

function PredictionPanel({ twin }: { twin: IndividualDigitalTwinData }) {
  return (
    <div className="rounded-2xl border border-white/80 bg-white/80 p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <BarChart3 className="h-5 w-5 text-indigo-500" />
        <h3 className="text-sm font-black uppercase tracking-[0.16em] text-slate-600">
          Predictions
        </h3>
      </div>
      <div className="mt-4 space-y-3">
        {twin.predictions.map((prediction) => (
          <div
            key={prediction.id}
            className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {prediction.label}
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  {prediction.description}
                </p>
              </div>
              <div className="text-end">
                <p className="text-lg font-black text-slate-900">
                  {prediction.value}
                </p>
                <StatusPill
                  label={prediction.status}
                  tone={scoreToneMap[prediction.status]}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TodayCommandCenter({
  twin,
  onNavigate,
}: {
  twin: IndividualDigitalTwinData;
  onNavigate: (route: string) => void;
}) {
  return (
    <>
      <SectionCard>
        <SectionHeader
          title="Today's Focus"
          subtitle="Priority actions generated from your real workspace signals."
          action={
            <StatusPill
              label={`${twin.today.length} actions`}
              tone="indigo"
            />
          }
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {twin.today.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.route)}
              className="group rounded-2xl border border-slate-100 bg-slate-50/80 p-5 text-start transition hover:border-indigo-200 hover:bg-white hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <StatusPill
                    label={item.priority}
                    tone={priorityToneMap[item.priority]}
                  />
                  <h3 className="mt-3 text-lg font-black tracking-tight text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {item.description}
                  </p>
                </div>
                <div className="shrink-0 rounded-2xl bg-white px-4 py-3 text-end shadow-sm">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                    {item.metric_label}
                  </p>
                  <p className="mt-1 text-xl font-black text-slate-900">
                    {item.metric_value}
                  </p>
                </div>
              </div>
              <div className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-indigo-600">
                Open workspace
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </div>
            </button>
          ))}
        </div>
      </SectionCard>
      <DigitalTwinOverview
        twin={twin}
        onNavigate={onNavigate}
      />
    </>
  );
}

function InsightsCommandCenter({ twin }: { twin: IndividualDigitalTwinData }) {
  return (
    <>
      <SectionCard>
        <SectionHeader
          title="Digital Twin Insights"
          subtitle="Explainable scores and signal drivers from your individual account."
        />
        <TwinScoreGrid twin={twin} />
      </SectionCard>
      <PredictionPanel twin={twin} />
      <SectionCard>
        <SectionHeader
          title="Signal Inventory"
          subtitle="The raw production signals behind the current twin model."
        />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Object.entries(twin.signals).map(([key, value]) => (
            <div
              key={key}
              className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4"
            >
              <p className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">
                {key.replace(/_/g, " ")}
              </p>
              <p className="mt-2 text-xl font-black text-slate-900">
                {typeof value === "number" && key.includes("total")
                  ? value.toLocaleString()
                  : value}
              </p>
            </div>
          ))}
        </div>
      </SectionCard>
    </>
  );
}

function RecommendationsCommandCenter({
  twin,
  onNavigate,
}: {
  twin: IndividualDigitalTwinData;
  onNavigate: (route: string) => void;
}) {
  return (
    <SectionCard>
      <SectionHeader
        title="AI Recommendations"
        subtitle="Actionable recommendations generated from the digital twin, each connected to a real route."
      />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {twin.recommendations.map((recommendation) => (
          <button
            key={recommendation.id}
            type="button"
            onClick={() => onNavigate(recommendation.route)}
            className="group rounded-2xl border border-slate-100 bg-slate-50/80 p-5 text-start transition hover:border-indigo-200 hover:bg-white hover:shadow-sm"
          >
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill
                label={recommendation.priority}
                tone={priorityToneMap[recommendation.priority]}
              />
              <StatusPill
                label={recommendation.category}
                tone="slate"
              />
            </div>
            <h3 className="mt-4 text-lg font-black tracking-tight text-slate-900">
              {recommendation.title}
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {recommendation.description}
            </p>
            <p className="mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
              {recommendation.reason}
            </p>
            <div className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-indigo-600">
              {recommendation.action_label}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </div>
          </button>
        ))}
      </div>
    </SectionCard>
  );
}

function TimelineCommandCenter({ twin }: { twin: IndividualDigitalTwinData }) {
  return (
    <SectionCard>
      <SectionHeader
        title="Timeline"
        subtitle="Recent audit-backed workspace activity used by the digital twin."
      />
      {twin.timeline.length === 0 ? (
        <EmptyState
          title="No timeline events"
          description="The timeline will populate as your workspace writes audit activity."
        />
      ) : (
        <div className="space-y-3">
          {twin.timeline.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill
                    label={item.action.replace(/_/g, " ")}
                    tone="slate"
                  />
                  {item.entity_type ? (
                    <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                      {item.entity_type}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-600">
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
  );
}
