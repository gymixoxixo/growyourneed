import { BarChart2, Loader2, MessageCircleQuestion, Plus, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { type Dispatch, type SetStateAction, useState } from "react";
import toast from "react-hot-toast";
import {
  type Poll,
  type PollQuestionType,
  type PollStatus,
  useCreatePoll,
  useDeletePoll,
  usePollResults,
  usePolls,
  useUpdatePollStatus,
} from "../../../hooks/teacher/usePolls";
import { useTeacherClasses } from "../../../hooks/teacher/useTeacherClasses";

const TABS = [
  { key: "active", label: "Active" },
  { key: "results", label: "Results" },
  { key: "create", label: "Create" },
] as const;

type Tab = (typeof TABS)[number]["key"];

interface PollOption {
  id: string;
  text: string;
}

interface PollClassOption {
  id: string;
  course_code?: string | null;
  course_name?: string | null;
}

interface PollFormState {
  classId: string;
  isCreating: boolean;
  options: PollOption[];
  pollType: PollQuestionType;
  question: string;
  handleCreate: () => void;
  setClassId: (classId: string) => void;
  setOptions: Dispatch<SetStateAction<PollOption[]>>;
  setPollType: (pollType: PollQuestionType) => void;
  setQuestion: (question: string) => void;
}

function createPollOption(text = ""): PollOption {
  return { id: crypto.randomUUID(), text };
}

function createDefaultOptions() {
  return [createPollOption(), createPollOption()];
}

function resolveOptions(pollType: PollQuestionType, options: PollOption[]) {
  if (pollType === "yes_no") return ["Yes", "No"];
  if (pollType === "rating") return ["1", "2", "3", "4", "5"];
  if (pollType === "open_text") return [];
  return options.map((option) => option.text.trim()).filter(Boolean);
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
    return <p className="text-xs text-gray-400 text-center py-3">No results yet.</p>;
  const max = Math.max(...options.map((option) => option.count), 1);
  return (
    <div className="space-y-2 mt-2">
      {options.map((option) => (
        <div key={option.option}>
          <div className="flex justify-between text-xs mb-0.5">
            <span className="text-gray-700">{option.option}</span>
            <span className="text-indigo-600 font-medium">
              {option.count} ({option.percentage}%)
            </span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2">
            <div
              className="bg-indigo-500 h-2 rounded-full transition-all"
              style={{ width: `${Math.round((option.count / max) * 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function PollTabs({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <div className="flex rounded-xl overflow-hidden border border-gray-200 w-fit">
      {TABS.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onChange(item.key)}
          className={`px-5 py-2 text-sm font-medium cursor-pointer transition-colors ${
            tab === item.key ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-50"
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function ClassSelect({
  classes,
  classId,
  isLoading,
  onChange,
}: {
  classId: string;
  classes: PollClassOption[];
  isLoading: boolean;
  onChange: (classId: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-500 mb-1" htmlFor="poll-class">
        Class
      </label>
      <select
        id="poll-class"
        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
        disabled={isLoading}
        value={classId}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{isLoading ? "Loading classes..." : "Select a class"}</option>
        {classes.map((classItem) => (
          <option key={classItem.id} value={classItem.id}>
            {classItem.course_name ?? classItem.course_code ?? classItem.id}
          </option>
        ))}
      </select>
    </div>
  );
}

function PollQuestionField({
  question,
  onChange,
}: {
  question: string;
  onChange: (question: string) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-500 mb-1" htmlFor="poll-question">
        Question
      </label>
      <textarea
        id="poll-question"
        rows={2}
        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400 resize-none"
        value={question}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Enter your question..."
      />
    </div>
  );
}

function PollTypeSelect({
  pollType,
  onChange,
}: {
  pollType: PollQuestionType;
  onChange: (pollType: PollQuestionType) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-500 mb-1" htmlFor="poll-type">
        Poll Type
      </label>
      <select
        id="poll-type"
        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
        value={pollType}
        onChange={(event) => onChange(event.target.value as PollQuestionType)}
      >
        <option value="multiple_choice">Multiple Choice</option>
        <option value="yes_no">Yes / No</option>
        <option value="rating">Rating</option>
        <option value="open_text">Open Text</option>
      </select>
    </div>
  );
}

function PollOptionsEditor({
  options,
  setOptions,
}: {
  options: PollOption[];
  setOptions: Dispatch<SetStateAction<PollOption[]>>;
}) {
  return (
    <div className="space-y-2">
      <span className="block text-xs font-medium text-gray-500">Options</span>
      {options.map((option, index) => (
        <div key={option.id} className="flex gap-2">
          <input
            aria-label={`Option ${index + 1}`}
            className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-indigo-400"
            value={option.text}
            onChange={(event) =>
              setOptions((previous) =>
                previous.map((item) =>
                  item.id === option.id ? { ...item, text: event.target.value } : item,
                ),
              )
            }
            placeholder={`Option ${index + 1}`}
          />
          {options.length > 2 && (
            <button
              type="button"
              aria-label={`Remove option ${index + 1}`}
              onClick={() =>
                setOptions((previous) => previous.filter((item) => item.id !== option.id))
              }
              className="text-gray-400 hover:text-red-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => setOptions((previous) => [...previous, createPollOption()])}
        className="text-sm text-indigo-600 flex items-center gap-1 cursor-pointer hover:text-indigo-800"
      >
        <Plus className="w-3.5 h-3.5" /> Add Option
      </button>
    </div>
  );
}

function CreatePollPanel({ form }: { form: PollFormState }) {
  const { data: classes = [], isLoading } = useTeacherClasses();
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
      <h2 className="font-semibold text-gray-900">New Poll</h2>
      <ClassSelect
        classId={form.classId}
        classes={classes}
        isLoading={isLoading}
        onChange={form.setClassId}
      />
      <PollQuestionField question={form.question} onChange={form.setQuestion} />
      <PollTypeSelect pollType={form.pollType} onChange={form.setPollType} />
      {form.pollType === "multiple_choice" && (
        <PollOptionsEditor options={form.options} setOptions={form.setOptions} />
      )}
      <button
        type="button"
        onClick={form.handleCreate}
        disabled={form.isCreating}
        className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 cursor-pointer flex items-center gap-2"
      >
        {form.isCreating && <Loader2 className="w-4 h-4 animate-spin" />}
        Create Poll
      </button>
    </div>
  );
}

function EmptyState({ icon, message }: { icon: "active" | "results"; message: string }) {
  const Icon = icon === "active" ? MessageCircleQuestion : BarChart2;
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-400">
      <Icon className="w-12 h-12 text-gray-200" />
      <p className="text-sm">{message}</p>
    </div>
  );
}

function PollStatusBadge({ poll }: { poll: Poll }) {
  return (
    <div className="flex items-center gap-2 mt-1">
      <span
        className={`text-[10px] px-2 py-0.5 font-medium rounded-full ${
          poll.status === "active" ? "bg-green-50 text-green-600" : "bg-gray-100 text-gray-500"
        }`}
      >
        {poll.status}
      </span>
      {poll.class_name && <span className="text-[10px] text-gray-400">{poll.class_name}</span>}
      <span className="text-[10px] text-gray-400">{Number(poll.response_count)} responses</span>
    </div>
  );
}

function PollCard({
  expandedPollId,
  mode,
  onDelete,
  onStatusChange,
  onToggleResults,
  poll,
}: {
  expandedPollId: string | null;
  mode: "active" | "results";
  poll: Poll;
  onDelete: (pollId: string) => void;
  onStatusChange: (pollId: string, status: PollStatus) => void;
  onToggleResults: (pollId: string) => void;
}) {
  const nextStatus = poll.status === "active" ? "closed" : "active";
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <p className="font-medium text-gray-900 text-sm">{poll.title}</p>
          <PollStatusBadge poll={poll} />
          {expandedPollId === poll.id && <ResultsPanel pollId={poll.id} />}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onStatusChange(poll.id, nextStatus)}
            className={`text-xs px-3 py-1 rounded-lg cursor-pointer font-medium ${
              nextStatus === "active"
                ? "bg-green-50 text-green-600 hover:bg-green-100"
                : "bg-red-50 text-red-500 hover:bg-red-100"
            }`}
          >
            {nextStatus === "active" ? "Activate" : "Close"}
          </button>
          {mode === "results" && (
            <>
              <button
                type="button"
                onClick={() => onToggleResults(poll.id)}
                className="text-xs px-3 py-1 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 cursor-pointer font-medium"
              >
                {expandedPollId === poll.id ? "Hide" : "View"} Results
              </button>
              <button
                type="button"
                aria-label="Delete poll"
                onClick={() => onDelete(poll.id)}
                className="text-gray-300 hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex justify-center py-16">
      <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
    </div>
  );
}

function ActivePollsView({
  isLoading,
  onStatusChange,
  polls,
}: {
  isLoading: boolean;
  polls: Poll[];
  onStatusChange: (pollId: string, status: PollStatus) => void;
}) {
  if (isLoading) return <LoadingState />;
  if (!polls.length) return <EmptyState icon="active" message="No active polls. Create one!" />;
  return (
    <div className="space-y-3">
      {polls.map((poll) => (
        <PollCard
          key={poll.id}
          expandedPollId={null}
          mode="active"
          poll={poll}
          onDelete={() => undefined}
          onStatusChange={onStatusChange}
          onToggleResults={() => undefined}
        />
      ))}
    </div>
  );
}

function ResultsPollsView({
  expandedPollId,
  isLoading,
  onDelete,
  onStatusChange,
  onToggleResults,
  polls,
}: {
  expandedPollId: string | null;
  isLoading: boolean;
  polls: Poll[];
  onDelete: (pollId: string) => void;
  onStatusChange: (pollId: string, status: PollStatus) => void;
  onToggleResults: (pollId: string) => void;
}) {
  if (isLoading) return <LoadingState />;
  if (!polls.length) return <EmptyState icon="results" message="No polls found." />;
  return (
    <div className="space-y-3">
      {polls.map((poll) => (
        <PollCard
          key={poll.id}
          expandedPollId={expandedPollId}
          mode="results"
          poll={poll}
          onDelete={onDelete}
          onStatusChange={onStatusChange}
          onToggleResults={onToggleResults}
        />
      ))}
    </div>
  );
}

function usePollForm(onCreated: () => void): PollFormState {
  const [classId, setClassId] = useState("");
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<PollOption[]>(() => createDefaultOptions());
  const [pollType, setPollType] = useState<PollQuestionType>("multiple_choice");
  const createPoll = useCreatePoll();
  const handleCreate = () => {
    if (!classId) return toast.error("Class is required");
    if (!question.trim()) return toast.error("Question is required");
    const resolvedOptions = resolveOptions(pollType, options);
    if (pollType === "multiple_choice" && resolvedOptions.length < 2)
      return toast.error("At least 2 options required");
    createPoll.mutate(
      { class_id: classId, options: resolvedOptions, poll_type: pollType, question },
      {
        onSuccess: () => {
          toast.success("Poll created");
          setQuestion("");
          setOptions(createDefaultOptions());
          onCreated();
        },
        onError: () => toast.error("Failed to create poll"),
      },
    );
  };
  return {
    classId,
    handleCreate,
    isCreating: createPoll.isPending,
    options,
    pollType,
    question,
    setClassId,
    setOptions,
    setPollType,
    setQuestion,
  };
}

export default function Polls() {
  const [tab, setTab] = useState<Tab>("active");
  const [expandedPollId, setExpandedPollId] = useState<string | null>(null);
  const form = usePollForm(() => setTab("results"));
  const { data: polls, isLoading } = usePolls();
  const updateStatus = useUpdatePollStatus();
  const deletePoll = useDeletePoll();
  const activePolls = polls?.filter((poll) => poll.status === "active") ?? [];
  const allPolls = polls ?? [];
  const handleStatusChange = (pollId: string, status: PollStatus) => {
    updateStatus.mutate(
      { id: pollId, status },
      { onSuccess: () => toast.success(status === "active" ? "Poll active" : "Poll closed") },
    );
  };
  const handleDelete = (pollId: string) => {
    deletePoll.mutate(pollId, { onSuccess: () => toast.success("Deleted") });
  };
  const handleToggleResults = (pollId: string) => {
    setExpandedPollId((current) => (current === pollId ? null : pollId));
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
            <h1 className="text-lg font-black text-gray-900">Polls & Surveys</h1>
            <p className="text-xs text-gray-400">Gather student feedback</p>
          </div>
        </div>
        <PollTabs tab={tab} onChange={setTab} />
        {tab === "create" && <CreatePollPanel form={form} />}
        {tab === "active" && (
          <ActivePollsView
            isLoading={isLoading}
            polls={activePolls}
            onStatusChange={handleStatusChange}
          />
        )}
        {tab === "results" && (
          <ResultsPollsView
            expandedPollId={expandedPollId}
            isLoading={isLoading}
            polls={allPolls}
            onDelete={handleDelete}
            onStatusChange={handleStatusChange}
            onToggleResults={handleToggleResults}
          />
        )}
      </div>
    </motion.div>
  );
}
