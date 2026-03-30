import { zodResolver } from "@hookform/resolvers/zod";
import {
  CreditCard,
  Edit2,
  Loader2,
  Plus,
  QrCode,
  Search,
  Shield,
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
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  useBatchGenerateIdCards,
  useCreateIdCard,
  useDeleteIdCard,
  useIdCards,
  useUpdateIdCard,
  type StudentIdCard,
} from "../../../hooks/admin-school/useIdCards";

const cardFormSchema = z.object({
  student_id: z.string().min(1, "Student ID is required"),
  student_name: z.string().min(1, "Student name is required"),
  class_name: z.string().optional().default(""),
  photo_url: z.string().optional().default(""),
  issue_date: z.string().optional().default(""),
  expiry_date: z.string().optional().default(""),
  status: z.enum(["active", "expired", "revoked", "lost"]).optional(),
});
type CardFormValues = z.infer<typeof cardFormSchema>;

const statusBadge = (s: string) => {
  const map: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700 border-emerald-100",
    expired: "bg-amber-50 text-amber-600 border-amber-200",
    revoked: "bg-red-50 text-red-600 border-red-200",
    lost: "bg-gray-100 text-gray-500 border-gray-200",
  };
  return map[s] || map.active;
};

export default function Cards() {
  const { t } = useTranslation();
  const { data: cards, isLoading, isError } = useIdCards();
  const create = useCreateIdCard();
  const update = useUpdateIdCard();
  const remove = useDeleteIdCard();
  const batchGen = useBatchGenerateIdCards();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<StudentIdCard | null>(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CardFormValues>({
    resolver: zodResolver(cardFormSchema),
    defaultValues: {
      student_id: "",
      student_name: "",
      class_name: "",
      photo_url: "",
      issue_date: "",
      expiry_date: "",
    },
  });

  useEffect(() => {
    if (editing) {
      reset({
        student_id: editing.student_id,
        student_name: editing.student_name,
        class_name: editing.class_name || "",
        photo_url: editing.photo_url || "",
        issue_date: editing.issue_date || "",
        expiry_date: editing.expiry_date || "",
        status: editing.status as CardFormValues["status"],
      });
    } else {
      reset({
        student_id: "",
        student_name: "",
        class_name: "",
        photo_url: "",
        issue_date: "",
        expiry_date: "",
      });
    }
  }, [editing, reset]);

  const filtered = (cards ?? []).filter((c) => {
    if (search) {
      const q = search.toLowerCase();
      if (
        !c.student_name.toLowerCase().includes(q) &&
        !c.card_number.toLowerCase().includes(q) &&
        !(c.class_name ?? "").toLowerCase().includes(q)
      )
        return false;
    }
    if (filterStatus && c.status !== filterStatus) return false;
    return true;
  });

  const openCreate = () => {
    setEditing(null);
    setShowModal(true);
  };
  const openEdit = (c: StudentIdCard) => {
    setEditing(c);
    setShowModal(true);
  };

  const onSubmit = async (values: CardFormValues) => {
    try {
      if (editing) {
        await update.mutateAsync({
          id: editing.id,
          ...values,
          status: values.status || editing.status,
        });
        toast.success(t("id_cards.card_updated"));
      } else {
        await create.mutateAsync(values);
        toast.success(t("id_cards.card_created"));
      }
      setShowModal(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("id_cards.save_error"),
      );
    }
  };

  const handleDelete = (id: string) => setDeleteTarget(id);
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await remove.mutateAsync(deleteTarget);
      toast.success(t("id_cards.card_deleted"));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("id_cards.delete_error"),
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

  const activeCount = (cards ?? []).filter((c) => c.status === "active").length;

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
            label: t("id_cards.total_cards"),
            value: cards?.length ?? 0,
            icon: CreditCard,
            from: "from-indigo-500",
            to: "to-indigo-700",
            shadow: "shadow-indigo-500/20",
          },
          {
            label: t("common.active"),
            value: activeCount,
            icon: Zap,
            from: "from-emerald-500",
            to: "to-emerald-700",
            shadow: "shadow-emerald-500/20",
          },
          {
            label: t("id_cards.expired_lost"),
            value: (cards?.length ?? 0) - activeCount,
            icon: Shield,
            from: "from-amber-500",
            to: "to-amber-700",
            shadow: "shadow-amber-500/20",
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
            <CreditCard className="w-5 h-5 text-indigo-500" />{" "}
            {t("id_cards.title")}
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => batchGen.mutate([])}
              disabled={batchGen.isPending}
              className="px-4 py-2 border border-indigo-200 text-indigo-700 bg-indigo-50 rounded-xl text-sm font-medium hover:bg-indigo-100 flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <QrCode className="w-4 h-4" /> {t("id_cards.batch_generate")}
            </button>
            <button
              onClick={openCreate}
              className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> {t("id_cards.generate_card")}
            </button>
          </div>
        </div>

        <div className="flex gap-3 mb-6 shrink-0">
          <div className="relative flex-1">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder={t("id_cards.search_placeholder")}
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
            <option value="active">{t("common.active")}</option>
            <option value="expired">{t("id_cards.expired")}</option>
            <option value="revoked">{t("id_cards.revoked")}</option>
            <option value="lost">{t("id_cards.lost")}</option>
          </select>
        </div>

        <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
          <table className="w-full text-start">
            <thead className="bg-gray-50/50 sticky top-0">
              <tr>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("id_cards.student")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("id_cards.card_number")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("id_cards.class")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b flex items-center gap-1">
                  <QrCode className="w-3 h-3" /> {t("id_cards.issue_date")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("id_cards.expiry")}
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
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50/50">
                  <td className="py-3 px-6">
                    <div className="flex items-center gap-3">
                      {c.photo_url ? (
                        <img
                          src={c.photo_url}
                          alt=""
                          className="w-8 h-8 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-bold text-indigo-600">
                          {c.student_name.charAt(0)}
                        </div>
                      )}
                      <span className="text-sm font-medium text-gray-900">
                        {c.student_name}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-6 text-sm font-mono text-gray-600">
                    {c.card_number}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600">
                    {c.class_name || "–"}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600">
                    {c.issue_date}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600">
                    {c.expiry_date}
                  </td>
                  <td className="py-3 px-6">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium border ${statusBadge(c.status)}`}
                    >
                      {c.status}
                    </span>
                  </td>
                  <td className="py-3 px-6 text-end">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => openEdit(c)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        onClick={() => handleDelete(c.id)}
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
                        <CreditCard className="w-8 h-8 text-gray-300" />
                      </div>
                      <p className="text-sm font-medium text-gray-400">
                        {t("id_cards.no_cards")}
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
                    ? t("id_cards.edit_card")
                    : t("id_cards.generate_card")}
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
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("id_cards.student_id")} *
                    </label>
                    <input
                      {...register("student_id")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                    {errors.student_id && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors.student_id.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("id_cards.student_name")} *
                    </label>
                    <input
                      {...register("student_name")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                    {errors.student_name && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors.student_name.message}
                      </p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("id_cards.class")}
                    </label>
                    <input
                      {...register("class_name")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("id_cards.photo_url")}
                    </label>
                    <input
                      {...register("photo_url")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("id_cards.issue_date")}
                    </label>
                    <input
                      {...register("issue_date")}
                      type="date"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("id_cards.expiry")}
                    </label>
                    <input
                      {...register("expiry_date")}
                      type="date"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                </div>
                {editing && (
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("common.status")}
                    </label>
                    <select
                      {...register("status")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                    >
                      <option value="active">{t("common.active")}</option>
                      <option value="expired">{t("id_cards.expired")}</option>
                      <option value="revoked">{t("id_cards.revoked")}</option>
                      <option value="lost">{t("id_cards.lost")}</option>
                    </select>
                  </div>
                )}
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
                  disabled={create.isPending || update.isPending}
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {editing ? t("common.save") : t("id_cards.generate")}
                </button>
              </div>
            </form>
          </div>
        )}
        <ConfirmModal
          isOpen={!!deleteTarget}
          title={t("id_cards.delete_title")}
          message={t("id_cards.delete_message")}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </motion.div>
  );
}
