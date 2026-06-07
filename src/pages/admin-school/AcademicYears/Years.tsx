import { zodResolver } from "@hookform/resolvers/zod";
import {
  Calendar,
  Edit2,
  Loader2,
  Plus,
  Star,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import {
  adminAcademicYearStatuses,
  type AdminAcademicYearStatus,
} from "../../../../shared/admin-academic-years";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  useAcademicYears,
  useCreateAcademicYear,
  useDeleteAcademicYear,
  useUpdateAcademicYear,
  type AcademicYear,
} from "../../../hooks/admin-school/useAcademicYears";

type YearFormData = {
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  status: AdminAcademicYearStatus;
};

const emptyForm: YearFormData = {
  name: "",
  start_date: "",
  end_date: "",
  is_current: false,
  status: "planning",
};

const statusBadge = (status: AdminAcademicYearStatus) => {
  const map: Record<AdminAcademicYearStatus, string> = {
    planning: "bg-blue-50 text-blue-600 border-blue-200",
    active: "bg-emerald-50 text-emerald-700 border-emerald-100",
    completed: "bg-gray-100 text-gray-500 border-gray-200",
    archived: "bg-gray-50 text-gray-400 border-gray-200",
  };
  return map[status];
};

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function Years() {
  const { t } = useTranslation();
  const { data: years, isLoading, isError, refetch } = useAcademicYears();
  const create = useCreateAcademicYear();
  const update = useUpdateAcademicYear();
  const remove = useDeleteAcademicYear();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<AcademicYear | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const yearFormSchema = useMemo(
    () =>
      z
        .object({
          name: z
            .string()
            .min(2, t("academic_years.name_required", "Name is required")),
          start_date: z
            .string()
            .min(
              1,
              t("academic_years.start_date_required", "Start date is required"),
            ),
          end_date: z
            .string()
            .min(1, t("academic_years.end_date_required", "End date is required")),
          is_current: z.boolean(),
          status: z.enum(adminAcademicYearStatuses),
        })
        .refine(
          (data) =>
            !data.start_date ||
            !data.end_date ||
            Date.parse(data.end_date) >= Date.parse(data.start_date),
          {
            message: t(
              "academic_years.end_after_start",
              "End date must be on or after start date",
            ),
            path: ["end_date"],
          },
        ),
    [t],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<YearFormData>({
    resolver: zodResolver(yearFormSchema),
    defaultValues: emptyForm,
  });

  const closeModal = () => {
    setShowModal(false);
    setEditing(null);
  };

  const openCreate = () => {
    setEditing(null);
    reset(emptyForm);
    setShowModal(true);
  };

  const openEdit = (year: AcademicYear) => {
    setEditing(year);
    reset({
      name: year.name,
      start_date: year.start_date,
      end_date: year.end_date,
      is_current: Boolean(year.is_current),
      status: year.status,
    });
    setShowModal(true);
  };

  useEffect(() => {
    if (!showModal) {
      reset(emptyForm);
    }
  }, [showModal, reset]);

  const statusLabel = (status: AdminAcademicYearStatus) =>
    t(`academic_years.status.${status}`, status);

  const onSubmit = async (formData: YearFormData) => {
    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, ...formData });
        toast.success(t("academic_years.year_updated", "Academic year updated"));
      } else {
        await create.mutateAsync(formData);
        toast.success(t("academic_years.year_created", "Academic year created"));
      }
      closeModal();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("academic_years.save_error", "Failed to save academic year"),
        ),
      );
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    try {
      await remove.mutateAsync(deleteTarget);
      toast.success(t("common.deleted", "Deleted"));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("academic_years.delete_error", "Failed to delete academic year"),
        ),
      );
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2
          className="w-8 h-8 text-indigo-500 animate-spin"
          aria-label={t("common.loading", "Loading")}
        />
      </div>
    );
  }

  if (isError) {
    return <ErrorState onRetry={() => void refetch()} />;
  }

  const allYears = years ?? [];
  const currentYear = allYears.find((year) => year.is_current);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 shrink-0">
        <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group">
          <div className="absolute -top-6 -end-6 w-20 h-20 bg-indigo-50 rounded-full blur-3xl group-hover:bg-indigo-100 transition-colors duration-500" />
          <div className="relative">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 group-hover:scale-110 transition-transform duration-500">
                <Calendar className="w-4 h-4 text-indigo-500" />
              </div>
            </div>
            <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
              {t("academic_years.total_years", "Total years")}
            </p>
            <p className="text-2xl font-light tracking-tighter text-gray-900">
              {allYears.length}
            </p>
          </div>
        </div>
        <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group">
          <div className="absolute -top-6 -end-6 w-20 h-20 bg-blue-50 rounded-full blur-3xl group-hover:bg-blue-100 transition-colors duration-500" />
          <div className="relative">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 group-hover:scale-110 transition-transform duration-500">
                <Star className="w-4 h-4 text-blue-500" />
              </div>
            </div>
            <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
              {t("academic_years.current_year", "Current year")}
            </p>
            <p className="text-2xl font-light tracking-tighter text-indigo-600">
              {currentYear?.name ?? t("common.not_available", "-")}
            </p>
          </div>
        </div>
        <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group">
          <div className="absolute -top-6 -end-6 w-20 h-20 bg-emerald-50 rounded-full blur-3xl group-hover:bg-emerald-100 transition-colors duration-500" />
          <div className="relative">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 group-hover:scale-110 transition-transform duration-500">
                <Zap className="w-4 h-4 text-emerald-500" />
              </div>
            </div>
            <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
              {t("common.active", "Active")}
            </p>
            <p className="text-2xl font-light tracking-tighter text-emerald-600">
              {allYears.filter((year) => year.status === "active").length}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-indigo-500" />
          {t("academic_years.title", "Academic years")}
        </h2>
        <button
          type="button"
          onClick={openCreate}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t("academic_years.add_year", "Add year")}
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("common.name", "Name")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("academic_years.start_date", "Start date")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("academic_years.end_date", "End date")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("academic_years.current", "Current")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("credentials.status", "Status")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                {t("common.actions", "Actions")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {allYears.map((year) => (
              <tr key={year.id} className="hover:bg-gray-50/50">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">
                  {year.name}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {year.start_date}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {year.end_date}
                </td>
                <td className="py-3 px-6">
                  {year.is_current ? (
                    <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                  ) : (
                    <span className="text-gray-300">
                      {t("common.not_available", "-")}
                    </span>
                  )}
                </td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border ${statusBadge(year.status)}`}
                  >
                    {statusLabel(year.status)}
                  </span>
                </td>
                <td className="py-3 px-6 text-end">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(year)}
                      className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                      aria-label={t("common.edit", "Edit")}
                    >
                      <Edit2 className="w-4 h-4 text-gray-500" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(year.id)}
                      disabled={Boolean(year.is_current)}
                      className="p-1.5 hover:bg-red-50 rounded-lg cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={t("common.delete", "Delete")}
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {allYears.length === 0 && (
              <tr>
                <td colSpan={6} className="py-12 text-center text-gray-400">
                  <div className="flex flex-col items-center gap-2">
                    <div className="p-3 bg-gray-50 rounded-2xl">
                      <Calendar className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-sm">
                      {t("academic_years.no_results", "No academic years found")}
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
                  ? t("academic_years.edit_year", "Edit year")
                  : t("academic_years.new_year", "New year")}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("common.name", "Name")} *
                </label>
                <input
                  {...register("name")}
                  placeholder={t(
                    "academic_years.name_placeholder",
                    "e.g. 2024-2025",
                  )}
                  className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.name ? "border-red-500" : "border-gray-200"}`}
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
                    {t("academic_years.start_date", "Start date")} *
                  </label>
                  <input
                    {...register("start_date")}
                    type="date"
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.start_date ? "border-red-500" : "border-gray-200"}`}
                  />
                  {errors.start_date && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.start_date.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("academic_years.end_date", "End date")} *
                  </label>
                  <input
                    {...register("end_date")}
                    type="date"
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.end_date ? "border-red-500" : "border-gray-200"}`}
                  />
                  {errors.end_date && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.end_date.message}
                    </p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("credentials.status", "Status")}
                  </label>
                  <select
                    {...register("status")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {adminAcademicYearStatuses.map((status) => (
                      <option key={status} value={status}>
                        {statusLabel(status)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      {...register("is_current")}
                      className="rounded"
                    />
                    <span className="text-sm text-gray-700">
                      {t("academic_years.mark_as_current", "Mark as current")}
                    </span>
                  </label>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={create.isPending || update.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {editing ? t("common.save", "Save") : t("common.create", "Create")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("academic_years.delete_year_title", "Delete academic year")}
        message={t(
          "academic_years.delete_year_message",
          "This will permanently remove this academic year and related rollover logs.",
        )}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={remove.isPending}
      />
    </motion.div>
  );
}
