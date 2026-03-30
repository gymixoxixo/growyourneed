import { Info, ShieldCheck, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { UserRole } from "../../../../types";

type SchoolManagedUserRole = Extract<UserRole, "teacher" | "parent" | "student">;

interface CreateRoleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PERMISSION_GROUPS = [
  {
    key: "users",
    label: "User Management",
    permissions: ["view_users"],
  },
  {
    key: "students",
    label: "Student Records",
    permissions: [
      "view_students",
      "create_students",
      "edit_students",
      "delete_students",
    ],
  },
  {
    key: "academics",
    label: "Academics",
    permissions: [
      "view_courses",
      "manage_grades",
      "manage_attendance",
      "manage_assignments",
    ],
  },
  {
    key: "finance",
    label: "Finance",
    permissions: [
      "view_invoices",
      "create_invoices",
      "manage_budget",
      "manage_payroll",
    ],
  },
  {
    key: "admissions",
    label: "Admissions",
    permissions: [
      "view_applications",
      "process_applications",
      "manage_enrollment",
    ],
  },
  {
    key: "admin",
    label: "Administration",
    permissions: [
      "manage_facilities",
      "manage_inventory",
      "manage_transportation",
      "system_settings",
    ],
  },
] as const;

const SYSTEM_ROLES: {
  name: SchoolManagedUserRole;
  description: string;
  permissions: string[];
}[] = [
  {
    name: "teacher",
    description: "Academic management",
    permissions: [
      "view_students",
      "view_courses",
      "manage_grades",
      "manage_attendance",
      "manage_assignments",
    ],
  },
  {
    name: "parent",
    description: "View student information",
    permissions: ["view_students", "view_courses"],
  },
  {
    name: "student",
    description: "Access learning portal",
    permissions: ["view_courses"],
  },
];

export default function CreateRoleModal({
  isOpen,
  onClose,
}: CreateRoleModalProps) {
  const { t } = useTranslation();
  const [selectedRole, setSelectedRole] =
    useState<SchoolManagedUserRole>("teacher");
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) setSelectedRole("teacher");
  }, [isOpen]);

  if (!isOpen) return null;

  const activeRole =
    SYSTEM_ROLES.find((r) => r.name === selectedRole) ?? SYSTEM_ROLES[0];

  return (
    <div
      ref={overlayRef}
      onClick={(e) => e.target === overlayRef.current && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {t("admin_ops.roles_permissions", "Roles & Permissions")}
              </h2>
              <p className="text-sm text-gray-500">
                {t(
                  "admin_ops.role_permissions_desc",
                  "View system role permissions",
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Info Banner */}
          <div className="flex items-start gap-3 p-3 bg-blue-50 border border-blue-100 rounded-xl">
            <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
            <p className="text-xs text-blue-700">
              {t(
                "admin_ops.system_roles_info",
                "Roles are system-defined. Assign users to the appropriate role when creating or editing their account.",
              )}
            </p>
          </div>

          {/* Role Selector */}
          <div className="flex flex-wrap gap-2">
            {SYSTEM_ROLES.map((role) => (
              <button
                key={role.name}
                type="button"
                onClick={() => setSelectedRole(role.name)}
                className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors capitalize ${
                  selectedRole === role.name
                    ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                    : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                }`}
              >
                {role.name}
              </button>
            ))}
          </div>

          {/* Role Description */}
          <div className="p-4 bg-gray-50 rounded-xl">
            <h3 className="font-semibold text-gray-900 capitalize text-sm mb-1">
              {activeRole.name}
            </h3>
            <p className="text-xs text-gray-500">{activeRole.description}</p>
          </div>

          {/* Permissions */}
          <div className="space-y-4">
            {PERMISSION_GROUPS.map((group) => {
              const groupPerms = group.permissions;
              const hasAll = groupPerms.every((p) =>
                activeRole.permissions.includes(p),
              );
              const hasSome = groupPerms.some((p) =>
                activeRole.permissions.includes(p),
              );
              return (
                <div
                  key={group.key}
                  className="border border-gray-100 rounded-xl p-4"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <div
                      className={`w-2 h-2 rounded-full ${hasAll ? "bg-emerald-500" : hasSome ? "bg-amber-400" : "bg-gray-300"}`}
                    />
                    <span className="text-sm font-semibold text-gray-800">
                      {group.label}
                    </span>
                    <span className="text-xs text-gray-400 ms-auto">
                      {
                        groupPerms.filter((p) =>
                          activeRole.permissions.includes(p),
                        ).length
                      }
                      /{groupPerms.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 ps-4">
                    {groupPerms.map((perm) => {
                      const granted = activeRole.permissions.includes(perm);
                      return (
                        <div key={perm} className="flex items-center gap-2">
                          <div
                            className={`w-3.5 h-3.5 rounded border flex items-center justify-center ${
                              granted
                                ? "bg-indigo-500 border-indigo-500 text-white"
                                : "bg-gray-100 border-gray-300"
                            }`}
                          >
                            {granted && (
                              <svg
                                className="w-2.5 h-2.5"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={3}
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M5 13l4 4L19 7"
                                />
                              </svg>
                            )}
                          </div>
                          <span
                            className={`text-xs capitalize ${granted ? "text-gray-700" : "text-gray-400"}`}
                          >
                            {perm.replace(/_/g, " ")}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
          >
            {t("common.close", "Close")}
          </button>
        </div>
      </div>
    </div>
  );
}
