import { BookMarked, Save } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useCreateBehaviorNote } from "../../../../hooks/teacher/useTeacherBehavior";
import { useTeacherStudents } from "../../../../hooks/teacher/useTeacherStudents";

interface StudentRecord {
  id: string;
  name: string;
}
interface NoteForm {
  student_id: string;
  category: string;
  description: string;
  severity: string;
  action_taken: string;
}

type NoteFormKey = keyof NoteForm;
type SetField = (key: NoteFormKey, value: string) => void;

interface BehaviorNoteFieldsProps {
  form: NoteForm;
  set: SetField;
  students: StudentRecord[];
}

const empty: NoteForm = {
  student_id: "",
  category: "behavioral",
  description: "",
  severity: "low",
  action_taken: "",
};

const fieldIds = {
  actionTaken: "teacher-behavior-action-taken",
  category: "teacher-behavior-category",
  description: "teacher-behavior-description",
  severity: "teacher-behavior-severity",
  student: "teacher-behavior-student",
} as const;

function severityToIncidentType(severity: string) {
  if (severity === "high") return "major";
  if (severity === "medium") return "moderate";
  return "minor";
}

function StudentField({ form, set, students }: BehaviorNoteFieldsProps) {
  return (
    <div>
      <label
        htmlFor={fieldIds.student}
        className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider"
      >
        Student *
      </label>
      <select
        id={fieldIds.student}
        value={form.student_id}
        onChange={(e) => set("student_id", e.target.value)}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
      >
        <option value="">Select student...</option>
        {students.map((student) => (
          <option key={student.id} value={student.id}>
            {student.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function CategoryField({ form, set }: BehaviorNoteFieldsProps) {
  return (
    <div>
      <label
        htmlFor={fieldIds.category}
        className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider"
      >
        Category
      </label>
      <select
        id={fieldIds.category}
        value={form.category}
        onChange={(e) => set("category", e.target.value)}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
      >
        <option value="behavioral">Behavior</option>
        <option value="attendance">Attendance</option>
        <option value="academic">Academic</option>
        <option value="positive">Positive</option>
      </select>
    </div>
  );
}

function SeverityField({ form, set }: BehaviorNoteFieldsProps) {
  return (
    <div>
      <label
        htmlFor={fieldIds.severity}
        className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider"
      >
        Severity
      </label>
      <select
        id={fieldIds.severity}
        value={form.severity}
        onChange={(e) => set("severity", e.target.value)}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
      >
        <option value="low">Low</option>
        <option value="medium">Medium</option>
        <option value="high">High</option>
      </select>
    </div>
  );
}

function DetailsFields({ form, set }: BehaviorNoteFieldsProps) {
  return (
    <>
      <div>
        <label
          htmlFor={fieldIds.description}
          className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider"
        >
          Description *
        </label>
        <textarea
          id={fieldIds.description}
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          rows={4}
          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
        />
      </div>
      <div>
        <label
          htmlFor={fieldIds.actionTaken}
          className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider"
        >
          Action Taken
        </label>
        <input
          id={fieldIds.actionTaken}
          type="text"
          value={form.action_taken}
          onChange={(e) => set("action_taken", e.target.value)}
          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>
    </>
  );
}

export default function AddNote() {
  const { data: students } = useTeacherStudents();
  const createDiscipline = useCreateBehaviorNote();
  const [form, setForm] = useState<NoteForm>(empty);
  const studentOptions = (students as StudentRecord[] | undefined) ?? [];

  const set: SetField = (key, value) => setForm((p) => ({ ...p, [key]: value }));

  const handleSubmit = async () => {
    if (!(form.student_id && form.description)) {
      toast.error("Student and description required");
      return;
    }
    try {
      await createDiscipline.mutateAsync({
        student_id: form.student_id,
        category: form.category,
        incident_type: severityToIncidentType(form.severity),
        description: form.description,
        action_taken: form.action_taken,
        title: form.category,
      });
      toast.success("Note added");
      setForm(empty);
    } catch {
      toast.error("Failed to add note");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center shadow-sm">
              <BookMarked className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Add Behavior Note</h1>
              <p className="text-xs text-gray-400">Record a new observation</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={createDiscipline.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-xl text-sm font-semibold hover:bg-amber-600 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {createDiscipline.isPending ? "Saving…" : "Save Note"}
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <StudentField form={form} set={set} students={studentOptions} />
          <div className="grid grid-cols-2 gap-4">
            <CategoryField form={form} set={set} students={studentOptions} />
            <SeverityField form={form} set={set} students={studentOptions} />
          </div>
          <DetailsFields form={form} set={set} students={studentOptions} />
        </div>
      </div>
    </motion.div>
  );
}
