import { BookMarked, Plus, Save } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTeacherClasses } from "../../../../hooks/teacher/useTeacherClasses";
import { useCreateTeacherLesson } from "../../../../hooks/teacher/useTeacherLessons";
import type { ClassRecord } from "../../../../types";

interface LessonPlanForm {
  title: string;
  subject: string;
  classId: string;
  date: string;
  duration: string;
  objectives: string;
  activities: string;
  materials: string;
  assessment: string;
}

const empty: LessonPlanForm = {
  title: "",
  subject: "",
  classId: "",
  date: new Date().toISOString().split("T")[0],
  duration: "60",
  objectives: "",
  activities: "",
  materials: "",
  assessment: "",
};

export default function CreatePlan() {
  const { data: classes } = useTeacherClasses();
  const createLesson = useCreateTeacherLesson();
  const [form, setForm] = useState<LessonPlanForm>(empty);

  const set = (key: keyof LessonPlanForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = () => {
    if (!form.title || !form.classId) {
      toast.error("Title and class are required");
      return;
    }
    createLesson.mutate(
      {
        title: form.title,
        subject: form.subject || undefined,
        class_id: form.classId,
        lesson_date: form.date || undefined,
        objectives: form.objectives || undefined,
        resources: form.materials || undefined,
        content:
          [
            form.activities && `## Activities\n${form.activities}`,
            form.assessment && `## Assessment\n${form.assessment}`,
          ]
            .filter(Boolean)
            .join("\n\n") || undefined,
        status: "draft",
      },
      {
        onSuccess: () => {
          toast.success("Lesson plan saved");
          setForm(empty);
        },
        onError: () => toast.error("Failed to save lesson plan"),
      },
    );
  };

  const sections: {
    key: keyof LessonPlanForm;
    label: string;
    multi?: boolean;
  }[] = [
    { key: "objectives", label: "Learning Objectives", multi: true },
    { key: "activities", label: "Classroom Activities", multi: true },
    { key: "materials", label: "Materials & Resources", multi: true },
    { key: "assessment", label: "Assessment Strategy", multi: true },
  ];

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
            <div className="w-10 h-10 rounded-xl bg-purple-500 flex items-center justify-center shadow-sm">
              <Plus className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Create Lesson Plan
              </h1>
              <p className="text-xs text-gray-400">Design a new lesson</p>
            </div>
          </div>
          <button
            onClick={handleSave}
            disabled={createLesson.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {createLesson.isPending ? "Saving…" : "Save Plan"}
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                Lesson Title *
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="e.g. Introduction to Fractions"
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                Subject
              </label>
              <input
                type="text"
                value={form.subject}
                onChange={(e) => set("subject", e.target.value)}
                placeholder="e.g. Mathematics"
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                Class *
              </label>
              <select
                value={form.classId}
                onChange={(e) => set("classId", e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Select class…</option>
                {(classes as ClassRecord[] | undefined)?.map((c) => (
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
                value={form.date}
                onChange={(e) => set("date", e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {sections.map((s) => (
            <div key={s.key}>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider flex items-center gap-1">
                <BookMarked className="w-3 h-3" />
                {s.label}
              </label>
              <textarea
                value={form[s.key]}
                onChange={(e) => set(s.key, e.target.value)}
                rows={3}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                placeholder={`Describe ${s.label.toLowerCase()}…`}
              />
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
