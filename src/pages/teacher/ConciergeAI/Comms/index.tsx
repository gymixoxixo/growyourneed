import { Copy, Mail, Square, Wand2 } from "lucide-react";
import { motion } from "motion/react";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import ReactMarkdown from "react-markdown";
import { useTeacherStudents } from "../../../../hooks/teacher/useTeacherStudents";
import { useConciergeStream } from "../../../../hooks/useConciergeStream";

interface StudentRecord {
  id: string;
  name: string;
}

const scenarios = [
  "Progress Update",
  "Behavior Concern",
  "Academic Achievement",
  "Absence Follow-up",
  "Parent-Teacher Meeting",
  "Grade Improvement Needed",
];
const tones = ["Professional", "Warm & Friendly", "Formal", "Empathetic"];

export default function Comms() {
  const { isStreaming, stream, abort } = useConciergeStream();
  const { data: students } = useTeacherStudents();
  const [scenario, setScenario] = useState(scenarios[0]);
  const [tone, setTone] = useState(tones[0]);
  const [studentId, setStudentId] = useState("");
  const [notes, setNotes] = useState("");
  const [result, setResult] = useState("");
  const resultRef = useRef("");

  const studentList = (students as StudentRecord[] | undefined) ?? [];
  const selectedName =
    studentList.find((s) => s.id === studentId)?.name ?? "the student";

  async function generate() {
    resultRef.current = "";
    setResult("");
    const prompt = `Write a ${tone.toLowerCase()} email to the parent of ${selectedName} about: "${scenario}". ${notes ? `Additional context: ${notes}` : ""} Keep it concise, professional, and action-oriented. Include a clear subject line formatted as **Subject: ...** at the top.`;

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
            <Mail className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Communication Drafts
            </h1>
            <p className="text-xs text-gray-400">
              AI-powered message generator
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Student (Optional)
              </label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
              >
                <option value="">Select student…</option>
                {studentList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Tone
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
              >
                {tones.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-2">
              Communication Scenario
            </label>
            <div className="flex flex-wrap gap-2">
              {scenarios.map((s) => (
                <button
                  key={s}
                  onClick={() => setScenario(s)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${scenario === s ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Additional Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Add specific details, grade info, incidents, etc."
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 resize-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => void generate()}
              disabled={isStreaming}
              className="flex-1 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Wand2 className="w-4 h-4" />
              {isStreaming ? "Drafting…" : "Draft Message"}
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
                Drafted Message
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
            <div className="prose prose-sm max-w-none text-gray-700 [&>*:last-child]:mb-0">
              <ReactMarkdown>{result}</ReactMarkdown>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
