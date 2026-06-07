import type { ComponentType } from "react";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Clock,
  ExternalLink,
  FileText,
  FolderOpen,
  Info,
  Link2,
  Loader2,
  Play,
  Presentation,
  RefreshCw,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import type {
  StudentContentType,
  StudentCourseContent,
} from "../../../hooks/student/useStudentContent";
import { getSafeStudentContentUrl } from "../../../../shared/student-content";
import {
  useCourseContent,
  useRecentContent,
  useStudentContentItem,
} from "../../../hooks/student/useStudentContent";

const typeConfig: Record<
  StudentContentType,
  {
    icon: ComponentType<{ className?: string }>;
    accent: string;
    badge: string;
    gradient: string;
  }
> = {
  video: {
    icon: Play,
    accent: "bg-red-500",
    badge: "bg-red-100 text-red-700",
    gradient: "from-red-50",
  },
  pdf: {
    icon: FileText,
    accent: "bg-orange-500",
    badge: "bg-orange-100 text-orange-700",
    gradient: "from-orange-50",
  },
  slides: {
    icon: Presentation,
    accent: "bg-violet-500",
    badge: "bg-violet-100 text-violet-700",
    gradient: "from-violet-50",
  },
  link: {
    icon: Link2,
    accent: "bg-sky-500",
    badge: "bg-sky-100 text-sky-700",
    gradient: "from-sky-50",
  },
  document: {
    icon: FileText,
    accent: "bg-emerald-500",
    badge: "bg-emerald-100 text-emerald-700",
    gradient: "from-emerald-50",
  },
};

const emptyStateTint = {
  sky: {
    gradient: "from-sky-50",
    background: "bg-sky-100",
    icon: "text-sky-400",
  },
  violet: {
    gradient: "from-violet-50",
    background: "bg-violet-100",
    icon: "text-violet-400",
  },
} as const;

export const studentContentViewKeys = ["browse", "recent"] as const;
type StudentContentViewKey = (typeof studentContentViewKeys)[number];

const studentContentViewKeySet: ReadonlySet<string> = new Set(
  studentContentViewKeys,
);

function isStudentContentViewKey(value: string): value is StudentContentViewKey {
  return studentContentViewKeySet.has(value);
}

function formatContentDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString();
}

function contentTypeLabel(
  type: StudentContentType,
  t: ReturnType<typeof useTranslation>["t"],
) {
  const labels: Record<StudentContentType, string> = {
    video: t("student.content.type.video", "Video"),
    pdf: t("student.content.type.pdf", "PDF"),
    slides: t("student.content.type.slides", "Slides"),
    link: t("student.content.type.link", "Link"),
    document: t("student.content.type.document", "Document"),
  };

  return labels[type];
}

function ContentCard({
  item,
  onSelect,
}: {
  item: StudentCourseContent;
  onSelect: (contentId: string) => void;
}) {
  const { t } = useTranslation();
  const cfg = typeConfig[item.content_type] ?? typeConfig.document;
  const Icon = cfg.icon;
  const safeFileUrl = getSafeStudentContentUrl(item.file_url);

  return (
    <article
      className={`group overflow-hidden rounded-2xl border border-gray-100 bg-linear-to-br ${cfg.gradient} to-white transition-all duration-200 hover:shadow-md`}
    >
      <div className={`h-1 ${cfg.accent}`} />
      <div className="flex items-start gap-3 p-4">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ${cfg.accent}`}
        >
          <Icon className="h-5 w-5 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-gray-900 group-hover:text-gray-800">
                {item.title}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${cfg.badge}`}
                >
                  {contentTypeLabel(item.content_type, t)}
                </span>
                <span className="text-[11px] font-medium text-gray-400">
                  {item.course_name ??
                    t(
                      "student.content.course_not_recorded",
                      "Course not recorded",
                    )}
                </span>
              </div>
            </div>
            {safeFileUrl ? (
              <a
                href={safeFileUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="student-content-card-material-link"
                aria-label={t("student.content.openMaterial", "Open material")}
                className="shrink-0 rounded-lg p-1.5 transition-colors hover:bg-white/80"
              >
                <ExternalLink className="h-4 w-4 text-gray-400 group-hover:text-sky-500" />
              </a>
            ) : null}
          </div>
          {item.description ? (
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-gray-500">
              {item.description}
            </p>
          ) : null}
          <p className="mt-2 text-[11px] text-gray-400">
            {t("student.content.addedOn", "Added {{date}}", {
              date: formatContentDate(item.created_at),
            })}
          </p>
          <button
            type="button"
            onClick={() => onSelect(item.id)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white/70 px-2.5 py-1.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-white"
          >
            <Info className="h-3.5 w-3.5" />
            {t("student.content.viewDetails", "View details")}
          </button>
        </div>
      </div>
    </article>
  );
}

function ContentDetailModal({
  contentId,
  onClose,
}: {
  contentId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const {
    data: item,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useStudentContentItem(contentId);
  const cfg = item
    ? typeConfig[item.content_type] ?? typeConfig.document
    : typeConfig.document;
  const Icon = cfg.icon;
  const safeFileUrl = item ? getSafeStudentContentUrl(item.file_url) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-content-detail-title"
    >
      <div className="my-4 w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ${cfg.accent}`}
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-white" />
              ) : (
                <Icon className="h-5 w-5 text-white" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="student-content-detail-title"
                className="truncate text-base font-bold text-gray-900"
              >
                {item?.title ??
                  t("student.content.detailTitle", "Content details")}
              </h2>
              {item ? (
                <p className="mt-0.5 truncate text-xs font-medium text-gray-400">
                  {item.course_name ??
                    t(
                      "student.content.course_not_recorded",
                      "Course not recorded",
                    )}
                </p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close", "Close")}
            className="rounded-lg p-1 text-gray-400 transition hover:bg-gray-50 hover:text-gray-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          {isLoading ? (
            <div className="space-y-3">
              <div className="h-5 w-40 animate-pulse rounded bg-gray-100" />
              <div className="h-4 w-full animate-pulse rounded bg-gray-100" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-gray-100" />
              <div className="h-10 w-32 animate-pulse rounded-xl bg-gray-100" />
            </div>
          ) : isError || !item ? (
            <div className="rounded-2xl border border-amber-100 bg-amber-50 px-5 py-8 text-center">
              <AlertTriangle className="mx-auto h-8 w-8 text-amber-500" />
              <p className="mt-3 text-sm font-bold text-amber-900">
                {t(
                  "student.content.detailErrorTitle",
                  "Content details unavailable",
                )}
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs font-semibold text-amber-700">
                {t(
                  "student.content.detailErrorDescription",
                  "This material could not be loaded from your active courses.",
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  void refetch();
                }}
                disabled={isFetching}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-amber-800 shadow-sm hover:bg-amber-100 disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
                />
                {t("common.retry", "Retry")}
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${cfg.badge}`}
                >
                  {contentTypeLabel(item.content_type, t)}
                </span>
                {item.teacher_name ? (
                  <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600">
                    {item.teacher_name}
                  </span>
                ) : null}
              </div>

              {item.description ? (
                <p className="text-sm leading-6 text-gray-600">
                  {item.description}
                </p>
              ) : (
                <p className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-5 text-sm font-semibold text-gray-400">
                  {t(
                    "student.content.noDescription",
                    "No description recorded for this material.",
                  )}
                </p>
              )}

              <dl className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-gray-100 bg-gray-50 px-4 py-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    {t("student.content.added", "Added")}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-gray-800">
                    {formatContentDate(item.created_at)}
                  </dd>
                </div>
                <div className="rounded-2xl border border-gray-100 bg-gray-50 px-4 py-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    {t("student.content.updated", "Updated")}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-gray-800">
                    {formatContentDate(item.updated_at)}
                  </dd>
                </div>
              </dl>

              {safeFileUrl ? (
                <a
                  href={safeFileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="student-content-detail-material-link"
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-600"
                >
                  <ExternalLink className="h-4 w-4" />
                  {t("student.content.openMaterial", "Open material")}
                </a>
              ) : (
                <p className="text-xs font-semibold text-gray-400">
                  {t(
                    "student.content.noMaterialLink",
                    "No material link is recorded for this item.",
                  )}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function LoadingState({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={
        compact ? "space-y-3 p-4" : "grid gap-3 p-4 md:grid-cols-2 lg:grid-cols-3"
      }
    >
      {Array.from({ length: compact ? 4 : 6 }, (_, index) => (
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
          {t("student.content.errorTitle", "Course content unavailable")}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
          {t(
            "student.content.errorDescription",
            "Your course materials could not be loaded right now.",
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

function EmptyState({
  icon,
  title,
  description,
  tint,
}: {
  icon: "browse" | "recent";
  title: string;
  description: string;
  tint: keyof typeof emptyStateTint;
}) {
  const Icon = icon === "browse" ? FolderOpen : Clock;
  const tintClasses = emptyStateTint[tint];

  return (
    <div
      className={`flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-linear-to-br ${tintClasses.gradient} to-white py-20 text-gray-400`}
    >
      <div
        className={`flex h-14 w-14 items-center justify-center rounded-2xl ${tintClasses.background}`}
      >
        <Icon className={`h-7 w-7 ${tintClasses.icon}`} />
      </div>
      <p className="text-sm font-medium text-gray-500">{title}</p>
      <p className="text-xs text-gray-400">{description}</p>
    </div>
  );
}

function BrowseView() {
  const { t } = useTranslation();
  const { data: items = [], isLoading, isError, isFetching, refetch } =
    useCourseContent();
  const [selectedContentId, setSelectedContentId] = useState<string | null>(
    null,
  );

  if (isLoading) {
    return <LoadingState />;
  }

  if (isError) {
    return (
      <ErrorState
        isFetching={isFetching}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  return (
    <div className="p-4">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 shadow-sm">
          <FolderOpen className="h-5 w-5 text-white" />
        </div>
        <div>
          <h2 className="font-bold text-gray-900">
            {t("student.content.libraryTitle", "Course Content Library")}
          </h2>
          <p className="text-xs text-gray-400">
            {t("student.content.itemCount", "{{count}} item(s) available", {
              count: items.length,
            })}
          </p>
        </div>
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon="browse"
          tint="sky"
          title={t("student.content.emptyTitle", "No content available yet")}
          description={t(
            "student.content.emptyDescription",
            "Course materials will appear here when teachers publish them.",
          )}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ContentCard
              key={item.id}
              item={item}
              onSelect={setSelectedContentId}
            />
          ))}
        </div>
      )}
      {selectedContentId ? (
        <ContentDetailModal
          contentId={selectedContentId}
          onClose={() => setSelectedContentId(null)}
        />
      ) : null}
    </div>
  );
}

function RecentView() {
  const { t } = useTranslation();
  const { data: items = [], isLoading, isError, isFetching, refetch } =
    useRecentContent();
  const [selectedContentId, setSelectedContentId] = useState<string | null>(
    null,
  );

  if (isLoading) {
    return <LoadingState compact />;
  }

  if (isError) {
    return (
      <ErrorState
        isFetching={isFetching}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  return (
    <div className="p-4">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500 shadow-sm">
          <Clock className="h-5 w-5 text-white" />
        </div>
        <div>
          <h2 className="font-bold text-gray-900">
            {t("student.content.recentTitle", "Recently Added Content")}
          </h2>
          <p className="text-xs text-gray-400">
            {t(
              "student.content.recentDescription",
              "Latest materials from your active courses",
            )}
          </p>
        </div>
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon="recent"
          tint="violet"
          title={t("student.content.recentEmptyTitle", "Nothing added recently")}
          description={t(
            "student.content.recentEmptyDescription",
            "New course content will appear here.",
          )}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <ContentCard
              key={item.id}
              item={item}
              onSelect={setSelectedContentId}
            />
          ))}
        </div>
      )}
      {selectedContentId ? (
        <ContentDetailModal
          contentId={selectedContentId}
          onClose={() => setSelectedContentId(null)}
        />
      ) : null}
    </div>
  );
}

const componentMap: Record<StudentContentViewKey, ComponentType> = {
  browse: BrowseView,
  recent: RecentView,
};

export default function StudentContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentContentViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentContentViewKey(slug)) {
      navigate("/s/content/browse", { replace: true });
    }
  }, [slug, navigate]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto"
    >
      {ActiveComponent ? <ActiveComponent /> : null}
    </motion.div>
  );
}
