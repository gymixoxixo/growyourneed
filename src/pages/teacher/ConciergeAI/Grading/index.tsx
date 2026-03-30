import { BarChart2, Copy, Square, Wand2 } from "lucide-react";
import { motion } from "motion/react";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import ReactMarkdown from "react-markdown";
import { useConciergeStream } from "../../../../hooks/useConciergeStream";

const rubricTypes = [
  "Essay",
  "Presentation",
  "Project",
  "Lab Report",
  "Portfolio",
  "Creative Work",
];

export default function Grading() {
  const { isStreaming, stream, abort } = useConciergeStream();
  const [mode, setMode] = useState<"feedback" | "rubric">("feedback");
  const [submission, setSubmission] = useState("");
  const [rubricType, setRubricType] = useState(rubricTypes[0]);
  const [criteria, setCriteria] = useState("");
  const [result, setResult] = useState("");
  const resultRef = useRef("");

  async function generate() {
    const prompt =
      mode === "feedback"
        ? `Provide constructive academic feedback on this student submission. Be specific, encouraging, and suggest improvements:\n\n${submission}`
        : `Create a detailed grading rubric for a ${rubricType} assessment${criteria ? ` focusing on: ${criteria}` : ""}. Include 4-5 criteria with performance levels (Excellent/Proficient/Developing/Beginning) and point values. Use markdown tables.`;

    if (mode === "feedback" && !submission.trim()) {
      toast.error("Please paste a student submission");
      return;
    }

    resultRef.current = "";
    setResult("");

    await stream(
      { message: prompt },
      {
        onDelta: (text) => {
          resultRef.current += text;
          setResult(resultRef.current);
        },
        onMeta: () => {
          /* no conversation persistence for tools */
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
            <BarChart2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              AI Grading Assistant
            </h1>
            <p className="text-xs text-gray-400">
              Automated feedback & rubric generation
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          {(["feedback", "rubric"] as const).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m);
                setResult("");
                resultRef.current = "";
              }}
              className={`px-4 py-1.5 rounded-xl text-sm font-medium transition-colors cursor-pointer capitalize ${mode === m ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >
              {m === "feedback" ? "Feedback Generator" : "Rubric Builder"}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
          {mode === "feedback" ? (
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Student Submission
              </label>
              <textarea
                value={submission}
                onChange={(e) => setSubmission(e.target.value)}
                rows={8}
                placeholder="Paste the student's essay, work, or response here…"
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 resize-none"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-2">
                  Assignment Type
                </label>
                <div className="flex flex-wrap gap-2">
                  {rubricTypes.map((t) => (
                    <button
                      key={t}
                      onClick={() => setRubricType(t)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${rubricType === t ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Specific Focus Areas (optional)
                </label>
                <input
                  value={criteria}
                  onChange={(e) => setCriteria(e.target.value)}
                  placeholder="e.g. argument clarity, evidence use, grammar…"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
              </div>
            </>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => void generate()}
              disabled={isStreaming}
              className="flex-1 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Wand2 className="w-4 h-4" />
              {isStreaming
                ? "Generating…"
                : mode === "feedback"
                  ? "Generate Feedback"
                  : "Build Rubric"}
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
                {mode === "feedback"
                  ? "Generated Feedback"
                  : "Generated Rubric"}
                {isStreaming && (
                  <span className="ms-2 inline-flex gap-0.5 items-center">
                    <span className="w-1 h-1 bg-indigo-400 rounded-full animate-bounce [animation-delay:0ms]" />
                    <span className="w-1 h-1 bg-indigo-400 rounded-full animate-bounce [animation-delay:150ms]" />
                    <span className="w-1 h-1 bg-indigo-400 rounded-full animate-bounce [animation-delay:300ms]" />
                  </span>
                )}
              </h2>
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
            </div>
            <div className="prose prose-sm max-w-none text-gray-700 [&>*:last-child]:mb-0 [&>table]:w-full [&>table]:text-xs [&_th]:bg-gray-50 [&_th]:px-2 [&_th]:py-1.5 [&_td]:px-2 [&_td]:py-1.5 [&_tr]:border-b [&_tr]:border-gray-100">
              <ReactMarkdown>{result}</ReactMarkdown>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
