import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, type LucideIcon, Mail, Phone, Shield, User, X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import {
  type FieldError,
  type FieldErrors,
  type SubmitHandler,
  type UseFormRegister,
  useForm,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import {
  type AdminSchoolUser,
  type AdminSchoolUserRole,
  adminSchoolUserRoles,
} from "../../../../../shared/admin-users";
import { useUpdateUser } from "../../../../hooks/admin-school/useUsers";

const ROLE_OPTIONS: AdminSchoolUserRole[] = [...adminSchoolUserRoles];
type ManagedAdminUser = AdminSchoolUser & { role: AdminSchoolUserRole };

const FORM_ID = "edit-user-form";
const TITLE_ID = "edit-user-modal-title";
const FIELD_IDS = {
  name: "edit-user-name",
  email: "edit-user-email",
  role: "edit-user-role",
  phone: "edit-user-phone",
} as const;
const ERROR_IDS = {
  name: "edit-user-name-error",
  email: "edit-user-email-error",
} as const;

const editUserSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Invalid email address"),
  role: z.enum(adminSchoolUserRoles),
  phone: z.string().optional(),
});

type EditUserFormData = z.infer<typeof editUserSchema>;
type EditUserRegister = UseFormRegister<EditUserFormData>;
type FormSubmitHandler = NonNullable<ComponentProps<"form">["onSubmit"]>;

interface EditUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: ManagedAdminUser;
}

export default function EditUserModal({ isOpen, onClose, user }: EditUserModalProps) {
  const { t } = useTranslation();
  const updateUser = useUpdateUser();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EditUserFormData>({
    resolver: zodResolver(editUserSchema),
    defaultValues: {
      name: user.name ?? "",
      email: user.email,
      role: user.role,
      phone: user.phone ?? "",
    },
  });

  if (!isOpen) return null;

  const onSubmit: SubmitHandler<EditUserFormData> = async (formData) => {
    await updateUser.mutateAsync({
      id: user.id,
      name: formData.name,
      email: formData.email,
      role: formData.role,
      phone: formData.phone?.trim() || undefined,
    });
    onClose();
  };

  return (
    <EditUserDialog>
      <EditUserHeader t={t} onClose={onClose} />
      <EditUserForm t={t} register={register} errors={errors} onSubmit={handleSubmit(onSubmit)} />
      <EditUserFooter t={t} onClose={onClose} isSaving={updateUser.isPending} />
    </EditUserDialog>
  );
}

function EditUserDialog({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
        className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]"
      >
        {children}
      </div>
    </div>
  );
}

function EditUserHeader({
  t,
  onClose,
}: {
  t: ReturnType<typeof useTranslation>["t"];
  onClose: () => void;
}) {
  return (
    <div className="flex items-center justify-between p-6 border-b border-gray-100">
      <h2 id={TITLE_ID} className="text-xl font-bold text-gray-900">
        {t("admin_ops.edit_user", "Edit User")}
      </h2>
      <button
        type="button"
        onClick={onClose}
        aria-label={t("common.close", "Close")}
        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function EditUserForm({
  t,
  register,
  errors,
  onSubmit,
}: {
  t: ReturnType<typeof useTranslation>["t"];
  register: EditUserRegister;
  errors: FieldErrors<EditUserFormData>;
  onSubmit: FormSubmitHandler;
}) {
  return (
    <div className="p-6 overflow-y-auto">
      <form id={FORM_ID} onSubmit={onSubmit} className="space-y-4">
        <NameField t={t} register={register} error={errors.name} />
        <EmailField t={t} register={register} error={errors.email} />
        <RoleField t={t} register={register} />
        <PhoneField t={t} register={register} />
      </form>
    </div>
  );
}

function NameField({
  t,
  register,
  error,
}: {
  t: ReturnType<typeof useTranslation>["t"];
  register: EditUserRegister;
  error?: FieldError;
}) {
  return (
    <TextInputField
      id={FIELD_IDS.name}
      label={t("common.name", "Name")}
      type="text"
      icon={User}
      registration={register("name")}
      error={error}
      errorId={ERROR_IDS.name}
    />
  );
}

function EmailField({
  t,
  register,
  error,
}: {
  t: ReturnType<typeof useTranslation>["t"];
  register: EditUserRegister;
  error?: FieldError;
}) {
  return (
    <TextInputField
      id={FIELD_IDS.email}
      label={t("common.email", "Email Address")}
      type="email"
      icon={Mail}
      registration={register("email")}
      error={error}
      errorId={ERROR_IDS.email}
    />
  );
}

function PhoneField({
  t,
  register,
}: {
  t: ReturnType<typeof useTranslation>["t"];
  register: EditUserRegister;
}) {
  return (
    <TextInputField
      id={FIELD_IDS.phone}
      label={
        <>
          {t("common.phone", "Phone")}{" "}
          <span className="text-gray-400 text-xs">({t("common.optional", "optional")})</span>
        </>
      }
      type="tel"
      icon={Phone}
      registration={register("phone")}
      placeholder="+1 (555) 000-0000"
    />
  );
}

function RoleField({
  t,
  register,
}: {
  t: ReturnType<typeof useTranslation>["t"];
  register: EditUserRegister;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={FIELD_IDS.role} className="text-sm font-medium text-gray-700">
        {t("common.role", "Role")}
      </label>
      <div className="relative">
        <Shield className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <select
          id={FIELD_IDS.role}
          {...register("role")}
          className="w-full ps-9 pe-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white"
        >
          {ROLE_OPTIONS.map((role) => (
            <option key={role} value={role}>
              {t(`admin_ops.role_${role}`, role)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function TextInputField({
  id,
  label,
  type,
  icon: Icon,
  registration,
  error,
  errorId,
  placeholder,
}: {
  id: string;
  label: ReactNode;
  type: "email" | "tel" | "text";
  icon: LucideIcon;
  registration: ReturnType<EditUserRegister>;
  error?: FieldError;
  errorId?: string;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-gray-700">
        {label}
      </label>
      <div className="relative">
        <Icon className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          id={id}
          type={type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          placeholder={placeholder}
          {...registration}
          className={`w-full ps-9 pe-3 py-2 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${error ? "border-red-500" : "border-gray-200"}`}
        />
      </div>
      {error ? (
        <p id={errorId} className="text-xs text-red-500">
          {error.message}
        </p>
      ) : null}
    </div>
  );
}

function EditUserFooter({
  t,
  onClose,
  isSaving,
}: {
  t: ReturnType<typeof useTranslation>["t"];
  onClose: () => void;
  isSaving: boolean;
}) {
  return (
    <div className="p-6 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        form={FORM_ID}
        disabled={isSaving}
        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
      >
        {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        {t("common.save_changes", "Save Changes")}
      </button>
    </div>
  );
}
