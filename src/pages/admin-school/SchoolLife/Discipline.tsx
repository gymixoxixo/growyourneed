import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  Edit2,
  Eye,
  Loader2,
  Plus,
  Search,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  useCreateDiscipline,
  useDeleteDiscipline,
  useDisciplineRecords,
  useDisciplineStats,
  useUpdateDiscipline,
  type DisciplineRecord,
} from "../../../hooks/admin-school/useDiscipline";

const disciplineFormSchema = z.object({
  student_id: z.string().min(1, "Student ID is required"),
  title: z.string().min(1, "Title is required"),
  incident_type: z.string().default("behavioral"),
  category: z.string().default("minor"),
  description: z.string().optional(),
  action_taken: z.string().optional(),
  date: z.string().optional(),
  parent_notified: z.boolean().default(false),
  status: z.string().optional(),
});

type DisciplineFormData = z.infer<typeof disciplineFormSchema>;

export default function DisciplinePage() {
  const { t } = useTranslation();
  const { data: records, isLoading, isError } = useDisciplineRecords();
  const { data: stats } = useDisciplineStats();
  const createRecord = useCreateDiscipline();
  const updateRecord = useUpdateDiscipline();
  const deleteRecord = useDeleteDiscipline();
  const [showModal, setShowModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DisciplineRecord | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = (records ?? []).filter((r) => {
    const matchSearch =
      !search ||
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.student_id.toLowerCase().includes(search.toLowerCase());
    const matchCat = filterCategory === "all" || r.category === filterCategory;
    return matchSearch && matchCat;
  });

  const categoryColors: Record<string, string> = {
    minor: "bg-amber-50 text-amber-700 border-amber-100",
    moderate: "bg-orange-50 text-orange-700 border-orange-100",
    major: "bg-red-50 text-red-700 border-red-100",
    critical: "bg-red-100 text-red-800 border-red-200",
  };

  const {
    register,
    handleSubmit: rhfHandleSubmit,
    reset,
    formState: { errors },
  } = useForm<DisciplineFormData>({
    resolver: zodResolver(disciplineFormSchema),
    defaultValues: {
      student_id: "",
      title: "",
      incident_type: "behavioral",
      category: "minor",
      description: "",
      action_taken: "",
      date: new Date().toISOString().split("T")[0],
      parent_notified: false,
      status: "open",
    },
  });

  useEffect(() => {
    if (showModal) {
      reset(
        editingRecord
          ? {
              student_id: editingRecord.student_id,
              title: editingRecord.title,
              incident_type: editingRecord.incident_type || "behavioral",
              category: editingRecord.category || "minor",
              description: editingRecord.description || "",
              action_taken: editingRecord.action_taken || "",
              date:
                editingRecord.date || new Date().toISOString().split("T")[0],
              parent_notified: !!editingRecord.parent_notified,
              status: editingRecord.status || "open",
            }
          : {
              student_id: "",
              title: "",
              incident_type: "behavioral",
              category: "minor",
              description: "",
              action_taken: "",
              date: new Date().toISOString().split("T")[0],
              parent_notified: false,
              status: "open",
            },
      );
    }
  }, [showModal, editingRecord, reset]);

  const onSubmit = async (formData: DisciplineFormData) => {
    const { status, ...payload } = formData;
    const cleanPayload = {
      ...payload,
      description: payload.description || undefined,
      action_taken: payload.action_taken || undefined,
      date: payload.date || undefined,
    };
    try {
      if (editingRecord) {
        await updateRecord.mutateAsync({
          id: editingRecord.id,
          ...cleanPayload,
          status,
        });
        toast.success(t("school_life.record_updated"));
      } else {
        await createRecord.mutateAsync(cleanPayload);
        toast.success(t("school_life.record_created"));
      }
      setShowModal(false);
      setEditingRecord(null);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : t("school_life.discipline_save_error"),
      );
    }
  };

  const handleDelete = (id: string) => setDeleteTarget(id);
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRecord.mutateAsync(deleteTarget);
      toast.success(t("common.deleted"));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : t("school_life.discipline_delete_error"),
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6 gap-2 md:gap-3"
    >
      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-2 md:gap-3 shrink-0">
          <div className="col-span-4 bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-3 lg:p-4 relative overflow-hidden group">
            <div className="absolute -top-6 -end-6 w-20 h-20 bg-indigo-50 rounded-full blur-3xl opacity-60" />
            <div className="flex items-center justify-between relative">
              <div>
                <p className="text-[8px] lg:text-[9px] uppercase tracking-[0.15em] text-gray-400 font-medium">
                  {t("school_life.total_records")}
                </p>
                <p className="text-xl lg:text-2xl font-light tracking-tighter text-gray-900 mt-0.5">
                  {stats.total}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Shield className="w-5 h-5 text-indigo-600" />
              </div>
            </div>
          </div>
          <div className="col-span-3 bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-3 lg:p-4 relative overflow-hidden group">
            <div className="absolute -top-6 -end-6 w-20 h-20 bg-amber-50 rounded-full blur-3xl opacity-60" />
            <div className="flex items-center justify-between relative">
              <div>
                <p className="text-[8px] lg:text-[9px] uppercase tracking-[0.15em] text-gray-400 font-medium">
                  {t("school_life.open_cases")}
                </p>
                <p className="text-xl lg:text-2xl font-light tracking-tighter text-amber-600 mt-0.5">
                  {stats.open}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center group-hover:scale-110 transition-transform">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
            </div>
          </div>
          <div className="col-span-5 bg-linear-to-br from-[#4F46E5] to-[#7C3AED] shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-3 lg:p-4 relative overflow-hidden">
            <div className="absolute -top-6 -end-6 w-20 h-20 bg-white/10 rounded-full blur-3xl" />
            <div className="relative">
              <p className="text-[8px] lg:text-[9px] uppercase tracking-[0.15em] text-white/70 font-medium">
                {t("school_life.this_month")}
              </p>
              <p className="text-lg lg:text-xl font-light tracking-tighter text-white">
                {stats.this_month}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900">
          {t("school_life.discipline_records")}
        </h2>
        <button
          onClick={() => {
            setEditingRecord(null);
            setShowModal(true);
          }}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {t("school_life.new_record")}
        </button>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t("school_life.search_discipline")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">{t("school_life.all_categories")}</option>
          <option value="minor">{t("school_life.minor")}</option>
          <option value="moderate">{t("school_life.moderate")}</option>
          <option value="major">{t("school_life.major")}</option>
          <option value="critical">{t("school_life.critical")}</option>
        </select>
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.incident")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.student")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.category")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("common.date")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("credentials.status")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.parent")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                {t("common.actions")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((r) => (
              <tr key={r.id} className="hover:bg-gray-50/50 group">
                <td className="py-3 px-6">
                  <p className="text-sm font-medium text-gray-900">{r.title}</p>
                  <p className="text-xs text-gray-400 capitalize">
                    {r.incident_type}
                  </p>
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {r.student_id.slice(0, 8)}...
                </td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${categoryColors[r.category] || "bg-gray-50 text-gray-700 border-gray-200"}`}
                  >
                    {r.category}
                  </span>
                </td>
                <td className="py-3 px-6 text-sm text-gray-500">
                  {new Date(r.date).toLocaleDateString()}
                </td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${r.status === "open" ? "bg-amber-50 text-amber-700 border-amber-100" : r.status === "resolved" ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-gray-50 text-gray-700 border-gray-200"}`}
                  >
                    {r.status}
                  </span>
                </td>
                <td className="py-3 px-6 text-sm">
                  {r.parent_notified ? (
                    <span className="text-emerald-600">Yes</span>
                  ) : (
                    <span className="text-gray-400">No</span>
                  )}
                </td>
                <td className="py-3 px-6 text-end">
                  <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => {
                        setEditingRecord(r);
                        setShowModal(true);
                      }}
                      title="View details"
                      className="p-1.5 hover:bg-indigo-50 text-indigo-500 rounded-lg cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setEditingRecord(r);
                        setShowModal(true);
                      }}
                      className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(r.id)}
                      className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-3 bg-gray-50 rounded-2xl">
                      <Shield className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-sm font-medium text-gray-400">
                      {t("school_life.no_discipline_records")}
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={rhfHandleSubmit(onSubmit)}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editingRecord
                  ? t("school_life.edit_record")
                  : t("school_life.new_discipline_record")}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setEditingRecord(null);
                }}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("school_life.student_id")} *
                </label>
                <input
                  {...register("student_id")}
                  className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.student_id ? "border-red-500" : "border-gray-200"}`}
                />
                {errors.student_id && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.student_id.message}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("school_life.title")} *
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
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.type")}
                  </label>
                  <select
                    {...register("incident_type")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="behavioral">
                      {t("school_life.behavioral")}
                    </option>
                    <option value="academic">
                      {t("school_life.academic")}
                    </option>
                    <option value="attendance">
                      {t("school_life.attendance")}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.category")}
                  </label>
                  <select
                    {...register("category")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="minor">{t("school_life.minor")}</option>
                    <option value="moderate">
                      {t("school_life.moderate")}
                    </option>
                    <option value="major">{t("school_life.major")}</option>
                    <option value="critical">
                      {t("school_life.critical")}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.date")}
                  </label>
                  <input
                    {...register("date")}
                    type="date"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("school_life.description")}
                </label>
                <textarea
                  {...register("description")}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("school_life.action_taken")}
                </label>
                <textarea
                  {...register("action_taken")}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                />
              </div>
              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register("parent_notified")}
                    className="rounded"
                  />
                  <span className="text-xs font-medium text-gray-600">
                    {t("school_life.parent_notified")}
                  </span>
                </label>
                {editingRecord && (
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("credentials.status")}
                    </label>
                    <select
                      {...register("status")}
                      className="px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                    >
                      <option value="open">{t("school_life.open")}</option>
                      <option value="resolved">
                        {t("school_life.resolved")}
                      </option>
                      <option value="closed">{t("school_life.closed")}</option>
                    </select>
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setEditingRecord(null);
                }}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={createRecord.isPending || updateRecord.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {editingRecord ? t("common.update") : t("common.create")}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("school_life.delete_record_title")}
        message={t("school_life.delete_record_message")}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
