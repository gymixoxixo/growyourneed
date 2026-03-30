import { Edit3, FileCheck, Loader2, Plus, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  useSaveUserPreferences,
  useUserPreferences,
} from "../../../../hooks/useUserPreferences";

type Tab = "all" | "create" | "categories";

interface Template {
  id: string;
  name: string;
  subject: string;
  content: string;
  category: string;
}

interface LegalTemplatesData {
  templates: Template[];
}

const seedTemplates: Template[] = [
  {
    id: "default_1",
    name: "GDPR Consent",
    subject: "Data Processing Consent",
    content:
      "As per GDPR regulations, we are writing to inform you that we collect and process personal data related to your child's enrollment and academic progress. This data is used solely for educational purposes and is stored securely in compliance with applicable data protection laws.",
    category: "privacy",
  },
  {
    id: "default_2",
    name: "Photo Release",
    subject: "Permission for Media Use",
    content:
      "We request your permission to use photos and videos of your child taken during school events, classroom activities, and field trips for our school website, newsletters, and social media channels. Your child's name will not be associated with any published media without additional consent.",
    category: "consent",
  },
];

export default function LegalTemplates() {
  const { data: savedData, isLoading: loadingPrefs } =
    useUserPreferences<LegalTemplatesData>("teacher_legal_templates");
  const saveMutation = useSaveUserPreferences("teacher_legal_templates");

  const [tab, setTab] = useState<Tab>("all");
  const [templates, setTemplates] = useState<Template[]>(seedTemplates);
  const [form, setForm] = useState({
    name: "",
    subject: "",
    content: "",
    category: "general",
  });
  const [editId, setEditId] = useState<string | null>(null);

  useEffect(() => {
    if (savedData?.templates) {
      setTemplates(savedData.templates);
    }
  }, [savedData]);

  const persistTemplates = (updated: Template[]) => {
    setTemplates(updated);
    saveMutation.mutate(
      { templates: updated },
      {
        onError: () => toast.error("Failed to save templates"),
      },
    );
  };

  const addTemplate = () => {
    if (!form.name) {
      toast.error("Template name required");
      return;
    }
    let updated: Template[];
    if (editId) {
      updated = templates.map((t) => (t.id === editId ? { ...t, ...form } : t));
      setEditId(null);
      toast.success("Template updated");
    } else {
      updated = [...templates, { ...form, id: Date.now().toString() }];
      toast.success("Template saved");
    }
    persistTemplates(updated);
    setForm({ name: "", subject: "", content: "", category: "general" });
    setTab("all");
  };

  const deleteTemplate = (id: string) => {
    const updated = templates.filter((t) => t.id !== id);
    persistTemplates(updated);
    toast.success("Template deleted");
  };

  const startEdit = (t: Template) => {
    setEditId(t.id);
    setForm({
      name: t.name,
      subject: t.subject,
      content: t.content,
      category: t.category,
    });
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
            <FileCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Legal Templates
            </h1>
            <p className="text-xs text-gray-400">
              Compliance document templates
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {(["all", "create", "categories"] as Tab[]).map((t) => (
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
                  : "Categories"}
            </button>
          ))}
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          {tab === "all" && (
            <div className="space-y-3">
              {templates.length === 0 ? (
                <div className="flex flex-col items-center py-12 gap-2">
                  <FileCheck className="w-10 h-10 text-gray-200" />
                  <p className="text-sm text-gray-400">No templates yet</p>
                </div>
              ) : (
                templates.map((t) => (
                  <div
                    key={t.id}
                    className="p-4 border border-gray-100 rounded-xl hover:bg-gray-50 group"
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800">
                          {t.name}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {t.subject}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-medium capitalize">
                          {t.category}
                        </span>
                        <button
                          onClick={() => startEdit(t)}
                          className="p-1.5 opacity-0 group-hover:opacity-100 hover:bg-white rounded-lg text-gray-400 hover:text-amber-600 transition-all cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteTemplate(t.id)}
                          className="p-1.5 opacity-0 group-hover:opacity-100 hover:bg-red-50 rounded-lg text-gray-400 hover:text-red-600 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 truncate mt-2">
                      {t.content}
                    </p>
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
                { label: "Template Name", key: "name" as const, type: "text" },
                {
                  label: "Subject Line",
                  key: "subject" as const,
                  type: "text",
                },
              ].map(({ label, key, type }) => (
                <div key={key}>
                  <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                    {label}
                  </label>
                  <input
                    type={type}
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
                  Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, category: e.target.value }))
                  }
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="general">General</option>
                  <option value="privacy">Privacy</option>
                  <option value="consent">Consent</option>
                  <option value="policy">Policy</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Template Content
                </label>
                <textarea
                  value={form.content}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, content: e.target.value }))
                  }
                  rows={6}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
              <button
                onClick={addTemplate}
                className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {editId ? "Update Template" : "Save Template"}
              </button>
            </div>
          )}
          {tab === "categories" && (
            <div className="space-y-2">
              {["Privacy", "Consent", "Policy", "General", "Compliance"].map(
                (cat) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between p-3 border border-gray-100 rounded-xl"
                  >
                    <span className="text-sm font-medium text-gray-700">
                      {cat}
                    </span>
                    <span className="text-xs text-gray-400">
                      {
                        templates.filter(
                          (t) => t.category === cat.toLowerCase(),
                        ).length
                      }{" "}
                      templates
                    </span>
                  </div>
                ),
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
