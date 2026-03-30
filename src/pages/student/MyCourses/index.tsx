import { BookOpen, GraduationCap, Layers, Star, User } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { StudentCourse } from "../../../hooks/student/useStudentCourses";
import { useStudentCourses } from "../../../hooks/student/useStudentCourses";

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const CARD_COLORS = [
  {
    from: "from-indigo-50",
    accent: "bg-indigo-500",
    ring: "ring-indigo-400",
    text: "text-indigo-700",
  },
  {
    from: "from-violet-50",
    accent: "bg-violet-500",
    ring: "ring-violet-400",
    text: "text-violet-700",
  },
  {
    from: "from-sky-50",
    accent: "bg-sky-500",
    ring: "ring-sky-400",
    text: "text-sky-700",
  },
  {
    from: "from-emerald-50",
    accent: "bg-emerald-500",
    ring: "ring-emerald-400",
    text: "text-emerald-700",
  },
  {
    from: "from-amber-50",
    accent: "bg-amber-500",
    ring: "ring-amber-400",
    text: "text-amber-700",
  },
  {
    from: "from-rose-50",
    accent: "bg-rose-500",
    ring: "ring-rose-400",
    text: "text-rose-700",
  },
];
function courseColor(id: string) {
  const n = id.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  return CARD_COLORS[n % CARD_COLORS.length];
}

// â”€â”€ credits ring â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function CreditsRing({ credits, accent }: { credits: number; accent: string }) {
  const pct = Math.min((credits / 6) * 100, 100);
  const r = 22;
  const circ = 2 * Math.PI * r;
  const fill = (pct / 100) * circ;
  const fillColor = accent.replace("bg-", "").replace("-500", "");
  const colorMap: Record<string, string> = {
    indigo: "#6366f1",
    violet: "#8b5cf6",
    sky: "#0ea5e9",
    emerald: "#10b981",
    amber: "#f59e0b",
    rose: "#f43f5e",
  };
  const stroke = colorMap[fillColor] ?? "#6366f1";

  return (
    <div className="relative w-12 h-12 shrink-0">
      <svg className="-rotate-90 w-full h-full">
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke="#f3f4f6"
          strokeWidth="5"
        />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          strokeWidth="5"
          strokeDasharray={`${fill} ${circ}`}
          strokeLinecap="round"
          stroke={stroke}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs font-black text-gray-900 leading-none">
          {credits}
        </span>
        <span className="text-[9px] text-gray-400 leading-none">cr</span>
      </div>
    </div>
  );
}

// â”€â”€ course card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function CourseCard({ course }: { course: StudentCourse }) {
  const color = courseColor(course.id);
  const isActive =
    course.enrollment_status === "enrolled" || course.status === "active";

  return (
    <div
      className={`relative bg-linear-to-br ${color.from} to-white border border-gray-100 rounded-2xl overflow-hidden hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col`}
    >
      <div className={`h-1 w-full ${color.accent}`} />
      <div className="p-5 flex flex-col flex-1 gap-4">
        {/* Header row */}
        <div className="flex items-start gap-3">
          <div
            className={`w-11 h-11 ${color.accent} rounded-xl flex items-center justify-center shrink-0 shadow-sm`}
          >
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-bold text-gray-900 leading-tight truncate">
              {course.name}
            </h3>
            {course.code && (
              <span
                className={`text-xs font-bold ${color.text} bg-white/70 px-2 py-0.5 rounded-md mt-0.5 inline-block border border-current/10`}
              >
                {course.code}
              </span>
            )}
          </div>
          <CreditsRing credits={course.credits} accent={color.accent} />
        </div>

        {/* Description */}
        {course.description && (
          <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">
            {course.description}
          </p>
        )}

        {/* Footer */}
        <div className="mt-auto flex items-center justify-between pt-3 border-t border-gray-100/80">
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <User className="w-3.5 h-3.5" />
            <span className="truncate max-w-27.5">
              {course.teacher_name ?? "No teacher"}
            </span>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full ${isActive ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"}`}
          >
            {isActive ? "Active" : course.enrollment_status}
          </span>
        </div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden animate-pulse">
      <div className="h-1 bg-gray-100" />
      <div className="p-5 space-y-3">
        <div className="flex gap-3">
          <div className="w-11 h-11 bg-gray-100 rounded-xl shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-gray-100 rounded w-3/4" />
            <div className="h-3 bg-gray-100 rounded w-1/3" />
          </div>
        </div>
        <div className="h-3 bg-gray-100 rounded w-full" />
        <div className="h-3 bg-gray-100 rounded w-2/3" />
      </div>
    </div>
  );
}

// â”€â”€ sub-pages â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const FILTERS = ["all", "active", "completed", "inactive"] as const;
type CourseFilter = (typeof FILTERS)[number];

function Enrolled() {
  const { data: courses, isLoading } = useStudentCourses();
  const [filter, setFilter] = useState<CourseFilter>("all");

  const list = courses ?? [];
  const filtered = list.filter((c) => {
    if (filter === "all") return true;
    if (filter === "active")
      return c.status === "active" || c.enrollment_status === "enrolled";
    if (filter === "completed")
      return c.enrollment_status === "completed" || c.status === "completed";
    if (filter === "inactive")
      return c.status === "inactive" || c.enrollment_status === "dropped";
    return true;
  });

  const totalCredits = list.reduce((s, c) => s + (c.credits ?? 0), 0);
  const activeCount = list.filter(
    (c) => c.status === "active" || c.enrollment_status === "enrolled",
  ).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center shadow-sm">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">My Courses</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {list.length} enrolled · {totalCredits} total credits
            </p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: "Total",
              value: list.length,
              icon: <Layers className="w-4 h-4 text-indigo-500" />,
              bg: "bg-indigo-50",
            },
            {
              label: "Active",
              value: activeCount,
              icon: <BookOpen className="w-4 h-4 text-emerald-500" />,
              bg: "bg-emerald-50",
            },
            {
              label: "Credits",
              value: totalCredits,
              icon: <Star className="w-4 h-4 text-amber-500" />,
              bg: "bg-amber-50",
            },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
            >
              <div
                className={`w-8 h-8 ${s.bg} rounded-xl flex items-center justify-center shrink-0`}
              >
                {s.icon}
              </div>
              <div>
                <p className="text-xl font-bold text-gray-900">{s.value}</p>
                <p className="text-xs text-gray-400">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filter chips */}
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap border transition-all duration-150 ${
                filter === f
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-white text-gray-500 border-gray-200 hover:border-indigo-300"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <BookOpen className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              No courses found
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((c: StudentCourse) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function Resources() {
  const { data: courses, isLoading } = useStudentCourses();
  const list = courses ?? [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-violet-500 rounded-xl flex items-center justify-center shadow-sm">
            <Layers className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Course Resources
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">Materials per course</p>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-16 bg-white rounded-2xl border border-gray-100 animate-pulse"
              />
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
            <Layers className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm text-gray-500">No courses yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((c: StudentCourse) => {
              const color = courseColor(c.id);
              return (
                <div
                  key={c.id}
                  className={`bg-white border border-gray-100 rounded-2xl p-4 flex items-center gap-4 hover:shadow-sm transition-all`}
                >
                  <div
                    className={`w-10 h-10 ${color.accent} rounded-xl flex items-center justify-center shrink-0`}
                  >
                    <BookOpen className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">
                      {c.name}
                    </p>
                    {c.code && (
                      <p className={`text-xs font-medium ${color.text}`}>
                        {c.code}
                      </p>
                    )}
                  </div>
                  <div className="text-xs text-gray-400 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-100">
                    No resources
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// â”€â”€ router â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const componentMap: Record<string, React.ComponentType> = {
  enrolled: Enrolled,
  resources: Resources,
};

export default function MyCourses() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/s/my-courses/enrolled", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
