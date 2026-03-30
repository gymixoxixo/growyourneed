import {
  AlertCircle,
  BarChart2,
  Bell,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  TrendingUp,
  Users,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import PulseScore from "../../../components/PulseScore";
import { useParentAnnouncements } from "../../../hooks/parent/useParentAnnouncements";
import { useParentAssignments } from "../../../hooks/parent/useParentAssignments";
import { useParentAttendance } from "../../../hooks/parent/useParentAttendance";
import { useParentChildren } from "../../../hooks/parent/useParentChildren";
import { useParentFees } from "../../../hooks/parent/useParentFees";
import { useParentGrades } from "../../../hooks/parent/useParentGrades";
import { usePulseScore } from "../../../hooks/usePulseScore";

// â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function initials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

const CHILD_PALETTE = [
  {
    bg: "bg-emerald-500",
    text: "text-white",
    light: "bg-emerald-50",
    accent: "border-l-emerald-500",
    from: "from-emerald-500",
    to: "to-emerald-700",
  },
  {
    bg: "bg-indigo-500",
    text: "text-white",
    light: "bg-indigo-50",
    accent: "border-l-indigo-500",
    from: "from-indigo-500",
    to: "to-indigo-700",
  },
  {
    bg: "bg-violet-500",
    text: "text-white",
    light: "bg-violet-50",
    accent: "border-l-violet-500",
    from: "from-violet-500",
    to: "to-violet-700",
  },
  {
    bg: "bg-sky-500",
    text: "text-white",
    light: "bg-sky-50",
    accent: "border-l-sky-500",
    from: "from-sky-500",
    to: "to-sky-700",
  },
  {
    bg: "bg-amber-500",
    text: "text-white",
    light: "bg-amber-50",
    accent: "border-l-amber-500",
    from: "from-amber-500",
    to: "to-amber-700",
  },
] as const;

type PaletteEntry = (typeof CHILD_PALETTE)[number];

function getPalette(id: string): PaletteEntry {
  const n = id.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  return CHILD_PALETTE[n % CHILD_PALETTE.length];
}

// â”€â”€ Overview â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function Overview() {
  const { data: children = [], isLoading: loadingChildren } =
    useParentChildren();
  const { data: grades = [], isLoading: loadingGrades } = useParentGrades();
  const { data: attendance, isLoading: loadingAttendance } =
    useParentAttendance();
  const { data: fees = [], isLoading: loadingFees } = useParentFees();
  const { data: announcements = [], isLoading: loadingAnnouncements } =
    useParentAnnouncements();
  const { data: assignments = [] } = useParentAssignments();
  const { data: pulseData } = usePulseScore();
  const navigate = useNavigate();

  const storedUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}") as {
        name?: string;
        email?: string;
      };
    } catch {
      return {};
    }
  }, []);
  const userName: string = storedUser.name || "Parent";

  const avgGrade = useMemo(() => {
    const scored = grades.filter((g) => g.score != null);
    if (!scored.length) return null;
    return (
      scored.reduce((s, g) => s + (g.score ?? 0), 0) / scored.length
    ).toFixed(0);
  }, [grades]);

  const pendingFees = useMemo(
    () => fees.filter((f) => f.status !== "paid"),
    [fees],
  );
  const totalOwed = useMemo(
    () => pendingFees.reduce((s, f) => s + Number(f.amount || 0), 0),
    [pendingFees],
  );

  const overdueAssignments = useMemo(
    () =>
      assignments.filter(
        (a) =>
          a.status === "pending" &&
          a.due_date &&
          new Date(a.due_date) < new Date(),
      ),
    [assignments],
  );

  const today = new Date();
  const dayName = today.toLocaleDateString("en-US", { weekday: "long" });
  const dateStr = today.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  type KpiItem = {
    label: string;
    value: string;
    icon: React.ReactNode;
    bg: string;
    iconBg: string;
    text: string;
    onClick: () => void;
  };

  const kpis: KpiItem[] = [
    {
      label: "Children Enrolled",
      value: loadingChildren ? "…" : String(children.length),
      icon: <Users className="w-5 h-5" />,
      bg: "bg-emerald-50",
      iconBg: "bg-emerald-500",
      text: "text-emerald-700",
      onClick: () => navigate("/p/my-children/children"),
    },
    {
      label: "Attendance Rate",
      value: loadingAttendance ? "…" : `${attendance?.summary?.rate ?? 0}%`,
      icon: <CheckCircle2 className="w-5 h-5" />,
      bg: "bg-sky-50",
      iconBg: "bg-sky-500",
      text: "text-sky-700",
      onClick: () => navigate("/p/attendance/summary"),
    },
    {
      label: "Average Grade",
      value: loadingGrades ? "…" : avgGrade ? `${avgGrade}%` : "â€”",
      icon: <BarChart2 className="w-5 h-5" />,
      bg: "bg-indigo-50",
      iconBg: "bg-indigo-500",
      text: "text-indigo-700",
      onClick: () => navigate("/p/grades/all-grades"),
    },
    {
      label: "Pending Fees",
      value: loadingFees
        ? "…"
        : totalOwed > 0
          ? `$${totalOwed.toFixed(0)}`
          : "$0",
      icon: <CreditCard className="w-5 h-5" />,
      bg: totalOwed > 0 ? "bg-red-50" : "bg-emerald-50",
      iconBg: totalOwed > 0 ? "bg-red-500" : "bg-emerald-500",
      text: totalOwed > 0 ? "text-red-700" : "text-emerald-700",
      onClick: () => navigate("/p/fees/outstanding"),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Hero */}
        <div className="bg-linear-to-br from-emerald-600 to-emerald-900 rounded-2xl p-6 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <Bell className="w-40 h-40 absolute -inset-e-6 -top-4" />
          </div>
          <p className="text-emerald-200 text-xs font-semibold mb-1">
            {dayName} · {dateStr}
          </p>
          <h1 className="text-2xl font-black">
            Good morning, {userName.split(" ")[0]}! 👋
          </h1>
          <p className="text-emerald-100 text-sm mt-1">
            {children.length} {children.length === 1 ? "child" : "children"}{" "}
            enrolled
            {overdueAssignments.length > 0
              ? ` · ${overdueAssignments.length} overdue assignment${overdueAssignments.length !== 1 ? "s" : ""}`
              : " · Everything looks great"}
          </p>
        </div>

        {/* KPI strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {kpis.map((k) => (
            <button
              key={k.label}
              onClick={k.onClick}
              className={`${k.bg} rounded-2xl p-4 flex items-center gap-3 text-start hover:shadow-md transition-all cursor-pointer hover:-translate-y-0.5`}
            >
              <div
                className={`w-10 h-10 ${k.iconBg} rounded-xl flex items-center justify-center text-white shrink-0`}
              >
                {k.icon}
              </div>
              <div>
                <p className={`text-xl font-black ${k.text}`}>{k.value}</p>
                <p className="text-xs text-gray-500 leading-snug">{k.label}</p>
              </div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Children + Actions */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-700 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-500" /> My Children
              </h2>
              <button
                onClick={() => navigate("/p/my-children/children")}
                className="text-xs text-emerald-600 font-semibold hover:underline cursor-pointer"
              >
                View all →
              </button>
            </div>

            {loadingChildren ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-gray-100 rounded-2xl animate-pulse"
                  />
                ))}
              </div>
            ) : children.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center">
                <Users className="w-8 h-8 text-gray-200 mx-auto mb-2" />
                <p className="text-sm text-gray-400">
                  No children linked to your account
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {children.slice(0, 4).map((child) => {
                  const pal = getPalette(child.id);
                  return (
                    <button
                      key={child.id}
                      onClick={() => navigate("/p/my-children/children")}
                      className={`bg-white border border-gray-100 border-l-4 ${pal.accent} rounded-2xl p-4 flex items-center gap-3 hover:shadow-md transition-all cursor-pointer hover:-translate-y-0.5 text-start`}
                    >
                      <div
                        className={`w-12 h-12 ${pal.bg} rounded-2xl flex items-center justify-center text-base font-black ${pal.text} shrink-0 shadow-sm`}
                      >
                        {initials(child.name)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-gray-900 text-sm truncate">
                          {child.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {child.grade ?? "No grade"}
                        </p>
                        <span
                          className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${child.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"}`}
                        >
                          {child.status}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* School Pulse */}
            {pulseData && <PulseScore data={pulseData} compact />}

            {/* Action required */}
            {(overdueAssignments.length > 0 || pendingFees.length > 0) && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
                <h3 className="text-xs font-bold text-amber-800 flex items-center gap-1.5 mb-3">
                  <AlertCircle className="w-3.5 h-3.5" /> Action Required
                </h3>
                <div className="space-y-1.5">
                  {overdueAssignments.length > 0 && (
                    <button
                      onClick={() => navigate("/p/assignments/pending")}
                      className="w-full flex items-center gap-2 text-start hover:bg-amber-100 rounded-xl px-3 py-2 transition-colors cursor-pointer"
                    >
                      <ClipboardList className="w-4 h-4 text-amber-600 shrink-0" />
                      <p className="text-xs text-amber-800 font-medium">
                        {overdueAssignments.length} overdue assignment
                        {overdueAssignments.length !== 1 ? "s" : ""} need
                        attention
                      </p>
                    </button>
                  )}
                  {pendingFees.length > 0 && (
                    <button
                      onClick={() => navigate("/p/fees/outstanding")}
                      className="w-full flex items-center gap-2 text-start hover:bg-amber-100 rounded-xl px-3 py-2 transition-colors cursor-pointer"
                    >
                      <CreditCard className="w-4 h-4 text-amber-600 shrink-0" />
                      <p className="text-xs text-amber-800 font-medium">
                        {pendingFees.length} fee invoice
                        {pendingFees.length !== 1 ? "s" : ""} unpaid · $
                        {totalOwed.toFixed(2)}
                      </p>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right: Announcements + Attendance */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-700 flex items-center gap-2">
                <Bell className="w-4 h-4 text-pink-500" /> Announcements
              </h2>
              <button
                onClick={() => navigate("/p/announcements/feed")}
                className="text-xs text-emerald-600 font-semibold hover:underline cursor-pointer"
              >
                View all →
              </button>
            </div>

            {loadingAnnouncements ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-20 bg-gray-100 rounded-2xl animate-pulse"
                  />
                ))}
              </div>
            ) : announcements.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 p-6 text-center">
                <Bell className="w-6 h-6 text-gray-200 mx-auto mb-2" />
                <p className="text-xs text-gray-400">No announcements</p>
              </div>
            ) : (
              <div className="space-y-2">
                {announcements.slice(0, 4).map((ann) => (
                  <div
                    key={ann.id}
                    className="bg-white border border-gray-100 rounded-2xl p-3 hover:shadow-sm transition-shadow"
                  >
                    <p className="text-xs font-bold text-gray-900 line-clamp-1">
                      {ann.title}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                      {ann.content}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-1">
                      {new Date(ann.created_at).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Attendance mini */}
            {attendance?.summary && (
              <div className="bg-white border border-gray-100 rounded-2xl p-4">
                <h3 className="text-xs font-bold text-gray-700 flex items-center gap-1.5 mb-3">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />{" "}
                  Attendance
                </h3>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-gray-400">Rate</span>
                  <span className="font-bold text-emerald-600">
                    {attendance.summary.rate}%
                  </span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-3">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                    style={{ width: `${attendance.summary.rate}%` }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-1 text-center">
                  {[
                    {
                      l: "Present",
                      v: attendance.summary.present,
                      c: "text-emerald-600",
                    },
                    {
                      l: "Absent",
                      v: attendance.summary.absent,
                      c: "text-red-500",
                    },
                    {
                      l: "Late",
                      v: attendance.summary.late,
                      c: "text-amber-500",
                    },
                  ].map((s) => (
                    <div key={s.l}>
                      <p className={`text-base font-bold ${s.c}`}>{s.v}</p>
                      <p className="text-[10px] text-gray-400">{s.l}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// â”€â”€ router â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const componentMap: Record<string, ComponentType> = {
  overview: Overview,
};

export default function ParentDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/dashboard/overview", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
