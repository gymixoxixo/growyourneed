import { Bell, Megaphone, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useParentAnnouncements } from "../../../hooks/parent/useParentAnnouncements";
import ParentDataErrorState from "../components/ParentDataErrorState";

function isToday(dateStr: string): boolean {
  const date = new Date(dateStr);
  const now = new Date();
  return date.toDateString() === now.toDateString();
}

function audienceStyle(audience: string): { bg: string; text: string } {
  const map: Record<string, { bg: string; text: string }> = {
    all: { bg: "bg-gray-100", text: "text-gray-600" },
    parents: { bg: "bg-emerald-100", text: "text-emerald-700" },
    students: { bg: "bg-sky-100", text: "text-sky-700" },
    teachers: { bg: "bg-indigo-100", text: "text-indigo-700" },
    staff: { bg: "bg-violet-100", text: "text-violet-700" },
  };
  return map[audience] ?? { bg: "bg-gray-100", text: "text-gray-500" };
}

function Feed() {
  const { t } = useTranslation();
  const {
    data: announcements = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useParentAnnouncements();
  const [filter, setFilter] = useState<"all" | "today" | "parents">("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    let list = [...announcements].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
    if (filter === "today") {
      list = list.filter((announcement) => isToday(announcement.created_at));
    }
    if (filter === "parents") {
      list = list.filter(
        (announcement) =>
          announcement.target_audience === "parents" ||
          announcement.target_audience === "all",
      );
    }
    return list;
  }, [announcements, filter]);

  const todayCount = useMemo(
    () =>
      announcements.filter((announcement) =>
        isToday(announcement.created_at),
      ).length,
    [announcements],
  );

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  if (isError) {
    return (
      <ParentDataErrorState
        title={t(
          "parent.announcements.errorTitle",
          "Announcements unavailable",
        )}
        description={t(
          "parent.announcements.errorDescription",
          "School announcements could not be loaded right now.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={isFetching}
        onRetry={() => void refetch()}
        tone="rose"
      />
    );
  }

  return (
    <div className="h-full overflow-y-auto p-3 md:p-5 xl:p-6">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-pink-600 to-rose-800 p-5 text-white">
          <div className="pointer-events-none absolute inset-y-0 inset-e-0 w-32 opacity-10">
            <Megaphone className="absolute -inset-e-4 -top-4 h-36 w-36" />
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
              <Megaphone className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">
                {t("parent.announcements.title", "Announcements")}
              </h1>
              <p className="text-xs text-pink-200">
                {t("parent.announcements.count", {
                  count: announcements.length,
                  defaultValue:
                    "{{count}} announcement" +
                    (announcements.length === 1 ? "" : "s"),
                })}
                {todayCount > 0 && (
                  <span className="ms-2 rounded-full bg-white/20 px-2 py-0.5 font-bold text-white">
                    <Sparkles className="-mt-0.5 inline h-3 w-3" />{" "}
                    {t("parent.announcements.newToday", {
                      count: todayCount,
                      defaultValue: "{{count}} new today",
                    })}
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            {
              key: "all" as const,
              label: t("parent.announcements.filters.all", {
                count: announcements.length,
                defaultValue: "All ({{count}})",
              }),
            },
            {
              key: "today" as const,
              label: t("parent.announcements.filters.today", {
                count: todayCount,
                defaultValue: "Today ({{count}})",
              }),
            },
            {
              key: "parents" as const,
              label: t(
                "parent.announcements.filters.parents",
                "For Parents",
              ),
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                filter === item.key
                  ? "bg-pink-500 text-white shadow-sm"
                  : "border border-gray-200 bg-white text-gray-500 hover:border-pink-300"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-32 animate-pulse rounded-2xl bg-gray-100"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-linear-to-br from-pink-50 to-white py-16">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-pink-100">
              <Bell className="h-7 w-7 text-pink-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              {t(
                "parent.announcements.emptyTitle",
                "No announcements to show",
              )}
            </p>
            <p className="text-xs text-gray-400">
              {t(
                "parent.announcements.emptyDescription",
                "Check back later for updates",
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((announcement) => {
              const audience = audienceStyle(announcement.target_audience);
              const isNew = isToday(announcement.created_at);
              const isExpanded = expanded.has(announcement.id);
              const longContent = announcement.content.length > 180;

              return (
                <div
                  key={announcement.id}
                  className={`overflow-hidden rounded-2xl border border-gray-100 bg-white transition-shadow hover:shadow-sm ${
                    isNew ? "ring-1 ring-pink-100" : ""
                  }`}
                >
                  <div
                    className={`h-1 w-full ${
                      isNew ? "bg-pink-400" : "bg-gray-200"
                    }`}
                  />

                  <div className="p-4">
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-sm ${
                          isNew ? "bg-pink-500" : "bg-gray-400"
                        }`}
                      >
                        <Megaphone className="h-4 w-4 text-white" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start gap-2">
                          <h2 className="min-w-0 flex-1 text-sm font-bold text-gray-900">
                            {announcement.title}
                          </h2>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {isNew && (
                              <span className="flex items-center gap-0.5 rounded-full bg-pink-100 px-2 py-0.5 text-[10px] font-black text-pink-600">
                                <Sparkles className="h-2.5 w-2.5" />
                                {t("common.new", "NEW")}
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${audience.bg} ${audience.text}`}
                            >
                              {announcement.target_audience}
                            </span>
                          </div>
                        </div>

                        <p
                          className={`mt-1.5 text-sm leading-relaxed text-gray-600 ${
                            !isExpanded && longContent ? "line-clamp-3" : ""
                          }`}
                        >
                          {announcement.content}
                        </p>

                        {longContent && (
                          <button
                            type="button"
                            onClick={() => toggle(announcement.id)}
                            className="mt-1 cursor-pointer text-xs font-semibold text-pink-500 hover:text-pink-700"
                          >
                            {isExpanded
                              ? t("common.showLess", "Show less")
                              : t("common.readMore", "Read more")}
                          </button>
                        )}

                        <div className="mt-2 flex items-center gap-2">
                          <p className="text-[10px] text-gray-400">
                            {announcement.author_name ??
                              t(
                                "parent.announcements.defaultAuthor",
                                "School Admin",
                              )}{" "}
                            -{" "}
                            {new Date(
                              announcement.created_at,
                            ).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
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
