import { Bell, Megaphone, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useParentAnnouncements } from "../../../hooks/parent/useParentAnnouncements";

// ── helpers ───────────────────────────────────────────────────────────────────

function isToday(dateStr: string): boolean {
  const d = new Date(dateStr);
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

type AudienceType =
  | "all"
  | "parents"
  | "students"
  | "teachers"
  | "staff"
  | string;

function audienceStyle(aud: AudienceType): { bg: string; text: string } {
  const map: Record<string, { bg: string; text: string }> = {
    all: { bg: "bg-gray-100", text: "text-gray-600" },
    parents: { bg: "bg-emerald-100", text: "text-emerald-700" },
    students: { bg: "bg-sky-100", text: "text-sky-700" },
    teachers: { bg: "bg-indigo-100", text: "text-indigo-700" },
    staff: { bg: "bg-violet-100", text: "text-violet-700" },
  };
  return map[aud] ?? { bg: "bg-gray-100", text: "text-gray-500" };
}

// ── Feed ──────────────────────────────────────────────────────────────────────

function Feed() {
  const { data: announcements = [], isLoading } = useParentAnnouncements();
  const [filter, setFilter] = useState<"all" | "today" | "parents">("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    let list = [...announcements].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    if (filter === "today") list = list.filter((a) => isToday(a.created_at));
    if (filter === "parents")
      list = list.filter(
        (a) => a.target_audience === "parents" || a.target_audience === "all",
      );
    return list;
  }, [announcements, filter]);

  const todayCount = useMemo(
    () => announcements.filter((a) => isToday(a.created_at)).length,
    [announcements],
  );

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="bg-linear-to-br from-pink-600 to-rose-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <Megaphone className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <Megaphone className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">Announcements</h1>
              <p className="text-pink-200 text-xs">
                {announcements.length} announcement
                {announcements.length !== 1 ? "s" : ""}
                {todayCount > 0 && (
                  <span className="ml-2 bg-white/20 px-2 py-0.5 rounded-full text-white font-bold">
                    <Sparkles className="w-3 h-3 inline -mt-0.5" /> {todayCount}{" "}
                    new today
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 flex-wrap">
          {[
            { key: "all" as const, label: `All (${announcements.length})` },
            { key: "today" as const, label: `Today (${todayCount})` },
            { key: "parents" as const, label: "For Parents" },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setFilter(t.key)}
              className={`text-xs font-bold px-4 py-1.5 rounded-full cursor-pointer transition-all ${
                filter === t.key
                  ? "bg-pink-500 text-white shadow-sm"
                  : "bg-white border border-gray-200 text-gray-500 hover:border-pink-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 bg-gray-100 rounded-2xl animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-pink-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-pink-100 flex items-center justify-center">
              <Bell className="w-7 h-7 text-pink-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No announcements to show
            </p>
            <p className="text-xs text-gray-400">
              Check back later for updates
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((ann) => {
              const aud = audienceStyle(ann.target_audience);
              const isNew = isToday(ann.created_at);
              const isExpanded = expanded.has(ann.id);
              const longContent = ann.content.length > 180;

              return (
                <div
                  key={ann.id}
                  className={`bg-white border border-gray-100 rounded-2xl overflow-hidden hover:shadow-sm transition-shadow ${
                    isNew ? "ring-1 ring-pink-100" : ""
                  }`}
                >
                  {/* Top accent */}
                  <div
                    className={`h-1 w-full ${isNew ? "bg-pink-400" : "bg-gray-200"}`}
                  />

                  <div className="p-4">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl ${isNew ? "bg-pink-500" : "bg-gray-400"} flex items-center justify-center shrink-0 shadow-sm`}
                      >
                        <Megaphone className="w-4 h-4 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start gap-2 flex-wrap">
                          <h2 className="text-sm font-bold text-gray-900 flex-1 min-w-0">
                            {ann.title}
                          </h2>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isNew && (
                              <span className="flex items-center gap-0.5 text-[10px] font-black bg-pink-100 text-pink-600 px-2 py-0.5 rounded-full">
                                <Sparkles className="w-2.5 h-2.5" /> NEW
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${aud.bg} ${aud.text}`}
                            >
                              {ann.target_audience}
                            </span>
                          </div>
                        </div>

                        <p
                          className={`text-sm text-gray-600 mt-1.5 leading-relaxed ${!isExpanded && longContent ? "line-clamp-3" : ""}`}
                        >
                          {ann.content}
                        </p>

                        {longContent && (
                          <button
                            onClick={() => toggle(ann.id)}
                            className="text-xs text-pink-500 font-semibold mt-1 cursor-pointer hover:text-pink-700"
                          >
                            {isExpanded ? "Show less ↑" : "Read more →"}
                          </button>
                        )}

                        <div className="flex items-center gap-2 mt-2">
                          <p className="text-[10px] text-gray-400">
                            {ann.author_name ?? "School Admin"} ·{" "}
                            {new Date(ann.created_at).toLocaleDateString(
                              "en-US",
                              {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              },
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ── router ────────────────────────────────────────────────────────────────────

const componentMap: Record<string, ComponentType> = {
  feed: Feed,
};

export default function ParentAnnouncements() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/announcements/feed", { replace: true });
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
