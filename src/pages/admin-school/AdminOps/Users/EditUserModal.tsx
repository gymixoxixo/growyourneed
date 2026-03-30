import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Mail, Phone, Shield, User, X } from "lucide-react";
import { type SubmitHandler, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import { useUpdateUser } from "../../../../hooks/admin-school/useUsers";
import type { UserRole, User as UserType } from "../../../../types";

type SchoolManagedUserRole = Extract<UserRole, "teacher" | "parent" | "student">;

const ROLE_OPTIONS: { value: SchoolManagedUserRole; label: string }[] = [
  { value: "teacher", label: "Teacher" },
  { value: "parent", label: "Parent" },
  { value: "student", label: "Student" },
];

const editUserSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Invalid email address"),
  role: z.enum(["teacher", "parent", "student"]),
  phone: z.string().optional(),
});

type EditUserFormData = z.infer<typeof editUserSchema>;

interface EditUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserType;
}

export default function EditUserModal({
  isOpen,
  onClose,
  user,
}: EditUserModalProps) {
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
      role:
        user.role === "teacher" || user.role === "parent" || user.role === "student"
          ? user.role
          : "teacher",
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
      phone: formData.phone || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-xl font-bold text-gray-900">
            {t("admin_ops.edit_user", "Edit User")}
          </h2>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          <form
            id="edit-user-form"
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">
                {t("common.name", "Name")}
              </label>
              <div className="relative">
                <User className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  {...register("name")}
                  className={`w-full ps-9 pe-3 py-2 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${errors.name ? "border-red-500" : "border-gray-200"}`}
                />
              </div>
              {errors.name && (
                <p className="text-xs text-red-500">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">
                {t("common.email", "Email Address")}
              </label>
              <div className="relative">
                <Mail className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="email"
                  {...register("email")}
                  className={`w-full ps-9 pe-3 py-2 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${errors.email ? "border-red-500" : "border-gray-200"}`}
                />
              </div>
              {errors.email && (
                <p className="text-xs text-red-500">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">
                {t("common.role", "Role")}
              </label>
              <div className="relative">
                <Shield className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <select
                  {...register("role")}
                  className="w-full ps-9 pe-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none bg-white"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">
                {t("common.phone", "Phone")}{" "}
                <span className="text-gray-400 text-xs">
                  ({t("common.optional", "optional")})
                </span>
              </label>
              <div className="relative">
                <Phone className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="tel"
                  {...register("phone")}
                  className="w-full ps-9 pe-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="+1 (555) 000-0000"
                />
              </div>
            </div>
          </form>
        </div>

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
            form="edit-user-form"
            disabled={updateUser.isPending}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {updateUser.isPending && (
              <Loader2 className="w-4 h-4 animate-spin" />
            )}
            {t("common.save_changes", "Save Changes")}
          </button>
        </div>
      </div>
    </div>
  );
}
