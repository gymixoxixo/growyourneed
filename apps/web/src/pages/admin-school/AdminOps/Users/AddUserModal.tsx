import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Lock, type LucideIcon, Mail, Phone, Shield, User, X } from "lucide-react";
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
import { type AdminSchoolUserRole, adminSchoolUserRoles } from "../../../../../shared/admin-users";
import { useCreateUser } from "../../../../hooks/admin-school/useUsers";

const ROLE_OPTIONS: AdminSchoolUserRole[] = [...adminSchoolUserRoles];
const ROLE_LABELS: Record<AdminSchoolUserRole, string> = {
  teacher: "Teacher",
  parent: "Parent",
  student: "Student",
};

const FORM_ID = "add-user-form";
const TITLE_ID = "add-user-modal-title";
const FIELD_IDS = {
  firstName: "add-user-first-name",
  lastName: "add-user-last-name",
  email: "add-user-email",
  password: "add-user-password",
  role: "add-user-role",
  phone: "add-user-phone",
} as const;
const ERROR_IDS = {
  firstName: "add-user-first-name-error",
  lastName: "add-user-last-name-error",
  email: "add-user-email-error",
  password: "add-user-password-error",
} as const;

const userFormSchema = z.object({
  firstName: z.string().min(2, "First name is required"),
  lastName: z.string().min(2, "Last name is required"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(adminSchoolUserRoles),
  phone: z.string().optional(),
});

type UserFormData = z.infer<typeof userFormSchema>;
type AddUserRegister = UseFormRegister<UserFormData>;
type FormSubmitHandler = NonNullable<ComponentProps<"form">["onSubmit"]>;
type Translate = ReturnType<typeof useTranslation>["t"];

interface AddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AddUserModal({ isOpen, onClose }: AddUserModalProps) {
  const { t } = useTranslation();
  const createUser = useCreateUser();
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<UserFormData>({
    resolver: zodResolver(userFormSchema),
    defaultValues: { role: "teacher", phone: "" },
  });

  if (!isOpen) return null;

  const onSubmit: SubmitHandler<UserFormData> = async (formData) => {
    await createUser.mutateAsync(toCreateUserPayload(formData));
    reset();
    onClose();
  };

  return (
    <AddUserDialog>
      <AddUserHeader t={t} onClose={onClose} />
      <AddUserForm t={t} register={register} errors={errors} onSubmit={handleSubmit(onSubmit)} />
      <AddUserFooter t={t} onClose={onClose} isSaving={createUser.isPending} />
    </AddUserDialog>
  );
}

function AddUserDialog({ children }: { children: ReactNode }) {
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

function AddUserHeader({ t, onClose }: { t: Translate; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between p-6 border-b border-gray-100">
      <h2 id={TITLE_ID} className="text-xl font-bold text-gray-900">
        {t("admin_ops.add_user", "Add New User")}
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

function AddUserForm({
  t,
  register,
  errors,
  onSubmit,
}: {
  t: Translate;
  register: AddUserRegister;
  errors: FieldErrors<UserFormData>;
  onSubmit: FormSubmitHandler;
}) {
  return (
    <div className="p-6 overflow-y-auto">
      <form id={FORM_ID} onSubmit={onSubmit} className="space-y-4">
        <NameFields t={t} register={register} errors={errors} />
        <EmailField t={t} register={register} error={errors.email} />
        <PasswordField t={t} register={register} error={errors.password} />
        <RoleField t={t} register={register} />
        <PhoneField t={t} register={register} />
      </form>
    </div>
  );
}

function NameFields({
  t,
  register,
  errors,
}: {
  t: Translate;
  register: AddUserRegister;
  errors: FieldErrors<UserFormData>;
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <TextInputField
        id={FIELD_IDS.firstName}
        label={t("common.first_name", "First Name")}
        type="text"
        icon={User}
        registration={register("firstName")}
        error={errors.firstName}
        errorId={ERROR_IDS.firstName}
        placeholder="John"
      />
      <TextInputField
        id={FIELD_IDS.lastName}
        label={t("common.last_name", "Last Name")}
        type="text"
        icon={User}
        registration={register("lastName")}
        error={errors.lastName}
        errorId={ERROR_IDS.lastName}
        placeholder="Doe"
      />
    </div>
  );
}

function EmailField({
  t,
  register,
  error,
}: {
  t: Translate;
  register: AddUserRegister;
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
      placeholder="john.doe@school.edu"
    />
  );
}

function PasswordField({
  t,
  register,
  error,
}: {
  t: Translate;
  register: AddUserRegister;
  error?: FieldError;
}) {
  return (
    <TextInputField
      id={FIELD_IDS.password}
      label={t("common.password", "Password")}
      type="password"
      icon={Lock}
      registration={register("password")}
      error={error}
      errorId={ERROR_IDS.password}
      placeholder="Min. 6 characters"
    />
  );
}

function RoleField({ t, register }: { t: Translate; register: AddUserRegister }) {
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
              {t(`admin_ops.role_${role}`, ROLE_LABELS[role])}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function PhoneField({ t, register }: { t: Translate; register: AddUserRegister }) {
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
  type: "email" | "password" | "tel" | "text";
  icon: LucideIcon;
  registration: ReturnType<AddUserRegister>;
  error?: FieldError;
  errorId?: string;
  placeholder: string;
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

function AddUserFooter({
  t,
  onClose,
  isSaving,
}: {
  t: Translate;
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
        {t("admin_ops.create_user", "Create User")}
      </button>
    </div>
  );
}

function toCreateUserPayload(formData: UserFormData) {
  return {
    email: formData.email,
    password: formData.password,
    name: `${formData.firstName} ${formData.lastName}`.trim(),
    role: formData.role,
    phone: formData.phone?.trim() || undefined,
  };
}
