import { zodResolver } from "@hookform/resolvers/zod";
import type { LucideIcon } from "lucide-react";
import { Calendar, Edit2, Loader2, Plus, Star, Trash2, X, Zap } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import type { FieldErrors, UseFormHandleSubmit, UseFormRegister } from "react-hook-form";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import {
  type AdminAcademicYearStatus,
  adminAcademicYearStatuses,
} from "../../../../shared/admin-academic-years";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  type AcademicYear,
  useAcademicYears,
  useCreateAcademicYear,
  useDeleteAcademicYear,
  useUpdateAcademicYear,
} from "../../../hooks/admin-school/useAcademicYears";

type Translate = ReturnType<typeof useTranslation>["t"];

type YearFormData = {
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  status: AdminAcademicYearStatus;
};

type YearInputFieldName = "name" | "start_date" | "end_date";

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
  const model = useAcademicYearsModel();

  if (model.isLoading) {
    return <AcademicYearLoading t={model.t} />;
  }

  if (model.isError) {
    return <ErrorState onRetry={model.handlers.handleRetry} />;
  }

  return <AcademicYearsView model={model} />;
}

function useAcademicYearsModel() {
  const { t } = useTranslation();
  const { data: years, isLoading, isError, refetch } = useAcademicYears();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<AcademicYear | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const form = useAcademicYearForm(t, showModal);
  const handlers = createAcademicYearHandlers({
    form,
    refetch,
    setDeleteTarget,
    setEditing,
    setShowModal,
  });
  const actions = useAcademicYearActions({
    deleteTarget,
    editing,
    onDeleted: handlers.cancelDelete,
    onSaved: handlers.closeModal,
    t,
  });
  const allYears = years ?? [];
  const currentYear = allYears.find((year) => year.is_current);
  const statusLabel = (status: AdminAcademicYearStatus) =>
    t(`academic_years.status.${status}`, status);

  return {
    actions,
    allYears,
    currentYear,
    deleteTarget,
    editing,
    form,
    handlers,
    isError,
    isLoading,
    showModal,
    statusLabel,
    t,
  };
}

function createAcademicYearHandlers({
  form,
  refetch,
  setDeleteTarget,
  setEditing,
  setShowModal,
}: {
  form: Pick<ReturnType<typeof useAcademicYearForm>, "reset">;
  refetch: () => unknown;
  setDeleteTarget: (id: string | null) => void;
  setEditing: (year: AcademicYear | null) => void;
  setShowModal: (show: boolean) => void;
}) {
  const closeModal = () => {
    setShowModal(false);
    setEditing(null);
  };
  const openCreate = () => {
    setEditing(null);
    form.reset(emptyForm);
    setShowModal(true);
  };
  const openEdit = (year: AcademicYear) => {
    setEditing(year);
    form.reset(toYearFormData(year));
    setShowModal(true);
  };

  return {
    cancelDelete: () => setDeleteTarget(null),
    closeModal,
    handleRetry: () => refetch(),
    openCreate,
    openEdit,
    requestDelete: setDeleteTarget,
  };
}

function AcademicYearsView({ model }: { model: ReturnType<typeof useAcademicYearsModel> }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <AcademicYearSummaryCards
        allYears={model.allYears}
        currentYear={model.currentYear}
        t={model.t}
      />
      <AcademicYearsHeader onCreate={model.handlers.openCreate} t={model.t} />
      <AcademicYearsTable
        allYears={model.allYears}
        statusLabel={model.statusLabel}
        t={model.t}
        onDelete={model.handlers.requestDelete}
        onEdit={model.handlers.openEdit}
      />
      {model.showModal ? (
        <AcademicYearModal
          editing={model.editing}
          errors={model.form.formState.errors}
          handleSubmit={model.form.handleSubmit}
          isSaving={model.actions.isSaving}
          register={model.form.register}
          statusLabel={model.statusLabel}
          t={model.t}
          onClose={model.handlers.closeModal}
          onSubmit={model.actions.submit}
        />
      ) : null}
      <ConfirmModal
        isOpen={Boolean(model.deleteTarget)}
        title={model.t("academic_years.delete_year_title", "Delete academic year")}
        message={model.t(
          "academic_years.delete_year_message",
          "This will permanently remove this academic year and related rollover logs.",
        )}
        onConfirm={model.actions.confirmDelete}
        onCancel={model.handlers.cancelDelete}
        loading={model.actions.isDeleting}
      />
    </motion.div>
  );
}

function useAcademicYearForm(t: Translate, showModal: boolean) {
  const yearFormSchema = useMemo(
    () =>
      z
        .object({
          name: z.string().min(2, t("academic_years.name_required", "Name is required")),
          start_date: z
            .string()
            .min(1, t("academic_years.start_date_required", "Start date is required")),
          end_date: z
            .string()
            .min(1, t("academic_years.end_date_required", "End date is required")),
          is_current: z.boolean(),
          status: z.enum(adminAcademicYearStatuses),
        })
        .refine((data) => isValidDateRange(data.start_date, data.end_date), {
          message: t("academic_years.end_after_start", "End date must be on or after start date"),
          path: ["end_date"],
        }),
    [t],
  );
  const form = useForm<YearFormData>({
    resolver: zodResolver(yearFormSchema),
    defaultValues: emptyForm,
  });

  useEffect(() => {
    if (!showModal) {
      form.reset(emptyForm);
    }
  }, [form, showModal]);

  return form;
}

function useAcademicYearActions({
  deleteTarget,
  editing,
  onDeleted,
  onSaved,
  t,
}: {
  deleteTarget: string | null;
  editing: AcademicYear | null;
  onDeleted: () => void;
  onSaved: () => void;
  t: Translate;
}) {
  const create = useCreateAcademicYear();
  const update = useUpdateAcademicYear();
  const remove = useDeleteAcademicYear();
  const submit = async (formData: YearFormData) => {
    try {
      await saveAcademicYear({ create, editing, formData, update });
      toast.success(
        editing
          ? t("academic_years.year_updated", "Academic year updated")
          : t("academic_years.year_created", "Academic year created"),
      );
      onSaved();
    } catch (error) {
      toast.error(
        getErrorMessage(error, t("academic_years.save_error", "Failed to save academic year")),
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
      onDeleted();
    } catch (error) {
      toast.error(
        getErrorMessage(error, t("academic_years.delete_error", "Failed to delete academic year")),
      );
    }
  };

  return {
    confirmDelete,
    isDeleting: remove.isPending,
    isSaving: create.isPending || update.isPending,
    submit,
  };
}

async function saveAcademicYear({
  create,
  editing,
  formData,
  update,
}: {
  create: ReturnType<typeof useCreateAcademicYear>;
  editing: AcademicYear | null;
  formData: YearFormData;
  update: ReturnType<typeof useUpdateAcademicYear>;
}) {
  if (editing) {
    await update.mutateAsync({ id: editing.id, ...formData });
    return;
  }

  await create.mutateAsync(formData);
}

function isValidDateRange(startDate: string, endDate: string) {
  return !(startDate && endDate) || Date.parse(endDate) >= Date.parse(startDate);
}

function toYearFormData(year: AcademicYear): YearFormData {
  return {
    name: year.name,
    start_date: year.start_date,
    end_date: year.end_date,
    is_current: Boolean(year.is_current),
    status: year.status,
  };
}

function AcademicYearLoading({ t }: { t: Translate }) {
  return (
    <div className="flex-1 flex items-center justify-center">
      <Loader2
        className="w-8 h-8 text-indigo-500 animate-spin"
        aria-label={t("common.loading", "Loading")}
      />
    </div>
  );
}

function AcademicYearSummaryCards({
  allYears,
  currentYear,
  t,
}: {
  allYears: AcademicYear[];
  currentYear?: AcademicYear;
  t: Translate;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 shrink-0">
      <AcademicYearMetricCard
        accentClassName="bg-indigo-50 group-hover:bg-indigo-100"
        icon={Calendar}
        iconClassName="text-indigo-500"
        label={t("academic_years.total_years", "Total years")}
        value={allYears.length}
      />
      <AcademicYearMetricCard
        accentClassName="bg-blue-50 group-hover:bg-blue-100"
        icon={Star}
        iconClassName="text-blue-500"
        label={t("academic_years.current_year", "Current year")}
        value={currentYear?.name ?? t("common.not_available", "-")}
        valueClassName="text-indigo-600"
      />
      <AcademicYearMetricCard
        accentClassName="bg-emerald-50 group-hover:bg-emerald-100"
        icon={Zap}
        iconClassName="text-emerald-500"
        label={t("common.active", "Active")}
        value={allYears.filter((year) => year.status === "active").length}
        valueClassName="text-emerald-600"
      />
    </div>
  );
}

function AcademicYearMetricCard({
  accentClassName,
  icon: Icon,
  iconClassName,
  label,
  value,
  valueClassName = "text-gray-900",
}: {
  accentClassName: string;
  icon: LucideIcon;
  iconClassName: string;
  label: string;
  value: number | string;
  valueClassName?: string;
}) {
  return (
    <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group">
      <div
        className={`absolute -top-6 -end-6 w-20 h-20 rounded-full blur-3xl transition-colors duration-500 ${accentClassName}`}
      />
      <div className="relative">
        <div className="flex items-center justify-between mb-2">
          <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 group-hover:scale-110 transition-transform duration-500">
            <Icon className={`w-4 h-4 ${iconClassName}`} />
          </div>
        </div>
        <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
          {label}
        </p>
        <p className={`text-2xl font-light tracking-tighter ${valueClassName}`}>{value}</p>
      </div>
    </div>
  );
}

function AcademicYearsHeader({ onCreate, t }: { onCreate: () => void; t: Translate }) {
  return (
    <div className="flex items-center justify-between mb-6 shrink-0">
      <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
        <Calendar className="w-5 h-5 text-indigo-500" />
        {t("academic_years.title", "Academic years")}
      </h2>
      <button
        type="button"
        onClick={onCreate}
        className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        {t("academic_years.add_year", "Add year")}
      </button>
    </div>
  );
}

function AcademicYearsTable({
  allYears,
  onDelete,
  onEdit,
  statusLabel,
  t,
}: {
  allYears: AcademicYear[];
  onDelete: (id: string) => void;
  onEdit: (year: AcademicYear) => void;
  statusLabel: (status: AdminAcademicYearStatus) => string;
  t: Translate;
}) {
  return (
    <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
      <table className="w-full text-start">
        <AcademicYearsTableHead t={t} />
        <tbody className="divide-y divide-gray-100">
          {allYears.map((year) => (
            <AcademicYearRow
              key={year.id}
              statusLabel={statusLabel}
              t={t}
              year={year}
              onDelete={onDelete}
              onEdit={onEdit}
            />
          ))}
          {allYears.length === 0 ? <EmptyAcademicYearsRow t={t} /> : null}
        </tbody>
      </table>
    </div>
  );
}

function AcademicYearsTableHead({ t }: { t: Translate }) {
  return (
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
  );
}

function AcademicYearRow({
  onDelete,
  onEdit,
  statusLabel,
  t,
  year,
}: {
  onDelete: (id: string) => void;
  onEdit: (year: AcademicYear) => void;
  statusLabel: (status: AdminAcademicYearStatus) => string;
  t: Translate;
  year: AcademicYear;
}) {
  return (
    <tr className="hover:bg-gray-50/50">
      <td className="py-3 px-6 text-sm font-medium text-gray-900">{year.name}</td>
      <td className="py-3 px-6 text-sm text-gray-600">{year.start_date}</td>
      <td className="py-3 px-6 text-sm text-gray-600">{year.end_date}</td>
      <td className="py-3 px-6">
        {year.is_current ? (
          <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
        ) : (
          <span className="text-gray-300">{t("common.not_available", "-")}</span>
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
        <AcademicYearRowActions t={t} year={year} onDelete={onDelete} onEdit={onEdit} />
      </td>
    </tr>
  );
}

function AcademicYearRowActions({
  onDelete,
  onEdit,
  t,
  year,
}: {
  onDelete: (id: string) => void;
  onEdit: (year: AcademicYear) => void;
  t: Translate;
  year: AcademicYear;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={() => onEdit(year)}
        className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
        aria-label={t("common.edit", "Edit")}
      >
        <Edit2 className="w-4 h-4 text-gray-500" />
      </button>
      <button
        type="button"
        onClick={() => onDelete(year.id)}
        disabled={Boolean(year.is_current)}
        className="p-1.5 hover:bg-red-50 rounded-lg cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={t("common.delete", "Delete")}
      >
        <Trash2 className="w-4 h-4 text-red-500" />
      </button>
    </div>
  );
}

function EmptyAcademicYearsRow({ t }: { t: Translate }) {
  return (
    <tr>
      <td colSpan={6} className="py-12 text-center text-gray-400">
        <div className="flex flex-col items-center gap-2">
          <div className="p-3 bg-gray-50 rounded-2xl">
            <Calendar className="w-8 h-8 text-gray-300" />
          </div>
          <p className="text-sm">{t("academic_years.no_results", "No academic years found")}</p>
        </div>
      </td>
    </tr>
  );
}

function AcademicYearModal({
  editing,
  errors,
  handleSubmit,
  isSaving,
  onClose,
  onSubmit,
  register,
  statusLabel,
  t,
}: {
  editing: AcademicYear | null;
  errors: FieldErrors<YearFormData>;
  handleSubmit: UseFormHandleSubmit<YearFormData>;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (formData: YearFormData) => Promise<void>;
  register: UseFormRegister<YearFormData>;
  statusLabel: (status: AdminAcademicYearStatus) => string;
  t: Translate;
}) {
  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
      >
        <AcademicYearModalHeader editing={editing} onClose={onClose} t={t} />
        <AcademicYearFields errors={errors} register={register} statusLabel={statusLabel} t={t} />
        <AcademicYearModalFooter editing={editing} isSaving={isSaving} onClose={onClose} t={t} />
      </form>
    </div>
  );
}

function AcademicYearModalHeader({
  editing,
  onClose,
  t,
}: {
  editing: AcademicYear | null;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <div className="flex items-center justify-between p-5 border-b">
      <h3 className="font-bold text-lg">
        {editing
          ? t("academic_years.edit_year", "Edit year")
          : t("academic_years.new_year", "New year")}
      </h3>
      <button
        type="button"
        onClick={onClose}
        className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
        aria-label={t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function AcademicYearFields({
  errors,
  register,
  statusLabel,
  t,
}: {
  errors: FieldErrors<YearFormData>;
  register: UseFormRegister<YearFormData>;
  statusLabel: (status: AdminAcademicYearStatus) => string;
  t: Translate;
}) {
  return (
    <div className="p-5 space-y-4">
      <YearInputField
        errors={errors}
        id="academic-year-name"
        label={t("common.name", "Name")}
        name="name"
        placeholder={t("academic_years.name_placeholder", "e.g. 2024-2025")}
        register={register}
        required
      />
      <AcademicYearDateFields errors={errors} register={register} t={t} />
      <AcademicYearStatusFields register={register} statusLabel={statusLabel} t={t} />
    </div>
  );
}

function AcademicYearDateFields({
  errors,
  register,
  t,
}: {
  errors: FieldErrors<YearFormData>;
  register: UseFormRegister<YearFormData>;
  t: Translate;
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <YearInputField
        errors={errors}
        id="academic-year-start-date"
        label={t("academic_years.start_date", "Start date")}
        name="start_date"
        register={register}
        required
        type="date"
      />
      <YearInputField
        errors={errors}
        id="academic-year-end-date"
        label={t("academic_years.end_date", "End date")}
        name="end_date"
        register={register}
        required
        type="date"
      />
    </div>
  );
}

function YearInputField({
  errors,
  id,
  label,
  name,
  placeholder,
  register,
  required = false,
  type = "text",
}: {
  errors: FieldErrors<YearFormData>;
  id: string;
  label: string;
  name: YearInputFieldName;
  placeholder?: string;
  register: UseFormRegister<YearFormData>;
  required?: boolean;
  type?: "date" | "text";
}) {
  const message = errors[name]?.message;

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-gray-600 mb-1">
        {required ? `${label} *` : label}
      </label>
      <input
        id={id}
        {...register(name)}
        type={type}
        placeholder={placeholder}
        className={`w-full px-3 py-2 border rounded-xl text-sm ${message ? "border-red-500" : "border-gray-200"}`}
      />
      {message ? <p className="text-xs text-red-500 mt-1">{message}</p> : null}
    </div>
  );
}

function AcademicYearStatusFields({
  register,
  statusLabel,
  t,
}: {
  register: UseFormRegister<YearFormData>;
  statusLabel: (status: AdminAcademicYearStatus) => string;
  t: Translate;
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div>
        <label
          htmlFor="academic-year-status"
          className="block text-xs font-medium text-gray-600 mb-1"
        >
          {t("credentials.status", "Status")}
        </label>
        <select
          id="academic-year-status"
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
        <label htmlFor="academic-year-current" className="flex items-center gap-2 cursor-pointer">
          <input
            id="academic-year-current"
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
  );
}

function AcademicYearModalFooter({
  editing,
  isSaving,
  onClose,
  t,
}: {
  editing: AcademicYear | null;
  isSaving: boolean;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <div className="flex justify-end gap-3 p-5 border-t">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={isSaving}
        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {editing ? t("common.save", "Save") : t("common.create", "Create")}
      </button>
    </div>
  );
}
