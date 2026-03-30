import { Copy, RotateCcw, Square, Wand2 } from "lucide-react";
import { motion } from "motion/react";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import ReactMarkdown from "react-markdown";
import { useConciergeStream } from "../../../../hooks/useConciergeStream";

const taskTypes = [
  "Quiz Questions",
  "Lesson Summary",
  "Homework Set",
  "Discussion Prompts",
  "Rubric Template",
  "Exit Tickets",
];

export default function ClassTasks() {
  const { isStreaming, stream, abort } = useConciergeStream();
  const [taskType, setTaskType] = useState(taskTypes[0]);
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("Middle School");
  const [count, setCount] = useState(5);
  const [result, setResult] = useState("");
  const resultRef = useRef("");

  async function generate() {
    if (!topic.trim()) {
      toast.error("Please enter a topic");
      return;
    }
    resultRef.current = "";
    setResult("");

    await stream(
      {
        message: `Generate ${count} ${taskType} for ${level} students on the topic: "${topic}". Format clearly with numbered items and markdown.`,
      },
      {
        onDelta: (text) => {
          resultRef.current += text;
          setResult(resultRef.current);
        },
        onMeta: () => {
          /* no conversation persistence needed for tools */
        },
        onDone: () => {
          /* finished */
        },
        onError: (err) => toast.error(err),
      },
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <Wand2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              AI Class Task Generator
            </h1>
            <p className="text-xs text-gray-400">
              Auto-generate classroom tasks
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-2">
              Task Type
            </label>
            <div className="flex flex-wrap gap-2">
              {taskTypes.map((t) => (
                <button
                  key={t}
                  onClick={() => setTaskType(t)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${taskType === t ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Topic / Subject
            </label>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" && !isStreaming && void generate()
              }
              placeholder="e.g. Photosynthesis, World War II, Fractions…"
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Grade Level
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
              >
                {[
                  "Elementary",
                  "Middle School",
                  "High School",
                  "University",
                ].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Count
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-20 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => void generate()}
              disabled={isStreaming}
              className="flex-1 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Wand2 className="w-4 h-4" />
              {isStreaming ? "Generating…" : "Generate"}
            </button>
            {isStreaming && (
              <button
                onClick={abort}
                className="py-2 px-4 bg-red-50 text-red-600 rounded-xl text-sm font-semibold hover:bg-red-100 transition-colors cursor-pointer flex items-center gap-2"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop
              </button>
            )}
          </div>
        </div>

        {result && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-800">
                Generated: {taskType}
                {isStreaming && (
                  <span className="ms-2 inline-flex gap-0.5 items-center">
                    <span className="w-1 h-1 bg-indigo-400 rounded-full animate-bounce [animation-delay:0ms]" />
                    <span className="w-1 h-1 bg-indigo-400 rounded-full animate-bounce [animation-delay:150ms]" />
                    <span className="w-1 h-1 bg-indigo-400 rounded-full animate-bounce [animation-delay:300ms]" />
                  </span>
                )}
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(result);
                    toast.success("Copied!");
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 bg-gray-100 text-gray-600 rounded-lg text-xs hover:bg-gray-200 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  Copy
                </button>
                {!isStreaming && (
                  <button
                    onClick={() => void generate()}
                    className="flex items-center gap-1 px-2.5 py-1 bg-gray-100 text-gray-600 rounded-lg text-xs hover:bg-gray-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Regenerate
                  </button>
                )}
              </div>
            </div>
            <div className="prose prose-sm max-w-none text-gray-700 [&>*:last-child]:mb-0">
              <ReactMarkdown>{result}</ReactMarkdown>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
