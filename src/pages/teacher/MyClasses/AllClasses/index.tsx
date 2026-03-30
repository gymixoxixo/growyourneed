import {
  BookOpen,
  ChevronRight,
  GraduationCap,
  Hash,
  LayoutGrid,
  List,
  MapPin,
  Search,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { TeacherClassRow } from "../../../../hooks/teacher/useTeacherClasses";
import { useTeacherClasses } from "../../../../hooks/teacher/useTeacherClasses";

const PALETTE = [
  {
    border: "border-t-indigo-500",
    iconBg: "bg-indigo-100",
    iconText: "text-indigo-600",
    tag: "bg-indigo-50 text-indigo-700",
  },
  {
    border: "border-t-violet-500",
    iconBg: "bg-violet-100",
    iconText: "text-violet-600",
    tag: "bg-violet-50 text-violet-700",
  },
  {
    border: "border-t-blue-500",
    iconBg: "bg-blue-100",
    iconText: "text-blue-600",
    tag: "bg-blue-50 text-blue-700",
  },
  {
    border: "border-t-emerald-500",
    iconBg: "bg-emerald-100",
    iconText: "text-emerald-600",
    tag: "bg-emerald-50 text-emerald-700",
  },
  {
    border: "border-t-amber-500",
    iconBg: "bg-amber-100",
    iconText: "text-amber-600",
    tag: "bg-amber-50 text-amber-700",
  },
  {
    border: "border-t-rose-500",
    iconBg: "bg-rose-100",
    iconText: "text-rose-600",
    tag: "bg-rose-50 text-rose-700",
  },
  {
    border: "border-t-cyan-500",
    iconBg: "bg-cyan-100",
    iconText: "text-cyan-600",
    tag: "bg-cyan-50 text-cyan-700",
  },
  {
    border: "border-t-teal-500",
    iconBg: "bg-teal-100",
    iconText: "text-teal-600",
    tag: "bg-teal-50 text-teal-700",
  },
];

type ViewMode = "grid" | "list";
type SortKey = "name" | "capacity" | "recent";

function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 border-t-4 border-t-gray-200 shadow-sm p-5 animate-pulse">
      <div className="flex items-start justify-between mb-3">
        <div className="w-10 h-10 rounded-xl bg-gray-200" />
        <div className="h-5 w-16 rounded-full bg-gray-200" />
      </div>
      <div className="h-5 w-2/3 bg-gray-200 rounded mb-2" />
      <div className="h-4 w-1/2 bg-gray-100 rounded mb-4" />
      <div className="flex gap-2">
        <div className="h-4 w-20 bg-gray-100 rounded" />
        <div className="h-4 w-20 bg-gray-100 rounded" />
      </div>
    </div>
  );
}

export default function AllClasses() {
  const navigate = useNavigate();
  const { data, isLoading } = useTeacherClasses();
  const classes = (data as TeacherClassRow[] | undefined) ?? [];

  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("recent");
  const [view, setView] = useState<ViewMode>("grid");

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    let arr = classes.filter(
      (c) =>
        (c.course_name ?? "").toLowerCase().includes(q) ||
        (c.course_code ?? "").toLowerCase().includes(q) ||
        (c.room ?? "").toLowerCase().includes(q),
    );
    if (sortKey === "name")
      arr = [...arr].sort((a, b) =>
        (a.course_name ?? "").localeCompare(b.course_name ?? ""),
      );
    if (sortKey === "capacity")
      arr = [...arr].sort((a, b) => (b.capacity ?? 0) - (a.capacity ?? 0));
    return arr;
  }, [classes, search, sortKey]);

  const totalStudents = classes.reduce((s, c) => s + (c.capacity ?? 0), 0);

  return (
    <div className="p-3 md:p-5 xl:p-7 h-full overflow-y-auto">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">All Classes</h1>
              <p className="text-xs text-gray-400 mt-0.5">
                {isLoading
                  ? "Loading…"
                  : `${classes.length} class${classes.length !== 1 ? "es" : ""} across your courses`}
              </p>
            </div>
          </div>
        </div>

        {/* Summary stat strip */}
        {!isLoading && classes.length > 0 && (
          <div className="grid grid-cols-3 gap-3">
            {[
              {
                icon: BookOpen,
                label: "Total Classes",
                value: classes.length,
                color: "text-indigo-600",
                bg: "bg-indigo-50",
              },
              {
                icon: Users,
                label: "Total Capacity",
                value: totalStudents,
                color: "text-emerald-600",
                bg: "bg-emerald-50",
              },
              {
                icon: GraduationCap,
                label: "Active Courses",
                value: classes.length,
                color: "text-violet-600",
                bg: "bg-violet-50",
              },
            ].map((s) => (
              <div
                key={s.label}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
              >
                <div
                  className={`w-9 h-9 rounded-xl ${s.bg} flex items-center justify-center shrink-0`}
                >
                  <s.icon className={`w-4.5 h-4.5 ${s.color}`} />
                </div>
                <div>
                  <p className="text-xl font-bold text-gray-900 leading-none">
                    {s.value}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-0.5">{s.label}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-48">
            <Search className="w-4 h-4 text-gray-400 absolute inset-s-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by class name, code, room…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full ps-9 pe-8 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute inset-e-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            className="border border-gray-200 rounded-xl text-sm px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-white cursor-pointer"
          >
            <option value="recent">Sort: Most Recent</option>
            <option value="name">Sort: Name A–Z</option>
            <option value="capacity">Sort: Capacity</option>
          </select>

          <div className="flex border border-gray-200 rounded-xl overflow-hidden">
            <button
              onClick={() => setView("grid")}
              className={`p-2 transition-colors cursor-pointer ${view === "grid" ? "bg-indigo-600 text-white" : "bg-white text-gray-500 hover:bg-gray-50"}`}
              aria-label="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setView("list")}
              className={`p-2 transition-colors cursor-pointer ${view === "list" ? "bg-indigo-600 text-white" : "bg-white text-gray-500 hover:bg-gray-50"}`}
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        {isLoading ? (
          <div
            className={
              view === "grid"
                ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                : "flex flex-col gap-3"
            }
          >
            {[...Array(6)].map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <BookOpen className="w-12 h-12 mx-auto mb-3 text-gray-300" />
            <p className="text-gray-500 font-medium">No classes found</p>
            {search && (
              <p className="text-sm text-gray-400 mt-1">
                Try a different search term
              </p>
            )}
          </div>
        ) : view === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((cls, i) => {
              const pal = PALETTE[i % PALETTE.length];
              return (
                <motion.div
                  key={cls.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  onClick={() =>
                    navigate(`/t/my-classes/class-detail?id=${cls.id}`)
                  }
                  className={`bg-white rounded-2xl border border-gray-100 border-t-4 ${pal.border} shadow-sm p-5 hover:shadow-md transition-all cursor-pointer group`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div
                      className={`w-10 h-10 rounded-xl ${pal.iconBg} flex items-center justify-center`}
                    >
                      <BookOpen className={`w-5 h-5 ${pal.iconText}`} />
                    </div>
                    {cls.course_code && (
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full ${pal.tag}`}
                      >
                        {cls.course_code}
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-gray-900 mb-1 group-hover:text-indigo-700 transition-colors">
                    {cls.course_name ?? "Unnamed Class"}
                  </h3>
                  {cls.course_description && (
                    <p className="text-xs text-gray-400 line-clamp-2 mb-3 leading-relaxed">
                      {cls.course_description}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 mt-3 text-xs text-gray-500">
                    {cls.room && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {cls.room}
                      </span>
                    )}
                    {cls.schedule && (
                      <span className="flex items-center gap-1">
                        <Hash className="w-3 h-3" /> {cls.schedule}
                      </span>
                    )}
                    <span className="flex items-center gap-1 ms-auto">
                      <Users className="w-3 h-3" /> {cls.capacity ?? 0} cap.
                    </span>
                  </div>

                  <div className="mt-3 pt-3 border-t border-gray-50 flex items-center justify-between">
                    <span className="text-xs text-gray-400">
                      {new Date(cls.created_at).toLocaleDateString("en-US", {
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    <span
                      className={`flex items-center gap-0.5 text-xs font-medium ${pal.iconText} opacity-0 group-hover:opacity-100 transition-opacity`}
                    >
                      View detail <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : (
          /* List view */
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-4 px-5 py-3 border-b border-gray-50 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
              <span>Course</span>
              <span>Code</span>
              <span>Room</span>
              <span>Capacity</span>
              <span />
            </div>
            {filtered.map((cls, i) => {
              const pal = PALETTE[i % PALETTE.length];
              return (
                <motion.div
                  key={cls.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.03 }}
                  onClick={() =>
                    navigate(`/t/my-classes/class-detail?id=${cls.id}`)
                  }
                  className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-4 items-center px-5 py-3.5 border-b border-gray-50 hover:bg-gray-50 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg ${pal.iconBg} flex items-center justify-center shrink-0`}
                    >
                      <BookOpen className={`w-4 h-4 ${pal.iconText}`} />
                    </div>
                    <span className="font-semibold text-gray-900 truncate group-hover:text-indigo-700 transition-colors">
                      {cls.course_name ?? "Unnamed"}
                    </span>
                  </div>
                  <span className="text-sm text-gray-500">
                    {cls.course_code ?? "—"}
                  </span>
                  <span className="text-sm text-gray-500">
                    {cls.room ?? "—"}
                  </span>
                  <span className="text-sm text-gray-700 font-medium">
                    {cls.capacity ?? 0}
                  </span>
                  <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-indigo-500 transition-colors" />
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
