import {
  BookOpen,
  Calendar,
  ClipboardList,
  GraduationCap,
  Hash,
  Loader2,
  MapPin,
  Search,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useTeacherAssignments } from "../../../../hooks/teacher/useTeacherAssignments";
import {
  useTeacherClass,
  useTeacherClassStudents,
  useTeacherClasses,
  type TeacherClassRow,
} from "../../../../hooks/teacher/useTeacherClasses";
import { useTeacherGrades } from "../../../../hooks/teacher/useTeacherGrades";
import type { Assignment, Grade } from "../../../../types";

type Tab = "overview" | "students" | "assignments";

const AVATAR_COLORS = [
  "bg-indigo-100 text-indigo-700",
  "bg-violet-100 text-violet-700",
  "bg-blue-100 text-blue-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-700",
  "bg-rose-100 text-rose-700",
  "bg-cyan-100 text-cyan-700",
  "bg-teal-100 text-teal-700",
];

function avatarColor(id: string): string {
  const n = id.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return AVATAR_COLORS[n % AVATAR_COLORS.length];
}

function gradeBadgeColor(grade: string | null): string {
  if (!grade) return "bg-gray-100 text-gray-500";
  const g = grade.toUpperCase();
  if (g.startsWith("A")) return "bg-emerald-100 text-emerald-700";
  if (g.startsWith("B")) return "bg-blue-100 text-blue-700";
  if (g.startsWith("C")) return "bg-amber-100 text-amber-700";
  if (g.startsWith("D")) return "bg-orange-100 text-orange-700";
  return "bg-red-100 text-red-700";
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "active":
      return "bg-emerald-100 text-emerald-700";
    case "inactive":
      return "bg-gray-100 text-gray-500";
    case "graduated":
      return "bg-blue-100 text-blue-700";
    default:
      return "bg-gray-100 text-gray-500";
  }
}

function assignmentStatusBadgeClass(status: string): string {
  switch (status) {
    case "active":
      return "bg-emerald-100 text-emerald-700";
    case "closed":
      return "bg-gray-100 text-gray-500";
    case "draft":
      return "bg-amber-100 text-amber-700";
    default:
      return "bg-gray-100 text-gray-500";
  }
}

function formatDate(date: string | null): string {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function gradeDistribution(grades: Grade[]): Record<string, number> {
  return grades.reduce<Record<string, number>>((acc, g) => {
    const letter = g.grade.charAt(0).toUpperCase();
    acc[letter] = (acc[letter] ?? 0) + 1;
    return acc;
  }, {});
}

export default function ClassDetail() {
  const { search } = useLocation();
  const idFromUrl = new URLSearchParams(search).get("id") ?? "";

  const { data: classes } = useTeacherClasses();
  const classList = (classes as TeacherClassRow[] | undefined) ?? [];

  const [selectedId, setSelectedId] = useState<string>(idFromUrl);
  const [tab, setTab] = useState<Tab>("overview");
  const [studentSearch, setStudentSearch] = useState("");

  const activeId = selectedId || classList[0]?.id || "";

  const { data: classDetail, isLoading: classLoading } =
    useTeacherClass(activeId);
  const activeClass = classDetail as TeacherClassRow | undefined;

  const { data: students, isLoading: studentsLoading } =
    useTeacherClassStudents(activeId);
  const studentList = students ?? [];

  const filteredStudents = studentSearch
    ? studentList.filter(
        (s) =>
          s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
          (s.email ?? "").toLowerCase().includes(studentSearch.toLowerCase()),
      )
    : studentList;

  const { data: assignments } = useTeacherAssignments(
    activeClass?.course_id ? { course_id: activeClass.course_id } : undefined,
  );
  const assignmentList = (assignments ?? []) as Assignment[];

  const { data: grades } = useTeacherGrades(
    activeClass?.course_id ? { course_id: activeClass.course_id } : undefined,
  );
  const gradeList = (grades ?? []) as Grade[];
  const gradeDist = gradeDistribution(gradeList);

  const enrolled = studentList.length;
  const capacity = activeClass?.capacity ?? 0;
  const fillPct = capacity > 0 ? Math.round((enrolled / capacity) * 100) : 0;

  const TABS: { key: Tab; label: string; icon: ReactNode }[] = [
    {
      key: "overview",
      label: "Overview",
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      key: "students",
      label: `Students (${enrolled})`,
      icon: <Users className="w-4 h-4" />,
    },
    {
      key: "assignments",
      label: `Assignments (${assignmentList.length})`,
      icon: <ClipboardList className="w-4 h-4" />,
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Class selector */}
        {classList.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            {classList.map((cls) => (
              <button
                key={cls.id}
                onClick={() => {
                  setSelectedId(cls.id);
                  setTab("overview");
                  setStudentSearch("");
                }}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  cls.id === activeId
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-white border border-gray-200 text-gray-700 hover:bg-indigo-50"
                }`}
              >
                {cls.course_name ?? "Class"}
              </button>
            ))}
          </div>
        )}

        {classLoading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          </div>
        ) : activeClass ? (
          <>
            {/* Header card */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 bg-indigo-500 rounded-2xl flex items-center justify-center shrink-0 shadow-sm">
                  <BookOpen className="w-7 h-7 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-lg font-black text-gray-900">
                      {activeClass.course_name ?? "Class"}
                    </h1>
                    {activeClass.course_code && (
                      <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-600 text-xs font-semibold tracking-wide">
                        {activeClass.course_code}
                      </span>
                    )}
                  </div>
                  {activeClass.course_description && (
                    <p className="text-sm text-gray-500 mt-1 max-w-xl line-clamp-2">
                      {activeClass.course_description}
                    </p>
                  )}
                  <div className="flex items-center gap-4 mt-2 flex-wrap text-xs text-gray-400">
                    {activeClass.room && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {activeClass.room}
                      </span>
                    )}
                    {activeClass.schedule && (
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {activeClass.schedule}
                      </span>
                    )}
                    {capacity > 0 && (
                      <span className="flex items-center gap-1">
                        <Hash className="w-3 h-3" /> Capacity {capacity}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Stats strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  label: "Enrolled",
                  value: enrolled,
                  icon: <Users className="w-5 h-5 text-indigo-400" />,
                  color: "text-indigo-600",
                },
                {
                  label: "Capacity Fill",
                  value: `${fillPct}%`,
                  icon: <Hash className="w-5 h-5 text-emerald-400" />,
                  color: "text-emerald-600",
                },
                {
                  label: "Assignments",
                  value: assignmentList.length,
                  icon: <ClipboardList className="w-5 h-5 text-violet-400" />,
                  color: "text-violet-600",
                },
                {
                  label: "Grade Entries",
                  value: gradeList.length,
                  icon: <GraduationCap className="w-5 h-5 text-amber-400" />,
                  color: "text-amber-600",
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
                >
                  <div className="mb-2">{stat.icon}</div>
                  <p className={`text-2xl font-bold ${stat.color}`}>
                    {stat.value}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>

            {/* Tabbed content */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="flex border-b border-gray-100 overflow-x-auto">
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setTab(t.key)}
                    className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      tab === t.key
                        ? "border-b-2 border-indigo-600 text-indigo-600 bg-indigo-50/40"
                        : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {t.icon} {t.label}
                  </button>
                ))}
              </div>

              <div className="p-5">
                {/* ── Overview tab ── */}
                {tab === "overview" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                          Class Info
                        </h3>
                        {(
                          [
                            ["Room", activeClass.room ?? "—"],
                            ["Schedule", activeClass.schedule ?? "—"],
                            [
                              "Capacity",
                              activeClass.capacity?.toString() ?? "—",
                            ],
                            ["Course Code", activeClass.course_code ?? "—"],
                          ] as [string, string][]
                        ).map(([label, value]) => (
                          <div
                            key={label}
                            className="flex justify-between text-sm"
                          >
                            <span className="text-gray-500">{label}</span>
                            <span className="font-medium text-gray-900">
                              {value}
                            </span>
                          </div>
                        ))}
                      </div>

                      {gradeList.length > 0 ? (
                        <div className="bg-gray-50 rounded-xl p-4">
                          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                            Grade Distribution
                          </h3>
                          <div className="space-y-2">
                            {Object.entries(gradeDist)
                              .sort((a, b) => a[0].localeCompare(b[0]))
                              .map(([letter, count]) => (
                                <div
                                  key={letter}
                                  className="flex items-center gap-2"
                                >
                                  <span className="text-xs font-bold text-gray-600 w-5">
                                    {letter}
                                  </span>
                                  <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-indigo-400 rounded-full"
                                      style={{
                                        width: `${Math.round((count / gradeList.length) * 100)}%`,
                                      }}
                                    />
                                  </div>
                                  <span className="text-xs text-gray-500 w-6 text-end">
                                    {count}
                                  </span>
                                </div>
                              ))}
                          </div>
                        </div>
                      ) : (
                        <div className="bg-gray-50 rounded-xl p-4 flex items-center justify-center">
                          <div className="text-center text-gray-400">
                            <GraduationCap className="w-8 h-8 mx-auto mb-2 opacity-40" />
                            <p className="text-xs">No grades recorded yet</p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Capacity bar */}
                    {capacity > 0 && (
                      <div className="bg-gray-50 rounded-xl p-4">
                        <div className="flex justify-between text-sm mb-2">
                          <span className="text-gray-500">Enrollment</span>
                          <span className="font-medium text-gray-900">
                            {enrolled} / {capacity} seats
                          </span>
                        </div>
                        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              fillPct >= 90
                                ? "bg-rose-400"
                                : fillPct >= 70
                                  ? "bg-amber-400"
                                  : "bg-emerald-400"
                            }`}
                            style={{ width: `${Math.min(fillPct, 100)}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ── Students tab ── */}
                {tab === "students" && (
                  <div className="space-y-4">
                    <div className="relative">
                      <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                      <input
                        type="text"
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        placeholder="Search students…"
                        className="w-full ps-9 pe-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 placeholder-gray-400"
                      />
                      {studentSearch && (
                        <button
                          onClick={() => setStudentSearch("")}
                          className="absolute inset-e-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {studentsLoading ? (
                      <div className="flex justify-center py-12">
                        <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                      </div>
                    ) : filteredStudents.length === 0 ? (
                      <div className="text-center py-12 text-gray-400">
                        <Users className="w-10 h-10 mx-auto mb-3 opacity-40" />
                        <p className="text-sm">
                          {studentSearch
                            ? "No students match your search"
                            : "No students enrolled"}
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-gray-50">
                        {filteredStudents.map((student) => (
                          <div
                            key={student.id}
                            className="flex items-center gap-3 py-3"
                          >
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${avatarColor(student.id)}`}
                            >
                              {student.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {student.name}
                              </p>
                              <p className="text-xs text-gray-400 truncate">
                                {student.email ?? "—"}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {student.grade && (
                                <span
                                  className={`px-2 py-0.5 rounded-lg text-xs font-semibold ${gradeBadgeColor(student.grade)}`}
                                >
                                  {student.grade}
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded-lg text-xs font-medium capitalize ${statusBadgeClass(student.status)}`}
                              >
                                {student.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* ── Assignments tab ── */}
                {tab === "assignments" && (
                  <div className="space-y-3">
                    {assignmentList.length === 0 ? (
                      <div className="text-center py-12 text-gray-400">
                        <ClipboardList className="w-10 h-10 mx-auto mb-3 opacity-40" />
                        <p className="text-sm">No assignments for this class</p>
                      </div>
                    ) : (
                      assignmentList.map((assignment) => (
                        <div
                          key={assignment.id}
                          className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl hover:bg-indigo-50/40 transition-colors"
                        >
                          <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center border border-gray-100 shrink-0">
                            <ClipboardList className="w-5 h-5 text-indigo-400" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-gray-900 truncate">
                              {assignment.title}
                            </p>
                            <p className="text-xs text-gray-400 mt-0.5">
                              Due: {formatDate(assignment.due_date)}
                              {assignment.max_score != null &&
                                ` · Max score: ${assignment.max_score}`}
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize shrink-0 ${assignmentStatusBadgeClass(assignment.status)}`}
                          >
                            {assignment.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="text-center py-24 text-gray-400">
            <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p className="text-sm">No class selected</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
