import {
  BarChart2,
  Loader2,
  MessageCircleQuestion,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  useCreatePoll,
  useDeletePoll,
  usePollResults,
  usePolls,
  useUpdatePollStatus,
} from "../../../hooks/teacher/usePolls";

const TABS = [
  { key: "active", label: "Active" },
  { key: "results", label: "Results" },
  { key: "create", label: "Create" },
] as const;
type Tab = (typeof TABS)[number]["key"];

interface PollOption {
  text: string;
}

function ResultsPanel({ pollId }: { pollId: string }) {
  const { data: results, isLoading } = usePollResults(pollId);
  if (isLoading)
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
      </div>
    );
  const options = results?.results ?? [];
  if (!options.length)
    return (
      <p className="text-xs text-gray-400 text-center py-3">No results yet.</p>
    );
  const max = Math.max(...options.map((o) => o.count), 1);
  return (
    <div className="space-y-2 mt-2">
      {options.map((o, i) => (
        <div key={i}>
          <div className="flex justify-between text-xs mb-0.5">
            <span className="text-gray-700">{o.option}</span>
            <span className="text-indigo-600 font-medium">
              {o.count} ({o.percentage}%)
            </span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2">
            <div
              className="bg-indigo-500 h-2 rounded-full transition-all"
              style={{ width: `${Math.round((o.count / max) * 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Polls() {
  const [tab, setTab] = useState<Tab>("active");
  const [expandedPollId, setExpandedPollId] = useState<string | null>(null);

  // create form state
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<PollOption[]>([
    { text: "" },
    { text: "" },
  ]);
  const [pollType, setPollType] = useState<
    "multiple_choice" | "yes_no" | "rating" | "open_text"
  >("multiple_choice");
  const [autoClose, setAutoClose] = useState("");

  const { data: polls, isLoading } = usePolls();
  const createPoll = useCreatePoll();
  const updateStatus = useUpdatePollStatus();
  const deletePoll = useDeletePoll();

  const activePolls =
    polls?.filter((p: { status: string }) => p.status === "active") ?? [];
  const allPolls = polls ?? [];

  const handleCreate = () => {
    if (!question.trim()) return toast.error("Question is required");
    const opts = options.filter((o) => o.text.trim());
    if (pollType === "multiple_choice" && opts.length < 2)
      return toast.error("At least 2 options required");
    createPoll.mutate(
      { question, options: opts.map((o) => o.text) },
      {
        onSuccess: () => {
          toast.success("Poll created");
          setQuestion("");
          setOptions([{ text: "" }, { text: "" }]);
          setTab("active");
        },
        onError: () => toast.error("Failed to create poll"),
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
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <MessageCircleQuestion className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Polls & Surveys
            </h1>
            <p className="text-xs text-gray-400">Gather student feedback</p>
          </div>
        </div>

        <div className="flex rounded-xl overflow-hidden border border-gray-200 w-fit">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-5 py-2 text-sm font-medium cursor-pointer transition-colors ${tab === t.key ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-50"}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "create" && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <h2 className="font-semibold text-gray-900">New Poll</h2>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Question
              </label>
              <textarea
                rows={2}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400 resize-none"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Enter your question..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Poll Type
              </label>
              <select
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                value={pollType}
                onChange={(e) => setPollType(e.target.value as typeof pollType)}
              >
                <option value="multiple_choice">Multiple Choice</option>
                <option value="yes_no">Yes / No</option>
                <option value="rating">Rating</option>
                <option value="open_text">Open Text</option>
              </select>
            </div>
            {pollType === "multiple_choice" && (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-gray-500">
                  Options
                </label>
                {options.map((o, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                      value={o.text}
                      onChange={(e) =>
                        setOptions((p) =>
                          p.map((x, j) =>
                            j === i ? { text: e.target.value } : x,
                          ),
                        )
                      }
                      placeholder={`Option ${i + 1}`}
                    />
                    {options.length > 2 && (
                      <button
                        onClick={() =>
                          setOptions((p) => p.filter((_, j) => j !== i))
                        }
                        className="text-gray-400 hover:text-red-500 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  onClick={() => setOptions((p) => [...p, { text: "" }])}
                  className="text-sm text-indigo-600 flex items-center gap-1 cursor-pointer hover:text-indigo-800"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Option
                </button>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Auto-close at (optional)
              </label>
              <input
                type="datetime-local"
                className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
                value={autoClose}
                onChange={(e) => setAutoClose(e.target.value)}
              />
            </div>
            <button
              onClick={handleCreate}
              disabled={createPoll.isPending}
              className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 cursor-pointer flex items-center gap-2"
            >
              {createPoll.isPending && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              Create Poll
            </button>
          </div>
        )}

        {tab === "active" &&
          (isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
            </div>
          ) : !activePolls.length ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-400">
              <MessageCircleQuestion className="w-12 h-12 text-gray-200" />
              <p className="text-sm">No active polls. Create one!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {activePolls.map((p) => (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900 text-sm">
                        {p.question}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] px-2 py-0.5 bg-green-50 text-green-600 font-medium rounded-full">
                          Active
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          updateStatus.mutate(
                            { id: p.id, status: "closed" },
                            { onSuccess: () => toast.success("Poll closed") },
                          )
                        }
                        className="text-xs px-3 py-1 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 cursor-pointer font-medium"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))}

        {tab === "results" &&
          (isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
            </div>
          ) : !allPolls.length ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-400">
              <BarChart2 className="w-12 h-12 text-gray-200" />
              <p className="text-sm">No polls found.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {allPolls.map((p) => (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900 text-sm">
                        {p.question}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`text-[10px] px-2 py-0.5 font-medium rounded-full ${p.status === "active" ? "bg-green-50 text-green-600" : "bg-gray-100 text-gray-500"}`}
                        >
                          {p.status}
                        </span>
                      </div>
                      {expandedPollId === p.id && (
                        <ResultsPanel pollId={p.id} />
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          setExpandedPollId(
                            expandedPollId === p.id ? null : p.id,
                          )
                        }
                        className="text-xs px-3 py-1 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 cursor-pointer font-medium"
                      >
                        {expandedPollId === p.id ? "Hide" : "View"} Results
                      </button>
                      <button
                        onClick={() =>
                          deletePoll.mutate(p.id, {
                            onSuccess: () => toast.success("Deleted"),
                          })
                        }
                        className="text-gray-300 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))}
      </div>
    </motion.div>
  );
}
