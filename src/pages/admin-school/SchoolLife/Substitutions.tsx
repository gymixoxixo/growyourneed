import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRightLeft,
  Calendar,
  Edit2,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  useCreateSubstitution,
  useDeleteSubstitution,
  useSubstitutions,
  useUpdateSubstitution,
  type Substitution,
} from "../../../hooks/admin-school/useSubstitutions";

const subFormSchema = z.object({
  date: z.string().min(1, "Date is required"),
  original_teacher_id: z.string().min(1, "Original teacher ID is required"),
  substitute_teacher_id: z.string().default(""),
  course_id: z.string().default(""),
  start_time: z.string().min(1, "Start time is required"),
  end_time: z.string().min(1, "End time is required"),
  reason: z.string().default(""),
});

type SubFormValues = z.infer<typeof subFormSchema>;

export default function SubstitutionsPage() {
  const { t } = useTranslation();
  const [filterStatus, setFilterStatus] = useState("");
  const {
    data: substitutions,
    isLoading,
    isError,
  } = useSubstitutions(filterStatus ? { status: filterStatus } : undefined);
  const createSub = useCreateSubstitution();
  const updateSub = useUpdateSubstitution();
  const deleteSub = useDeleteSubstitution();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Substitution | null>(null);
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SubFormValues>({
    resolver: zodResolver(subFormSchema),
    defaultValues: {
      date: "",
      original_teacher_id: "",
      substitute_teacher_id: "",
      course_id: "",
      start_time: "",
      end_time: "",
      reason: "",
    },
  });

  useEffect(() => {
    if (showModal) {
      reset(
        editing
          ? {
              date: editing.date?.slice(0, 10) ?? "",
              original_teacher_id: editing.original_teacher_id ?? "",
              substitute_teacher_id: editing.substitute_teacher_id ?? "",
              course_id: editing.course_id ?? "",
              start_time: editing.start_time ?? "",
              end_time: editing.end_time ?? "",
              reason: editing.reason ?? "",
            }
          : {
              date: "",
              original_teacher_id: "",
              substitute_teacher_id: "",
              course_id: "",
              start_time: "",
              end_time: "",
              reason: "",
            },
      );
    }
  }, [showModal, editing, reset]);

  const filtered = (substitutions ?? []).filter((s) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      s.original_teacher_id?.toLowerCase().includes(q) ||
      s.substitute_teacher_id?.toLowerCase().includes(q) ||
      s.reason?.toLowerCase().includes(q)
    );
  });

  const openCreate = () => {
    setEditing(null);
    setShowModal(true);
  };
  const openEdit = (s: Substitution) => {
    setEditing(s);
    setShowModal(true);
  };

  const onSubmit = async (formData: SubFormValues) => {
    const payload = {
      date: formData.date,
      original_teacher_id: formData.original_teacher_id,
      substitute_teacher_id: formData.substitute_teacher_id,
      course_id: formData.course_id || undefined,
      start_time: formData.start_time,
      end_time: formData.end_time,
      reason: formData.reason || undefined,
    };
    try {
      if (editing) {
        await updateSub.mutateAsync({ id: editing.id, ...payload });
        toast.success(t("school_life.substitution_updated"));
      } else {
        await createSub.mutateAsync(payload);
        toast.success(t("school_life.substitution_created"));
      }
      setShowModal(false);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : t("school_life.substitution_save_error"),
      );
    }
  };

  const handleDelete = (id: string) => setDeleteTarget(id);
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSub.mutateAsync(deleteTarget);
      toast.success(t("common.deleted"));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : t("school_life.substitution_delete_error"),
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  const statusColors: Record<string, string> = {
    pending: "bg-yellow-50 text-yellow-700 border-yellow-200",
    confirmed: "bg-emerald-50 text-emerald-700 border-emerald-100",
    cancelled: "bg-red-50 text-red-700 border-red-100",
    completed: "bg-blue-50 text-blue-700 border-blue-100",
  };

  const subStats = useMemo(() => {
    const total = substitutions?.length ?? 0;
    const pending =
      substitutions?.filter((s) => s.status === "pending").length ?? 0;
    const confirmed =
      substitutions?.filter(
        (s) => s.status === "confirmed" || s.status === "completed",
      ).length ?? 0;
    return { total, pending, confirmed };
  }, [substitutions]);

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
      {/* Bento Stats Row */}
      <div className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-2 md:gap-3 shrink-0">
        <div className="col-span-4 bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-3 lg:p-4 relative overflow-hidden group">
          <div className="absolute -top-6 -end-6 w-20 h-20 bg-indigo-50 rounded-full blur-3xl opacity-60" />
          <div className="flex items-center justify-between relative">
            <div>
              <p className="text-[8px] lg:text-[9px] uppercase tracking-[0.15em] text-gray-400 font-medium">
                Total
              </p>
              <p className="text-xl lg:text-2xl font-light tracking-tighter text-gray-900 mt-0.5">
                {subStats.total}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center group-hover:scale-110 transition-transform">
              <ArrowRightLeft className="w-5 h-5 text-indigo-600" />
            </div>
          </div>
        </div>
        <div className="col-span-3 bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-3 lg:p-4 relative overflow-hidden group">
          <div className="absolute -top-6 -end-6 w-20 h-20 bg-amber-50 rounded-full blur-3xl opacity-60" />
          <div className="flex items-center justify-between relative">
            <div>
              <p className="text-[8px] lg:text-[9px] uppercase tracking-[0.15em] text-gray-400 font-medium">
                Pending
              </p>
              <p className="text-xl lg:text-2xl font-light tracking-tighter text-amber-600 mt-0.5">
                {subStats.pending}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Calendar className="w-5 h-5 text-amber-600" />
            </div>
          </div>
        </div>
        <div className="col-span-5 bg-linear-to-br from-[#4F46E5] to-[#7C3AED] shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-3 lg:p-4 relative overflow-hidden">
          <div className="absolute -top-6 -end-6 w-20 h-20 bg-white/10 rounded-full blur-3xl" />
          <div className="relative">
            <p className="text-[8px] lg:text-[9px] uppercase tracking-[0.15em] text-white/70 font-medium">
              Confirmed
            </p>
            <p className="text-lg lg:text-xl font-light tracking-tighter text-white">
              {subStats.confirmed}
            </p>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <ArrowRightLeft className="w-5 h-5 text-indigo-500" />{" "}
          {t("school_life.substitutions")}
        </h2>
        <button
          onClick={openCreate}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {t("school_life.add_substitution")}
        </button>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t("school_life.search_substitutions")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="">{t("common.all_status")}</option>
          <option value="pending">{t("common.pending")}</option>
          <option value="confirmed">{t("school_life.confirmed")}</option>
          <option value="completed">{t("common.completed")}</option>
          <option value="cancelled">{t("school_life.cancelled")}</option>
        </select>
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("common.date")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.time")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.original_teacher")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.substitute")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.reason")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("credentials.status")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                {t("common.actions")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((s) => (
              <tr key={s.id} className="hover:bg-gray-50/50">
                <td className="py-3 px-6 text-sm text-gray-900">
                  {new Date(s.date).toLocaleDateString()}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {s.start_time} – {s.end_time}
                </td>
                <td className="py-3 px-6 text-sm text-gray-900 font-medium">
                  {s.original_teacher_id}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {s.substitute_teacher_id || "–"}
                </td>
                <td className="py-3 px-6 text-sm text-gray-500 max-w-40 truncate">
                  {s.reason || "–"}
                </td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${statusColors[s.status] ?? "bg-gray-50 text-gray-600 border-gray-200"}`}
                  >
                    {s.status}
                  </span>
                </td>
                <td className="py-3 px-6 text-end">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      onClick={() => openEdit(s)}
                      className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4 text-gray-500" />
                    </button>
                    <button
                      onClick={() => handleDelete(s.id)}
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
                <td colSpan={7} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-3 bg-gray-50 rounded-2xl">
                      <ArrowRightLeft className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-sm font-medium text-gray-400">
                      {t("school_life.no_substitutions")}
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
            onSubmit={handleSubmit(onSubmit)}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editing
                  ? t("school_life.edit_substitution")
                  : t("school_life.new_substitution")}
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
                  {t("common.date")} *
                </label>
                <input
                  {...register("date")}
                  type="date"
                  className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.date ? "border-red-500" : "border-gray-200"}`}
                />
                {errors.date && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.date.message}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.original_teacher_id")} *
                  </label>
                  <input
                    {...register("original_teacher_id")}
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.original_teacher_id ? "border-red-500" : "border-gray-200"}`}
                  />
                  {errors.original_teacher_id && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.original_teacher_id.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.substitute_teacher_id")}
                  </label>
                  <input
                    {...register("substitute_teacher_id")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("school_life.course_id")}
                </label>
                <input
                  {...register("course_id")}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.start_time")} *
                  </label>
                  <input
                    {...register("start_time")}
                    type="time"
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.start_time ? "border-red-500" : "border-gray-200"}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.end_time")} *
                  </label>
                  <input
                    {...register("end_time")}
                    type="time"
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.end_time ? "border-red-500" : "border-gray-200"}`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("school_life.reason")}
                </label>
                <textarea
                  {...register("reason")}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={createSub.isPending || updateSub.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {editing ? t("common.save") : t("common.create")}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("school_life.delete_substitution_title")}
        message={t("school_life.delete_substitution_message")}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
