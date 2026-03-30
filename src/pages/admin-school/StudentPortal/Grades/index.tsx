import {
  Award,
  ChevronDown,
  ChevronRight,
  Loader2,
  TrendingUp,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import ErrorState from "../../../../components/ErrorState";
import { useGrades } from "../../../../hooks/admin-school/useGrades";
import type { Grade } from "../../../../types";

export default function Grades() {
  const { data: grades, isLoading, isError } = useGrades();
  const [activeTab, setActiveTab] = useState<"overview" | "transcripts">(
    "overview",
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = grades?.length ?? 0;
    const semesters = new Set(
      (grades ?? []).map((g: Grade) => g.semester).filter(Boolean),
    ).size;
    const gradeLetters = (grades ?? []).map((g: Grade) => g.grade);
    const aCount = gradeLetters.filter(
      (g) => g === "A" || g === "A+" || g === "A-",
    ).length;
    return { total, semesters, aCount };
  }, [grades]);

  const renderOverview = () => (
    <>
      <div className="flex items-center justify-between mb-6 shrink-0">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2">
            My Grades
          </h1>
          <p className="text-gray-500 text-sm md:text-base">
            Monitor your academic performance and transcripts.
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
            No grades have been posted yet.
          </div>
        ) : (
          <div className="space-y-4">
            {grades?.map((item: Grade) => (
              <div key={item.id}>
                <div
                  className="p-5 border border-gray-100 rounded-2xl flex items-center justify-between hover:border-indigo-200 transition-colors bg-gray-50/20 cursor-pointer"
                  onClick={() =>
                    setExpandedId(expandedId === item.id ? null : item.id)
                  }
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white rounded-xl border border-gray-100 flex items-center justify-center text-emerald-600 shadow-sm font-bold text-lg">
                      {item.grade}
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900">
                        Course ID: {item.course_id.slice(0, 8)}
                      </h4>
                      <p className="text-xs text-gray-500 uppercase tracking-wider">
                        Posted on{" "}
                        {new Date(item.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <button className="p-2 text-gray-400 hover:text-indigo-600 transition-colors">
                    {expandedId === item.id ? (
                      <ChevronDown className="w-5 h-5" />
                    ) : (
                      <ChevronRight className="w-5 h-5" />
                    )}
                  </button>
                </div>
                {expandedId === item.id && (
                  <div className="ms-16 mt-2 p-4 bg-gray-50 rounded-xl border border-gray-100 text-sm space-y-1">
                    <p>
                      <span className="font-medium text-gray-700">Grade:</span>{" "}
                      {item.grade}
                    </p>
                    <p>
                      <span className="font-medium text-gray-700">
                        Semester:
                      </span>{" "}
                      {item.semester ?? "N/A"}
                    </p>
                    <p>
                      <span className="font-medium text-gray-700">
                        Comments:
                      </span>{" "}
                      {item.comments || "No comments"}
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
    const grouped = (grades || []).reduce<Record<string, Grade[]>>(
      (acc, g: Grade) => {
        const sem = g.semester || "Unspecified";
        (acc[sem] = acc[sem] || []).push(g);
        return acc;
      },
      {},
    );
    return (
      <>
        <div className="flex items-center justify-between mb-6 shrink-0">
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2">
              Transcripts
            </h1>
            <p className="text-gray-500 text-sm md:text-base">
              Your academic records grouped by semester.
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
              No transcript data available.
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
                            Course
                          </th>
                          <th className="text-start py-3 px-4 font-semibold text-gray-500">
                            Grade
                          </th>
                          <th className="text-start py-3 px-4 font-semibold text-gray-500">
                            Comments
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {items.map((g: Grade) => (
                          <tr key={g.id}>
                            <td className="py-3 px-4 text-gray-900">
                              {g.course_id.slice(0, 8)}
                            </td>
                            <td className="py-3 px-4 font-bold text-emerald-600">
                              {g.grade}
                            </td>
                            <td className="py-3 px-4 text-gray-600">
                              {g.comments || "—"}
                            </td>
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
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 shrink-0">
        <div className="bg-linear-to-br from-emerald-500 to-emerald-700 rounded-2xl p-5 text-white shadow-lg shadow-emerald-500/20 relative overflow-hidden">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs font-medium text-white/70 mb-1">
              Total Grades
            </p>
            <p className="text-2xl font-bold">{stats.total}</p>
          </div>
          <Award className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
        </div>
        <div className="bg-linear-to-br from-blue-500 to-blue-700 rounded-2xl p-5 text-white shadow-lg shadow-blue-500/20 relative overflow-hidden">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs font-medium text-white/70 mb-1">Semesters</p>
            <p className="text-2xl font-bold">{stats.semesters}</p>
          </div>
          <TrendingUp className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
        </div>
        <div className="col-span-2 lg:col-span-1 bg-linear-to-br from-purple-500 to-purple-700 rounded-2xl p-5 text-white shadow-lg shadow-purple-500/20 relative overflow-hidden">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs font-medium text-white/70 mb-1">A Grades</p>
            <p className="text-2xl font-bold">{stats.aCount}</p>
          </div>
          <Award className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
        </div>
      </div>

      {/* Inline Pill Tabs */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {[
          { key: "overview" as const, label: "Overview", icon: Award },
          {
            key: "transcripts" as const,
            label: "Transcripts",
            icon: TrendingUp,
          },
        ].map((tab) => (
          <button
            key={tab.key}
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
