import { AlertTriangle, Loader2, ShieldCheck, StopCircle, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  type IntegrityEvent,
  type IntegritySession,
  useEndIntegritySession,
  useIntegritySession,
  useIntegritySessions,
  useLogIntegrityEvent,
  useStartIntegritySession,
} from "../../../../hooks/teacher/useIntegrity";
import {
  type Exam,
  useTeacherExamAttendees,
  useTeacherExams,
} from "../../../../hooks/teacher/useTeacherExams";

const EVENT_TYPES = [
  "tab_switch",
  "copy_paste",
  "window_blur",
  "screenshot_attempt",
  "suspicious_activity",
  "manual_flag",
];

function SessionActions({ id, onClose }: { id: string; onClose: () => void }) {
  const logEvent = useLogIntegrityEvent();
  const endSession = useEndIntegritySession();
  const [studentId, setStudentId] = useState("");
  const [eventType, setEventType] = useState(EVENT_TYPES[0]);

  const handleFlag = () => {
    if (!studentId) {
      toast.error("Enter student ID");
      return;
    }
    logEvent.mutate(
      { event_type: eventType, sessionId: id, student_id: studentId },
      {
        onSuccess: () => {
          toast.success("Event logged");
          setStudentId("");
        },
      },
    );
  };

  const handleEnd = () => {
    endSession.mutate(id, {
      onSuccess: () => {
        toast.success("Session ended");
        onClose();
      },
    });
  };

  return (
    <div className="flex gap-3 flex-wrap">
      <input
        className="flex-1 min-w-[8rem] px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
        placeholder="Student ID"
        value={studentId}
        onChange={(event) => setStudentId(event.target.value)}
      />
      <select
        className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
        value={eventType}
        onChange={(event) => setEventType(event.target.value)}
      >
        {EVENT_TYPES.map((type) => (
          <option key={type} value={type}>
            {type.replace(/_/g, " ")}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={handleFlag}
        disabled={logEvent.isPending}
        className="px-4 py-2 rounded-xl bg-amber-500 text-white text-sm font-semibold hover:bg-amber-600 cursor-pointer flex items-center gap-2"
      >
        <AlertTriangle className="w-4 h-4" /> Flag
      </button>
      <button
        type="button"
        onClick={handleEnd}
        disabled={endSession.isPending}
        className="px-4 py-2 rounded-xl bg-red-500 text-white text-sm font-semibold hover:bg-red-600 cursor-pointer flex items-center gap-2"
      >
        <StopCircle className="w-4 h-4" /> End
      </button>
    </div>
  );
}

function SessionEvents({ events }: { events: IntegrityEvent[] }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-gray-500">{events.length} events logged</p>
      {events.length ? (
        <div className="max-h-64 overflow-y-auto space-y-1.5">
          {events.map((event) => (
            <div
              key={event.id}
              className="flex items-center justify-between p-2 bg-amber-50 rounded-xl text-xs"
            >
              <span className="font-medium text-amber-800">
                {event.student_name ?? event.student_id}
              </span>
              <span className="text-amber-600">{event.event_type.replace(/_/g, " ")}</span>
              <span className="text-gray-400">
                {new Date(event.occurred_at).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-gray-400 text-center py-4">No events yet</p>
      )}
    </div>
  );
}

function SessionDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: session, isLoading } = useIntegritySession(id);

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
          type="button"
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {session.status === "active" && <SessionActions id={id} onClose={onClose} />}
      <SessionEvents events={session.events ?? []} />
    </div>
  );
}

function IntegrityHeader({
  exams,
  loadingAttendees,
  loadingExams,
  onExamChange,
  onStart,
  selectedExamId,
  startPending,
}: {
  exams: Exam[] | undefined;
  loadingAttendees: boolean;
  loadingExams: boolean;
  onExamChange: (id: string) => void;
  onStart: () => void;
  selectedExamId: string;
  startPending: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
          <ShieldCheck className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-black text-gray-900">Exam Integrity</h1>
          <p className="text-xs text-gray-400">Monitor exam sessions</p>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <select
          value={selectedExamId}
          onChange={(event) => onExamChange(event.target.value)}
          disabled={loadingExams || !exams?.length}
          className="min-w-56 px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400 disabled:bg-gray-50"
        >
          <option value="">
            {loadingExams ? "Loading exams" : exams?.length ? "Select exam" : "No exams"}
          </option>
          {exams?.map((exam) => (
            <option key={exam.id} value={exam.id}>
              {exam.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={onStart}
          disabled={startPending || loadingAttendees || !selectedExamId}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
        >
          {startPending || loadingAttendees ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ShieldCheck className="w-4 h-4" />
          )}
          Start Session
        </button>
      </div>
    </div>
  );
}

function SessionsList({
  isLoading,
  onSelect,
  sessions,
}: {
  isLoading: boolean;
  onSelect: (id: string) => void;
  sessions: IntegritySession[] | undefined;
}) {
  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  }
  if (!sessions?.length) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
        <ShieldCheck className="w-12 h-12 text-gray-200" />
        <p className="text-sm">No monitoring sessions yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {sessions.map((session) => (
        <button
          type="button"
          key={session.id}
          onClick={() => onSelect(session.id)}
          className="w-full text-start bg-white rounded-2xl border border-gray-100 shadow-sm p-4 hover:border-indigo-200 transition-all"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-900 text-sm">
                Session —{" "}
                {session.started_at
                  ? new Date(session.started_at).toLocaleDateString()
                  : "Not started"}
              </p>
              {session.exam_title && <p className="text-xs text-gray-500">{session.exam_title}</p>}
              {session.class_name && <p className="text-xs text-gray-400">{session.class_name}</p>}
            </div>
            <span
              className={`px-2 py-0.5 text-[10px] font-medium rounded-full ${session.status === "active" ? "bg-green-50 text-green-600" : "bg-gray-100 text-gray-500"}`}
            >
              {session.status}
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}

export default function Integrity() {
  const { data: sessions, isLoading } = useIntegritySessions();
  const { data: exams, isLoading: loadingExams } = useTeacherExams();
  const start = useStartIntegritySession();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedExamId, setSelectedExamId] = useState("");
  const { data: attendees, isLoading: loadingAttendees } = useTeacherExamAttendees(selectedExamId);

  const handleStartSession = () => {
    if (!selectedExamId) {
      toast.error("Select an exam first");
      return;
    }
    const studentIds = attendees?.map((attendee) => attendee.student_id) ?? [];
    if (studentIds.length === 0) {
      toast.error("Add exam attendees before starting monitoring");
      return;
    }
    start.mutate(
      { exam_id: selectedExamId, student_ids: studentIds },
      {
        onSuccess: (data) => {
          toast.success("Monitoring session started");
          setSelectedId(data.id);
        },
      },
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-5 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        <IntegrityHeader
          exams={exams}
          loadingAttendees={loadingAttendees}
          loadingExams={loadingExams}
          onExamChange={setSelectedExamId}
          onStart={handleStartSession}
          selectedExamId={selectedExamId}
          startPending={start.isPending}
        />
        {selectedId && <SessionDetail id={selectedId} onClose={() => setSelectedId(null)} />}
        <SessionsList isLoading={isLoading} onSelect={setSelectedId} sessions={sessions} />
      </div>
    </motion.div>
  );
}
