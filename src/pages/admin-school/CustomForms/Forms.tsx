import { zodResolver } from "@hookform/resolvers/zod";
import {
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Edit2,
  Eye,
  Loader2,
  Plus,
  Search,
  ToggleLeft,
  ToggleRight,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import * as z from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  useCreateCustomForm,
  useCustomForms,
  useDeleteCustomForm,
  useUpdateCustomForm,
  type CustomForm,
} from "../../../hooks/admin-school/useCustomForms";

interface FormField {
  id: string;
  label: string;
  type: string;
  required: boolean;
  options?: string[];
  placeholder?: string;
}

const FIELD_TYPES = [
  { value: "text", label: "Short Text" },
  { value: "textarea", label: "Long Text" },
  { value: "number", label: "Number" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "date", label: "Date" },
  { value: "select", label: "Dropdown" },
  { value: "radio", label: "Multiple Choice" },
  { value: "checkbox", label: "Checkbox" },
  { value: "file", label: "File Upload" },
];

const customFormSchema = z.object({
  title: z.string().min(2, "Title is required"),
  description: z.string().optional(),
  form_type: z.string().default("survey"),
  target_audience: z.string().default("all"),
  is_active: z.boolean().default(true),
  starts_at: z.string().optional(),
  ends_at: z.string().optional(),
});

type CustomFormFormData = z.infer<typeof customFormSchema>;

const typeBadge = (t: string) => {
  const map: Record<string, string> = {
    survey: "bg-blue-50 text-blue-700 border-blue-200",
    feedback: "bg-purple-50 text-purple-700 border-purple-200",
    rsvp: "bg-amber-50 text-amber-700 border-amber-200",
    registration: "bg-emerald-50 text-emerald-700 border-emerald-100",
    other: "bg-gray-50 text-gray-600 border-gray-200",
  };
  return map[t] || map.other;
};

export default function Forms() {
  const { data: forms, isLoading, isError } = useCustomForms();
  const createForm = useCreateCustomForm();
  const updateForm = useUpdateCustomForm();
  const deleteForm = useDeleteCustomForm();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<CustomForm | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("");

  const makeField = (): FormField => ({
    id: crypto.randomUUID(),
    label: "",
    type: "text",
    required: false,
  });
  const [formFields, setFormFields] = useState<FormField[]>([makeField()]);
  const [fieldErrors, setFieldErrors] = useState<string | null>(null);

  const addField = () => setFormFields((prev) => [...prev, makeField()]);

  const removeField = (id: string) =>
    setFormFields((prev) => prev.filter((f) => f.id !== id));

  const updateField = (id: string, patch: Partial<FormField>) =>
    setFormFields((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    );

  const moveField = (index: number, dir: -1 | 1) =>
    setFormFields((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const hasOptionsType = (t: string) =>
    t === "select" || t === "radio" || t === "checkbox";

  const filtered = (forms ?? []).filter((f) => {
    if (search) {
      const q = search.toLowerCase();
      if (
        !f.title.toLowerCase().includes(q) &&
        !f.description.toLowerCase().includes(q)
      )
        return false;
    }
    if (filterType && f.form_type !== filterType) return false;
    return true;
  });

  const openCreate = () => {
    setEditing(null);
    setShowModal(true);
  };
  const openEdit = (f: CustomForm) => {
    setEditing(f);
    setShowModal(true);
  };

  const {
    register,
    handleSubmit: rhfHandleSubmit,
    reset,
    formState: { errors },
  } = useForm<CustomFormFormData>({
    resolver: zodResolver(customFormSchema),
    defaultValues: {
      title: "",
      description: "",
      form_type: "survey",
      target_audience: "all",
      is_active: true,
      starts_at: "",
      ends_at: "",
    },
  });

  useEffect(() => {
    if (showModal) {
      setFieldErrors(null);
      if (editing) {
        reset({
          title: editing.title,
          description: editing.description || "",
          form_type: editing.form_type || "survey",
          target_audience: editing.target_audience || "all",
          is_active: !!editing.is_active,
          starts_at: editing.starts_at ?? "",
          ends_at: editing.ends_at ?? "",
        });
        try {
          const parsed = JSON.parse(editing.fields || "[]") as FormField[];
          setFormFields(
            parsed.length > 0
              ? parsed.map((f) => ({ ...f, id: f.id || crypto.randomUUID() }))
              : [makeField()],
          );
        } catch {
          setFormFields([makeField()]);
        }
      } else {
        reset({
          title: "",
          description: "",
          form_type: "survey",
          target_audience: "all",
          is_active: true,
          starts_at: "",
          ends_at: "",
        });
        setFormFields([makeField()]);
      }
    }
  }, [showModal, editing, reset]);

  const onFormSubmit = async (formData: CustomFormFormData) => {
    // Validate fields
    const emptyLabels = formFields.some((f) => !f.label.trim());
    if (formFields.length === 0) {
      setFieldErrors("Add at least one field");
      return;
    }
    if (emptyLabels) {
      setFieldErrors("All fields must have a label");
      return;
    }
    setFieldErrors(null);

    const serializedFields = JSON.stringify(
      formFields.map(({ id: _id, ...rest }) => rest),
    );
    const payload = {
      ...formData,
      fields: serializedFields,
      description: formData.description || "",
      is_active: formData.is_active ? 1 : 0,
      starts_at: formData.starts_at || undefined,
      ends_at: formData.ends_at || undefined,
    };
    try {
      if (editing) {
        await updateForm.mutateAsync({ id: editing.id, ...payload });
        toast.success("Form updated");
      } else {
        await createForm.mutateAsync(payload);
        toast.success("Form created");
      }
      setShowModal(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save form");
    }
  };

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const handleDelete = (id: string) => setDeleteTarget(id);
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteForm.mutateAsync(deleteTarget);
      toast.success("Deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete form");
    } finally {
      setDeleteTarget(null);
    }
  };

  const toggleActive = async (f: CustomForm) => {
    try {
      await updateForm.mutateAsync({
        id: f.id,
        is_active: f.is_active ? 0 : 1,
      });
      toast.success(f.is_active ? "Form deactivated" : "Form activated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to toggle form");
    }
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  const totalResponses = (forms ?? []).reduce(
    (s, f) => s + f.response_count,
    0,
  );
  const activeCount = (forms ?? []).filter((f) => f.is_active).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 shrink-0">
        {[
          {
            label: "Total Forms",
            value: forms?.length ?? 0,
            icon: ClipboardList,
            from: "from-indigo-500",
            to: "to-indigo-700",
            shadow: "shadow-indigo-500/20",
          },
          {
            label: "Active",
            value: activeCount,
            icon: ToggleRight,
            from: "from-emerald-500",
            to: "to-emerald-700",
            shadow: "shadow-emerald-500/20",
          },
          {
            label: "Total Responses",
            value: totalResponses,
            icon: Eye,
            from: "from-purple-500",
            to: "to-purple-700",
            shadow: "shadow-purple-500/20",
          },
        ].map((s, i) => (
          <div
            key={i}
            className={`bg-linear-to-br ${s.from} ${s.to} rounded-2xl p-5 text-white shadow-lg ${s.shadow} relative overflow-hidden`}
          >
            <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
            <p className="text-sm font-medium text-white/80">{s.label}</p>
            <p className="text-2xl font-bold mt-1">{s.value}</p>
            <s.icon className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
          </div>
        ))}
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        <div className="flex items-center justify-between mb-6 shrink-0">
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-indigo-500" /> Custom Forms &
            Surveys
          </h2>
          <button
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Form
          </button>
        </div>

        <div className="flex gap-3 mb-6 shrink-0">
          <div className="relative flex-1">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search forms..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
          >
            <option value="">All Types</option>
            <option value="survey">Survey</option>
            <option value="feedback">Feedback</option>
            <option value="rsvp">RSVP</option>
            <option value="registration">Registration</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
          <table className="w-full text-start">
            <thead className="bg-gray-50/50 sticky top-0">
              <tr>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  Title
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  Type
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  Audience
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  Responses
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  Active
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((f) => (
                <tr key={f.id} className="hover:bg-gray-50/50">
                  <td className="py-3 px-6">
                    <p className="text-sm font-medium text-gray-900">
                      {f.title}
                    </p>
                    {f.description && (
                      <p className="text-xs text-gray-400 mt-0.5 truncate max-w-xs">
                        {f.description}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-6">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium border ${typeBadge(f.form_type)}`}
                    >
                      {f.form_type}
                    </span>
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600 capitalize">
                    {f.target_audience}
                  </td>
                  <td className="py-3 px-6 text-sm font-semibold text-gray-900">
                    {f.response_count}
                  </td>
                  <td className="py-3 px-6">
                    <button
                      onClick={() => toggleActive(f)}
                      className="cursor-pointer"
                    >
                      {f.is_active ? (
                        <ToggleRight className="w-6 h-6 text-emerald-500" />
                      ) : (
                        <ToggleLeft className="w-6 h-6 text-gray-400" />
                      )}
                    </button>
                  </td>
                  <td className="py-3 px-6 text-end">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => openEdit(f)}
                        className="p-1.5 hover:bg-indigo-50 rounded-lg cursor-pointer"
                        title="Preview"
                      >
                        <Eye className="w-4 h-4 text-indigo-500" />
                      </button>
                      <button
                        onClick={() => openEdit(f)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        onClick={() => handleDelete(f.id)}
                        className="p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    No forms found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {showModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <form
              onSubmit={rhfHandleSubmit(onFormSubmit)}
              className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-auto"
            >
              <div className="flex items-center justify-between p-5 border-b">
                <h3 className="font-bold text-lg">
                  {editing ? "Edit" : "New"} Form
                </h3>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Title *
                  </label>
                  <input
                    {...register("title")}
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.title ? "border-red-500" : "border-gray-200"}`}
                  />
                  {errors.title && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.title.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Description
                  </label>
                  <textarea
                    {...register("description")}
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Type
                    </label>
                    <select
                      {...register("form_type")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                    >
                      <option value="survey">Survey</option>
                      <option value="feedback">Feedback</option>
                      <option value="rsvp">RSVP</option>
                      <option value="registration">Registration</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Target Audience
                    </label>
                    <select
                      {...register("target_audience")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                    >
                      <option value="all">All</option>
                      <option value="students">Students</option>
                      <option value="parents">Parents</option>
                      <option value="staff">Staff</option>
                      <option value="teachers">Teachers</option>
                    </select>
                  </div>
                </div>
                {/* Visual Field Builder */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-medium text-gray-600">
                      Form Fields *
                    </label>
                    <button
                      type="button"
                      onClick={addField}
                      className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Field
                    </button>
                  </div>
                  {fieldErrors && (
                    <p className="text-xs text-red-500 mb-2">{fieldErrors}</p>
                  )}
                  <div className="space-y-3 max-h-60 overflow-y-auto pe-1">
                    {formFields.map((field, idx) => (
                      <div
                        key={field.id}
                        className="border border-gray-200 rounded-xl p-3 bg-gray-50/50"
                      >
                        <div className="flex items-start gap-2">
                          {/* Reorder arrows */}
                          <div className="flex flex-col gap-0.5 pt-1">
                            <button
                              type="button"
                              onClick={() => moveField(idx, -1)}
                              disabled={idx === 0}
                              className="p-0.5 hover:bg-gray-200 rounded disabled:opacity-30 cursor-pointer disabled:cursor-default"
                            >
                              <ChevronUp className="w-3 h-3 text-gray-500" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveField(idx, 1)}
                              disabled={idx === formFields.length - 1}
                              className="p-0.5 hover:bg-gray-200 rounded disabled:opacity-30 cursor-pointer disabled:cursor-default"
                            >
                              <ChevronDown className="w-3 h-3 text-gray-500" />
                            </button>
                          </div>
                          {/* Main field config */}
                          <div className="flex-1 space-y-2">
                            <div className="flex gap-2">
                              <input
                                type="text"
                                placeholder="Field label"
                                value={field.label}
                                onChange={(e) =>
                                  updateField(field.id, {
                                    label: e.target.value,
                                  })
                                }
                                className={`flex-1 px-2.5 py-1.5 border rounded-lg text-sm ${!field.label.trim() && fieldErrors ? "border-red-300" : "border-gray-200"}`}
                              />
                              <select
                                value={field.type}
                                onChange={(e) =>
                                  updateField(field.id, {
                                    type: e.target.value,
                                    options: hasOptionsType(e.target.value)
                                      ? (field.options ?? ["Option 1"])
                                      : undefined,
                                  })
                                }
                                className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-sm cursor-pointer bg-white"
                              >
                                {FIELD_TYPES.map((t) => (
                                  <option key={t.value} value={t.value}>
                                    {t.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            {/* Options editor for select/radio/checkbox */}
                            {hasOptionsType(field.type) && (
                              <div className="ps-1">
                                <p className="text-[10px] text-gray-400 mb-1">
                                  Options (one per line)
                                </p>
                                <textarea
                                  value={(field.options ?? []).join("\n")}
                                  onChange={(e) =>
                                    updateField(field.id, {
                                      options: e.target.value
                                        .split("\n")
                                        .filter((o) => o.trim()),
                                    })
                                  }
                                  rows={2}
                                  className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs resize-none"
                                  placeholder="Option 1&#10;Option 2"
                                />
                              </div>
                            )}
                            {/* Placeholder */}
                            <input
                              type="text"
                              placeholder="Placeholder text (optional)"
                              value={field.placeholder ?? ""}
                              onChange={(e) =>
                                updateField(field.id, {
                                  placeholder: e.target.value || undefined,
                                })
                              }
                              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-500"
                            />
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={field.required}
                                onChange={(e) =>
                                  updateField(field.id, {
                                    required: e.target.checked,
                                  })
                                }
                                className="rounded"
                              />
                              <span className="text-xs text-gray-600">
                                Required
                              </span>
                            </label>
                          </div>
                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => removeField(field.id)}
                            disabled={formFields.length === 1}
                            className="p-1 hover:bg-red-50 rounded-lg cursor-pointer disabled:opacity-30 disabled:cursor-default"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-400" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  {formFields.length === 0 && (
                    <button
                      type="button"
                      onClick={addField}
                      className="w-full py-6 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-400 hover:border-indigo-300 hover:text-indigo-500 cursor-pointer mt-2"
                    >
                      + Add your first field
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Start Date
                    </label>
                    <input
                      {...register("starts_at")}
                      type="date"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      End Date
                    </label>
                    <input
                      {...register("ends_at")}
                      type="date"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      {...register("is_active")}
                      className="rounded"
                    />
                    <span className="text-sm text-gray-700">Active</span>
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-3 p-5 border-t">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createForm.isPending || updateForm.isPending}
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {editing ? "Save" : "Create"}
                </button>
              </div>
            </form>
          </div>
        )}
        <ConfirmModal
          isOpen={!!deleteTarget}
          title="Delete Form"
          message="Are you sure you want to delete this form?"
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </motion.div>
  );
}
