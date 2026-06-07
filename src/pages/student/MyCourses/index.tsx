import type { ComponentType, ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  ExternalLink,
  FileText,
  GraduationCap,
  Layers,
  RefreshCw,
  Star,
  User,
} from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { getSafeStudentContentUrl } from "../../../../shared/student-content";
import type { StudentCourse } from "../../../hooks/student/useStudentCourses";
import { useCourseContent } from "../../../hooks/student/useStudentContent";
import type { StudentCourseContent } from "../../../hooks/student/useStudentContent";
import { useStudentCourses } from "../../../hooks/student/useStudentCourses";

const CARD_COLORS = [
  {
    from: "from-indigo-50",
    accent: "bg-indigo-500",
    text: "text-indigo-700",
  },
  {
    from: "from-violet-50",
    accent: "bg-violet-500",
    text: "text-violet-700",
  },
  {
    from: "from-sky-50",
    accent: "bg-sky-500",
    text: "text-sky-700",
  },
  {
    from: "from-emerald-50",
    accent: "bg-emerald-500",
    text: "text-emerald-700",
  },
  {
    from: "from-amber-50",
    accent: "bg-amber-500",
    text: "text-amber-700",
  },
  {
    from: "from-rose-50",
    accent: "bg-rose-500",
    text: "text-rose-700",
  },
] as const;

const FILTERS = ["all", "active", "completed", "inactive"] as const;
type CourseFilter = (typeof FILTERS)[number];

function courseColor(id: string) {
  const n = id.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return CARD_COLORS[n % CARD_COLORS.length];
}

function isActiveCourse(course: StudentCourse) {
  return course.status === "active" && course.enrollment_status === "active";
}

function courseStatusLabel(
  course: StudentCourse,
  t: ReturnType<typeof useTranslation>["t"],
) {
  if (course.enrollment_status === "active" && course.status === "active") {
    return t("student.courses.status.active", "Active");
  }

  const enrollmentLabels: Record<StudentCourse["enrollment_status"], string> = {
    active: t("student.courses.enrollment.active", "Active"),
    completed: t("student.courses.enrollment.completed", "Completed"),
    dropped: t("student.courses.enrollment.dropped", "Dropped"),
    suspended: t("student.courses.enrollment.suspended", "Suspended"),
  };

  return enrollmentLabels[course.enrollment_status];
}

function filterLabel(filter: CourseFilter, t: ReturnType<typeof useTranslation>["t"]) {
  const labels: Record<CourseFilter, string> = {
    all: t("student.courses.filter.all", "All"),
    active: t("student.courses.filter.active", "Active"),
    completed: t("student.courses.filter.completed", "Completed"),
    inactive: t("student.courses.filter.inactive", "Inactive"),
  };

  return labels[filter];
}

function formatContentDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString();
}

function CreditsRing({
  credits,
  accent,
}: {
  credits: number;
  accent: string;
}) {
  const pct = Math.min((credits / 6) * 100, 100);
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const fill = (pct / 100) * circumference;
  const colorName = accent.replace("bg-", "").replace("-500", "");
  const colorMap: Record<string, string> = {
    indigo: "#6366f1",
    violet: "#8b5cf6",
    sky: "#0ea5e9",
    emerald: "#10b981",
    amber: "#f59e0b",
    rose: "#f43f5e",
  };
  const stroke = colorMap[colorName] ?? "#6366f1";

  return (
    <div className="relative h-12 w-12 shrink-0">
      <svg className="h-full w-full -rotate-90" aria-hidden="true">
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke="#f3f4f6"
          strokeWidth="5"
        />
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeDasharray={`${fill} ${circumference}`}
          strokeLinecap="round"
          strokeWidth="5"
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs font-black leading-none text-gray-900">
          {credits}
        </span>
        <span className="text-[9px] leading-none text-gray-400">cr</span>
      </div>
    </div>
  );
}

function PageShell({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      {children}
    </motion.div>
  );
}

function Header({
  icon,
  iconClass,
  title,
  subtitle,
}: {
  icon: ReactNode;
  iconClass: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex h-10 w-10 items-center justify-center rounded-xl shadow-sm ${iconClass}`}
      >
        {icon}
      </div>
      <div>
        <h1 className="text-lg font-black text-gray-900">{title}</h1>
        <p className="mt-0.5 text-xs text-gray-400">{subtitle}</p>
      </div>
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
    <div className="rounded-2xl border border-amber-100 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-lg font-black text-slate-950">
        {t("student.courses.errorTitle", "Courses unavailable")}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
        {t(
          "student.courses.errorDescription",
          "Your course information could not be loaded right now.",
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
  );
}

function SkeletonCard() {
  return (
    <div className="animate-pulse overflow-hidden rounded-2xl border border-gray-100 bg-white">
      <div className="h-1 bg-gray-100" />
      <div className="space-y-3 p-5">
        <div className="flex gap-3">
          <div className="h-11 w-11 shrink-0 rounded-xl bg-gray-100" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-3/4 rounded bg-gray-100" />
            <div className="h-3 w-1/3 rounded bg-gray-100" />
          </div>
        </div>
        <div className="h-3 w-full rounded bg-gray-100" />
        <div className="h-3 w-2/3 rounded bg-gray-100" />
      </div>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white py-20 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-50 text-gray-300">
        {icon}
      </div>
      <p className="text-sm font-semibold text-gray-600">{title}</p>
      <p className="mt-1 text-xs text-gray-400">{description}</p>
    </div>
  );
}

function CourseCard({ course }: { course: StudentCourse }) {
  const { t } = useTranslation();
  const color = courseColor(course.id);
  const active = isActiveCourse(course);

  return (
    <article
      className={`relative flex flex-col overflow-hidden rounded-2xl border border-gray-100 bg-linear-to-br ${color.from} to-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
    >
      <div className={`h-1 w-full ${color.accent}`} />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm ${color.accent}`}
          >
            <BookOpen className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-bold leading-tight text-gray-900">
              {course.name}
            </h3>
            {course.code ? (
              <span
                className={`mt-0.5 inline-block rounded-md border border-current/10 bg-white/70 px-2 py-0.5 text-xs font-bold ${color.text}`}
              >
                {course.code}
              </span>
            ) : null}
          </div>
          <CreditsRing credits={course.credits} accent={color.accent} />
        </div>

        {course.description ? (
          <p className="line-clamp-2 text-xs leading-relaxed text-gray-500">
            {course.description}
          </p>
        ) : null}

        <div className="mt-auto flex items-center justify-between border-t border-gray-100/80 pt-3">
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-gray-500">
            <User className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {course.teacher_name ?? t("student.courses.noTeacher", "No teacher")}
            </span>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
              active ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"
            }`}
          >
            {courseStatusLabel(course, t)}
          </span>
        </div>
      </div>
    </article>
  );
}

function StatCard({
  label,
  value,
  icon,
  bg,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  bg: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${bg}`}>
        {icon}
      </div>
      <div>
        <p className="text-xl font-bold text-gray-900">{value}</p>
        <p className="text-xs text-gray-400">{label}</p>
      </div>
    </div>
  );
}

function Enrolled() {
  const { t } = useTranslation();
  const {
    data: courses = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useStudentCourses();
  const [filter, setFilter] = useState<CourseFilter>("all");

  const filtered = useMemo(
    () =>
      courses.filter((course) => {
        if (filter === "all") return true;
        if (filter === "active") return isActiveCourse(course);
        if (filter === "completed") return course.enrollment_status === "completed";
        return (
          course.status !== "active" ||
          course.enrollment_status === "dropped" ||
          course.enrollment_status === "suspended"
        );
      }),
    [courses, filter],
  );

  const totalCredits = courses.reduce((sum, course) => sum + course.credits, 0);
  const activeCount = courses.filter(isActiveCourse).length;

  return (
    <PageShell>
      <div className="mx-auto max-w-6xl space-y-5">
        <Header
          icon={<GraduationCap className="h-5 w-5 text-white" />}
          iconClass="bg-indigo-500"
          title={t("student.courses.title", "My Courses")}
          subtitle={t(
            "student.courses.subtitle",
            "{{count}} enrolled / {{credits}} total credits",
            {
              count: courses.length,
              credits: totalCredits,
            },
          )}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            label={t("student.courses.stats.total", "Total")}
            value={courses.length}
            icon={<Layers className="h-4 w-4 text-indigo-500" />}
            bg="bg-indigo-50"
          />
          <StatCard
            label={t("student.courses.stats.active", "Active")}
            value={activeCount}
            icon={<BookOpen className="h-4 w-4 text-emerald-500" />}
            bg="bg-emerald-50"
          />
          <StatCard
            label={t("student.courses.stats.credits", "Credits")}
            value={totalCredits}
            icon={<Star className="h-4 w-4 text-amber-500" />}
            bg="bg-amber-50"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map((filterKey) => (
            <button
              key={filterKey}
              type="button"
              onClick={() => setFilter(filterKey)}
              className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-semibold transition-all duration-150 ${
                filter === filterKey
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-gray-200 bg-white text-gray-500 hover:border-indigo-300"
              }`}
            >
              {filterLabel(filterKey, t)}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            isFetching={isFetching}
            onRetry={() => {
              void refetch();
            }}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title={t("student.courses.emptyTitle", "No courses found")}
            description={t(
              "student.courses.emptyDescription",
              "Courses will appear here when your school enrolls you.",
            )}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

function ResourceItem({ item }: { item: StudentCourseContent }) {
  const { t } = useTranslation();
  const safeFileUrl = getSafeStudentContentUrl(item.file_url);

  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2">
      <FileText className="h-4 w-4 shrink-0 text-violet-500" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-bold text-gray-800">{item.title}</p>
        <p className="text-[11px] text-gray-400">
          {t("student.courses.resources.added", "Added {{date}}", {
            date: formatContentDate(item.created_at),
          })}
        </p>
      </div>
      {safeFileUrl ? (
        <a
          href={safeFileUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="student-course-resource-material-link"
          aria-label={t("student.courses.resources.open", "Open resource")}
          className="rounded-lg p-1 text-gray-400 transition hover:bg-white hover:text-violet-600"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      ) : null}
    </div>
  );
}

function CourseResourceCard({
  course,
  resources,
}: {
  course: StudentCourse;
  resources: StudentCourseContent[];
}) {
  const { t } = useTranslation();
  const color = courseColor(course.id);

  return (
    <article className="rounded-2xl border border-gray-100 bg-white p-4 transition-all hover:shadow-sm">
      <div className="flex items-start gap-4">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color.accent}`}
        >
          <BookOpen className="h-4 w-4 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-gray-900">
                {course.name}
              </h2>
              {course.code ? (
                <p className={`text-xs font-medium ${color.text}`}>{course.code}</p>
              ) : null}
            </div>
            <span className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-500">
              {t("student.courses.resources.count", "{{count}} resource(s)", {
                count: resources.length,
              })}
            </span>
          </div>

          {resources.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-3 py-4 text-xs font-medium text-gray-400">
              {t(
                "student.courses.resources.noneForCourse",
                "No materials have been published for this active course yet.",
              )}
            </p>
          ) : (
            <div className="mt-4 space-y-2">
              {resources.map((item) => (
                <ResourceItem key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function Resources() {
  const { t } = useTranslation();
  const coursesQuery = useStudentCourses();
  const contentQuery = useCourseContent();
  const courses = coursesQuery.data ?? [];
  const resources = contentQuery.data ?? [];
  const activeCourses = useMemo(() => courses.filter(isActiveCourse), [courses]);
  const resourcesByCourse = useMemo(() => {
    const groups = new Map<string, StudentCourseContent[]>();
    for (const item of resources) {
      const list = groups.get(item.course_id) ?? [];
      list.push(item);
      groups.set(item.course_id, list);
    }
    return groups;
  }, [resources]);

  const isLoading = coursesQuery.isLoading || contentQuery.isLoading;
  const isError = coursesQuery.isError || contentQuery.isError;
  const isFetching = coursesQuery.isFetching || contentQuery.isFetching;

  return (
    <PageShell>
      <div className="mx-auto max-w-4xl space-y-5">
        <Header
          icon={<Layers className="h-5 w-5 text-white" />}
          iconClass="bg-violet-500"
          title={t("student.courses.resources.title", "Course Resources")}
          subtitle={t(
            "student.courses.resources.subtitle",
            "{{count}} material(s) from active courses",
            { count: resources.length },
          )}
        />

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="h-24 animate-pulse rounded-2xl border border-gray-100 bg-white"
              />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            isFetching={isFetching}
            onRetry={() => {
              void coursesQuery.refetch();
              void contentQuery.refetch();
            }}
          />
        ) : activeCourses.length === 0 ? (
          <EmptyState
            icon={<Layers className="h-6 w-6" />}
            title={t("student.courses.resources.noActiveCourses", "No active courses")}
            description={t(
              "student.courses.resources.noActiveCoursesDescription",
              "Resources will appear when you have active course enrollments.",
            )}
          />
        ) : (
          <div className="space-y-3">
            {activeCourses.map((course) => (
              <CourseResourceCard
                key={course.id}
                course={course}
                resources={resourcesByCourse.get(course.id) ?? []}
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

export const studentMyCoursesViewKeys = ["enrolled", "resources"] as const;
type StudentMyCoursesViewKey = (typeof studentMyCoursesViewKeys)[number];

const studentMyCoursesViewKeySet: ReadonlySet<string> = new Set(
  studentMyCoursesViewKeys,
);

function isStudentMyCoursesViewKey(
  value: string,
): value is StudentMyCoursesViewKey {
  return studentMyCoursesViewKeySet.has(value);
}

const componentMap: Record<StudentMyCoursesViewKey, ComponentType> = {
  enrolled: Enrolled,
  resources: Resources,
};

export default function MyCourses() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentMyCoursesViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentMyCoursesViewKey(slug)) {
      navigate("/s/my-courses/enrolled", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
