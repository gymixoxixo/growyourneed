import { ChevronLeft, FileText, Loader2, Star } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  useGradeSubmission,
  useSpeedGraderSubmissions,
} from "../../../../hooks/teacher/useSpeedGrader";

interface SubmissionRow {
  id: string;
  student_name: string;
  student_number: string;
  score: number | null;
  status: string;
  submitted_at: string;
  feedback: string | null;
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
      <div className="flex items-center justify-between">
        <div>
          <p className="font-semibold text-gray-900 text-sm group-hover:text-indigo-600">
            {sub.student_name}
          </p>
          <p className="text-xs text-gray-400">{sub.student_number}</p>
        </div>
        <span
          className={`text-xs font-medium px-2 py-0.5 rounded-full ${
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
  const [assignmentId, setAssignmentId] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");

  const { data: submissions, isLoading } =
    useSpeedGraderSubmissions(assignmentId);
  const grade = useGradeSubmission();

  const selected = submissions?.find((s) => s.id === selectedId);

  const handleGrade = () => {
    if (!selectedId) return;
    grade.mutate(
      {
        submissionId: selectedId,
        score: score ? Number(score) : undefined,
        feedback: feedback || undefined,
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

        <div className="flex gap-3">
          <input
            className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
            placeholder="Enter Assignment ID to load submissions…"
            value={assignmentId}
            onChange={(e) => setAssignmentId(e.target.value)}
          />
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
              {selected.student_name} — {selected.student_number}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Score
                </label>
                <input
                  type="number"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                  placeholder="Enter score"
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Feedback
                </label>
                <textarea
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400 resize-none"
                  rows={3}
                  placeholder="Write feedback…"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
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
            {isLoading && assignmentId ? (
              <div className="flex justify-center py-16">
                <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
              </div>
            ) : !submissions?.length ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-gray-400">
                <FileText className="w-12 h-12 text-gray-200" />
                <p className="text-sm">
                  {assignmentId
                    ? "No submissions found"
                    : "Enter an assignment ID above"}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {submissions.map((sub) => (
                  <SubmissionCard
                    key={sub.id}
                    sub={sub}
                    onSelect={setSelectedId}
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
