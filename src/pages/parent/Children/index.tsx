import {
  BookOpen,
  Calendar,
  ClipboardList,
  Mail,
  MapPin,
  Phone,
  User,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  getParentAssignmentTaskStatus,
  isParentAssignmentCompleted,
  useParentAssignments,
} from "../../../hooks/parent/useParentAssignments";
import {
  useParentAttendance,
  type ParentChildAttendance,
} from "../../../hooks/parent/useParentAttendance";
import { useParentChildren } from "../../../hooks/parent/useParentChildren";
import { useParentGrades } from "../../../hooks/parent/useParentGrades";

// ── Types & helpers ───────────────────────────────────────────────────────────

function initials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function age(dob: string | null): string {
  if (!dob) return "-";
  const diff = Date.now() - new Date(dob).getTime();
  return `${Math.floor(diff / 31_557_600_000)} yrs`;
}

const CHILD_PALETTE = [
  {
    bg: "bg-emerald-500",
    from: "from-emerald-500",
    to: "to-emerald-700",
    accent: "border-l-emerald-500",
    ring: "ring-emerald-300",
    light: "bg-emerald-50",
    textDark: "text-emerald-700",
    text: "text-white",
  },
  {
    bg: "bg-indigo-500",
    from: "from-indigo-500",
    to: "to-indigo-700",
    accent: "border-l-indigo-500",
    ring: "ring-indigo-300",
    light: "bg-indigo-50",
    textDark: "text-indigo-700",
    text: "text-white",
  },
  {
    bg: "bg-violet-500",
    from: "from-violet-500",
    to: "to-violet-700",
    accent: "border-l-violet-500",
    ring: "ring-violet-300",
    light: "bg-violet-50",
    textDark: "text-violet-700",
    text: "text-white",
  },
  {
    bg: "bg-sky-500",
    from: "from-sky-500",
    to: "to-sky-700",
    accent: "border-l-sky-500",
    ring: "ring-sky-300",
    light: "bg-sky-50",
    textDark: "text-sky-700",
    text: "text-white",
  },
  {
    bg: "bg-amber-500",
    from: "from-amber-500",
    to: "to-amber-700",
    accent: "border-l-amber-500",
    ring: "ring-amber-300",
    light: "bg-amber-50",
    textDark: "text-amber-700",
    text: "text-white",
  },
] as const;

type PaletteEntry = (typeof CHILD_PALETTE)[number];

function getPalette(id: string): PaletteEntry {
  const n = id.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  return CHILD_PALETTE[n % CHILD_PALETTE.length];
}

function attendanceSummaryForChild(records: ParentChildAttendance[], childId: string) {
  const childRecords = records.filter((record) => record.student_id === childId);
  const total = childRecords.length;
  const present = childRecords.filter((record) => record.status === "present").length;
  const absent = childRecords.filter((record) => record.status === "absent").length;
  const late = childRecords.filter((record) => record.status === "late").length;
  const rate = total > 0 ? Math.round((present / total) * 100) : 0;
  return { total, present, absent, late, rate };
}

// ── ChildrenList ──────────────────────────────────────────────────────────────

function ChildrenList() {
  const { data: children = [], isLoading } = useParentChildren();
  const { data: grades = [] } = useParentGrades();
  const { data: attendance } = useParentAttendance();
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="p-4 md:p-6 max-w-4xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-64 bg-gray-100 rounded-3xl animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="p-6 flex items-center justify-center min-h-64">
        <div className="text-center">
          <Users className="w-12 h-12 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">
            No children linked to your account
          </p>
          <p className="text-sm text-gray-400 mt-1">
            Contact your school admin to get linked
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-xl font-black text-gray-900 mb-5 flex items-center gap-2">
          <Users className="w-5 h-5 text-emerald-500" /> My Children
          <span className="text-sm font-semibold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full ml-1">
            {children.length}
          </span>
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {children.map((child) => {
            const pal = getPalette(child.id);
            const childGrades = grades.filter((g) => g.student_id === child.id);
            const avgScore =
              childGrades.length > 0
                ? (
                    childGrades.reduce((s, g) => s + (g.score ?? 0), 0) /
                    childGrades.length
                  ).toFixed(0)
                : null;
            const childAttendance = attendanceSummaryForChild(attendance?.data ?? [], child.id);
            const attRate = childAttendance.total > 0 ? childAttendance.rate : null;

            return (
              <div
                key={child.id}
                className="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-lg transition-all hover:-translate-y-1 group"
              >
                {/* Gradient header */}
                <div
                  className={`bg-linear-to-br ${pal.from} ${pal.to} p-5 pb-8 relative`}
                >
                  <div className="absolute inset-e-4 top-4 opacity-10 text-[80px] font-black leading-none select-none pointer-events-none">
                    {child.name.charAt(0)}
                  </div>
                  <div
                    className={`w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center text-xl font-black ${pal.text} ring-2 ring-white/40`}
                  >
                    {child.photo_url ? (
                      <img
                        src={child.photo_url}
                        alt={child.name}
                        className="h-full w-full rounded-2xl object-cover"
                      />
                    ) : (
                      initials(child.name)
                    )}
                  </div>
                  <div className="mt-3">
                    <h2 className="text-lg font-black text-white">
                      {child.name}
                    </h2>
                    <p className="text-white/75 text-sm">
                      {child.grade ?? "No grade assigned"}
                    </p>
                  </div>
                  <span
                    className={`absolute top-4 inset-e-4 text-[10px] font-bold px-2.5 py-1 rounded-full ${
                      child.status === "active"
                        ? "bg-white/20 text-white"
                        : "bg-black/20 text-white/70"
                    }`}
                  >
                    {child.status}
                  </span>
                </div>

                {/* Stats row */}
                <div className="-mt-4 mx-4 bg-white rounded-2xl shadow-md border border-gray-50 grid grid-cols-3 divide-x divide-gray-50 mb-4">
                  {[
                    { label: "Age", value: age(child.date_of_birth) },
                    {
                      label: "Avg Grade",
                      value: avgScore ? `${avgScore}%` : "-",
                    },
                    {
                      label: "Attendance",
                      value: attRate != null ? `${attRate}%` : "-",
                    },
                  ].map((s) => (
                    <div key={s.label} className="px-3 py-2.5 text-center">
                      <p className="text-sm font-black text-gray-900">
                        {s.value}
                      </p>
                      <p className="text-[10px] text-gray-400">{s.label}</p>
                    </div>
                  ))}
                </div>

                {/* Details */}
                <div className="px-4 pb-4 space-y-2">
                  {child.email && (
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Mail className="w-3.5 h-3.5 text-gray-300" />
                      <span>{child.email}</span>
                    </div>
                  )}
                  {child.address && (
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <MapPin className="w-3.5 h-3.5 text-gray-300" />
                      <span className="truncate">{child.address}</span>
                    </div>
                  )}
                  {child.parent_phone && (
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Phone className="w-3.5 h-3.5 text-gray-300" />
                      <span>{child.parent_phone}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 mt-3">
                    <button
                      onClick={() => navigate(`/p/my-children/child-detail?student=${encodeURIComponent(child.id)}`)}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-gray-900 py-2 text-xs font-bold text-white transition-opacity hover:opacity-85 cursor-pointer"
                    >
                      <User className="w-3.5 h-3.5" /> Profile
                    </button>
                    <button
                      onClick={() => navigate("/p/grades/all-grades")}
                      className={`flex items-center justify-center gap-1.5 text-xs font-bold py-2 rounded-xl ${pal.light} ${pal.textDark} hover:opacity-80 transition-opacity cursor-pointer`}
                    >
                      <BookOpen className="w-3.5 h-3.5" /> Grades
                    </button>
                    <button
                      onClick={() => navigate("/p/assignments/all-assignments")}
                      className="flex items-center justify-center gap-1.5 text-xs font-bold py-2 rounded-xl bg-gray-50 text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
                    >
                      <ClipboardList className="w-3.5 h-3.5" /> Assignments
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── ChildDetail ───────────────────────────────────────────────────────────────

function ChildDetail() {
  const { data: children = [], isLoading } = useParentChildren();
  const { data: grades = [] } = useParentGrades();
  const { data: attendance } = useParentAttendance();
  const { data: assignments = [] } = useParentAssignments();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const selectedStudentId = searchParams.get("student");
  const child =
    (selectedStudentId
      ? children.find((item) => item.id === selectedStudentId)
      : null) ??
    children[0] ??
    null;

  if (isLoading) {
    return (
      <div className="p-6 max-w-3xl mx-auto space-y-4">
        <div className="h-48 bg-gray-100 rounded-3xl animate-pulse" />
        <div className="h-32 bg-gray-100 rounded-2xl animate-pulse" />
        <div className="h-64 bg-gray-100 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!child) {
    return (
      <div className="p-6 flex items-center justify-center min-h-64">
        <div className="text-center">
          <User className="w-12 h-12 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No child selected</p>
          <button
            onClick={() => navigate("/p/my-children/children")}
            className="mt-3 text-sm text-emerald-600 font-semibold hover:underline cursor-pointer"
          >
            {"<-"} Back to children list
          </button>
        </div>
      </div>
    );
  }

  const pal = getPalette(child.id);
  const childGrades = grades
    .filter((g) => g.student_id === child.id)
    .slice(0, 5);
  const childAssignments = assignments
    .filter((a) => a.student_id === child.id)
    .slice(0, 5);
  const attSummary = attendanceSummaryForChild(attendance?.data ?? [], child.id);

  return (
    <div className="p-3 md:p-5 overflow-y-auto h-full">
      <div className="max-w-3xl mx-auto space-y-5">
        <button
          onClick={() => navigate("/p/my-children/children")}
          className="text-xs text-gray-400 hover:text-emerald-600 font-semibold transition-colors cursor-pointer"
        >
          {"<-"} Back to children
        </button>

        {/* Hero card */}
        <div
          className={`bg-linear-to-br ${pal.from} ${pal.to} rounded-3xl p-6 text-white relative overflow-hidden`}
        >
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-5 pointer-events-none text-[200px] font-black leading-none">
            {child.name.charAt(0)}
          </div>
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center text-2xl font-black ring-2 ring-white/30">
              {child.photo_url ? (
                <img
                  src={child.photo_url}
                  alt={child.name}
                  className="h-full w-full rounded-2xl object-cover"
                />
              ) : (
                initials(child.name)
              )}
            </div>
            <div>
              <h1 className="text-2xl font-black">{child.name}</h1>
              <p className="text-white/70">
                {child.grade ?? "Grade not assigned"} / {child.class_name ?? "Class not recorded"}
              </p>
              <p className="mt-1 text-xs font-semibold text-white/60">
                Student ID: {child.card_number ?? child.id}
              </p>
              <span
                className={`mt-1.5 inline-block text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/20`}
              >
                {child.status}
              </span>
            </div>
          </div>

          {/* Stat pills */}
          <div className="grid grid-cols-3 gap-3 mt-5">
            {[
              { l: "Age", v: age(child.date_of_birth) },
              { l: "Attendance", v: attSummary.total > 0 ? `${attSummary.rate}%` : "-" },
              {
                l: "Absences",
                v: attSummary.total > 0 ? String(attSummary.absent) : "-",
              },
            ].map((s) => (
              <div
                key={s.l}
                className="bg-white/10 rounded-2xl px-3 py-2.5 text-center backdrop-blur-sm"
              >
                <p className="text-lg font-black">{s.v}</p>
                <p className="text-xs text-white/60">{s.l}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Contact info */}
        {(child.address || child.parent_phone || child.parent_email) && (
          <div className="bg-white border border-gray-100 rounded-2xl p-5">
            <h2 className="text-sm font-bold text-gray-700 mb-3">
              Contact Information
            </h2>
            <div className="space-y-2">
              {child.address && (
                <div className="flex items-start gap-3 text-sm text-gray-500">
                  <MapPin className="w-4 h-4 mt-0.5 text-gray-300 shrink-0" />
                  <span>{child.address}</span>
                </div>
              )}
              {child.parent_phone && (
                <div className="flex items-center gap-3 text-sm text-gray-500">
                  <Phone className="w-4 h-4 text-gray-300 shrink-0" />
                  <span>{child.parent_phone}</span>
                </div>
              )}
              {child.parent_email && (
                <div className="flex items-center gap-3 text-sm text-gray-500">
                  <Mail className="w-4 h-4 text-gray-300 shrink-0" />
                  <span>{child.parent_email}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Recent grades */}
        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-gray-50">
            <h2 className="text-sm font-bold text-gray-700 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-400" /> Recent Grades
            </h2>
            <button
              onClick={() => navigate("/p/grades/all-grades")}
              className="text-xs text-emerald-600 font-semibold hover:underline cursor-pointer"
            >
              View all -&gt;
            </button>
          </div>
          {childGrades.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-gray-400">No grades recorded yet</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {childGrades.map((g) => (
                <div key={g.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {g.course_name ?? "Unknown course"}
                    </p>
                    <p className="text-xs text-gray-400">{g.semester ?? "-"}</p>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-sm font-black text-indigo-600">
                      {g.grade}
                    </p>
                    {g.score != null && (
                      <p className="text-[10px] text-gray-400">{g.score}%</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent assignments */}
        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-gray-50">
            <h2 className="text-sm font-bold text-gray-700 flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-amber-400" /> Recent
              Assignments
            </h2>
            <button
              onClick={() => navigate("/p/assignments/all-assignments")}
              className="text-xs text-emerald-600 font-semibold hover:underline cursor-pointer"
            >
              View all -&gt;
            </button>
          </div>
          {childAssignments.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-gray-400">No assignments yet</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {childAssignments.map((a) => {
                const due = a.due_date ? new Date(a.due_date) : null;
                const isOverdue =
                  due && due < new Date() && !isParentAssignmentCompleted(a);
                const taskStatus = getParentAssignmentTaskStatus(a);
                return (
                  <div
                    key={`${a.id}-${a.student_id ?? "student"}`}
                    className="px-5 py-3 flex items-center gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {a.title}
                      </p>
                      <p className="text-xs text-gray-400">
                        {a.course_name ?? "-"}
                      </p>
                    </div>
                    <div className="text-end shrink-0">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isOverdue
                            ? "bg-red-100 text-red-600"
                            : isParentAssignmentCompleted(a)
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {isOverdue ? "OVERDUE" : taskStatus}
                      </span>
                      {due && (
                        <p className="text-[10px] text-gray-400 mt-0.5">
                          <Calendar className="w-2.5 h-2.5 inline mr-0.5" />
                          {due.toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── router ────────────────────────────────────────────────────────────────────

const componentMap: Record<string, ComponentType> = {
  children: ChildrenList,
  "child-detail": ChildDetail,
};

export default function ParentChildren() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/my-children/children", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      <ActiveComponent />
    </motion.div>
  );
}
