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
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import type { FieldErrors, UseFormRegister, UseFormReset } from "react-hook-form";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  type AdminFeeStructureCategory,
  type AdminFeeStructureFrequency,
  type AdminFeeStructureStatus,
  adminFeeStructureAcademicYearMaxLength,
  adminFeeStructureCategories,
  adminFeeStructureFrequencies,
  adminFeeStructureGradeMaxLength,
  adminFeeStructureMaxAmount,
  adminFeeStructureNameMaxLength,
  adminFeeStructureStatuses,
} from "../../../../../shared/admin-fee-structures";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type FeeStructure,
  useCreateFeeStructure,
  useDeleteFeeStructure,
  useFeeStructures,
  useUpdateFeeStructure,
} from "../../../../hooks/admin-school/useFeeStructures";

type Translation = ReturnType<typeof useTranslation>["t"];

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

const feeStructureFieldIds = {
  name: "fee-structure-name",
  category: "fee-structure-category",
  amount: "fee-structure-amount",
  frequency: "fee-structure-frequency",
  grade: "fee-structure-grade",
  academicYear: "fee-structure-academic-year",
  status: "fee-structure-status",
} as const;

const currencyFormatter = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const statusBadge = (status: AdminFeeStructureStatus) => {
  const map: Record<AdminFeeStructureStatus, string> = {
    active: "bg-emerald-50 text-emerald-700 border-emerald-100",
    inactive: "bg-gray-50 text-gray-500 border-gray-200",
  };
  return map[status];
};

export default function FeeStructures() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [filterGrade, setFilterGrade] = useState("");
  const data = useFeeStructureData(t, search, filterGrade);
  const form = useFeeStructureForm(t);
  const dialogs = useFeeStructureDialogs(form.reset);
  const actions = useFeeStructureActions({ t, ...dialogs });
  const labels = useFeeStructureLabels(t);

  if (data.isLoading) return <FeeStructuresLoading t={t} />;
  if (data.isError) {
    return <ErrorState onRetry={() => data.refetch()} />;
  }

  return (
    <FeeStructuresView
      actions={actions}
      data={data}
      dialogs={dialogs}
      filters={{ filterGrade, search, setFilterGrade, setSearch }}
      form={form}
      labels={labels}
      t={t}
    />
  );
}

function useFeeStructureData(t: Translation, search: string, filterGrade: string) {
  const feeFilters = useMemo(
    () => (filterGrade ? { grade: filterGrade } : undefined),
    [filterGrade],
  );
  const feeQuery = useFeeStructures(feeFilters);
  const allFeesQuery = useFeeStructures();
  const fees = feeQuery.data ?? [];
  const allFees = allFeesQuery.data ?? [];
  const visibleFees = useMemo(() => getVisibleFees(fees, search), [fees, search]);
  const gradeOptions = useMemo(() => getGradeOptions(allFees), [allFees]);
  const summaryItems = useMemo(() => buildSummaryItems(t, fees), [t, fees]);

  return {
    gradeOptions,
    isError: feeQuery.isError,
    isLoading: feeQuery.isLoading,
    refetch: feeQuery.refetch,
    summaryItems,
    visibleFees,
  };
}

function useFeeStructureForm(t: Translation) {
  const feeFormSchema = useMemo(() => createFeeFormSchema(t), [t]);
  const form = useForm<FeeFormValues>({
    resolver: zodResolver(feeFormSchema),
    defaultValues: emptyForm,
  });
  return {
    errors: form.formState.errors,
    handleSubmit: form.handleSubmit,
    register: form.register,
    reset: form.reset,
  };
}

function useFeeStructureDialogs(reset: UseFormReset<FeeFormValues>) {
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<FeeStructure | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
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
    reset(getFeeFormValues(fee));
    setShowModal(true);
  };

  useEffect(() => {
    if (!showModal) reset(emptyForm);
  }, [showModal, reset]);

  return { closeModal, deleteTarget, editing, openCreate, openEdit, setDeleteTarget, showModal };
}

function useFeeStructureActions(
  params: ReturnType<typeof useFeeStructureDialogs> & { t: Translation },
) {
  const createFee = useCreateFeeStructure();
  const updateFee = useUpdateFeeStructure();
  const deleteFee = useDeleteFeeStructure();
  const onSubmit = async (values: FeeFormValues) => {
    const payload = getFeePayload(values);
    try {
      if (params.editing) {
        await updateFee.mutateAsync({ id: params.editing.id, ...payload });
        toast.success(params.t("fee_structures.updated", "Fee structure updated"));
      } else {
        await createFee.mutateAsync(payload);
        toast.success(params.t("fee_structures.created", "Fee structure created"));
      }
      params.closeModal();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          params.t("fee_structures.save_failed", "Failed to save fee structure"),
        ),
      );
    }
  };
  const confirmDelete = async () => {
    if (!params.deleteTarget) return;
    try {
      await deleteFee.mutateAsync(params.deleteTarget);
      toast.success(params.t("common.deleted", "Deleted"));
      params.setDeleteTarget(null);
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          params.t("fee_structures.delete_failed", "Failed to delete fee structure"),
        ),
      );
    }
  };
  return {
    confirmDelete,
    isDeleting: deleteFee.isPending,
    isSaving: createFee.isPending || updateFee.isPending,
    onSubmit,
  };
}

function useFeeStructureLabels(t: Translation) {
  return useMemo(
    () => ({
      category: (category: AdminFeeStructureCategory) =>
        t(`fee_structures.category.${category}`, category),
      frequency: (frequency: AdminFeeStructureFrequency) =>
        t(`fee_structures.frequency.${frequency}`, frequency),
      status: (status: AdminFeeStructureStatus) => t(`fee_structures.status.${status}`, status),
    }),
    [t],
  );
}

function createFeeFormSchema(t: Translation) {
  return z.object({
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
    academic_year: z.string().trim().max(adminFeeStructureAcademicYearMaxLength),
    status: z.enum(adminFeeStructureStatuses),
  });
}

type FeeStructureData = ReturnType<typeof useFeeStructureData>;
type FeeStructureForm = ReturnType<typeof useFeeStructureForm>;
type FeeStructureDialogs = ReturnType<typeof useFeeStructureDialogs>;
type FeeStructureActions = ReturnType<typeof useFeeStructureActions>;
type FeeStructureLabels = ReturnType<typeof useFeeStructureLabels>;
type FeeStructureFilters = {
  filterGrade: string;
  search: string;
  setFilterGrade: (grade: string) => void;
  setSearch: (search: string) => void;
};

function FeeStructuresView(props: {
  actions: FeeStructureActions;
  data: FeeStructureData;
  dialogs: FeeStructureDialogs;
  filters: FeeStructureFilters;
  form: FeeStructureForm;
  labels: FeeStructureLabels;
  t: Translation;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      <SummaryChipStrip items={props.data.summaryItems} />
      <FeeStructuresPanel {...props} />
      {props.dialogs.showModal ? <FeeStructureModal {...props} /> : null}
      <FeeStructureDeleteConfirm actions={props.actions} dialogs={props.dialogs} t={props.t} />
    </motion.div>
  );
}

function FeeStructuresPanel(props: {
  data: FeeStructureData;
  dialogs: FeeStructureDialogs;
  filters: FeeStructureFilters;
  labels: FeeStructureLabels;
  t: Translation;
}) {
  return (
    <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden">
      <FeeStructuresHeader t={props.t} onCreate={props.dialogs.openCreate} />
      <FeeStructuresFilters data={props.data} filters={props.filters} t={props.t} />
      <FeeStructuresTable
        data={props.data}
        dialogs={props.dialogs}
        labels={props.labels}
        t={props.t}
      />
    </div>
  );
}

function FeeStructuresHeader({ t, onCreate }: { t: Translation; onCreate: () => void }) {
  return (
    <div className="flex items-center justify-between mb-6 shrink-0">
      <h2 className="text-xl font-bold text-gray-900">
        {t("fee_structures.title", "Fee structures")}
      </h2>
      <button
        type="button"
        onClick={onCreate}
        className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
      >
        <Plus className="w-4 h-4" />
        {t("fee_structures.add_fee", "Add fee")}
      </button>
    </div>
  );
}

function FeeStructuresFilters({
  data,
  filters,
  t,
}: {
  data: FeeStructureData;
  filters: FeeStructureFilters;
  t: Translation;
}) {
  return (
    <div className="flex gap-3 mb-6 shrink-0">
      <div className="relative flex-1">
        <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          aria-label={t("fee_structures.search_placeholder", "Search fee structures")}
          placeholder={t("fee_structures.search_placeholder", "Search fee structures")}
          value={filters.search}
          onChange={(event) => filters.setSearch(event.target.value)}
          className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      {data.gradeOptions.length > 0 ? <GradeFilter data={data} filters={filters} t={t} /> : null}
    </div>
  );
}

function GradeFilter({
  data,
  filters,
  t,
}: {
  data: FeeStructureData;
  filters: FeeStructureFilters;
  t: Translation;
}) {
  return (
    <select
      aria-label={t("fee_structures.grade_filter", "Filter by grade")}
      value={filters.filterGrade}
      onChange={(event) => filters.setFilterGrade(event.target.value)}
      className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
    >
      <option value="">{t("fee_structures.all_grades", "All grades")}</option>
      {data.gradeOptions.map((grade) => (
        <option key={grade} value={grade}>
          {grade}
        </option>
      ))}
    </select>
  );
}

function FeeStructuresTable({
  data,
  dialogs,
  labels,
  t,
}: {
  data: FeeStructureData;
  dialogs: FeeStructureDialogs;
  labels: FeeStructureLabels;
  t: Translation;
}) {
  return (
    <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
      <table className="w-full text-start">
        <FeeStructuresTableHead t={t} />
        <tbody className="divide-y divide-gray-100">
          {data.visibleFees.map((fee) => (
            <FeeStructureRow key={fee.id} fee={fee} dialogs={dialogs} labels={labels} t={t} />
          ))}
          {data.visibleFees.length === 0 ? <FeeStructuresEmptyRow t={t} /> : null}
        </tbody>
      </table>
    </div>
  );
}

function FeeStructuresTableHead({ t }: { t: Translation }) {
  const columns = [
    t("common.name", "Name"),
    t("fee_structures.category", "Category"),
    t("finance.amount", "Amount"),
    t("fee_structures.frequency_label", "Frequency"),
    t("common.grade", "Grade"),
    t("fee_structures.year", "Year"),
    t("common.status", "Status"),
  ];
  return (
    <thead className="bg-gray-50/50 sticky top-0">
      <tr>
        {columns.map((column) => (
          <th
            key={column}
            className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b"
          >
            {column}
          </th>
        ))}
        <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
          {t("common.actions", "Actions")}
        </th>
      </tr>
    </thead>
  );
}

function FeeStructureRow({
  dialogs,
  fee,
  labels,
  t,
}: {
  dialogs: FeeStructureDialogs;
  fee: FeeStructure;
  labels: FeeStructureLabels;
  t: Translation;
}) {
  return (
    <tr className="hover:bg-gray-50/50">
      <td className="py-3 px-6 text-sm font-medium text-gray-900">{fee.name}</td>
      <td className="py-3 px-6 text-sm text-gray-600 capitalize">
        {labels.category(fee.category)}
      </td>
      <td className="py-3 px-6 text-sm font-semibold text-gray-900">
        {currencyFormatter.format(fee.amount)}
      </td>
      <td className="py-3 px-6 text-sm text-gray-600 capitalize">
        {labels.frequency(fee.frequency)}
      </td>
      <td className="py-3 px-6 text-sm text-gray-600">
        {fee.grade || t("common.not_available", "-")}
      </td>
      <td className="py-3 px-6 text-sm text-gray-500">
        {fee.academic_year || t("common.not_available", "-")}
      </td>
      <td className="py-3 px-6">
        <FeeStatusBadge fee={fee} labels={labels} />
      </td>
      <td className="py-3 px-6 text-end">
        <FeeStructureRowActions dialogs={dialogs} fee={fee} t={t} />
      </td>
    </tr>
  );
}

function FeeStatusBadge({ fee, labels }: { fee: FeeStructure; labels: FeeStructureLabels }) {
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-xs font-medium border ${statusBadge(fee.status)}`}
    >
      {labels.status(fee.status)}
    </span>
  );
}

function FeeStructureRowActions({
  dialogs,
  fee,
  t,
}: {
  dialogs: FeeStructureDialogs;
  fee: FeeStructure;
  t: Translation;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={() => dialogs.openEdit(fee)}
        className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
        aria-label={t("common.edit", "Edit")}
      >
        <Edit2 className="w-4 h-4 text-gray-500" />
      </button>
      <button
        type="button"
        onClick={() => dialogs.setDeleteTarget(fee.id)}
        className="p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
        aria-label={t("common.delete", "Delete")}
      >
        <Trash2 className="w-4 h-4 text-red-500" />
      </button>
    </div>
  );
}

function FeeStructuresEmptyRow({ t }: { t: Translation }) {
  return (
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
  );
}

function FeeStructureModal(props: {
  actions: FeeStructureActions;
  dialogs: FeeStructureDialogs;
  form: FeeStructureForm;
  labels: FeeStructureLabels;
  t: Translation;
}) {
  const { errors, handleSubmit, register } = props.form;
  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit(props.actions.onSubmit)}
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
      >
        <FeeStructureModalHeader dialogs={props.dialogs} t={props.t} />
        <div className="p-5 space-y-4">
          <FeeNameField errors={errors} register={register} t={props.t} />
          <FeeCategoryAmountFields
            errors={errors}
            labels={props.labels}
            register={register}
            t={props.t}
          />
          <FeeFrequencyGradeFields labels={props.labels} register={register} t={props.t} />
          <FeeYearStatusFields labels={props.labels} register={register} t={props.t} />
        </div>
        <FeeStructureModalActions actions={props.actions} dialogs={props.dialogs} t={props.t} />
      </form>
    </div>
  );
}

function FeeStructureModalHeader({ dialogs, t }: { dialogs: FeeStructureDialogs; t: Translation }) {
  return (
    <div className="flex items-center justify-between p-5 border-b">
      <h3 className="font-bold text-lg">
        {dialogs.editing
          ? t("fee_structures.edit_fee", "Edit fee")
          : t("fee_structures.new_fee", "New fee")}
      </h3>
      <button
        type="button"
        onClick={dialogs.closeModal}
        className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
        aria-label={t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function FeeNameField({ errors, register, t }: FeeFieldGroupProps) {
  return (
    <FeeTextField
      id={feeStructureFieldIds.name}
      label={`${t("fee_structures.fee_name", "Fee name")} *`}
      registration={register("name")}
      error={errors.name?.message}
    />
  );
}

function FeeCategoryAmountFields({
  errors,
  labels,
  register,
  t,
}: FeeFieldGroupProps & { labels: FeeStructureLabels }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <FeeSelectField
        id={feeStructureFieldIds.category}
        label={`${t("fee_structures.category", "Category")} *`}
        registration={register("category")}
      >
        {adminFeeStructureCategories.map((category) => (
          <option key={category} value={category}>
            {labels.category(category)}
          </option>
        ))}
      </FeeSelectField>
      <FeeTextField
        id={feeStructureFieldIds.amount}
        label={`${t("finance.amount", "Amount")} *`}
        registration={register("amount", { valueAsNumber: true })}
        error={errors.amount?.message}
        type="number"
        step="0.01"
        min="0"
      />
    </div>
  );
}

function FeeFrequencyGradeFields({
  labels,
  register,
  t,
}: Pick<FeeFieldGroupProps, "register" | "t"> & { labels: FeeStructureLabels }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <FeeSelectField
        id={feeStructureFieldIds.frequency}
        label={t("fee_structures.frequency_label", "Frequency")}
        registration={register("frequency")}
      >
        {adminFeeStructureFrequencies.map((frequency) => (
          <option key={frequency} value={frequency}>
            {labels.frequency(frequency)}
          </option>
        ))}
      </FeeSelectField>
      <FeeTextField
        id={feeStructureFieldIds.grade}
        label={t("common.grade", "Grade")}
        registration={register("grade")}
        placeholder={t("fee_structures.grade_placeholder", "Optional grade")}
      />
    </div>
  );
}

function FeeYearStatusFields({
  labels,
  register,
  t,
}: Pick<FeeFieldGroupProps, "register" | "t"> & { labels: FeeStructureLabels }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <FeeTextField
        id={feeStructureFieldIds.academicYear}
        label={t("fee_structures.academic_year", "Academic year")}
        registration={register("academic_year")}
        placeholder={t("fee_structures.year_placeholder", "Optional academic year")}
      />
      <FeeSelectField
        id={feeStructureFieldIds.status}
        label={t("common.status", "Status")}
        registration={register("status")}
      >
        {adminFeeStructureStatuses.map((status) => (
          <option key={status} value={status}>
            {labels.status(status)}
          </option>
        ))}
      </FeeSelectField>
    </div>
  );
}

type FeeFieldGroupProps = {
  errors: FieldErrors<FeeFormValues>;
  register: UseFormRegister<FeeFormValues>;
  t: Translation;
};

function FeeTextField(props: {
  error?: string;
  id: string;
  label: string;
  min?: string;
  placeholder?: string;
  registration: ReturnType<UseFormRegister<FeeFormValues>>;
  step?: string;
  type?: "number" | "text";
}) {
  return (
    <div>
      <label htmlFor={props.id} className="block text-xs font-medium text-gray-600 mb-1">
        {props.label}
      </label>
      <input
        id={props.id}
        {...props.registration}
        type={props.type ?? "text"}
        step={props.step}
        min={props.min}
        placeholder={props.placeholder}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
      />
      {props.error ? <p className="text-xs text-red-500 mt-1">{props.error}</p> : null}
    </div>
  );
}

function FeeSelectField(props: {
  children: ReactNode;
  id: string;
  label: string;
  registration: ReturnType<UseFormRegister<FeeFormValues>>;
}) {
  return (
    <div>
      <label htmlFor={props.id} className="block text-xs font-medium text-gray-600 mb-1">
        {props.label}
      </label>
      <select
        id={props.id}
        {...props.registration}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        {props.children}
      </select>
    </div>
  );
}

function FeeStructureModalActions({
  actions,
  dialogs,
  t,
}: {
  actions: FeeStructureActions;
  dialogs: FeeStructureDialogs;
  t: Translation;
}) {
  return (
    <div className="flex justify-end gap-3 p-5 border-t">
      <button
        type="button"
        onClick={dialogs.closeModal}
        className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={actions.isSaving}
        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {dialogs.editing ? t("common.save", "Save") : t("common.create", "Create")}
      </button>
    </div>
  );
}

function FeeStructureDeleteConfirm({
  actions,
  dialogs,
  t,
}: {
  actions: FeeStructureActions;
  dialogs: FeeStructureDialogs;
  t: Translation;
}) {
  return (
    <ConfirmModal
      isOpen={Boolean(dialogs.deleteTarget)}
      title={t("fee_structures.delete_title", "Delete fee structure")}
      message={t(
        "fee_structures.delete_message",
        "This will permanently remove this fee structure.",
      )}
      onConfirm={actions.confirmDelete}
      onCancel={() => dialogs.setDeleteTarget(null)}
      loading={actions.isDeleting}
    />
  );
}

function FeeStructuresLoading({ t }: { t: Translation }) {
  return (
    <div className="flex-1 flex items-center justify-center">
      <Loader2
        className="w-8 h-8 text-indigo-500 animate-spin"
        aria-label={t("common.loading", "Loading")}
      />
    </div>
  );
}

function buildSummaryItems(t: Translation, fees: FeeStructure[]) {
  const totalAmount = fees.reduce((sum, fee) => sum + fee.amount, 0);
  return [
    {
      key: "types",
      label: t("fee_structures.total_fee_types", "Total fee types"),
      value: fees.length,
      icon: Layers,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "active",
      label: t("fee_structures.active_fees", "Active fees"),
      value: fees.filter((fee) => fee.status === "active").length,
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
}

function getVisibleFees(fees: FeeStructure[], search: string) {
  const query = search.trim().toLowerCase();
  if (!query) return fees;
  return fees.filter((fee) =>
    [fee.name, fee.category, fee.grade ?? "", fee.academic_year ?? ""].some((value) =>
      value.toLowerCase().includes(query),
    ),
  );
}

function getGradeOptions(fees: FeeStructure[]) {
  return Array.from(new Set(fees.map((fee) => fee.grade).filter(isNonEmptyString))).sort();
}

function isNonEmptyString(value: string | null): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function getFeeFormValues(fee: FeeStructure): FeeFormValues {
  return {
    academic_year: fee.academic_year ?? "",
    amount: fee.amount,
    category: fee.category,
    frequency: fee.frequency,
    grade: fee.grade ?? "",
    name: fee.name,
    status: fee.status,
  };
}

function getFeePayload(values: FeeFormValues) {
  return {
    ...values,
    academic_year: values.academic_year.trim() || undefined,
    grade: values.grade.trim() || undefined,
    name: values.name.trim(),
  };
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}
