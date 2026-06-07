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
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  adminFeeStructureAcademicYearMaxLength,
  adminFeeStructureCategories,
  adminFeeStructureFrequencies,
  adminFeeStructureGradeMaxLength,
  adminFeeStructureMaxAmount,
  adminFeeStructureNameMaxLength,
  adminFeeStructureStatuses,
  type AdminFeeStructureCategory,
  type AdminFeeStructureFrequency,
  type AdminFeeStructureStatus,
} from "../../../../../shared/admin-fee-structures";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useCreateFeeStructure,
  useDeleteFeeStructure,
  useFeeStructures,
  useUpdateFeeStructure,
  type FeeStructure,
} from "../../../../hooks/admin-school/useFeeStructures";

type FeeFormValues = {
  name: string;
  category: AdminFeeStructureCategory;
  amount: number;
  frequency: AdminFeeStructureFrequency;
  grade: string;
  academic_year: string;
  status: AdminFeeStructureStatus;
};

const emptyForm: FeeFormValues = {
  name: "",
  category: "tuition",
  amount: 0,
  frequency: "monthly",
  grade: "",
  academic_year: "",
  status: "active",
};

const statusBadge = (status: AdminFeeStructureStatus) => {
  const map: Record<AdminFeeStructureStatus, string> = {
    active: "bg-emerald-50 text-emerald-700 border-emerald-100",
    inactive: "bg-gray-50 text-gray-500 border-gray-200",
  };
  return map[status];
};

function isNonEmptyString(value: string | null): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function FeeStructures() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [filterGrade, setFilterGrade] = useState("");
  const feeFilters = filterGrade ? { grade: filterGrade } : undefined;
  const {
    data: fees,
    isLoading,
    isError,
    refetch,
  } = useFeeStructures(feeFilters);
  const { data: allFees } = useFeeStructures();
  const createFee = useCreateFeeStructure();
  const updateFee = useUpdateFeeStructure();
  const deleteFee = useDeleteFeeStructure();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<FeeStructure | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const feeFormSchema = useMemo(
    () =>
      z.object({
        name: z
          .string()
          .trim()
          .min(2, t("fee_structures.name_required", "Name is required"))
          .max(adminFeeStructureNameMaxLength),
        category: z.enum(adminFeeStructureCategories),
        amount: z.coerce
          .number()
          .min(0, t("fee_structures.amount_min", "Amount must be zero or greater"))
          .max(adminFeeStructureMaxAmount),
        frequency: z.enum(adminFeeStructureFrequencies),
        grade: z.string().trim().max(adminFeeStructureGradeMaxLength),
        academic_year: z
          .string()
          .trim()
          .max(adminFeeStructureAcademicYearMaxLength),
        status: z.enum(adminFeeStructureStatuses),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FeeFormValues>({
    resolver: zodResolver(feeFormSchema),
    defaultValues: emptyForm,
  });

  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }),
    [],
  );

  const closeModal = () => {
    setShowModal(false);
    setEditing(null);
  };

  const openCreate = () => {
    setEditing(null);
    reset(emptyForm);
    setShowModal(true);
  };

  const openEdit = (fee: FeeStructure) => {
    setEditing(fee);
    reset({
      name: fee.name,
      category: fee.category,
      amount: fee.amount,
      frequency: fee.frequency,
      grade: fee.grade ?? "",
      academic_year: fee.academic_year ?? "",
      status: fee.status,
    });
    setShowModal(true);
  };

  useEffect(() => {
    if (!showModal) {
      reset(emptyForm);
    }
  }, [showModal, reset]);

  const categoryLabel = (category: AdminFeeStructureCategory) =>
    t(`fee_structures.category.${category}`, category);
  const frequencyLabel = (frequency: AdminFeeStructureFrequency) =>
    t(`fee_structures.frequency.${frequency}`, frequency);
  const statusLabel = (status: AdminFeeStructureStatus) =>
    t(`fee_structures.status.${status}`, status);

  const visibleFees = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return fees ?? [];
    }
    return (fees ?? []).filter(
      (fee) =>
        fee.name.toLowerCase().includes(query) ||
        fee.category.toLowerCase().includes(query) ||
        (fee.grade ?? "").toLowerCase().includes(query) ||
        (fee.academic_year ?? "").toLowerCase().includes(query),
    );
  }, [fees, search]);

  const gradeOptions = useMemo(
    () =>
      Array.from(
        new Set((allFees ?? []).map((fee) => fee.grade).filter(isNonEmptyString)),
      ).sort(),
    [allFees],
  );

  const totalAmount = (fees ?? []).reduce((sum, fee) => sum + fee.amount, 0);
  const summaryItems = [
    {
      key: "types",
      label: t("fee_structures.total_fee_types", "Total fee types"),
      value: fees?.length ?? 0,
      icon: Layers,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "active",
      label: t("fee_structures.active_fees", "Active fees"),
      value: (fees ?? []).filter((fee) => fee.status === "active").length,
      icon: Zap,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "amount",
      label: t("fee_structures.total_amount", "Total amount"),
      value: currencyFormatter.format(totalAmount),
      icon: Sparkles,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ];

  const onSubmit = async (values: FeeFormValues) => {
    const payload = {
      ...values,
      name: values.name.trim(),
      grade: values.grade.trim() || undefined,
      academic_year: values.academic_year.trim() || undefined,
    };

    try {
      if (editing) {
        await updateFee.mutateAsync({ id: editing.id, ...payload });
        toast.success(t("fee_structures.updated", "Fee structure updated"));
      } else {
        await createFee.mutateAsync(payload);
        toast.success(t("fee_structures.created", "Fee structure created"));
      }
      closeModal();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("fee_structures.save_failed", "Failed to save fee structure"),
        ),
      );
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    try {
      await deleteFee.mutateAsync(deleteTarget);
      toast.success(t("common.deleted", "Deleted"));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("fee_structures.delete_failed", "Failed to delete fee structure"),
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      <SummaryChipStrip items={summaryItems} />

      <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden">
        <div className="flex items-center justify-between mb-6 shrink-0">
          <h2 className="text-xl font-bold text-gray-900">
            {t("fee_structures.title", "Fee structures")}
          </h2>
          <button
            type="button"
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            {t("fee_structures.add_fee", "Add fee")}
          </button>
        </div>

        <div className="flex gap-3 mb-6 shrink-0">
          <div className="relative flex-1">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder={t(
                "fee_structures.search_placeholder",
                "Search fee structures",
              )}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          {gradeOptions.length > 0 && (
            <select
              value={filterGrade}
              onChange={(event) => setFilterGrade(event.target.value)}
              className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
            >
              <option value="">
                {t("fee_structures.all_grades", "All grades")}
              </option>
              {gradeOptions.map((grade) => (
                <option key={grade} value={grade}>
                  {grade}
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
                  {t("common.name", "Name")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("fee_structures.category", "Category")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("finance.amount", "Amount")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("fee_structures.frequency_label", "Frequency")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("common.grade", "Grade")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("fee_structures.year", "Year")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("common.status", "Status")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                  {t("common.actions", "Actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {visibleFees.map((fee) => (
                <tr key={fee.id} className="hover:bg-gray-50/50">
                  <td className="py-3 px-6 text-sm font-medium text-gray-900">
                    {fee.name}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600 capitalize">
                    {categoryLabel(fee.category)}
                  </td>
                  <td className="py-3 px-6 text-sm font-semibold text-gray-900">
                    {currencyFormatter.format(fee.amount)}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600 capitalize">
                    {frequencyLabel(fee.frequency)}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600">
                    {fee.grade || t("common.not_available", "-")}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-500">
                    {fee.academic_year || t("common.not_available", "-")}
                  </td>
                  <td className="py-3 px-6">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium border ${statusBadge(fee.status)}`}
                    >
                      {statusLabel(fee.status)}
                    </span>
                  </td>
                  <td className="py-3 px-6 text-end">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(fee)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                        aria-label={t("common.edit", "Edit")}
                      >
                        <Edit2 className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(fee.id)}
                        className="p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
                        aria-label={t("common.delete", "Delete")}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {visibleFees.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="p-3 bg-gray-50 rounded-2xl">
                        <DollarSign className="w-8 h-8 text-gray-300" />
                      </div>
                      <p className="text-sm font-medium text-gray-400">
                        {t("finance.no_fee_structures", "No fee structures found")}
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
                    ? t("fee_structures.edit_fee", "Edit fee")
                    : t("fee_structures.new_fee", "New fee")}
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
                    {t("fee_structures.fee_name", "Fee name")} *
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
                      {t("fee_structures.category", "Category")} *
                    </label>
                    <select
                      {...register("category")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                    >
                      {adminFeeStructureCategories.map((category) => (
                        <option key={category} value={category}>
                          {categoryLabel(category)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("finance.amount", "Amount")} *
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
                      {t("fee_structures.frequency_label", "Frequency")}
                    </label>
                    <select
                      {...register("frequency")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                    >
                      {adminFeeStructureFrequencies.map((frequency) => (
                        <option key={frequency} value={frequency}>
                          {frequencyLabel(frequency)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("common.grade", "Grade")}
                    </label>
                    <input
                      {...register("grade")}
                      placeholder={t(
                        "fee_structures.grade_placeholder",
                        "Optional grade",
                      )}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("fee_structures.academic_year", "Academic year")}
                    </label>
                    <input
                      {...register("academic_year")}
                      placeholder={t(
                        "fee_structures.year_placeholder",
                        "Optional academic year",
                      )}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t("common.status", "Status")}
                    </label>
                    <select
                      {...register("status")}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                    >
                      {adminFeeStructureStatuses.map((status) => (
                        <option key={status} value={status}>
                          {statusLabel(status)}
                        </option>
                      ))}
                    </select>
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
                  disabled={createFee.isPending || updateFee.isPending}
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
          title={t("fee_structures.delete_title", "Delete fee structure")}
          message={t(
            "fee_structures.delete_message",
            "This will permanently remove this fee structure.",
          )}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
          loading={deleteFee.isPending}
        />
      </div>
    </motion.div>
  );
}
