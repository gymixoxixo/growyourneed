import { CheckCircle2, Save, UserCheck, XCircle } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useBulkRecordAttendance } from "../../../../hooks/teacher/useTeacherAttendance";
import { useTeacherClasses } from "../../../../hooks/teacher/useTeacherClasses";
import { useTeacherStudents } from "../../../../hooks/teacher/useTeacherStudents";
import type { ClassRecord, Student } from "../../../../types";

type AttStatus = "present" | "absent" | "late";

export default function TakeAttendance() {
  const { data: classes } = useTeacherClasses();
  const { data: students } = useTeacherStudents();
  const bulkRecord = useBulkRecordAttendance();
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [attendance, setAttendance] = useState<Record<string, AttStatus>>({});
  const [saving, setSaving] = useState(false);

  const classList = (classes as ClassRecord[] | undefined) ?? [];
  const studentList =
    (students as Student[] | undefined)?.filter((s) => s.status === "active") ??
    [];

  const toggle = (studentId: string, status: AttStatus) =>
    setAttendance((prev) => ({ ...prev, [studentId]: status }));

  const handleSave = async () => {
    if (!selectedClass) {
      toast.error("Select a class first");
      return;
    }
    setSaving(true);
    try {
      const entries = Object.entries(attendance).map(([studentId, status]) => ({
        student_id: studentId,
        status,
        notes: `class:${selectedClass}`,
      }));
      await bulkRecord.mutateAsync({ date, entries });
      toast.success("Attendance saved");
    } catch {
      toast.error("Failed to save attendance");
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-500 flex items-center justify-center shadow-sm">
              <UserCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Take Attendance
              </h1>
              <p className="text-xs text-gray-400">Mark today's attendance</p>
            </div>
          </div>
          <button
            onClick={handleSave}
            disabled={saving || !selectedClass}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving…" : "Save"}
          </button>
        </div>

        {/* Controls */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Class
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Select class…</option>
              {classList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.course_name ?? "Class"}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Student list */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-50 flex items-center justify-between">
            <span className="text-sm font-bold text-gray-900">
              Students ({studentList.length})
            </span>
            <div className="flex gap-2 text-xs text-gray-500">
              <span className="text-green-600 font-medium">
                Present:{" "}
                {
                  Object.values(attendance).filter((v) => v === "present")
                    .length
                }
              </span>
              <span className="text-red-500 font-medium">
                Absent:{" "}
                {Object.values(attendance).filter((v) => v === "absent").length}
              </span>
            </div>
          </div>
          {studentList.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-10">
              No students found
            </p>
          ) : (
            <div className="divide-y divide-gray-50">
              {studentList.map((student) => {
                const status = attendance[student.id];
                return (
                  <div
                    key={student.id}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold shrink-0">
                      {student.name.charAt(0).toUpperCase()}
                    </div>
                    <p className="flex-1 text-sm font-medium text-gray-900">
                      {student.name}
                    </p>
                    <div className="flex gap-1">
                      {(["present", "late", "absent"] as AttStatus[]).map(
                        (s) => (
                          <button
                            key={s}
                            onClick={() => toggle(student.id, s)}
                            className={`px-2 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer capitalize ${
                              status === s
                                ? s === "present"
                                  ? "bg-green-500 text-white"
                                  : s === "late"
                                    ? "bg-amber-500 text-white"
                                    : "bg-red-500 text-white"
                                : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                            }`}
                          >
                            {s === "present" ? (
                              <CheckCircle2 className="w-3.5 h-3.5 inline me-0.5" />
                            ) : s === "absent" ? (
                              <XCircle className="w-3.5 h-3.5 inline me-0.5" />
                            ) : null}
                            {s}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
