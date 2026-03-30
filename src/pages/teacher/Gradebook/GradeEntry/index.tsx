import {
  Award,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  Save,
  TrendingUp,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  useTeacherClasses,
  useTeacherClassStudents,
  type ClassStudent,
} from "../../../../hooks/teacher/useTeacherClasses";
import {
  useBulkSubmitGrades,
  useTeacherGrades,
} from "../../../../hooks/teacher/useTeacherGrades";
import type { ClassRecord, Grade } from "../../../../types";

// ── grade config ─────────────────────────────────────────────────────────────

const GRADE_OPTS = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D", "F"];

const GRADE_COLOR: Record<string, { bg: string; text: string; ring: string }> =
  {
    A: {
      bg: "bg-emerald-100",
      text: "text-emerald-700",
      ring: "ring-emerald-300",
    },
    "A-": {
      bg: "bg-emerald-50",
      text: "text-emerald-600",
      ring: "ring-emerald-200",
    },
    "B+": { bg: "bg-blue-100", text: "text-blue-700", ring: "ring-blue-300" },
    B: { bg: "bg-blue-50", text: "text-blue-600", ring: "ring-blue-200" },
    "B-": { bg: "bg-sky-50", text: "text-sky-600", ring: "ring-sky-200" },
    "C+": { bg: "bg-amber-50", text: "text-amber-600", ring: "ring-amber-200" },
    C: { bg: "bg-amber-100", text: "text-amber-700", ring: "ring-amber-300" },
    "C-": {
      bg: "bg-orange-50",
      text: "text-orange-600",
      ring: "ring-orange-200",
    },
    D: { bg: "bg-rose-50", text: "text-rose-600", ring: "ring-rose-200" },
    F: { bg: "bg-red-100", text: "text-red-700", ring: "ring-red-300" },
  };

const GRADE_SCALE_TILES = [
  { grade: "A", range: "90–100", color: "bg-emerald-400" },
  { grade: "B", range: "80–89", color: "bg-blue-400" },
  { grade: "C", range: "70–79", color: "bg-amber-400" },
  { grade: "D", range: "60–69", color: "bg-orange-400" },
  { grade: "F", range: "< 60", color: "bg-red-400" },
];

function gradeColor(g: string | undefined) {
  if (!g) return null;
  const base =
    g.charAt(0) + (g.includes("+") ? "+" : g.includes("-") ? "-" : "");
  return GRADE_COLOR[base] ?? GRADE_COLOR[g.charAt(0)] ?? null;
}

function avatarColor(name: string) {
  const n = name.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const COLORS = [
    "bg-indigo-500",
    "bg-violet-500",
    "bg-blue-500",
    "bg-emerald-500",
    "bg-amber-500",
    "bg-rose-500",
    "bg-cyan-500",
    "bg-teal-500",
  ];
  return COLORS[n % COLORS.length];
}

// ── component ─────────────────────────────────────────────────────────────────

export default function GradeEntry() {
  const { data: classes } = useTeacherClasses();
  const [courseId, setCourseId] = useState("");
  const [semester, setSemester] = useState("2024-1");
  const [newGrades, setNewGrades] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Set<string>>(new Set());

  const { data: studentsData, isLoading: studentsLoading } =
    useTeacherClassStudents(courseId);
  const { data: existingGrades } = useTeacherGrades(
    courseId ? { course_id: courseId } : undefined,
  );
  const bulk = useBulkSubmitGrades();

  const students = (studentsData ?? []) as ClassStudent[];
  const grades = (existingGrades ?? []) as Grade[];

  const existingMap = useMemo(() => {
    const m: Record<string, string> = {};
    grades.forEach((g) => {
      if (g.student_id) m[g.student_id] = g.grade;
    });
    return m;
  }, [grades]);

  const stats = useMemo(() => {
    const graded = students.filter(
      (s) => existingMap[s.id] || newGrades[s.id],
    ).length;
    const passGrades = new Set(["A", "A-", "B+", "B", "B-", "C+", "C", "C-"]);
    const pass = grades.filter(
      (g) => g.grade && passGrades.has(g.grade),
    ).length;
    return {
      total: students.length,
      graded,
      pending: students.length - graded,
      passRate:
        grades.length > 0 ? Math.round((pass / grades.length) * 100) : null,
    };
  }, [students, grades, existingMap, newGrades]);

  const handleSave = async () => {
    const entries = Object.entries(newGrades).filter(([, g]) => g !== "");
    if (!entries.length) {
      toast.error("No grades to save");
      return;
    }
    if (!courseId) {
      toast.error("Please select a class");
      return;
    }
    try {
      await bulk.mutateAsync({
        course_id: courseId,
        semester,
        entries: entries.map(([student_id, grade]) => ({ student_id, grade })),
      });
      setSaved((prev) => {
        const next = new Set(prev);
        entries.forEach(([id]) => next.add(id));
        return next;
      });
      setNewGrades({});
      toast.success(
        `${entries.length} grade${entries.length > 1 ? "s" : ""} saved`,
      );
    } catch {
      toast.error("Failed to save grades");
    }
  };

  const pendingCount = Object.values(newGrades).filter(Boolean).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-5">
        {/* ── Header ── */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center shadow-sm">
              <BookMarked className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Grade Entry</h1>
              <p className="text-xs text-gray-400">
                Enter and track student grades
              </p>
            </div>
          </div>
          <button
            onClick={handleSave}
            disabled={bulk.isPending || pendingCount === 0}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-sm"
          >
            <Save className="w-4 h-4" />
            {bulk.isPending
              ? "Saving…"
              : `Save${pendingCount > 0 ? ` (${pendingCount})` : ""}`}
          </button>
        </div>

        {/* ── Grade scale legend ── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
            Grade Scale
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            {GRADE_SCALE_TILES.map((t) => (
              <div key={t.grade} className="flex items-center gap-1.5">
                <div className={`w-3 h-3 rounded-full ${t.color}`} />
                <span className="text-xs font-semibold text-gray-700">
                  {t.grade}
                </span>
                <span className="text-xs text-gray-400">{t.range}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Selectors ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
              Class / Course
            </label>
            <div className="relative">
              <select
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setNewGrades({});
                  setSaved(new Set());
                }}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-400 pr-8"
              >
                <option value="">— Choose a class —</option>
                {((classes as ClassRecord[] | undefined) ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.course_name ?? "Class"}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute inset-e-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
              Semester
            </label>
            <div className="relative">
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-400 pr-8"
              >
                <option value="2024-1">2024 – Semester 1</option>
                <option value="2024-2">2024 – Semester 2</option>
                <option value="2025-1">2025 – Semester 1</option>
                <option value="2025-2">2025 – Semester 2</option>
              </select>
              <ChevronDown className="absolute inset-e-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* ── Stats ── */}
        {courseId && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              {
                label: "Students",
                value: stats.total,
                icon: <Users className="w-4 h-4 text-indigo-400" />,
                color: "text-indigo-600",
              },
              {
                label: "Graded",
                value: stats.graded,
                icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
                color: "text-emerald-600",
              },
              {
                label: "Pending",
                value: stats.pending,
                icon: <Award className="w-4 h-4 text-amber-400" />,
                color: "text-amber-600",
              },
              {
                label: "Pass Rate",
                value: stats.passRate != null ? `${stats.passRate}%` : "—",
                icon: <TrendingUp className="w-4 h-4 text-blue-400" />,
                color: "text-blue-600",
              },
            ].map((s) => (
              <div
                key={s.label}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
              >
                <div className="flex items-center gap-2 mb-1">
                  {s.icon}
                  <p className="text-xs text-gray-400">{s.label}</p>
                </div>
                <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* ── Students table ── */}
        {courseId && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            {studentsLoading ? (
              <div className="p-12 text-center">
                <div className="w-8 h-8 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin mx-auto" />
              </div>
            ) : students.length === 0 ? (
              <div className="p-12 text-center">
                <Users className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                <p className="text-gray-400 text-sm">
                  No students in this class
                </p>
              </div>
            ) : (
              <>
                <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Students
                  </p>
                  <p className="text-xs text-gray-400">
                    {students.length} total
                  </p>
                </div>
                <div className="divide-y divide-gray-50">
                  {students.map((student) => {
                    const existing = existingMap[student.id];
                    const draft = newGrades[student.id] ?? "";
                    const display = draft || existing;
                    const gc = gradeColor(display);
                    const isSavedNow = saved.has(student.id);

                    return (
                      <div
                        key={student.id}
                        className="flex items-center gap-4 px-5 py-3.5 hover:bg-gray-50 transition-colors"
                      >
                        {/* Avatar */}
                        <div
                          className={`w-9 h-9 ${avatarColor(student.name)} rounded-xl flex items-center justify-center shrink-0`}
                        >
                          <span className="text-white text-xs font-bold">
                            {student.name.charAt(0).toUpperCase()}
                          </span>
                        </div>

                        {/* Name */}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {student.name}
                          </p>
                          {student.email && (
                            <p className="text-xs text-gray-400 truncate">
                              {student.email}
                            </p>
                          )}
                        </div>

                        {/* Existing badge */}
                        <div className="shrink-0 w-16 text-center">
                          {existing ? (
                            <span
                              className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ring-1 ${gradeColor(existing)?.bg ?? "bg-gray-50"} ${gradeColor(existing)?.text ?? "text-gray-600"} ${gradeColor(existing)?.ring ?? "ring-gray-200"}`}
                            >
                              {existing}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-300">—</span>
                          )}
                        </div>

                        {/* New grade selector */}
                        <div className="shrink-0">
                          <div className="relative">
                            <select
                              value={draft}
                              onChange={(e) =>
                                setNewGrades((prev) => ({
                                  ...prev,
                                  [student.id]: e.target.value,
                                }))
                              }
                              className={`border rounded-xl px-3 py-1.5 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-400 pr-7 transition-all font-semibold ${
                                draft
                                  ? `${gc?.bg ?? "bg-white"} ${gc?.text ?? "text-gray-900"} ring-1 ${gc?.ring ?? "ring-gray-200"} border-transparent`
                                  : "border-gray-200 text-gray-400 bg-white"
                              }`}
                            >
                              <option value="">— Grade —</option>
                              {GRADE_OPTS.map((g) => (
                                <option key={g} value={g}>
                                  {g}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="absolute inset-e-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                          </div>
                        </div>

                        {/* Saved indicator */}
                        {isSavedNow && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {!courseId && (
          <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-16 text-center">
            <BookMarked className="w-12 h-12 text-gray-200 mx-auto mb-4" />
            <p className="text-gray-400">
              Select a class to start entering grades
            </p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
