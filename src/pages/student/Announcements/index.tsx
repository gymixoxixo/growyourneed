import type { ComponentType } from "react";
import {
  AlertTriangle,
  Bell,
  Clock,
  Filter,
  Megaphone,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import type {
  StudentAnnouncement,
  StudentAnnouncementAudience,
  StudentAnnouncementPriority,
} from "../../../hooks/student/useStudentAnnouncements";
import { useStudentAnnouncements } from "../../../hooks/student/useStudentAnnouncements";
import { studentAnnouncementSearchMaxLength } from "../../../../shared/student-announcements";

type AudienceFilter = "all-visible" | StudentAnnouncementAudience;
type PriorityFilter = "all" | StudentAnnouncementPriority;

interface ToneConfig {
  accent: string;
  badge: string;
  icon: string;
  iconBg: string;
}

const priorityConfig: Record<StudentAnnouncementPriority, ToneConfig> = {
  urgent: {
    accent: "border-s-red-500",
    badge: "bg-red-100 text-red-700",
    icon: "text-red-500",
    iconBg: "bg-red-50",
  },
  high: {
    accent: "border-s-amber-500",
    badge: "bg-amber-100 text-amber-700",
    icon: "text-amber-500",
    iconBg: "bg-amber-50",
  },
  normal: {
    accent: "border-s-indigo-400",
    badge: "bg-indigo-100 text-indigo-700",
    icon: "text-indigo-500",
    iconBg: "bg-indigo-50",
  },
  low: {
    accent: "border-s-gray-300",
    badge: "bg-gray-100 text-gray-600",
    icon: "text-gray-400",
    iconBg: "bg-gray-50",
  },
};

const audienceBadge: Record<StudentAnnouncementAudience, string> = {
  all: "bg-violet-50 text-violet-700",
  students: "bg-sky-50 text-sky-700",
};

function isToday(dateValue: string): boolean {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return date.toDateString() === new Date().toDateString();
}

function formatDate(dateValue: string, locale: string): string {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return dateValue;
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatRelativeTime(dateValue: string, locale: string): string {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return dateValue;
  }

  const diffMs = date.getTime() - Date.now();
  const absMinutes = Math.max(1, Math.round(Math.abs(diffMs) / 60000));
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });

  if (absMinutes < 60) {
    return formatter.format(diffMs >= 0 ? absMinutes : -absMinutes, "minute");
  }

  const absHours = Math.round(absMinutes / 60);
  if (absHours < 24) {
    return formatter.format(diffMs >= 0 ? absHours : -absHours, "hour");
  }

  const absDays = Math.round(absHours / 24);
  return formatter.format(diffMs >= 0 ? absDays : -absDays, "day");
}

function priorityLabel(
  priority: StudentAnnouncementPriority,
  t: ReturnType<typeof useTranslation>["t"],
): string {
  const labels: Record<StudentAnnouncementPriority, string> = {
    urgent: t("student.announcements.priority.urgent", "Urgent"),
    high: t("student.announcements.priority.high", "High"),
    normal: t("student.announcements.priority.normal", "Normal"),
    low: t("student.announcements.priority.low", "Low"),
  };

  return labels[priority];
}

function audienceLabel(
  audience: StudentAnnouncementAudience,
  t: ReturnType<typeof useTranslation>["t"],
): string {
  const labels: Record<StudentAnnouncementAudience, string> = {
    all: t("student.announcements.audience.schoolwide", "Schoolwide"),
    students: t("student.announcements.audience.students", "Students"),
  };

  return labels[audience];
}

function AnnouncementCard({ announcement }: { announcement: StudentAnnouncement }) {
  const { i18n, t } = useTranslation();
  const config = priorityConfig[announcement.priority];
  const fresh = isToday(announcement.created_at);

  return (
    <article
      className={`overflow-hidden rounded-2xl border border-gray-100 border-s-4 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${config.accent}`}
    >
      <div className="flex items-start gap-3 p-5">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${config.iconBg}`}
        >
          <Megaphone className={`h-5 w-5 ${config.icon}`} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start gap-2">
            <h2 className="min-w-0 flex-1 text-sm font-black leading-snug text-gray-900">
              {announcement.title}
            </h2>
            {fresh ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {t("student.announcements.new", "New")}
              </span>
            ) : null}
          </div>

          <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-gray-600">
            {announcement.content}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {announcement.author_name ? (
              <span className="text-xs font-medium text-gray-500">
                {t("student.announcements.byAuthor", "By {{author}}", {
                  author: announcement.author_name,
                })}
              </span>
            ) : null}

            <span className="inline-flex items-center gap-1 rounded-full bg-gray-50 px-2 py-0.5 text-xs font-medium text-gray-500">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {formatRelativeTime(announcement.created_at, i18n.language)}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${audienceBadge[announcement.target_audience]}`}
            >
              <Users className="h-3 w-3" aria-hidden="true" />
              {audienceLabel(announcement.target_audience, t)}
            </span>

            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${config.badge}`}
            >
              {priorityLabel(announcement.priority, t)}
            </span>

            {announcement.expires_at ? (
              <span className="text-xs font-medium text-gray-400">
                {t("student.announcements.expiresAt", "Expires {{date}}", {
                  date: formatDate(announcement.expires_at, i18n.language),
                })}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <div>
        <p className="text-xl font-black text-gray-900">{value}</p>
        <p className="text-xs font-medium text-gray-400">{label}</p>
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="h-32 animate-pulse rounded-2xl border border-gray-100 bg-white"
        />
      ))}
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
      <AlertTriangle className="mx-auto h-10 w-10 text-red-400" />
      <h2 className="mt-3 text-sm font-black text-gray-900">
        {t(
          "student.announcements.errorTitle",
          "Announcements could not be loaded",
        )}
      </h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-gray-500">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-red-700"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function EmptyState({ filtered }: { filtered: boolean }) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center shadow-sm">
      <Megaphone className="mx-auto h-10 w-10 text-gray-200" />
      <h2 className="mt-3 text-sm font-black text-gray-900">
        {filtered
          ? t(
              "student.announcements.emptyFilteredTitle",
              "No matching announcements",
            )
          : t("student.announcements.emptyTitle", "No announcements")}
      </h2>
      <p className="mt-1 text-sm text-gray-500">
        {filtered
          ? t(
              "student.announcements.emptyFilteredBody",
              "Try a different audience, priority, or search.",
            )
          : t(
              "student.announcements.emptyBody",
              "Published school updates will appear here.",
            )}
      </p>
    </div>
  );
}

function Feed() {
  const { t } = useTranslation();
  const [audience, setAudience] = useState<AudienceFilter>("all-visible");
  const [priority, setPriority] = useState<PriorityFilter>("all");
  const [search, setSearch] = useState("");

  const announcementFilters = useMemo(
    () => ({
      q: search,
      target_audience: audience === "all-visible" ? undefined : audience,
      priority: priority === "all" ? undefined : priority,
    }),
    [audience, priority, search],
  );

  const {
    data: announcements = [],
    error,
    isError,
    isLoading,
    refetch,
  } = useStudentAnnouncements(announcementFilters);

  const stats = useMemo(
    () => ({
      total: announcements.length,
      today: announcements.filter((announcement) =>
        isToday(announcement.created_at),
      ).length,
      urgent: announcements.filter(
        (announcement) => announcement.priority === "urgent",
      ).length,
      students: announcements.filter(
        (announcement) => announcement.target_audience === "students",
      ).length,
    }),
    [announcements],
  );

  const hasFilters =
    audience !== "all-visible" || priority !== "all" || Boolean(search.trim());
  const errorMessage =
    error instanceof Error
      ? error.message
      : t(
          "student.announcements.errorBody",
          "Please try loading the announcement feed again.",
        );

  const audienceFilters: Array<{
    key: AudienceFilter;
    label: string;
  }> = [
    {
      key: "all-visible",
      label: t("student.announcements.filter.all", "All visible"),
    },
    {
      key: "all",
      label: t("student.announcements.filter.schoolwide", "Schoolwide"),
    },
    {
      key: "students",
      label: t("student.announcements.filter.students", "Students"),
    },
  ];

  const priorityFilters: Array<{
    key: PriorityFilter;
    label: string;
  }> = [
    {
      key: "all",
      label: t("student.announcements.priorityFilter.all", "Any priority"),
    },
    {
      key: "urgent",
      label: priorityLabel("urgent", t),
    },
    {
      key: "high",
      label: priorityLabel("high", t),
    },
    {
      key: "normal",
      label: priorityLabel("normal", t),
    },
    {
      key: "low",
      label: priorityLabel("low", t),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, type: "spring", bounce: 0.16 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-pink-500 shadow-sm">
              <Bell className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900">
                {t("student.announcements.title", "Announcements")}
              </h1>
              <p className="text-sm text-gray-500">
                {t(
                  "student.announcements.subtitle",
                  "{{count}} published updates",
                  { count: announcements.length },
                )}
              </p>
            </div>
          </div>

          <label className="relative block w-full md:max-w-xs">
            <span className="sr-only">
              {t(
                "student.announcements.searchLabel",
                "Search announcements",
              )}
            </span>
            <Search
              className="pointer-events-none absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              aria-hidden="true"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              maxLength={studentAnnouncementSearchMaxLength}
              className="w-full rounded-2xl border border-gray-200 bg-white py-2.5 ps-9 pe-3 text-sm font-medium text-gray-700 outline-none transition focus:border-pink-300 focus:ring-2 focus:ring-pink-100"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={Megaphone}
            label={t("student.announcements.stats.total", "Total")}
            value={stats.total}
            tone="bg-pink-50 text-pink-500"
          />
          <StatCard
            icon={Sparkles}
            label={t("student.announcements.stats.today", "Today")}
            value={stats.today}
            tone="bg-indigo-50 text-indigo-500"
          />
          <StatCard
            icon={AlertTriangle}
            label={t("student.announcements.stats.urgent", "Urgent")}
            value={stats.urgent}
            tone="bg-red-50 text-red-500"
          />
          <StatCard
            icon={Users}
            label={t("student.announcements.stats.students", "Students")}
            value={stats.students}
            tone="bg-sky-50 text-sky-500"
          />
        </div>

        <div className="space-y-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-black uppercase text-gray-400">
            <Filter className="h-4 w-4" aria-hidden="true" />
            {t("student.announcements.filters", "Filters")}
          </div>
          <div className="flex flex-wrap gap-2">
            {audienceFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                aria-pressed={audience === filter.key}
                onClick={() => setAudience(filter.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                  audience === filter.key
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {priorityFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                aria-pressed={priority === filter.key}
                onClick={() => setPriority(filter.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                  priority === filter.key
                    ? "bg-pink-600 text-white shadow-sm"
                    : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <LoadingState />
        ) : isError ? (
          <ErrorState message={errorMessage} onRetry={() => void refetch()} />
        ) : announcements.length === 0 ? (
          <EmptyState filtered={hasFilters} />
        ) : (
          <div className="space-y-4">
            {announcements.map((announcement) => (
              <AnnouncementCard
                key={announcement.id}
                announcement={announcement}
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export const studentAnnouncementsViewKeys = ["feed"] as const;

type StudentAnnouncementsViewKey =
  (typeof studentAnnouncementsViewKeys)[number];

const studentAnnouncementsViewKeySet: ReadonlySet<string> = new Set(
  studentAnnouncementsViewKeys,
);

function isStudentAnnouncementsViewKey(
  value: string,
): value is StudentAnnouncementsViewKey {
  return studentAnnouncementsViewKeySet.has(value);
}

const componentMap: Record<StudentAnnouncementsViewKey, ComponentType> = {
  feed: Feed,
};

export default function StudentAnnouncements() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentAnnouncementsViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentAnnouncementsViewKey(slug)) {
      navigate("/s/announcements/feed", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) {
    return null;
  }

  return <ActiveComponent />;
}
