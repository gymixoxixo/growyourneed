import { Award, ChevronDown, ChevronRight, Loader2, TrendingUp } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useGrades } from "../../../../hooks/admin-school/useGrades";
import type { Grade } from "../../../../types";

export default function Grades() {
  const { t } = useTranslation();
  const { data: grades, isLoading, isError } = useGrades();
  const [activeTab, setActiveTab] = useState<"overview" | "transcripts">("overview");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = grades?.length ?? 0;
    const semesters = new Set((grades ?? []).map((g: Grade) => g.semester).filter(Boolean)).size;
    const gradeLetters = (grades ?? []).map((g: Grade) => g.grade);
    const aCount = gradeLetters.filter((g) => g === "A" || g === "A+" || g === "A-").length;
    return { total, semesters, aCount };
  }, [grades]);
  const summaryItems = [
    {
      key: "total",
      label: t("grades.total_grades", "Total Grades"),
      value: stats.total,
      icon: Award,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "semesters",
      label: t("grades.semesters", "Semesters"),
      value: stats.semesters,
      icon: TrendingUp,
      iconClassName: "text-blue-600",
      iconContainerClassName: "bg-blue-50",
      surfaceClassName: "ring-blue-100",
    },
    {
      key: "a-grades",
      label: t("grades.a_grades", "A Grades"),
      value: stats.aCount,
      icon: Award,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ] as const;

  const renderOverview = () => (
    <>
      <div className="flex items-center justify-between mb-6 shrink-0">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2">
            {t("grades.my_grades", "My Grades")}
          </h1>
          <p className="text-gray-500 text-sm md:text-base">
            {t(
              "grades.performance_description",
              "Monitor your academic performance and transcripts.",
            )}
          </p>
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-auto">
        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
          </div>
        ) : grades?.length === 0 ? (
          <div className="py-20 text-center text-gray-400 italic">
            {t("grades.none_posted", "No grades have been posted yet.")}
          </div>
        ) : (
          <div className="space-y-4">
            {grades?.map((item: Grade) => (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={expandedId === item.id}
                  aria-label={t("grades.toggle_grade_details", "Toggle grade details")}
                  className="w-full p-5 border border-gray-100 rounded-2xl flex items-center justify-between hover:border-indigo-200 transition-colors bg-gray-50/20 cursor-pointer text-start"
                  onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white rounded-xl border border-gray-100 flex items-center justify-center text-emerald-600 shadow-sm font-bold text-lg">
                      {item.grade}
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900">
                        {t("grades.course_id", "Course ID")}: {item.course_id.slice(0, 8)}
                      </h4>
                      <p className="text-xs text-gray-500 uppercase tracking-wider">
                        {t("grades.posted_on", "Posted on")}{" "}
                        {new Date(item.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <span className="p-2 text-gray-400 transition-colors">
                    {expandedId === item.id ? (
                      <ChevronDown className="w-5 h-5" />
                    ) : (
                      <ChevronRight className="w-5 h-5" />
                    )}
                  </span>
                </button>
                {expandedId === item.id && (
                  <div className="ms-16 mt-2 p-4 bg-gray-50 rounded-xl border border-gray-100 text-sm space-y-1">
                    <p>
                      <span className="font-medium text-gray-700">
                        {t("grades.grade", "Grade")}:
                      </span>{" "}
                      {item.grade}
                    </p>
                    <p>
                      <span className="font-medium text-gray-700">
                        {t("grades.semester", "Semester")}:
                      </span>{" "}
                      {item.semester ?? "N/A"}
                    </p>
                    <p>
                      <span className="font-medium text-gray-700">
                        {t("grades.comments", "Comments")}:
                      </span>{" "}
                      {item.comments || t("grades.no_comments", "No comments")}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );

  const renderTranscripts = () => {
    const grouped = (grades || []).reduce<Record<string, Grade[]>>((acc, g: Grade) => {
      const sem = g.semester || t("grades.unspecified", "Unspecified");
      const items = acc[sem] ?? [];
      items.push(g);
      acc[sem] = items;
      return acc;
    }, {});
    return (
      <>
        <div className="flex items-center justify-between mb-6 shrink-0">
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2">
              {t("grades.transcripts", "Transcripts")}
            </h1>
            <p className="text-gray-500 text-sm md:text-base">
              {t("grades.transcripts_description", "Your academic records grouped by semester.")}
            </p>
          </div>
        </div>
        <div className="flex-1 min-h-0 overflow-auto">
          {isLoading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            </div>
          ) : Object.keys(grouped).length === 0 ? (
            <div className="py-20 text-center text-gray-400 italic">
              {t("grades.no_transcript_data", "No transcript data available.")}
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(grouped).map(([semester, items]) => (
                <div key={semester}>
                  <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-3">
                    {semester}
                  </h3>
                  <div className="border border-gray-100 rounded-2xl overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="text-start py-3 px-4 font-semibold text-gray-500">
                            {t("courses.course", "Course")}
                          </th>
                          <th className="text-start py-3 px-4 font-semibold text-gray-500">
                            {t("grades.grade", "Grade")}
                          </th>
                          <th className="text-start py-3 px-4 font-semibold text-gray-500">
                            {t("grades.comments", "Comments")}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {items.map((g: Grade) => (
                          <tr key={g.id}>
                            <td className="py-3 px-4 text-gray-900">{g.course_id.slice(0, 8)}</td>
                            <td className="py-3 px-4 font-bold text-emerald-600">{g.grade}</td>
                            <td className="py-3 px-4 text-gray-600">{g.comments || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </>
    );
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      {/* Inline Pill Tabs */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {[
          { key: "overview" as const, label: t("common.overview", "Overview"), icon: Award },
          {
            key: "transcripts" as const,
            label: t("grades.transcripts", "Transcripts"),
            icon: TrendingUp,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        {activeTab === "overview" ? renderOverview() : renderTranscripts()}
      </div>
    </motion.div>
  );
}
