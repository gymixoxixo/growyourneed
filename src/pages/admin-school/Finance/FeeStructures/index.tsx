import { zodResolver } from "@hookform/resolvers/zod";
import {
  DollarSign,
  Edit2,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useCreateFeeStructure,
  useDeleteFeeStructure,
  useFeeStructures,
  useUpdateFeeStructure,
  type FeeStructure,
} from "../../../../hooks/admin-school/useFeeStructures";

const feeFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  category: z.string().min(1),
  amount: z.coerce.number().min(0),
  frequency: z.string().default("monthly"),
  grade: z.string().optional(),
  academic_year: z.string().optional(),
  status: z.string().default("active"),
});
type FeeFormValues = z.infer<typeof feeFormSchema>;

export default function FeeStructures() {
  const { t } = useTranslation();
  const { data: fees, isLoading, isError } = useFeeStructures();
  const createFee = useCreateFeeStructure();
  const updateFee = useUpdateFeeStructure();
  const deleteFee = useDeleteFeeStructure();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<FeeStructure | null>(null);
  const [search, setSearch] = useState("");
  const [filterGrade, setFilterGrade] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FeeFormValues>({
    resolver: zodResolver(feeFormSchema),
    defaultValues: {
      name: "",
      category: "tuition",
      amount: 0,
      frequency: "monthly",
      grade: "",
      academic_year: "",
      status: "active",
    },
  });

  useEffect(() => {
    if (editing) {
      reset({
        name: editing.name,
        category: editing.category,
        amount: editing.amount,
        frequency: editing.frequency,
        grade: editing.grade || "",
        academic_year: editing.academic_year || "",
        status: editing.status,
      });
    } else {
      reset({
        name: "",
        category: "tuition",
        amount: 0,
        frequency: "monthly",
        grade: "",
        academic_year: "",
        status: "active",
      });
    }
  }, [editing, reset]);

  const filtered = (fees ?? []).filter((f) => {
    if (search) {
      const q = search.toLowerCase();
      if (
        !f.name.toLowerCase().includes(q) &&
        !f.category.toLowerCase().includes(q)
      )
        return false;
    }
    if (filterGrade && f.grade !== filterGrade) return false;
    return true;
  });

  const grades = [...new Set((fees ?? []).map((f) => f.grade).filter(Boolean))];

  const openCreate = () => {
    setEditing(null);
    setShowModal(true);
  };
  const openEdit = (f: FeeStructure) => {
    setEditing(f);
    setShowModal(true);
  };

  const onSubmit = async (values: FeeFormValues) => {
    try {
      const payload = {
        ...values,
        grade: values.grade || undefined,
        academic_year: values.academic_year || undefined,
      };
      if (editing) {
        await updateFee.mutateAsync({ id: editing.id, ...payload });
        toast.success(t("fee_structures.updated"));
      } else {
        await createFee.mutateAsync(payload);
        toast.success(t("fee_structures.created"));
      }
      setShowModal(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("fee_structures.save_failed"),
      );
    }
  };

  const handleDelete = (id: string) => setDeleteTarget(id);
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteFee.mutateAsync(deleteTarget);
      toast.success(t("common.deleted"));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("fee_structures.delete_failed"),
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  const totalRevenue = (fees ?? []).reduce((sum, f) => sum + f.amount, 0);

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
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-3 gap-3 md:gap-4 shrink-0">
        {[
          {
            label: t("fee_structures.total_fee_types"),
            value: fees?.length ?? 0,
            icon: Layers,
            gradient: "from-indigo-500 to-indigo-600",
            shadow: "shadow-indigo-500/20",
          },
          {
            label: t("fee_structures.active_fees"),
            value: (fees ?? []).filter((f) => f.status === "active").length,
            icon: Zap,
            gradient: "from-emerald-500 to-emerald-600",
            shadow: "shadow-emerald-500/20",
          },
          {
            label: t("fee_structures.total_amount"),
            value: `$${totalRevenue.toLocaleString()}`,
            icon: Sparkles,
            gradient: "from-violet-500 to-violet-600",
            shadow: "shadow-violet-500/20",
          },
        ].map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`relative overflow-hidden rounded-2xl bg-linear-to-br ${card.gradient} p-4 md:p-5 text-white shadow-lg ${card.shadow} hover:-translate-y-0.5 transition-transform`}
          >
            <div className="absolute -top-4 -inset-e-4 w-20 h-20 rounded-full bg-white/10 blur-2xl" />
            <div className="relative flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-white/70 uppercase tracking-wider">
                  {card.label}
                </p>
                <p className="text-2xl md:text-3xl font-bold mt-1">
                  {card.value}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                <card.icon className="w-5 h-5" />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Main Content Card */}
      <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center justify-between mb-6 shrink-0">
          <h2 className="text-xl font-bold text-gray-900">
            {t("fee_structures.title")}
          </h2>
          <button
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" /> {t("fee_structures.add_fee")}
          </button>
        </div>

        <div className="flex gap-3 mb-6 shrink-0">
          <div className="relative flex-1">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder={t("fee_structures.search_placeholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          {grades.length > 0 && (
            <select
              value={filterGrade}
              onChange={(e) => setFilterGrade(e.target.value)}
              className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
            >
              <option value="">{t("fee_structures.all_grades")}</option>
              {grades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
          <table className="w-full text-start">
            <thead className="bg-gray-50/50 sticky top-0">
              <tr>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("common.name")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("fee_structures.category")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("finance.amount")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("fee_structures.frequency")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("common.grade")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("fee_structures.year")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("common.status")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                  {t("common.actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((f) => (
                <tr key={f.id} className="hover:bg-gray-50/50">
                  <td className="py-3 px-6 text-sm font-medium text-gray-900">
                    {f.name}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600 capitalize">
                    {f.category}
                  </td>
                  <td className="py-3 px-6 text-sm font-semibold text-gray-900">
                    ${f.amount.toLocaleString()}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600 capitalize">
                    {f.frequency}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600">
                    {f.grade || "–"}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-500">
                    {f.academic_year || "–"}
                  </td>
                  <td className="py-3 px-6">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium border ${f.status === "active" ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-gray-50 text-gray-500 border-gray-200"}`}
                    >
                      {f.status}
                    </span>
                  </td>
                  <td className="py-3 px-6 text-end">
                    <div className="flex items-center justify-end gap-1">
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
                  <td colSpan={8} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="p-3 bg-gray-50 rounded-2xl">
                        <DollarSign className="w-8 h-8 text-gray-300" />
                      </div>
                      <p className="text-sm font-medium text-gray-400">
                        {t("finance.no_fee_structures")}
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
                    ? t("fee_structures.edit_fee")
                    : t("fee_structures.new_fee")}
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
                    {t("fee_structures.fee_name")} *
                  </label>
                  <input
                    {...register("name")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                  {errors.name && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.name.message}
                    </p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("fee_structures.category")} *
                    </label>
                    <select
                      {...register("category")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                    >
                      <option value="tuition">
                        {t("fee_structures.cat_tuition")}
                      </option>
                      <option value="transport">
                        {t("fee_structures.cat_transport")}
                      </option>
                      <option value="library">
                        {t("fee_structures.cat_library")}
                      </option>
                      <option value="lab">{t("fee_structures.cat_lab")}</option>
                      <option value="sports">
                        {t("fee_structures.cat_sports")}
                      </option>
                      <option value="exam">
                        {t("fee_structures.cat_exam")}
                      </option>
                      <option value="other">{t("common.other")}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("finance.amount")} *
                    </label>
                    <input
                      {...register("amount", { valueAsNumber: true })}
                      type="number"
                      step="0.01"
                      min="0"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                    {errors.amount && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors.amount.message}
                      </p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("fee_structures.frequency")}
                    </label>
                    <select
                      {...register("frequency")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                    >
                      <option value="monthly">
                        {t("fee_structures.freq_monthly")}
                      </option>
                      <option value="quarterly">
                        {t("fee_structures.freq_quarterly")}
                      </option>
                      <option value="semester">
                        {t("fee_structures.freq_semester")}
                      </option>
                      <option value="annual">
                        {t("fee_structures.freq_annual")}
                      </option>
                      <option value="one-time">
                        {t("fee_structures.freq_one_time")}
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("common.grade")}
                    </label>
                    <input
                      {...register("grade")}
                      placeholder={t("fee_structures.grade_placeholder")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("fee_structures.academic_year")}
                    </label>
                    <input
                      {...register("academic_year")}
                      placeholder={t("fee_structures.year_placeholder")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("common.status")}
                    </label>
                    <select
                      {...register("status")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                    >
                      <option value="active">{t("common.active")}</option>
                      <option value="inactive">{t("common.inactive")}</option>
                    </select>
                  </div>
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
                  disabled={createFee.isPending || updateFee.isPending}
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
          title={t("fee_structures.delete_title")}
          message={t("fee_structures.delete_message")}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </motion.div>
  );
}
