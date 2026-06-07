import { AlertCircle, Check, Info, Loader2, ShieldCheck, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useUserRolePermissions } from "../../../../hooks/admin-school/useUsers";
import type {
  AdminSchoolRolePermission,
  AdminSchoolUserRole,
} from "../../../../../shared/admin-users";

interface RolePermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatPermissionLabel(permission: string) {
  return permission
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default function RolePermissionsModal({
  isOpen,
  onClose,
}: RolePermissionsModalProps) {
  const { t } = useTranslation();
  const [selectedRole, setSelectedRole] =
    useState<AdminSchoolUserRole>("teacher");
  const overlayRef = useRef<HTMLDivElement>(null);
  const {
    data: permissionsData,
    isLoading,
    isError,
    refetch,
  } = useUserRolePermissions();

  const roles = permissionsData?.roles ?? [];
  const groups = permissionsData?.groups ?? [];
  const activeRole = useMemo<AdminSchoolRolePermission | undefined>(
    () => roles.find((role) => role.role === selectedRole) ?? roles[0],
    [roles, selectedRole],
  );

  useEffect(() => {
    if (isOpen) setSelectedRole("teacher");
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || roles.length === 0) return;
    if (!roles.some((role) => role.role === selectedRole)) {
      setSelectedRole(roles[0].role);
    }
  }, [isOpen, roles, selectedRole]);

  if (!isOpen) return null;

  return (
    <div
      ref={overlayRef}
      onClick={(event) => event.target === overlayRef.current && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex shrink-0 items-start justify-between border-b border-gray-100 p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <ShieldCheck className="h-5 w-5" />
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
            className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
            aria-label={t("common.close", "Close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-14 text-gray-500">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
              <p className="text-sm">
                {t("admin_ops.loading_permissions", "Loading permissions")}
              </p>
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
              <AlertCircle className="h-9 w-9 text-rose-500" />
              <p className="text-sm text-gray-600">
                {t(
                  "admin_ops.permissions_load_error",
                  "Could not load role permissions.",
                )}
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
              >
                {t("common.retry", "Retry")}
              </button>
            </div>
          ) : !activeRole || groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-14 text-center text-gray-500">
              <ShieldCheck className="h-9 w-9 text-gray-300" />
              <p className="text-sm">
                {t(
                  "admin_ops.no_permissions_configured",
                  "No role permissions are configured.",
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                <p className="text-xs text-blue-700">
                  {t(
                    "admin_ops.system_roles_info",
                    "Roles are system-defined. Assign users to the appropriate role when creating or editing their account.",
                  )}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {roles.map((role) => (
                  <button
                    key={role.role}
                    type="button"
                    onClick={() => setSelectedRole(role.role)}
                    className={`rounded-xl border px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                      selectedRole === role.role
                        ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                        : "border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    {t(`admin_ops.role_${role.role}`, role.role)}
                  </button>
                ))}
              </div>

              <div className="rounded-xl bg-gray-50 p-4">
                <h3 className="mb-1 text-sm font-semibold capitalize text-gray-900">
                  {t(`admin_ops.role_${activeRole.role}`, activeRole.role)}
                </h3>
                <p className="text-xs text-gray-500">
                  {t(
                    `admin_ops.role_${activeRole.role}_description`,
                    activeRole.description,
                  )}
                </p>
              </div>

              <div className="space-y-4">
                {groups.map((group) => {
                  const grantedCount = group.permissions.filter((permission) =>
                    activeRole.permissions.includes(permission),
                  ).length;
                  const hasAll = grantedCount === group.permissions.length;
                  const hasSome = grantedCount > 0;

                  return (
                    <div
                      key={group.key}
                      className="rounded-xl border border-gray-100 p-4"
                    >
                      <div className="mb-2 flex items-center gap-2">
                        <div
                          className={`h-2 w-2 rounded-full ${
                            hasAll
                              ? "bg-emerald-500"
                              : hasSome
                                ? "bg-amber-400"
                                : "bg-gray-300"
                          }`}
                        />
                        <span className="text-sm font-semibold text-gray-800">
                          {t(
                            `admin_ops.permission_group_${group.key}`,
                            group.label,
                          )}
                        </span>
                        <span className="ms-auto text-xs text-gray-400">
                          {grantedCount}/{group.permissions.length}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 ps-4">
                        {group.permissions.map((permission) => {
                          const granted =
                            activeRole.permissions.includes(permission);
                          return (
                            <div
                              key={permission}
                              className="flex items-center gap-2"
                            >
                              <div
                                className={`flex h-3.5 w-3.5 items-center justify-center rounded border ${
                                  granted
                                    ? "border-indigo-500 bg-indigo-500 text-white"
                                    : "border-gray-300 bg-gray-100"
                                }`}
                              >
                                {granted && <Check className="h-2.5 w-2.5" />}
                              </div>
                              <span
                                className={`text-xs ${
                                  granted ? "text-gray-700" : "text-gray-400"
                                }`}
                              >
                                {t(
                                  `admin_ops.permission_${permission}`,
                                  formatPermissionLabel(permission),
                                )}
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
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-gray-100 p-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-gray-100 px-5 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
          >
            {t("common.close", "Close")}
          </button>
        </div>
      </div>
    </div>
  );
}
