import { ExternalLink, Radio, Video } from "lucide-react";
import { motion } from "motion/react";
import {
  useAllVirtualSessions,
  useVirtualSessions,
} from "../../../hooks/student/useStudentVirtualSessions";

type SessionStatus = "upcoming" | "live" | "ended" | "cancelled";

const statusConfig: Record<
  SessionStatus,
  {
    label: string;
    color: string;
    bg: string;
    dot?: string;
    gradient: string;
    accent: string;
  }
> = {
  upcoming: {
    label: "Upcoming",
    color: "text-sky-700",
    bg: "bg-sky-50",
    gradient: "from-sky-50",
    accent: "bg-sky-500",
  },
  live: {
    label: "Live Now",
    color: "text-white",
    bg: "bg-red-500",
    dot: "bg-red-300",
    gradient: "from-red-50",
    accent: "bg-red-500",
  },
  ended: {
    label: "Ended",
    color: "text-gray-500",
    bg: "bg-gray-100",
    gradient: "from-gray-50",
    accent: "bg-gray-400",
  },
  cancelled: {
    label: "Cancelled",
    color: "text-red-600",
    bg: "bg-red-50",
    gradient: "from-red-50/50",
    accent: "bg-red-300",
  },
};

interface VirtualSession {
  id: string;
  title: string;
  session_url?: string;
  scheduled_at: string;
  duration_minutes?: number;
  status: SessionStatus;
  course_id?: string;
}

function SessionCard({ session }: { session: VirtualSession }) {
  const cfg = statusConfig[session.status] ?? statusConfig.upcoming;
  const scheduled = new Date(session.scheduled_at);
  const isJoinable = session.status === "live" || session.status === "upcoming";

  return (
    <div
      className={`bg-linear-to-br ${cfg.gradient} to-white rounded-2xl border overflow-hidden transition-all duration-200 hover:shadow-md ${session.status === "live" ? "border-red-200 ring-1 ring-red-100" : "border-gray-100"}`}
    >
      <div className={`h-1 ${cfg.accent}`} />
      <div className="p-4 flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${session.status === "live" ? "bg-red-500" : cfg.accent}`}
        >
          {session.status === "live" ? (
            <Radio className="w-5 h-5 text-white" />
          ) : (
            <Video className="w-5 h-5 text-white" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-sm text-gray-900">{session.title}</h3>
            <span
              className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-medium ${cfg.bg} ${cfg.color}`}
            >
              {cfg.dot && (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${cfg.dot} animate-pulse`}
                />
              )}
              {cfg.label}
            </span>
          </div>

          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
            <p className="text-xs text-gray-500">
              {scheduled.toLocaleDateString()} at{" "}
              {scheduled.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
            {session.duration_minutes && (
              <p className="text-xs text-gray-400">
                {session.duration_minutes} min
              </p>
            )}
          </div>
        </div>

        {isJoinable && session.session_url && (
          <a
            href={session.session_url}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium shrink-0 transition-colors ${
              session.status === "live"
                ? "bg-red-500 text-white hover:bg-red-600"
                : "bg-sky-500 text-white hover:bg-sky-600"
            }`}
          >
            {session.status === "live" ? "Join Live" : "Open Link"}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}

// ── Sessions View ─────────────────────────────────────────────────────────────

function SessionsView() {
  const { data: upcoming = [], isLoading: loadingUpcoming } =
    useVirtualSessions();
  const { data: allSessions = [], isLoading: loadingAll } =
    useAllVirtualSessions();

  const isLoading = loadingUpcoming || loadingAll;

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const liveSessions = (allSessions as VirtualSession[]).filter(
    (s) => s.status === "live",
  );
  const endedSessions = (allSessions as VirtualSession[]).filter(
    (s) => s.status === "ended" || s.status === "cancelled",
  );

  return (
    <div className="p-4">
      {liveSessions.length > 0 && (
        <section className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <Radio className="w-4 h-4 text-red-500 animate-pulse" />
            <h2 className="font-semibold text-sm text-gray-800">Live Now</h2>
            <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
          </div>
          <div className="flex flex-col gap-3">
            {liveSessions.map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        </section>
      )}

      <section className="mb-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-sky-500 flex items-center justify-center shadow-sm">
            <Video className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-sm text-gray-900">
              Upcoming Sessions
            </h2>
            <p className="text-xs text-gray-400">
              {(upcoming as VirtualSession[]).length} scheduled
            </p>
          </div>
        </div>
        {(upcoming as VirtualSession[]).length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-400 gap-3 bg-linear-to-br from-sky-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-sky-100 flex items-center justify-center">
              <Video className="w-7 h-7 text-sky-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No upcoming virtual sessions
            </p>
            <p className="text-xs text-gray-400">
              Sessions will appear here when scheduled
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {(upcoming as VirtualSession[]).map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        )}
      </section>

      {endedSessions.length > 0 && (
        <section>
          <h2 className="font-semibold text-sm text-gray-500 mb-3">
            Past Sessions
          </h2>
          <div className="flex flex-col gap-2">
            {endedSessions.map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// ── Entry point ───────────────────────────────────────────────────────────────

export default function StudentVirtualClass() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      <SessionsView />
    </motion.div>
  );
}
