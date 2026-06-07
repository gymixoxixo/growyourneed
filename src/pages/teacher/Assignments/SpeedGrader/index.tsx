import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  Star,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useSearchParams } from "react-router-dom";
import {
  useGradeSubmission,
  useSpeedGraderSubmissions,
} from "../../../../hooks/teacher/useSpeedGrader";
import { useTeacherAssignments } from "../../../../hooks/teacher/useTeacherAssignments";
import type { Assignment } from "../../../../types";
import { getSafeInternalOrHttpUrl } from "../../../../../shared/platform";

interface SubmissionRow {
  id: string;
  student_name: string;
  student_number: string;
  score: number | null;
  status: string;
  submitted_at: string;
  feedback: string | null;
  file_url: string | null;
  text_content: string | null;
}

function count(
  assignment: Assignment | undefined,
  key:
    | "enrolled_student_count"
    | "submitted_count"
    | "pending_review_count"
    | "graded_count"
    | "late_count"
    | "missing_submission_count",
): number {
  return assignment?.[key] ?? 0;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "No due date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function statusClass(status: Assignment["status"]): string {
  switch (status) {
    case "active":
      return "bg-emerald-50 text-emerald-700";
    case "closed":
      return "bg-gray-100 text-gray-600";
    case "draft":
      return "bg-amber-50 text-amber-700";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

function SubmissionCard({
  sub,
  onSelect,
}: {
  sub: SubmissionRow;
  onSelect: (id: string) => void;
}) {
  return (
    <button
      onClick={() => onSelect(sub.id)}
      className="w-full text-start bg-white rounded-xl border border-gray-100 shadow-sm p-3 hover:border-indigo-200 hover:shadow-md transition-all group"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-gray-900 text-sm group-hover:text-indigo-600 truncate">
            {sub.student_name}
          </p>
          <p className="text-xs text-gray-400 truncate">
            {sub.student_number}
          </p>
        </div>
        <span
          className={`shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ${
            sub.status === "graded"
              ? "bg-green-50 text-green-600"
              : "bg-amber-50 text-amber-600"
          }`}
        >
          {sub.score != null ? `${sub.score} pts` : sub.status}
        </span>
      </div>
      {sub.feedback && (
        <p className="text-xs text-gray-500 mt-1 line-clamp-1">
          {sub.feedback}
        </p>
      )}
    </button>
  );
}

export default function SpeedGrader() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [assignmentId, setAssignmentId] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");

  const {
    data: assignments,
    isLoading: assignmentsLoading,
    isError: assignmentsError,
  } = useTeacherAssignments();

  const assignmentList = useMemo(
    () => (assignments ?? []).filter((assignment) => assignment.status !== "draft"),
    [assignments],
  );
  const selectedAssignment = assignmentList.find(
    (assignment) => assignment.id === assignmentId,
  );
  const canLoadAssignment =
    assignmentsLoading || assignmentsError || Boolean(selectedAssignment);
  const submissionsAssignmentId = canLoadAssignment ? assignmentId : "";

  const {
    data: submissions,
    isLoading: submissionsLoading,
    isError: submissionsError,
  } = useSpeedGraderSubmissions(submissionsAssignmentId);
  const grade = useGradeSubmission();

  const selected = submissions?.find((s) => s.id === selectedId);

  useEffect(() => {
    const id = searchParams.get("id") ?? "";
    if (id && id !== assignmentId) {
      setAssignmentId(id);
      setSelectedId(null);
    }
  }, [assignmentId, searchParams]);

  useEffect(() => {
    if (assignmentId || assignmentList.length === 0) return;
    const next =
      assignmentList.find(
        (assignment) => count(assignment, "pending_review_count") > 0,
      ) ?? assignmentList[0];
    setAssignmentId(next.id);
    setSearchParams({ id: next.id }, { replace: true });
  }, [assignmentId, assignmentList, setSearchParams]);

  useEffect(() => {
    if (selectedId && submissions && !submissions.some((s) => s.id === selectedId)) {
      setSelectedId(null);
      setScore("");
      setFeedback("");
    }
  }, [selectedId, submissions]);

  const handleAssignmentChange = (id: string) => {
    setAssignmentId(id);
    setSelectedId(null);
    setScore("");
    setFeedback("");
    if (id) {
      setSearchParams({ id });
    } else {
      setSearchParams({});
    }
  };

  const handleSelectSubmission = (id: string) => {
    const submission = submissions?.find((item) => item.id === id);
    setSelectedId(id);
    setScore(submission?.score != null ? String(submission.score) : "");
    setFeedback(submission?.feedback ?? "");
  };

  const handleGrade = () => {
    if (!selectedId) return;
    const parsedScore = score.trim() ? Number(score) : undefined;
    if (parsedScore !== undefined && !Number.isFinite(parsedScore)) {
      toast.error("Score must be a valid number");
      return;
    }

    grade.mutate(
      {
        submissionId: selectedId,
        score: parsedScore,
        feedback: feedback.trim() || undefined,
        status: "graded",
      },
      {
        onSuccess: () => {
          toast.success("Submission graded");
          setSelectedId(null);
          setScore("");
          setFeedback("");
        },
        onError: () => toast.error("Failed to grade"),
      },
    );
  };

  const submitted = count(selectedAssignment, "submitted_count");
  const pending = count(selectedAssignment, "pending_review_count");
  const graded = count(selectedAssignment, "graded_count");
  const missing = count(selectedAssignment, "missing_submission_count");
  const selectedFileUrl = getSafeInternalOrHttpUrl(selected?.file_url);
  const selectedFileUrlUnavailable = Boolean(
    selected?.file_url && !selectedFileUrl,
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-5 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <Star className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Speed Grader</h1>
            <p className="text-xs text-gray-400">Quick assignment grading</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">
                Assignment
              </label>
              <div className="relative">
                <select
                  value={assignmentId}
                  onChange={(event) => handleAssignmentChange(event.target.value)}
                  disabled={assignmentsLoading || assignmentList.length === 0}
                  className="w-full appearance-none px-3 py-2.5 pe-9 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:border-indigo-400 disabled:bg-gray-50 disabled:text-gray-400"
                  aria-label="Select assignment to grade"
                >
                  <option value="">
                    {assignmentsLoading
                      ? "Loading assignments..."
                      : "Select assignment"}
                  </option>
                  {assignmentList.map((assignment) => (
                    <option key={assignment.id} value={assignment.id}>
                      {assignment.title} - {assignment.course_name ?? "Course not recorded"}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute inset-e-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            {selectedAssignment ? (
              <div className="flex items-end gap-2">
                <span
                  className={`mb-0.5 px-2.5 py-1 rounded-full text-xs font-bold ${statusClass(
                    selectedAssignment.status,
                  )}`}
                >
                  {selectedAssignment.status}
                </span>
                <span className="mb-0.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
                  Due {formatDate(selectedAssignment.due_date)}
                </span>
              </div>
            ) : null}
          </div>

          {assignmentsError ? (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertTriangle className="w-4 h-4" />
              Assignments could not be loaded.
            </div>
          ) : null}

          {!assignmentsLoading && assignmentList.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-500">
              <FileText className="w-4 h-4 text-gray-300" />
              Published or closed assignments will appear here.
            </div>
          ) : null}

          {assignmentId && !assignmentsLoading && !selectedAssignment ? (
            <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-700">
              <AlertTriangle className="w-4 h-4" />
              This assignment is not available in your grading queue.
            </div>
          ) : null}

          {selectedAssignment ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {[
                {
                  label: "Submitted",
                  value: submitted,
                  icon: <FileText className="w-4 h-4 text-indigo-500" />,
                },
                {
                  label: "To grade",
                  value: pending,
                  icon: <Clock className="w-4 h-4 text-amber-500" />,
                },
                {
                  label: "Graded",
                  value: graded,
                  icon: <CheckCircle2 className="w-4 h-4 text-emerald-500" />,
                },
                {
                  label: "Missing",
                  value: missing,
                  icon: <AlertTriangle className="w-4 h-4 text-red-500" />,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl bg-gray-50 border border-gray-100 px-3 py-2 flex items-center gap-2"
                >
                  {item.icon}
                  <div>
                    <p className="text-sm font-black text-gray-900">
                      {item.value}
                    </p>
                    <p className="text-[11px] text-gray-400">{item.label}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {selectedId && selected ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <button
              onClick={() => setSelectedId(null)}
              className="flex items-center gap-1 text-sm text-gray-500 hover:text-indigo-600 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Back to list
            </button>
            <h2 className="font-bold text-gray-900">
              {selected.student_name} - {selected.student_number}
            </h2>
            <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4 space-y-3">
              <p className="text-xs font-semibold text-gray-500">
                Submitted {new Date(selected.submitted_at).toLocaleString()}
              </p>
              {selected.text_content ? (
                <div className="rounded-xl bg-white border border-gray-100 p-3">
                  <p className="text-xs font-semibold text-gray-400 mb-1">
                    Student notes
                  </p>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">
                    {selected.text_content}
                  </p>
                </div>
              ) : null}
              {selectedFileUrl ? (
                <a
                  href={selectedFileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open attachment
                </a>
              ) : null}
              {selectedFileUrlUnavailable ? (
                <div
                  data-testid="speed-grader-attachment-unavailable"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Attachment unavailable
                </div>
              ) : null}
              {!selected.text_content &&
              !selectedFileUrl &&
              !selectedFileUrlUnavailable ? (
                <p className="text-sm text-gray-400">
                  This submission has no visible text or attachment.
                </p>
              ) : null}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Score
                </label>
                <input
                  type="number"
                  min={0}
                  max={selectedAssignment?.max_score ?? undefined}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  placeholder="Enter score"
                  value={score}
                  onChange={(event) => setScore(event.target.value)}
                />
                {selectedAssignment?.max_score != null ? (
                  <p className="text-[11px] text-gray-400 mt-1">
                    Max score {selectedAssignment.max_score}
                  </p>
                ) : null}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Feedback
                </label>
                <textarea
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400 resize-none"
                  rows={3}
                  placeholder="Write feedback..."
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                />
              </div>
            </div>
            <button
              onClick={handleGrade}
              disabled={grade.isPending}
              className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 cursor-pointer flex items-center gap-2"
            >
              {grade.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Grade
            </button>
          </div>
        ) : (
          <div>
            {submissionsLoading && submissionsAssignmentId ? (
              <div className="flex justify-center py-16">
                <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
              </div>
            ) : submissionsError ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-red-500">
                <AlertTriangle className="w-12 h-12 text-red-200" />
                <p className="text-sm font-medium">
                  Submissions could not be loaded
                </p>
              </div>
            ) : !submissions?.length ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
                <FileText className="w-12 h-12 text-gray-200" />
                <p className="text-sm">
                  {assignmentId
                    ? "No submissions found"
                    : "Select an assignment above"}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {submissions.map((sub) => (
                  <SubmissionCard
                    key={sub.id}
                    sub={sub}
                    onSelect={handleSelectSubmission}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
