import {
  Award,
  BookOpen,
  ChevronRight,
  Clock,
  GraduationCap,
  Library,
  Loader2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  AdminAcademicCourseOverview,
  AdminAcademicGradeDistribution,
} from "../../../../../shared/admin-academics";
import ErrorState from "../../../../components/ErrorState";
import { useAcademicsOverview } from "../../../../hooks/admin-school/useAcademics";

type AcademicsTab = "overview" | "programs" | "resources";

const STATUS_COLORS: Record<AdminAcademicCourseOverview["status"], string> = {
  active: "border-emerald-200 bg-emerald-50 text-emerald-700",
  inactive: "border-gray-200 bg-gray-100 text-gray-600",
  archived: "border-slate-200 bg-slate-100 text-slate-600",
};

function formatNumber(value: number | null, fallback: string) {
  return value === null ? fallback : value.toFixed(1);
}

function weightedGradeAverage(rows: AdminAcademicGradeDistribution[]) {
  const totalGrades = rows.reduce((sum, row) => sum + row.total_grades, 0);
  if (totalGrades === 0) {
    return null;
  }
  const weighted = rows.reduce(
    (sum, row) => sum + (row.average_grade ?? 0) * row.total_grades,
    0,
  );
  return weighted / totalGrades;
}

export default function Academics() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<AcademicsTab>("overview");
  const [syllabusModal, setSyllabusModal] =
    useState<AdminAcademicCourseOverview | null>(null);
  const {
    data: overview,
    isLoading,
    isError,
    refetch,
  } = useAcademicsOverview();

  const courses = overview?.courses ?? [];
  const gradeDistribution = overview?.grade_distribution ?? [];
  const attendanceSummary = overview?.attendance_summary ?? [];

  const stats = useMemo(() => {
    const totalCredits = courses.reduce(
      (sum, course) => sum + course.credits,
      0,
    );
    const totalEnrollments = courses.reduce(
      (sum, course) => sum + course.enrolled_count,
      0,
    );
    const totalGradeRecords = gradeDistribution.reduce(
      (sum, row) => sum + row.total_grades,
      0,
    );
    const totalAttendance = attendanceSummary.reduce(
      (sum, row) => sum + row.count,
      0,
    );
    const presentAttendance =
      attendanceSummary.find((row) => row.status === "present")?.count ?? 0;
    const attendanceRate =
      totalAttendance > 0 ? (presentAttendance / totalAttendance) * 100 : null;

    return {
      averageGrade: weightedGradeAverage(gradeDistribution),
      totalCredits,
      totalEnrollments,
      totalGradeRecords,
      attendanceRate,
    };
  }, [attendanceSummary, courses, gradeDistribution]);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        message={t("academics.load_failed", "Failed to load academics")}
        onRetry={() => void refetch()}
      />
    );
  }

  const tabs: Array<{
    key: AcademicsTab;
    label: string;
    icon: typeof GraduationCap;
  }> = [
    {
      key: "overview",
      label: t("subnav.overview", "Overview"),
      icon: GraduationCap,
    },
    {
      key: "programs",
      label: t("subnav.courses", "Courses"),
      icon: BookOpen,
    },
    {
      key: "resources",
      label: t("academics.resources", "Resources"),
      icon: Library,
    },
  ];

  const renderOverview = () => (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-4">
      <h2 className="mb-6 shrink-0 text-xl font-bold text-gray-900">
        {t("academics.overview", "Overview")}
      </h2>

      <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="rounded-2xl bg-linear-to-br from-indigo-500 to-purple-600 p-5 text-white shadow-md">
          <div className="mb-3 flex items-center gap-3">
            <div className="rounded-xl bg-white/20 p-2">
              <TrendingUp className="h-5 w-5 text-white" />
            </div>
            <span className="font-medium text-indigo-100">
              {t("academics.grades_avg", "Average Grade")}
            </span>
          </div>
          <div className="text-3xl font-bold">
            {formatNumber(stats.averageGrade, t("common.not_available", "-"))}
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-3">
            <div className="rounded-xl bg-emerald-50 p-2">
              <Award className="h-5 w-5 text-emerald-600" />
            </div>
            <span className="font-medium text-gray-600">
              {t("academics.credits_earned", "Credits")}
            </span>
          </div>
          <div className="text-3xl font-bold text-gray-900">
            {stats.totalCredits}
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-3">
            <div className="rounded-xl bg-sky-50 p-2">
              <Users className="h-5 w-5 text-sky-600" />
            </div>
            <span className="font-medium text-gray-600">
              {t("academics.enrollments", "Enrollments")}
            </span>
          </div>
          <div className="text-3xl font-bold text-gray-900">
            {stats.totalEnrollments}
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-3">
            <div className="rounded-xl bg-amber-50 p-2">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <span className="font-medium text-gray-600">
              {t("academics.attendance_rate", "Attendance")}
            </span>
          </div>
          <div className="text-3xl font-bold text-gray-900">
            {stats.attendanceRate === null
              ? t("common.not_available", "-")
              : `${stats.attendanceRate.toFixed(1)}%`}
          </div>
        </div>
      </div>

      <div className="grid min-h-0 gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
          <div className="border-b border-gray-100 px-5 py-4">
            <h3 className="text-lg font-bold text-gray-900">
              {t("academics.grade_distribution", "Grade Distribution")}
            </h3>
            <p className="text-sm text-gray-500">
              {t(
                "academics.grade_distribution_desc",
                "Course-level averages from recorded grades.",
              )}
            </p>
          </div>
          <div className="divide-y divide-gray-100">
            {gradeDistribution.length === 0 ? (
              <div className="p-10 text-center text-gray-500">
                {t("academics.no_records", "No academic records found")}
              </div>
            ) : (
              gradeDistribution.map((row) => (
                <div
                  key={row.course_id}
                  className="flex items-center justify-between gap-4 p-4"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                      <Award className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-medium text-gray-900">
                        {row.course_name ?? t("academics.unnamed_course", "Unnamed Course")}
                      </div>
                      <div className="text-sm text-gray-500">
                        {t("academics.grade_records_count", {
                          defaultValue: "{{count}} grade records",
                          count: row.total_grades,
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-semibold text-gray-900">
                      {formatNumber(
                        row.average_grade,
                        t("common.not_available", "-"),
                      )}
                    </span>
                    <ChevronRight className="h-4 w-4 text-gray-300" />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5">
          <h3 className="mb-1 text-lg font-bold text-gray-900">
            {t("academics.attendance_summary", "Attendance Summary")}
          </h3>
          <p className="mb-4 text-sm text-gray-500">
            {t(
              "academics.attendance_summary_desc",
              "Attendance records from the last 30 days.",
            )}
          </p>
          <div className="space-y-3">
            {attendanceSummary.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500">
                {t("academics.no_attendance_records", "No attendance records found")}
              </div>
            ) : (
              attendanceSummary.map((row) => (
                <div
                  key={row.status}
                  className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3"
                >
                  <span className="text-sm font-medium capitalize text-gray-700">
                    {t(`attendance.status.${row.status}`, row.status)}
                  </span>
                  <span className="text-sm font-bold text-gray-900">
                    {row.count}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderPrograms = () => (
    <div className="flex min-h-0 flex-1 flex-col">
      <h2 className="mb-6 shrink-0 text-xl font-bold text-gray-900">
        {t("academics.programs", "Programs")}
      </h2>
      <div className="grid grid-cols-1 gap-4 overflow-y-auto pb-4 md:grid-cols-2">
        {courses.length === 0 ? (
          <div className="col-span-full rounded-3xl border-2 border-dashed border-gray-100 py-12 text-center text-gray-500">
            {t("academics.no_courses", "No courses found")}
          </div>
        ) : (
          courses.map((course) => (
            <div
              key={course.id}
              className="group rounded-2xl border border-gray-200 bg-white p-5 transition-all hover:border-indigo-300 hover:shadow-md"
            >
              <div className="mb-4 flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <BookOpen className="h-5 w-5" />
                </div>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium uppercase tracking-wider ${STATUS_COLORS[course.status]}`}
                >
                  {t(`courses.status.${course.status}`, course.status)}
                </span>
              </div>
              <h3 className="mb-1 text-lg font-bold text-gray-900">
                {course.name}
              </h3>
              <p className="mb-4 text-sm text-gray-500">
                {course.code ?? t("common.not_available", "-")}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="block text-xs font-semibold uppercase text-gray-400">
                    {t("academics.credits", "Credits")}
                  </span>
                  <span className="font-medium text-gray-900">
                    {t("academics.credit_units", {
                      defaultValue: "{{count}} units",
                      count: course.credits,
                    })}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-gray-400">
                    {t("academics.enrolled", "Enrolled")}
                  </span>
                  <span className="font-medium text-gray-900">
                    {course.enrolled_count}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="block text-xs font-semibold uppercase text-gray-400">
                    {t("courses.teacher", "Teacher")}
                  </span>
                  <span className="font-medium text-gray-900">
                    {course.teacher_name ?? t("common.not_available", "-")}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSyllabusModal(course)}
                className="mt-5 w-full rounded-xl bg-indigo-50 py-2 text-sm font-medium text-indigo-600 transition-colors hover:bg-indigo-100"
              >
                {t("academics.view_syllabus", "View syllabus")}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );

  const renderResources = () => (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center py-16 text-center">
      <div className="mb-5 rounded-3xl bg-indigo-50 p-5">
        <Library className="h-10 w-10 text-indigo-400" />
      </div>
      <h2 className="mb-2 text-xl font-bold text-gray-900">
        {t("academics.resources", "Resources")}
      </h2>
      <p className="max-w-md text-sm text-gray-500">
        {t(
          "academics.resources_unavailable",
          "Academic resource catalog is not configured in the current Academics API.",
        )}
      </p>
    </div>
  );

  const renderContent = () => {
    if (activeTab === "programs") {
      return renderPrograms();
    }
    if (activeTab === "resources") {
      return renderResources();
    }
    return renderOverview();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
        {renderContent()}
      </div>

      {syllabusModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm"
          onClick={() => setSyllabusModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">
                {t("academics.view_syllabus", "View syllabus")}
              </h2>
              <button
                type="button"
                onClick={() => setSyllabusModal(null)}
                className="rounded-lg p-2 text-gray-400 hover:text-gray-600"
                aria-label={t("common.close", "Close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div className="rounded-xl bg-indigo-50 p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-indigo-500">
                  {t("common.name", "Name")}
                </p>
                <p className="text-lg font-bold text-gray-900">
                  {syllabusModal.name}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-gray-50 p-4">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
                    {t("courses.code", "Code")}
                  </p>
                  <p className="font-semibold text-gray-900">
                    {syllabusModal.code ?? t("common.not_available", "-")}
                  </p>
                </div>
                <div className="rounded-xl bg-gray-50 p-4">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
                    {t("academics.credits", "Credits")}
                  </p>
                  <p className="font-semibold text-gray-900">
                    {t("academics.credit_units", {
                      defaultValue: "{{count}} units",
                      count: syllabusModal.credits,
                    })}
                  </p>
                </div>
              </div>
              {syllabusModal.description && (
                <div className="rounded-xl bg-gray-50 p-4">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
                    {t("common.description", "Description")}
                  </p>
                  <p className="text-sm text-gray-700">
                    {syllabusModal.description}
                  </p>
                </div>
              )}
              <div className="rounded-xl bg-gray-50 p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
                  {t("common.status", "Status")}
                </p>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_COLORS[syllabusModal.status]}`}
                >
                  {t(
                    `courses.status.${syllabusModal.status}`,
                    syllabusModal.status,
                  )}
                </span>
              </div>
              <div className="rounded-xl bg-gray-50 p-4">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
                  {t("courses.teacher", "Teacher")}
                </p>
                <p className="font-semibold text-gray-900">
                  {syllabusModal.teacher_name ?? t("common.not_available", "-")}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
