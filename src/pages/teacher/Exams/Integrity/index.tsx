import {
  AlertTriangle,
  Loader2,
  ShieldCheck,
  StopCircle,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  useEndIntegritySession,
  useIntegritySession,
  useIntegritySessions,
  useLogIntegrityEvent,
  useStartIntegritySession,
} from "../../../../hooks/teacher/useIntegrity";

const EVENT_TYPES = [
  "tab_switch",
  "copy_paste",
  "window_blur",
  "screenshot_attempt",
  "suspicious_activity",
  "manual_flag",
];

function SessionDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: session, isLoading } = useIntegritySession(id);
  const logEvent = useLogIntegrityEvent();
  const endSession = useEndIntegritySession();
  const [studentId, setStudentId] = useState("");
  const [eventType, setEventType] = useState(EVENT_TYPES[0]);

  if (isLoading)
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  if (!session) return null;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-indigo-500" />
          <h2 className="font-semibold text-gray-900">Monitoring Session</h2>
          <span
            className={`px-2 py-0.5 text-[10px] font-medium rounded-full ${session.status === "active" ? "bg-green-50 text-green-600" : "bg-gray-100 text-gray-500"}`}
          >
            {session.status}
          </span>
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {session.status === "active" && (
        <div className="flex gap-3 flex-wrap">
          <input
            className="flex-1 min-w-[8rem] px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
            placeholder="Student ID"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
          />
          <select
            className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
          >
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              if (!studentId) return toast.error("Enter student ID");
              logEvent.mutate(
                { sessionId: id, student_id: studentId, event_type: eventType },
                {
                  onSuccess: () => {
                    toast.success("Event logged");
                    setStudentId("");
                  },
                },
              );
            }}
            disabled={logEvent.isPending}
            className="px-4 py-2 rounded-xl bg-amber-500 text-white text-sm font-semibold hover:bg-amber-600 cursor-pointer flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4" /> Flag
          </button>
          <button
            onClick={() =>
              endSession.mutate(id, {
                onSuccess: () => {
                  toast.success("Session ended");
                  onClose();
                },
              })
            }
            disabled={endSession.isPending}
            className="px-4 py-2 rounded-xl bg-red-500 text-white text-sm font-semibold hover:bg-red-600 cursor-pointer flex items-center gap-2"
          >
            <StopCircle className="w-4 h-4" /> End
          </button>
        </div>
      )}

      <div className="space-y-2">
        <p className="text-xs font-medium text-gray-500">
          {session.events?.length ?? 0} events logged
        </p>
        {session.events?.length ? (
          <div className="max-h-64 overflow-y-auto space-y-1.5">
            {session.events.map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between p-2 bg-amber-50 rounded-xl text-xs"
              >
                <span className="font-medium text-amber-800">
                  {e.student_name ?? e.student_id}
                </span>
                <span className="text-amber-600">
                  {e.event_type.replace(/_/g, " ")}
                </span>
                <span className="text-gray-400">
                  {new Date(e.occurred_at).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-gray-400 text-center py-4">
            No events yet
          </p>
        )}
      </div>
    </div>
  );
}

export default function Integrity() {
  const { data: sessions, isLoading } = useIntegritySessions();
  const start = useStartIntegritySession();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-5 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Exam Integrity
              </h1>
              <p className="text-xs text-gray-400">Monitor exam sessions</p>
            </div>
          </div>
          <button
            onClick={() =>
              start.mutate(
                {},
                {
                  onSuccess: (data) => {
                    toast.success("Monitoring session started");
                    setSelectedId(data.id);
                  },
                },
              )
            }
            disabled={start.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            {start.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            Start Session
          </button>
        </div>

        {selectedId && (
          <SessionDetail id={selectedId} onClose={() => setSelectedId(null)} />
        )}

        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          </div>
        ) : !sessions?.length ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
            <ShieldCheck className="w-12 h-12 text-gray-200" />
            <p className="text-sm">No monitoring sessions yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className="w-full text-start bg-white rounded-2xl border border-gray-100 shadow-sm p-4 hover:border-indigo-200 transition-all"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900 text-sm">
                      Session — {new Date(s.started_at).toLocaleDateString()}
                    </p>
                    {s.assignment_title && (
                      <p className="text-xs text-gray-500">
                        {s.assignment_title}
                      </p>
                    )}
                    {s.class_name && (
                      <p className="text-xs text-gray-400">{s.class_name}</p>
                    )}
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-medium rounded-full ${s.status === "active" ? "bg-green-50 text-green-600" : "bg-gray-100 text-gray-500"}`}
                  >
                    {s.status}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
