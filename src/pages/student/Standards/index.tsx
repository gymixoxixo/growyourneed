import { Target } from "lucide-react";
import { motion } from "motion/react";
import { useStudentStandards } from "../../../hooks/student/useStudentStandards";

type MasteryLevel =
  | "mastered"
  | "proficient"
  | "developing"
  | "needs-improvement";

const masteryConfig: Record<
  MasteryLevel,
  { label: string; color: string; bg: string; bar: string }
> = {
  mastered: {
    label: "Mastered",
    color: "text-green-700",
    bg: "bg-green-50",
    bar: "bg-green-500",
  },
  proficient: {
    label: "Proficient",
    color: "text-sky-700",
    bg: "bg-sky-50",
    bar: "bg-sky-500",
  },
  developing: {
    label: "Developing",
    color: "text-amber-700",
    bg: "bg-amber-50",
    bar: "bg-amber-500",
  },
  "needs-improvement": {
    label: "Needs Improvement",
    color: "text-red-700",
    bg: "bg-red-50",
    bar: "bg-red-400",
  },
};

export default function StudentStandards() {
  const { data: standards = [], isLoading } = useStudentStandards();

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const total = standards.length;
  const mastered = standards.filter(
    (s) => s.mastery_level === "mastered",
  ).length;
  const proficient = standards.filter(
    (s) => s.mastery_level === "proficient",
  ).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-4"
    >
      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="bg-white rounded-2xl border border-gray-100 p-4 text-center">
          <p className="text-2xl font-bold text-gray-800">{total}</p>
          <p className="text-xs text-gray-500 mt-0.5">Total Courses</p>
        </div>
        <div className="bg-green-50 rounded-2xl border border-green-100 p-4 text-center">
          <p className="text-2xl font-bold text-green-700">{mastered}</p>
          <p className="text-xs text-green-600 mt-0.5">Mastered</p>
        </div>
        <div className="bg-sky-50 rounded-2xl border border-sky-100 p-4 text-center">
          <p className="text-2xl font-bold text-sky-700">{proficient}</p>
          <p className="text-xs text-sky-600 mt-0.5">Proficient</p>
        </div>
      </div>

      {/* Standards list */}
      <div className="flex items-center gap-2 mb-3">
        <Target className="w-5 h-5 text-sky-500" />
        <h2 className="font-semibold text-gray-800">Standards Mastery</h2>
      </div>

      {standards.length === 0 && (
        <div className="flex flex-col items-center py-16 text-gray-400 gap-2">
          <Target className="w-10 h-10 text-sky-200" />
          <p className="text-sm">No grade data available yet</p>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {standards.map((s) => {
          const level =
            (s.mastery_level as MasteryLevel) in masteryConfig
              ? (s.mastery_level as MasteryLevel)
              : "needs-improvement";
          const cfg = masteryConfig[level];
          const pct = Math.min(100, Math.round(s.avg_score ?? 0));
          return (
            <div
              key={s.course_id}
              className={`rounded-2xl border p-4 ${cfg.bg}`}
            >
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="font-semibold text-sm text-gray-800">
                    {s.course_name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {s.grade_count} grade(s) recorded
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-full bg-white/70 ${cfg.color}`}
                >
                  {cfg.label}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex-1 h-2 bg-white/60 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${cfg.bar}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span
                  className={`text-sm font-bold w-10 text-end ${cfg.color}`}
                >
                  {pct}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
