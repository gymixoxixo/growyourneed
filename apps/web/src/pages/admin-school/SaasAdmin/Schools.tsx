import type { TFunction } from "i18next";
import {
  AlertCircle,
  Building2,
  CheckCircle,
  Edit,
  ExternalLink,
  Loader2,
  PauseCircle,
  PlayCircle,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import {
  type CreateSchoolPayload,
  type School,
  type UpdateSchoolPayload,
  useActivateSchool,
  useCreateSchool,
  useDeleteSchool,
  useSaasSchools,
  useSuspendSchool,
  useUpdateSchool,
} from "../../../hooks/useSaasAdmin";

const PLAN_COLORS: Record<School["plan"], string> = {
  starter: "bg-gray-100 text-gray-700",
  professional: "bg-blue-100 text-blue-700",
  enterprise: "bg-purple-100 text-purple-700",
};

const STATUS_COLORS: Record<School["status"], string> = {
  trial: "bg-yellow-100 text-yellow-700",
  active: "bg-green-100 text-green-700",
  suspended: "bg-red-100 text-red-700",
  cancelled: "bg-gray-200 text-gray-500",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getErrorMessage(error: Error | null, fallback: string) {
  return error?.message || fallback;
}

interface ModalFrameProps {
  children: React.ReactNode;
  onClose: () => void;
  title: string;
}

function ModalFrame({ children, onClose, title }: ModalFrameProps) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

interface CreateModalProps {
  onClose: () => void;
}

function CreateSchoolModal({ onClose }: CreateModalProps) {
  const { t } = useTranslation();
  const createSchool = useCreateSchool();
  const form = useForm<CreateSchoolPayload>({
    defaultValues: {
      plan: "starter",
      max_students: 500,
      max_teachers: 50,
      timezone: "UTC",
    },
  });

  const onSubmit = async (data: CreateSchoolPayload) => {
    try {
      await createSchool.mutateAsync(data);
      toast.success(t("saas.school_created_success", "School created successfully"));
      onClose();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error instanceof Error ? error : null,
          t("saas.school_create_error", "Failed to create school"),
        ),
      );
    }
  };

  return (
    <ModalFrame onClose={onClose} title={t("saas.create_school", "Create New School")}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
        <CreateSchoolFields t={t} register={form.register} errors={form.formState.errors} />
        <SchoolFormActions
          t={t}
          busy={form.formState.isSubmitting || createSchool.isPending}
          submitLabel={t("saas.create_school", "Create School")}
          onClose={onClose}
        />
      </form>
    </ModalFrame>
  );
}

interface CreateFieldsProps {
  t: TFunction;
  register: UseFormRegister<CreateSchoolPayload>;
  errors: FieldErrors<CreateSchoolPayload>;
}

function CreateSchoolFields({ t, register, errors }: CreateFieldsProps) {
  return (
    <>
      <CreateIdentityFields t={t} register={register} errors={errors} />
      <CreatePlanFields t={t} register={register} />
      <CreateLimitFields t={t} register={register} />
      <CreateCountryField t={t} register={register} />
    </>
  );
}

function CreateIdentityFields({ t, register, errors }: CreateFieldsProps) {
  return (
    <>
      <TextInput
        id="create-school-name"
        label={t("saas.school_name", "School Name")}
        required
        error={errors.name?.message}
        inputProps={register("name", { required: "School name is required" })}
        placeholder={t("saas.school_name_placeholder", "Westfield Academy")}
      />
      <TextInput
        id="create-school-slug"
        label={t("saas.slug", "Slug")}
        required
        error={errors.slug?.message}
        inputProps={register("slug", {
          required: "Slug is required",
          pattern: {
            value: /^[a-z0-9-]+$/,
            message: "Only lowercase letters, numbers, and hyphens",
          },
        })}
        placeholder={t("saas.slug_placeholder", "westfield-academy")}
      />
      <TextInput
        id="create-school-admin-email"
        label={t("saas.admin_email", "Admin Email")}
        required
        error={errors.admin_email?.message}
        inputProps={register("admin_email", { required: "Admin email is required" })}
        placeholder={t("saas.admin_email_placeholder", "admin@westfield.edu")}
        type="email"
      />
    </>
  );
}

function CreatePlanFields({ t, register }: Omit<CreateFieldsProps, "errors">) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <PlanSelect id="create-school-plan" t={t} inputProps={register("plan")} />
      <TextInput
        id="create-school-timezone"
        label={t("saas.timezone", "Timezone")}
        inputProps={register("timezone")}
        placeholder={t("saas.timezone_placeholder", "UTC")}
      />
    </div>
  );
}

function CreateLimitFields({ t, register }: Omit<CreateFieldsProps, "errors">) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <TextInput
        id="create-school-max-students"
        label={t("saas.max_students", "Max Students")}
        inputProps={register("max_students", { valueAsNumber: true })}
        min={1}
        type="number"
      />
      <TextInput
        id="create-school-max-teachers"
        label={t("saas.max_teachers", "Max Teachers")}
        inputProps={register("max_teachers", { valueAsNumber: true })}
        min={1}
        type="number"
      />
    </div>
  );
}

function CreateCountryField({ t, register }: Omit<CreateFieldsProps, "errors">) {
  return (
    <TextInput
      id="create-school-country"
      label={t("saas.country_optional", "Country (optional)")}
      inputProps={register("country")}
      placeholder={t("saas.country_placeholder", "US")}
    />
  );
}

interface EditModalProps {
  school: School;
  onClose: () => void;
}

function EditSchoolModal({ school, onClose }: EditModalProps) {
  const { t } = useTranslation();
  const updateSchool = useUpdateSchool();
  const form = useForm<UpdateSchoolPayload>({
    defaultValues: {
      name: school.name,
      plan: school.plan,
      admin_email: school.admin_email,
      max_students: school.max_students,
      max_teachers: school.max_teachers,
      timezone: school.timezone,
      country: school.country ?? "",
    },
  });

  const onSubmit = async (data: UpdateSchoolPayload) => {
    try {
      await updateSchool.mutateAsync({ id: school.id, payload: data });
      toast.success(t("saas.school_updated_success", "School updated successfully"));
      onClose();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error instanceof Error ? error : null,
          t("saas.school_update_error", "Failed to update school"),
        ),
      );
    }
  };

  return (
    <ModalFrame
      onClose={onClose}
      title={`${t("saas.edit_school", "Edit School")} - ${school.name}`}
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4">
        <EditSchoolFields t={t} register={form.register} errors={form.formState.errors} />
        <SchoolFormActions
          t={t}
          busy={form.formState.isSubmitting || updateSchool.isPending}
          submitLabel={t("common.save", "Save Changes")}
          onClose={onClose}
        />
      </form>
    </ModalFrame>
  );
}

interface EditFieldsProps {
  t: TFunction;
  register: UseFormRegister<UpdateSchoolPayload>;
  errors: FieldErrors<UpdateSchoolPayload>;
}

function EditSchoolFields({ t, register, errors }: EditFieldsProps) {
  return (
    <>
      <TextInput
        id="edit-school-name"
        label={t("saas.school_name", "School Name")}
        error={errors.name?.message}
        inputProps={register("name", { required: "School name is required" })}
      />
      <TextInput
        id="edit-school-admin-email"
        label={t("saas.admin_email", "Admin Email")}
        inputProps={register("admin_email")}
        type="email"
      />
      <EditPlanFields t={t} register={register} />
      <EditLimitFields t={t} register={register} />
      <TextInput
        id="edit-school-country"
        label={t("saas.country", "Country")}
        inputProps={register("country")}
      />
    </>
  );
}

function EditPlanFields({ t, register }: Omit<EditFieldsProps, "errors">) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <PlanSelect id="edit-school-plan" t={t} inputProps={register("plan")} />
      <TextInput
        id="edit-school-timezone"
        label={t("saas.timezone", "Timezone")}
        inputProps={register("timezone")}
      />
    </div>
  );
}

function EditLimitFields({ t, register }: Omit<EditFieldsProps, "errors">) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <TextInput
        id="edit-school-max-students"
        label={t("saas.max_students", "Max Students")}
        inputProps={register("max_students", { valueAsNumber: true })}
        min={1}
        type="number"
      />
      <TextInput
        id="edit-school-max-teachers"
        label={t("saas.max_teachers", "Max Teachers")}
        inputProps={register("max_teachers", { valueAsNumber: true })}
        min={1}
        type="number"
      />
    </div>
  );
}

interface TextInputProps {
  error?: string;
  id: string;
  inputProps: React.InputHTMLAttributes<HTMLInputElement>;
  label: string;
  min?: number;
  placeholder?: string;
  required?: boolean;
  type?: "email" | "number" | "text";
}

function TextInput({
  error,
  id,
  inputProps,
  label,
  min,
  placeholder,
  required,
  type = "text",
}: TextInputProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      <input
        id={id}
        type={type}
        min={min}
        placeholder={placeholder}
        {...inputProps}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}

function PlanSelect({
  id,
  inputProps,
  t,
}: {
  id: string;
  inputProps: React.SelectHTMLAttributes<HTMLSelectElement>;
  t: TFunction;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">
        {t("saas.plan", "Plan")}
      </label>
      <select
        id={id}
        {...inputProps}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        <option value="starter">Starter</option>
        <option value="professional">Professional</option>
        <option value="enterprise">Enterprise</option>
      </select>
    </div>
  );
}

function SchoolFormActions({
  busy,
  onClose,
  submitLabel,
  t,
}: {
  busy: boolean;
  onClose: () => void;
  submitLabel: string;
  t: TFunction;
}) {
  return (
    <div className="flex justify-end gap-3 pt-2">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={busy}
        className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
      >
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
        {submitLabel}
      </button>
    </div>
  );
}

function useSchoolActions(t: TFunction) {
  const suspendSchool = useSuspendSchool();
  const activateSchool = useActivateSchool();
  const deleteSchool = useDeleteSchool();

  const handleSuspend = async (school: School) => {
    try {
      await suspendSchool.mutateAsync(school.id);
      toast.success(
        t("saas.school_suspended_success", "{{name}} suspended", { name: school.name }),
      );
    } catch (error) {
      toast.error(
        getErrorMessage(
          error instanceof Error ? error : null,
          t("saas.school_suspend_error", "Failed to suspend school"),
        ),
      );
    }
  };

  const handleActivate = async (school: School) => {
    try {
      await activateSchool.mutateAsync(school.id);
      toast.success(
        t("saas.school_activated_success", "{{name}} activated", { name: school.name }),
      );
    } catch (error) {
      toast.error(
        getErrorMessage(
          error instanceof Error ? error : null,
          t("saas.school_activate_error", "Failed to activate school"),
        ),
      );
    }
  };

  return { activateSchool, deleteSchool, handleActivate, handleSuspend, suspendSchool };
}

export default function Schools() {
  const { t } = useTranslation();
  const { data: schools, isLoading, isError, refetch } = useSaasSchools();
  const actions = useSchoolActions(t);

  if (isLoading) {
    return <SchoolsLoading />;
  }
  if (isError) {
    return <SchoolsError t={t} onRetry={refetch} />;
  }
  return <SchoolsContent t={t} schools={schools ?? []} actions={actions} />;
}

function SchoolsLoading() {
  return (
    <div className="p-6">
      <div className="animate-pulse space-y-4">
        {[1, 2, 3].map((item) => (
          <div key={item} className="h-16 bg-gray-100 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function SchoolsError({ t, onRetry }: { t: TFunction; onRetry: () => void }) {
  return (
    <div className="p-6 flex flex-col items-center justify-center gap-4 text-center">
      <AlertCircle className="w-12 h-12 text-red-400" />
      <p className="text-gray-600">{t("common.error_loading", "Failed to load schools")}</p>
      <button
        type="button"
        onClick={onRetry}
        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer"
      >
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

interface SchoolsContentProps {
  actions: ReturnType<typeof useSchoolActions>;
  schools: School[];
  t: TFunction;
}

function SchoolsContent({ actions, schools, t }: SchoolsContentProps) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<School | null>(null);

  return (
    <div className="p-4 md:p-6 space-y-4">
      <SchoolsHeader t={t} count={schools.length} onCreate={() => setShowCreateModal(true)} />
      {schools.length === 0 ? (
        <EmptySchoolsState t={t} onCreate={() => setShowCreateModal(true)} />
      ) : (
        <SchoolsTable
          actions={actions}
          onCancel={setConfirmDelete}
          onEdit={setEditingSchool}
          schools={schools}
          t={t}
        />
      )}
      <SchoolModals
        actions={actions}
        confirmDelete={confirmDelete}
        editingSchool={editingSchool}
        setConfirmDelete={setConfirmDelete}
        setEditingSchool={setEditingSchool}
        setShowCreateModal={setShowCreateModal}
        showCreateModal={showCreateModal}
        t={t}
      />
    </div>
  );
}

function SchoolsHeader({
  count,
  onCreate,
  t,
}: {
  count: number;
  onCreate: () => void;
  t: TFunction;
}) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center">
          <Building2 className="w-5 h-5 text-indigo-600" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-gray-900">{t("saas.schools", "Schools")}</h1>
          <p className="text-xs text-gray-500">
            {count} {t("saas.tenants_registered", "tenants registered")}
          </p>
        </div>
      </div>
      <AddSchoolButton t={t} onClick={onCreate} />
    </div>
  );
}

function AddSchoolButton({ onClick, t }: { onClick: () => void; t: TFunction }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors cursor-pointer shadow-sm"
    >
      <Plus className="w-4 h-4" />
      {t("saas.add_school", "Add School")}
    </button>
  );
}

function EmptySchoolsState({ onCreate, t }: { onCreate: () => void; t: TFunction }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center shadow-sm">
      <Building2 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
      <h3 className="text-base font-semibold text-gray-700 mb-2">
        {t("saas.no_schools", "No schools registered")}
      </h3>
      <p className="text-sm text-gray-500 mb-4">
        {t("saas.no_schools_desc", "Add the first school tenant to get started.")}
      </p>
      <AddSchoolButton t={t} onClick={onCreate} />
    </div>
  );
}

interface SchoolsTableProps {
  actions: ReturnType<typeof useSchoolActions>;
  onCancel: (school: School) => void;
  onEdit: (school: School) => void;
  schools: School[];
  t: TFunction;
}

interface SchoolRowProps {
  actions: ReturnType<typeof useSchoolActions>;
  onCancel: (school: School) => void;
  onEdit: (school: School) => void;
  school: School;
  t: TFunction;
}

function SchoolsTable({ actions, onCancel, onEdit, schools, t }: SchoolsTableProps) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <SchoolsTableHeader t={t} />
          <tbody className="divide-y divide-gray-50">
            {schools.map((school) => (
              <SchoolRow
                actions={actions}
                key={school.id}
                onCancel={onCancel}
                onEdit={onEdit}
                school={school}
                t={t}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SchoolsTableHeader({ t }: { t: TFunction }) {
  const columns = ["school", "plan", "status", "usage", "created"] as const;
  return (
    <thead className="bg-gray-50 border-b border-gray-100">
      <tr>
        {columns.map((column) => (
          <th
            key={column}
            className="text-start px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide"
          >
            {t(`saas.${column}`, column)}
          </th>
        ))}
        <th className="text-end px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
          {t("common.actions", "Actions")}
        </th>
      </tr>
    </thead>
  );
}

function SchoolRow({ actions, onCancel, onEdit, school, t }: SchoolRowProps) {
  return (
    <tr className="hover:bg-gray-50 transition-colors">
      <SchoolIdentityCell school={school} />
      <td className="px-4 py-3">
        <PlanBadge plan={school.plan} />
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={school.status} />
      </td>
      <SchoolUsageCell school={school} />
      <td className="px-4 py-3 text-xs text-gray-500">{formatDate(school.created_at)}</td>
      <SchoolActions actions={actions} onCancel={onCancel} onEdit={onEdit} school={school} t={t} />
    </tr>
  );
}

function SchoolIdentityCell({ school }: { school: School }) {
  return (
    <td className="px-4 py-3">
      <div className="font-semibold text-gray-900">{school.name}</div>
      <div className="text-xs text-gray-400 font-mono">{school.slug}</div>
      <div className="text-xs text-gray-500">{school.admin_email}</div>
    </td>
  );
}

function PlanBadge({ plan }: { plan: School["plan"] }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${PLAN_COLORS[plan]}`}
    >
      {plan}
    </span>
  );
}

function StatusBadge({ status }: { status: School["status"] }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${STATUS_COLORS[status]}`}
    >
      {status === "active" && <CheckCircle className="w-3 h-3" />}
      {status === "suspended" && <PauseCircle className="w-3 h-3" />}
      {status}
    </span>
  );
}

function SchoolUsageCell({ school }: { school: School }) {
  return (
    <td className="px-4 py-3">
      <div className="text-xs text-gray-600 space-y-0.5">
        <UsageLine current={school.student_count} label="students" max={school.max_students} />
        <UsageLine current={school.teacher_count} label="staff" max={school.max_teachers} />
      </div>
    </td>
  );
}

function UsageLine({ current, label, max }: { current: number; label: string; max: number }) {
  return (
    <div>
      <span className="font-semibold text-gray-800">{current}</span>
      <span className="text-gray-400">
        /{max} {label}
      </span>
    </div>
  );
}

function SchoolActions({ actions, onCancel, onEdit, school, t }: SchoolRowProps) {
  const navigate = useNavigate();
  return (
    <td className="px-4 py-3">
      <div className="flex items-center justify-end gap-1">
        <IconActionButton
          icon={ExternalLink}
          label={t("saas.view_details", "View details")}
          onClick={() => navigate(`/saas/school-detail?id=${school.id}`)}
        />
        <IconActionButton
          icon={Edit}
          label={t("common.edit", "Edit")}
          onClick={() => onEdit(school)}
        />
        <LifecycleActions actions={actions} onCancel={onCancel} school={school} t={t} />
      </div>
    </td>
  );
}

function LifecycleActions({
  actions,
  onCancel,
  school,
  t,
}: {
  actions: ReturnType<typeof useSchoolActions>;
  onCancel: (school: School) => void;
  school: School;
  t: TFunction;
}) {
  return (
    <>
      {school.status !== "suspended" && school.status !== "cancelled" && (
        <IconActionButton
          disabled={actions.suspendSchool.isPending}
          icon={PauseCircle}
          label={t("saas.suspend", "Suspend")}
          onClick={() => actions.handleSuspend(school)}
          tone="yellow"
        />
      )}
      {(school.status === "suspended" || school.status === "trial") && (
        <IconActionButton
          disabled={actions.activateSchool.isPending}
          icon={PlayCircle}
          label={t("saas.activate", "Activate")}
          onClick={() => actions.handleActivate(school)}
          tone="green"
        />
      )}
      {school.status !== "cancelled" && (
        <IconActionButton
          icon={Trash2}
          label={t("saas.cancel", "Cancel")}
          onClick={() => onCancel(school)}
          tone="red"
        />
      )}
    </>
  );
}

interface IconActionButtonProps {
  disabled?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  tone?: "default" | "green" | "red" | "yellow";
}

function IconActionButton({
  disabled,
  icon: Icon,
  label,
  onClick,
  tone = "default",
}: IconActionButtonProps) {
  const toneClass = {
    default: "hover:text-indigo-600 hover:bg-indigo-50",
    green: "hover:text-green-600 hover:bg-green-50",
    red: "hover:text-red-600 hover:bg-red-50",
    yellow: "hover:text-yellow-600 hover:bg-yellow-50",
  }[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`p-1.5 text-gray-400 rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${toneClass}`}
    >
      <Icon className="w-4 h-4" />
    </button>
  );
}

interface SchoolModalsProps {
  actions: ReturnType<typeof useSchoolActions>;
  confirmDelete: School | null;
  editingSchool: School | null;
  setConfirmDelete: (school: School | null) => void;
  setEditingSchool: (school: School | null) => void;
  setShowCreateModal: (value: boolean) => void;
  showCreateModal: boolean;
  t: TFunction;
}

function SchoolModals(props: SchoolModalsProps) {
  return (
    <>
      {props.showCreateModal && (
        <CreateSchoolModal onClose={() => props.setShowCreateModal(false)} />
      )}
      {props.editingSchool && (
        <EditSchoolModal
          school={props.editingSchool}
          onClose={() => props.setEditingSchool(null)}
        />
      )}
      {props.confirmDelete && (
        <CancelSchoolModal
          actions={props.actions}
          onClose={() => props.setConfirmDelete(null)}
          school={props.confirmDelete}
          setConfirmDelete={props.setConfirmDelete}
          t={props.t}
        />
      )}
    </>
  );
}

interface CancelSchoolModalProps {
  actions: ReturnType<typeof useSchoolActions>;
  onClose: () => void;
  school: School;
  setConfirmDelete: (school: School | null) => void;
  t: TFunction;
}

function CancelSchoolModal({
  actions,
  onClose,
  school,
  setConfirmDelete,
  t,
}: CancelSchoolModalProps) {
  const handleDelete = async () => {
    try {
      await actions.deleteSchool.mutateAsync(school.id);
      toast.success(
        t("saas.school_cancelled_success", "{{name}} cancelled", { name: school.name }),
      );
      setConfirmDelete(null);
    } catch (error) {
      toast.error(
        getErrorMessage(
          error instanceof Error ? error : null,
          t("saas.school_cancel_error", "Failed to cancel school"),
        ),
      );
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
        <CancelSchoolHeader t={t} school={school} />
        <p className="text-sm text-gray-600">
          {t(
            "saas.cancel_school_desc",
            "This will mark the school as cancelled. Data is preserved but the school will be inactive. This action can be reversed by reactivating.",
          )}
        </p>
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
          >
            {t("common.cancel", "Cancel")}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={actions.deleteSchool.isPending}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 cursor-pointer"
          >
            {actions.deleteSchool.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("saas.confirm_cancel", "Yes, Cancel School")}
          </button>
        </div>
      </div>
    </div>
  );
}

function CancelSchoolHeader({ school, t }: { school: School; t: TFunction }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
        <Trash2 className="w-5 h-5 text-red-600" />
      </div>
      <div>
        <h3 className="text-base font-bold text-gray-900">
          {t("saas.cancel_school", "Cancel School")}
        </h3>
        <p className="text-sm text-gray-500">{school.name}</p>
      </div>
    </div>
  );
}
