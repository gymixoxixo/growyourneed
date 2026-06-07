import {
  BarChart,
  CheckCircle,
  Loader2,
  TrendingUp,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useProgress } from "../../../../hooks/admin-school/useStrategic";
import type {
  AdminCoursePerformance,
  AdminObjectiveProgress,
} from "../../../../../shared/admin-strategic-goals";

export default function Progress() {
  const { t } = useTranslation();
  const {
    data: progressData,
    isLoading,
    isError,
    refetch,
  } = useProgress();

  const progStats = useMemo(() => {
    if (!progressData) return { attendanceRate: 0, courses: 0, objectives: 0 };
    return {
      attendanceRate: Math.round(
        progressData.attendance_rate?.attendance_rate ?? 0,
      ),
      courses: Array.isArray(progressData.course_performance)
        ? progressData.course_performance.length
        : 0,
      objectives: Array.isArray(progressData.objectives)
        ? progressData.objectives.length
        : 0,
    };
  }, [progressData]);

  const summaryItems = [
    {
      key: "attendance",
      label: "Attendance Rate",
      value: `${progStats.attendanceRate}%`,
      icon: CheckCircle,
      surfaceClassName: "border-emerald-100/80",
      iconContainerClassName:
        "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
      iconClassName: "text-emerald-600",
    },
    {
      key: "courses",
      label: "Courses",
      value: progStats.courses,
      icon: TrendingUp,
      surfaceClassName: "border-indigo-100/80",
      iconContainerClassName:
        "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
      iconClassName: "text-indigo-600",
    },
    {
      key: "objectives",
      label: "Objectives",
      value: progStats.objectives,
      icon: BarChart,
      surfaceClassName: "border-purple-100/80",
      iconContainerClassName:
        "from-purple-100 via-white to-purple-50 shadow-[0_10px_24px_-18px_rgba(147,51,234,0.5)]",
      iconClassName: "text-purple-600",
    },
  ];

  if (isError) {
    return (
      <ErrorState
        message={t(
          "strategic.progress_load_failed",
          "Failed to load strategic progress.",
        )}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip items={summaryItems} />

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 md:mb-3 shrink-0">
          {t("subnav.progress")}
        </h1>
        <p className="text-gray-500 mb-8 text-sm md:text-base xl:text-lg shrink-0">
          {t("strategic.track_progress")}
        </p>

        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            </div>
          ) : !progressData ? (
            <div className="py-20 text-center text-gray-400 italic">
              {t("strategic.track_progress")}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Attendance Rate */}
              {progressData.attendance_rate && (
                <div className="p-5 border border-gray-100 rounded-2xl">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 shrink-0">
                      <CheckCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">
                        Attendance Rate (30 days)
                      </p>
                      <p className="text-2xl font-light tracking-tight text-gray-900">
                        {progressData.attendance_rate.attendance_rate ?? 0}%
                      </p>
                    </div>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{
                        width: `${Math.min(progressData.attendance_rate.attendance_rate ?? 0, 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Course Performance */}
              {Array.isArray(progressData.course_performance) &&
                progressData.course_performance.length > 0 && (
                  <div className="p-5 border border-gray-100 rounded-2xl">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 shrink-0">
                        <TrendingUp className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-semibold text-gray-900">
                        Course Performance
                      </p>
                    </div>
                    <div className="space-y-3">
                      {progressData.course_performance.map(
                        (cp: AdminCoursePerformance) => (
                          <div
                            key={cp.name}
                            className="flex items-center gap-4"
                          >
                            <span className="text-sm text-gray-700 w-40 truncate">
                              {cp.name ?? "Unknown"}
                            </span>
                            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-indigo-500 rounded-full"
                                style={{
                                  width: `${Math.min(cp.avg_grade ?? 0, 100)}%`,
                                }}
                              />
                            </div>
                            <span className="text-xs font-medium text-gray-500 w-16 text-end">
                              {Number(cp.avg_grade ?? 0).toFixed(1)}%
                            </span>
                            <span className="text-[10px] text-gray-400 flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {cp.student_count}
                            </span>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                )}

              {/* Objectives */}
              {Array.isArray(progressData.objectives) &&
                progressData.objectives.length > 0 && (
                  <div className="p-5 border border-gray-100 rounded-2xl">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600 shrink-0">
                        <BarChart className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-semibold text-gray-900">
                        Objective Progress
                      </p>
                    </div>
                    <div className="space-y-3">
                      {progressData.objectives.map((obj: AdminObjectiveProgress) => (
                        <div key={obj.id} className="flex items-center gap-4">
                          <span className="text-sm text-gray-700 w-40 truncate">
                            {obj.title}
                          </span>
                          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-amber-500 rounded-full"
                              style={{ width: `${obj.progress ?? 0}%` }}
                            />
                          </div>
                          <span className="text-xs font-medium text-gray-500 w-12 text-end">
                            {obj.progress ?? 0}%
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${obj.status === "completed" ? "bg-emerald-50 text-emerald-600" : "bg-gray-50 text-gray-500"}`}
                          >
                            {obj.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Empty: no data in any section */}
              {(!progressData.course_performance ||
                progressData.course_performance.length === 0) &&
                (!progressData.objectives ||
                  progressData.objectives.length === 0) &&
                !progressData.attendance_rate && (
                  <div className="py-20 text-center text-gray-400 italic">
                    {t("strategic.track_progress")}
                  </div>
                )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
