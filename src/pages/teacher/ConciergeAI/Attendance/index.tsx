import { CalendarCheck, Square, TrendingDown, Wand2 } from "lucide-react";
import { motion } from "motion/react";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import ReactMarkdown from "react-markdown";
import { useTeacherAttendance } from "../../../../hooks/teacher/useTeacherAttendance";
import { useTeacherStudents } from "../../../../hooks/teacher/useTeacherStudents";
import { useConciergeStream } from "../../../../hooks/useConciergeStream";

interface StudentRecord {
  id: string;
  name: string;
}
interface AttendanceRecord {
  student_id: string;
  status: string;
  date: string;
}

export default function AttendanceInsights() {
  const { data: students } = useTeacherStudents();
  const { data: attendance } = useTeacherAttendance();
  const [aiInsight, setAiInsight] = useState("");
  const insightRef = useRef("");
  const { isStreaming, stream, abort } = useConciergeStream();

  const studentList = (students as StudentRecord[] | undefined) ?? [];
  const attList = (attendance as AttendanceRecord[] | undefined) ?? [];

  const stats = studentList
    .map((s) => {
      const records = attList.filter((a) => a.student_id === s.id);
      const absents = records.filter((a) => a.status === "absent").length;
      const rate = records.length
        ? Math.round(((records.length - absents) / records.length) * 100)
        : 100;
      return { ...s, absents, rate, total: records.length };
    })
    .filter((s) => s.total > 0)
    .sort((a, b) => a.rate - b.rate);

  const chronic = stats.filter((s) => s.rate < 80);

  async function getAiInsight() {
    insightRef.current = "";
    setAiInsight("");
    const summary = chronic
      .slice(0, 5)
      .map((s) => `${s.name}: ${s.rate}% attendance (${s.absents} absences)`)
      .join(", ");
    const message = `I'm a teacher concerned about attendance. Here are my students with low attendance: ${summary || "No chronic absences yet."}. Give me 3 actionable strategies to improve attendance, formatted as a numbered markdown list.`;
    await stream(
      { message },
      {
        onDelta: (text) => {
          insightRef.current += text;
          setAiInsight(insightRef.current);
        },
        onError: () => {
          toast.error("Could not get AI insights.");
        },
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
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <CalendarCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Attendance Insights
            </h1>
            <p className="text-xs text-gray-400">
              AI-powered attendance analysis
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {
              label: "Total Tracked",
              value: stats.length,
              color: "text-gray-800",
            },
            {
              label: "Chronic Absent (<80%)",
              value: chronic.length,
              color: "text-red-600",
            },
            {
              label: "Avg Attendance",
              value: `${stats.length ? Math.round(stats.reduce((s, x) => s + x.rate, 0) / stats.length) : 0}%`,
              color: "text-indigo-600",
            },
            {
              label: "Perfect Attendance",
              value: stats.filter((s) => s.rate === 100).length,
              color: "text-green-600",
            },
          ].map((card) => (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 text-center"
            >
              <div className={`text-2xl font-bold ${card.color}`}>
                {card.value}
              </div>
              <div className="text-xs text-gray-500 mt-1">{card.label}</div>
            </div>
          ))}
        </div>

        {chronic.length > 0 && (
          <div className="bg-white rounded-2xl border border-red-100 shadow-sm border-t-4 border-t-red-400 p-5">
            <div className="flex items-center gap-2 mb-3">
              <TrendingDown className="w-4 h-4 text-red-500" />
              <h2 className="text-sm font-semibold text-gray-800">
                Chronic Absentees
              </h2>
            </div>
            <div className="space-y-2">
              {chronic.map((s) => (
                <div key={s.id} className="flex items-center justify-between">
                  <span className="text-sm text-gray-700">{s.name}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-24 bg-gray-100 rounded-full h-1.5">
                      <div
                        className="h-1.5 rounded-full bg-red-400"
                        style={{ width: `${s.rate}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-red-600 w-10 text-right">
                      {s.rate}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-800">
              AI Strategy Recommendations
            </h2>
            <div className="flex items-center gap-2">
              {isStreaming && (
                <button
                  onClick={() => abort()}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-red-50 text-red-600 rounded-xl text-xs font-semibold hover:bg-red-100 transition-colors cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                  Stop
                </button>
              )}
              <button
                onClick={getAiInsight}
                disabled={isStreaming}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-xl text-xs font-semibold hover:bg-indigo-100 disabled:opacity-60 cursor-pointer transition-colors"
              >
                <Wand2 className="w-3.5 h-3.5" />
                {isStreaming ? "Thinking…" : "Get Suggestions"}
              </button>
            </div>
          </div>
          {aiInsight ? (
            <div className="prose prose-sm max-w-none text-gray-700">
              <ReactMarkdown>{aiInsight}</ReactMarkdown>
              {isStreaming && (
                <span className="inline-flex gap-0.5 ms-1">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce"
                      style={{ animationDelay: `${i * 0.15}s` }}
                    />
                  ))}
                </span>
              )}
            </div>
          ) : (
            <p className="text-sm text-gray-400">
              Click "Get Suggestions" to receive AI-powered strategies for
              improving attendance.
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
