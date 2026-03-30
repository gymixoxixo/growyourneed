import { BookOpen, Edit3, Loader2, Plus, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  useSaveUserPreferences,
  useUserPreferences,
} from "../../../../hooks/useUserPreferences";

type Tab = "all" | "create" | "variables";

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
}

interface EmailTemplatesData {
  templates: EmailTemplate[];
}

const defaultTemplates: EmailTemplate[] = [
  {
    id: "default_1",
    name: "Welcome Parent",
    subject: "Welcome to {{school_name}}",
    body: "Dear {{parent_name}},\n\nWelcome to {{school_name}}! Your child {{student_name}} has been enrolled in {{class_name}}.",
  },
  {
    id: "default_2",
    name: "Assignment Reminder",
    subject: "Reminder: {{assignment_title}} Due Soon",
    body: "Hi {{parent_name}},\n\nThis is a reminder that {{assignment_title}} is due on {{due_date}}.",
  },
];

const systemVariables = [
  { variable: "{{student_name}}", description: "The student's full name" },
  { variable: "{{parent_name}}", description: "The parent/guardian's name" },
  { variable: "{{class_name}}", description: "Name of the class" },
  { variable: "{{school_name}}", description: "School name" },
  { variable: "{{assignment_title}}", description: "Assignment title" },
  { variable: "{{due_date}}", description: "Assignment due date" },
  { variable: "{{teacher_name}}", description: "Your name" },
];

export default function EmailTemplates() {
  const { data: savedData, isLoading: loadingPrefs } =
    useUserPreferences<EmailTemplatesData>("teacher_email_templates");
  const saveMutation = useSaveUserPreferences("teacher_email_templates");

  const [tab, setTab] = useState<Tab>("all");
  const [templates, setTemplates] = useState<EmailTemplate[]>(defaultTemplates);
  const [form, setForm] = useState({ name: "", subject: "", body: "" });
  const [editId, setEditId] = useState<string | null>(null);

  useEffect(() => {
    if (savedData?.templates) {
      setTemplates(savedData.templates);
    }
  }, [savedData]);

  const persistTemplates = (updated: EmailTemplate[]) => {
    setTemplates(updated);
    saveMutation.mutate(
      { templates: updated },
      {
        onError: () => toast.error("Failed to save templates"),
      },
    );
  };

  const save = () => {
    if (!form.name) {
      toast.error("Template name required");
      return;
    }
    if (editId) {
      const updated = templates.map((t) =>
        t.id === editId
          ? { ...t, name: form.name, subject: form.subject, body: form.body }
          : t,
      );
      persistTemplates(updated);
      setEditId(null);
      toast.success("Template updated");
    } else {
      const updated = [...templates, { ...form, id: Date.now().toString() }];
      persistTemplates(updated);
      toast.success("Template saved");
    }
    setForm({ name: "", subject: "", body: "" });
    setTab("all");
  };

  const deleteTemplate = (id: string) => {
    const updated = templates.filter((t) => t.id !== id);
    persistTemplates(updated);
    toast.success("Template deleted");
  };

  const startEdit = (t: EmailTemplate) => {
    setEditId(t.id);
    setForm({ name: t.name, subject: t.subject, body: t.body });
    setTab("create");
  };

  if (loadingPrefs) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
      </div>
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
          <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center shadow-sm">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Email Templates
            </h1>
            <p className="text-xs text-gray-400">Reusable message templates</p>
          </div>
        </div>
        <div className="flex gap-2">
          {(["all", "create", "variables"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${tab === t ? "bg-indigo-600 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
            >
              {t === "all"
                ? "All Templates"
                : t === "create"
                  ? editId
                    ? "Edit Template"
                    : "Create Template"
                  : "Variables"}
            </button>
          ))}
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          {tab === "all" && (
            <div className="space-y-3">
              {templates.length === 0 ? (
                <div className="flex flex-col items-center py-12 gap-2">
                  <BookOpen className="w-10 h-10 text-gray-200" />
                  <p className="text-sm text-gray-400">No templates yet</p>
                </div>
              ) : (
                templates.map((t) => (
                  <div
                    key={t.id}
                    className="p-4 border border-gray-100 rounded-xl hover:bg-gray-50 group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800">
                          {t.name}
                        </p>
                        <p className="text-xs text-indigo-600 mt-0.5">
                          {t.subject}
                        </p>
                        <p className="text-xs text-gray-400 mt-1 truncate whitespace-pre-line">
                          {t.body.slice(0, 80)}…
                        </p>
                      </div>
                      <div className="flex gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => startEdit(t)}
                          className="p-1.5 hover:bg-white rounded-lg text-gray-400 hover:text-amber-600 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => deleteTemplate(t.id)}
                          className="p-1.5 hover:bg-red-50 rounded-lg text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
              <button
                onClick={() => setTab("create")}
                className="w-full flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-gray-200 text-gray-400 rounded-xl text-sm hover:border-indigo-300 hover:text-indigo-500 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                New Template
              </button>
            </div>
          )}
          {tab === "create" && (
            <div className="space-y-4">
              {[
                { label: "Template Name", key: "name" as const },
                { label: "Subject", key: "subject" as const },
              ].map(({ label, key }) => (
                <div key={key}>
                  <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                    {label}
                  </label>
                  <input
                    type="text"
                    value={form[key]}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, [key]: e.target.value }))
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              ))}
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Body (use {`{{variables}}`})
                </label>
                <textarea
                  value={form.body}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, body: e.target.value }))
                  }
                  rows={6}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
              <button
                onClick={save}
                className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {editId ? "Update Template" : "Save Template"}
              </button>
            </div>
          )}
          {tab === "variables" && (
            <div className="space-y-2">
              <p className="text-xs text-gray-500 mb-3">
                Use these variables in your templates; they are automatically
                replaced.
              </p>
              {systemVariables.map(({ variable, description }) => (
                <div
                  key={variable}
                  className="flex items-center justify-between p-3 border border-gray-100 rounded-xl"
                >
                  <code className="text-xs font-mono text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                    {variable}
                  </code>
                  <span className="text-xs text-gray-500">{description}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
