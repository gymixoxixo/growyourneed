import { BookMarked, Save } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import type { Exam } from "../../../../hooks/teacher/useTeacherExams";
import {
  useSubmitExamResult,
  useTeacherExams,
} from "../../../../hooks/teacher/useTeacherExams";
import { useTeacherStudents } from "../../../../hooks/teacher/useTeacherStudents";

interface StudentRecord {
  id: string;
  name: string;
}

export default function MarksEntry() {
  const { data: exams } = useTeacherExams();
  const { data: students } = useTeacherStudents();
  const createResult = useSubmitExamResult();

  const [examId, setExamId] = useState("");
  const [marks, setMarks] = useState<Record<string, string>>({});

  const examList = (exams as Exam[] | undefined) ?? [];
  const studentList = (students as StudentRecord[] | undefined) ?? [];
  const selectedExam = examList.find((e) => e.id === examId);

  const handleSave = async () => {
    const entries = Object.entries(marks).filter(([, v]) => v !== "");
    if (!examId) {
      toast.error("Select an exam first");
      return;
    }
    if (!entries.length) {
      toast.error("No marks entered");
      return;
    }
    try {
      await Promise.all(
        entries.map(([studentId, score]) => {
          const marksObtained = Number(score);
          const grade =
            marksObtained >= 90
              ? "A"
              : marksObtained >= 80
                ? "B"
                : marksObtained >= 70
                  ? "C"
                  : marksObtained >= 60
                    ? "D"
                    : "F";
          const status =
            selectedExam && marksObtained >= selectedExam.passing_marks
              ? "pass"
              : "fail";
          return createResult.mutateAsync({
            examId,
            student_id: studentId,
            marks_obtained: marksObtained,
            grade,
            status,
          });
        }),
      );
      toast.success("Marks saved");
      setMarks({});
    } catch {
      toast.error("Failed to save marks");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500 flex items-center justify-center shadow-sm">
              <BookMarked className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Marks Entry</h1>
              <p className="text-xs text-gray-400">Enter student exam scores</p>
            </div>
          </div>
          <button
            onClick={handleSave}
            disabled={createResult.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Save Marks
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Select Exam
            </label>
            <select
              value={examId}
              onChange={(e) => {
                setExamId(e.target.value);
                setMarks({});
              }}
              className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 min-w-56"
            >
              <option value="">— Choose exam —</option>
              {examList.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title} ({e.date})
                </option>
              ))}
            </select>
          </div>
          {selectedExam && (
            <div className="text-xs text-gray-500">
              Max:{" "}
              <span className="font-semibold text-gray-700">
                {selectedExam.max_marks}
              </span>{" "}
              | Pass:{" "}
              <span className="font-semibold text-gray-700">
                {selectedExam.passing_marks}
              </span>
            </div>
          )}
        </div>

        {examId && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Student
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Marks Obtained
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Grade (auto)
                  </th>
                </tr>
              </thead>
              <tbody>
                {studentList.slice(0, 20).map((student) => {
                  const score = Number(marks[student.id] ?? "");
                  const grade = !marks[student.id]
                    ? "—"
                    : score >= 90
                      ? "A"
                      : score >= 80
                        ? "B"
                        : score >= 70
                          ? "C"
                          : score >= 60
                            ? "D"
                            : "F";
                  return (
                    <tr
                      key={student.id}
                      className="border-b border-gray-50 hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-4 py-3 font-medium text-gray-900">
                        {student.name}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          max={selectedExam?.max_marks ?? 100}
                          value={marks[student.id] ?? ""}
                          onChange={(e) =>
                            setMarks((prev) => ({
                              ...prev,
                              [student.id]: e.target.value,
                            }))
                          }
                          className="w-24 border border-gray-200 rounded-lg px-2 py-1 text-sm text-center focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-lg text-xs font-bold ${grade === "A" || grade === "B" ? "bg-green-100 text-green-700" : grade === "C" ? "bg-yellow-100 text-yellow-700" : grade === "D" ? "bg-orange-100 text-orange-700" : grade === "F" ? "bg-red-100 text-red-700" : "text-gray-400"}`}
                        >
                          {grade}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}
