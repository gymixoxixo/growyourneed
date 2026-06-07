import {
  AlertTriangle,
  ExternalLink,
  Radio,
  RefreshCw,
  Video,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import type {
  StudentVirtualSession,
  StudentVirtualSessionStatus,
} from "../../../hooks/student/useStudentVirtualSessions";
import {
  getSafeStudentVirtualSessionUrl,
  groupStudentVirtualSessionsForView,
} from "../../../../shared/student-virtual-sessions";
import {
  useAllVirtualSessions,
  useVirtualSessions,
} from "../../../hooks/student/useStudentVirtualSessions";

const statusConfig: Record<
  StudentVirtualSessionStatus,
  {
    color: string;
    bg: string;
    dot?: string;
    gradient: string;
    accent: string;
  }
> = {
  upcoming: {
    color: "text-sky-700",
    bg: "bg-sky-50",
    gradient: "from-sky-50",
    accent: "bg-sky-500",
  },
  live: {
    color: "text-white",
    bg: "bg-red-500",
    dot: "bg-red-300",
    gradient: "from-red-50",
    accent: "bg-red-500",
  },
  ended: {
    color: "text-gray-500",
    bg: "bg-gray-100",
    gradient: "from-gray-50",
    accent: "bg-gray-400",
  },
  cancelled: {
    color: "text-red-600",
    bg: "bg-red-50",
    gradient: "from-red-50/50",
    accent: "bg-red-300",
  },
};

export const studentVirtualClassViewKeys = ["sessions"] as const;

type StudentVirtualClassViewKey =
  (typeof studentVirtualClassViewKeys)[number];

const studentVirtualClassViewKeySet: ReadonlySet<string> = new Set(
  studentVirtualClassViewKeys,
);

function isStudentVirtualClassViewKey(
  value: string,
): value is StudentVirtualClassViewKey {
  return studentVirtualClassViewKeySet.has(value);
}

function formatSessionDate(value: string) {
  const scheduled = new Date(value);
  if (Number.isNaN(scheduled.getTime())) {
    return value;
  }

  return `${scheduled.toLocaleDateString()} ${scheduled.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function useStatusLabel(status: StudentVirtualSessionStatus) {
  const { t } = useTranslation();
  const labels: Record<StudentVirtualSessionStatus, string> = {
    upcoming: t("student.virtual.status.upcoming", "Upcoming"),
    live: t("student.virtual.status.live", "Live Now"),
    ended: t("student.virtual.status.ended", "Ended"),
    cancelled: t("student.virtual.status.cancelled", "Cancelled"),
  };

  return labels[status];
}

function SessionCard({ session }: { session: StudentVirtualSession }) {
  const { t } = useTranslation();
  const cfg = statusConfig[session.status] ?? statusConfig.upcoming;
  const statusLabel = useStatusLabel(session.status);
  const isJoinable = session.status === "live" || session.status === "upcoming";
  const safeSessionUrl = session.has_join_url
    ? getSafeStudentVirtualSessionUrl(session.session_url)
    : null;
  const hasJoinUrl = Boolean(safeSessionUrl);

  return (
    <article
      className={`bg-linear-to-br ${cfg.gradient} to-white rounded-2xl border overflow-hidden transition-all duration-200 hover:shadow-md ${
        session.status === "live"
          ? "border-red-200 ring-1 ring-red-100"
          : "border-gray-100"
      }`}
    >
      <div className={`h-1 ${cfg.accent}`} />
      <div className="flex items-start gap-3 p-4">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ${
            session.status === "live" ? "bg-red-500" : cfg.accent
          }`}
        >
          {session.status === "live" ? (
            <Radio className="h-5 w-5 text-white" />
          ) : (
            <Video className="h-5 w-5 text-white" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-gray-900">{session.title}</h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${cfg.bg} ${cfg.color}`}
            >
              {cfg.dot ? (
                <span
                  className={`h-1.5 w-1.5 animate-pulse rounded-full ${cfg.dot}`}
                />
              ) : null}
              {statusLabel}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <p className="text-xs text-gray-500">
              {formatSessionDate(session.scheduled_at)}
            </p>
            <p className="text-xs text-gray-400">
              {t("student.virtual.duration", "{{count}} min", {
                count: session.duration_minutes,
              })}
            </p>
          </div>

          <p className="mt-2 text-xs font-semibold text-gray-500">
            {session.course_name ??
              t("student.virtual.course_not_recorded", "Course not recorded")}
            {session.teacher_name
              ? t("student.virtual.teacherSuffix", " / {{teacher}}", {
                  teacher: session.teacher_name,
                })
              : ""}
          </p>
        </div>

        {isJoinable && hasJoinUrl ? (
          <a
            href={safeSessionUrl ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="student-virtual-session-link"
            aria-label={t("student.virtual.openSession", "Open virtual session")}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition-colors ${
              session.status === "live"
                ? "bg-red-500 text-white hover:bg-red-600"
                : "bg-sky-500 text-white hover:bg-sky-600"
            }`}
          >
            {session.status === "live"
              ? t("student.virtual.joinLive", "Join Live")
              : t("student.virtual.openLink", "Open Link")}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : isJoinable ? (
          <span
            aria-disabled="true"
            data-testid="student-virtual-session-link-unavailable"
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-700"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {t("student.virtual.linkUnavailable", "Link unavailable")}
          </span>
        ) : null}
      </div>
    </article>
  );
}

function LoadingState() {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="h-28 animate-pulse rounded-2xl border border-gray-100 bg-white"
        />
      ))}
    </div>
  );
}

function ErrorState({
  isFetching,
  onRetry,
}: {
  isFetching: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="p-4 md:p-6">
      <div className="mx-auto max-w-3xl rounded-2xl border border-amber-100 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-lg font-black text-slate-950">
          {t("student.virtual.errorTitle", "Virtual sessions unavailable")}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
          {t(
            "student.virtual.errorDescription",
            "Your virtual class schedule could not be loaded right now.",
          )}
        </p>
        <button
          type="button"
          onClick={onRetry}
          disabled={isFetching}
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          {t("common.retry", "Retry")}
        </button>
      </div>
    </div>
  );
}

function SessionsView() {
  const { t } = useTranslation();
  const upcomingQuery = useVirtualSessions();
  const allSessionsQuery = useAllVirtualSessions();
  const isLoading = upcomingQuery.isLoading || allSessionsQuery.isLoading;
  const isError = upcomingQuery.isError || allSessionsQuery.isError;
  const isFetching = upcomingQuery.isFetching || allSessionsQuery.isFetching;
  const upcoming = upcomingQuery.data ?? [];
  const allSessions = allSessionsQuery.data ?? [];

  if (isLoading) {
    return <LoadingState />;
  }

  if (isError) {
    return (
      <ErrorState
        isFetching={isFetching}
        onRetry={() => {
          void upcomingQuery.refetch();
          void allSessionsQuery.refetch();
        }}
      />
    );
  }

  const {
    live: liveSessions,
    upcoming: upcomingSessions,
    past: endedSessions,
  } = groupStudentVirtualSessionsForView(upcoming, allSessions);

  return (
    <div className="p-4">
      {liveSessions.length > 0 ? (
        <section className="mb-6">
          <div className="mb-3 flex items-center gap-2">
            <Radio className="h-4 w-4 animate-pulse text-red-500" />
            <h2 className="text-sm font-semibold text-gray-800">
              {t("student.virtual.liveNow", "Live Now")}
            </h2>
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
          </div>
          <div className="flex flex-col gap-3">
            {liveSessions.map((session) => (
              <SessionCard key={session.id} session={session} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="mb-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500 shadow-sm">
            <Video className="h-4 w-4 text-white" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-gray-900">
              {t("student.virtual.upcoming", "Upcoming Sessions")}
            </h2>
            <p className="text-xs text-gray-400">
              {t("student.virtual.scheduledCount", "{{count}} scheduled", {
                count: upcomingSessions.length,
              })}
            </p>
          </div>
        </div>
        {upcomingSessions.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-linear-to-br from-sky-50 to-white py-16 text-gray-400">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100">
              <Video className="h-7 w-7 text-sky-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              {t(
                "student.virtual.emptyUpcoming",
                "No upcoming virtual sessions",
              )}
            </p>
            <p className="text-xs text-gray-400">
              {t(
                "student.virtual.emptyUpcomingDescription",
                "Sessions will appear here when scheduled.",
              )}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {upcomingSessions.map((session) => (
              <SessionCard key={session.id} session={session} />
            ))}
          </div>
        )}
      </section>

      {endedSessions.length > 0 ? (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-gray-500">
            {t("student.virtual.past", "Past Sessions")}
          </h2>
          <div className="flex flex-col gap-2">
            {endedSessions.map((session) => (
              <SessionCard key={session.id} session={session} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function StudentVirtualClassView() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto"
    >
      <SessionsView />
    </motion.div>
  );
}

export default function StudentVirtualClass() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const isValidView = isStudentVirtualClassViewKey(slug);

  useEffect(() => {
    if (!isStudentVirtualClassViewKey(slug)) {
      navigate("/s/virtual-class/sessions", { replace: true });
    }
  }, [slug, navigate]);

  if (!isValidView) {
    return null;
  }

  return <StudentVirtualClassView />;
}
