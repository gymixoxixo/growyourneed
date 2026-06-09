import { AlertCircle, Check, Info, Loader2, ShieldCheck, X } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  AdminSchoolPermissionCode,
  AdminSchoolPermissionGroup,
  AdminSchoolRolePermission,
  AdminSchoolUserRole,
} from "../../../../../shared/admin-users";
import { useUserRolePermissions } from "../../../../hooks/admin-school/useUsers";

const TITLE_ID = "role-permissions-modal-title";

type TranslationFn = ReturnType<typeof useTranslation>["t"];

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

export default function RolePermissionsModal({ isOpen, onClose }: RolePermissionsModalProps) {
  const { t } = useTranslation();
  const [selectedRole, setSelectedRole] = useState<AdminSchoolUserRole>("teacher");
  const { data: permissionsData, isLoading, isError, refetch } = useUserRolePermissions();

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
    if (!roles.some((role) => role.role === selectedRole)) setSelectedRole(roles[0].role);
  }, [isOpen, roles, selectedRole]);

  if (!isOpen) return null;

  return (
    <RolePermissionsDialog t={t} onClose={onClose}>
      <RolePermissionsHeader t={t} onClose={onClose} />
      <RolePermissionsContent
        t={t}
        isLoading={isLoading}
        isError={isError}
        activeRole={activeRole}
        groups={groups}
        roles={roles}
        selectedRole={selectedRole}
        onRetry={() => {
          refetch();
        }}
        onSelectRole={setSelectedRole}
      />
      <RolePermissionsFooter t={t} onClose={onClose} />
    </RolePermissionsDialog>
  );
}

function RolePermissionsDialog({
  t,
  onClose,
  children,
}: {
  t: TranslationFn;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label={t("common.close", "Close")}
        onClick={onClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
        className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-2xl"
      >
        {children}
      </div>
    </div>
  );
}

function RolePermissionsHeader({ t, onClose }: { t: TranslationFn; onClose: () => void }) {
  return (
    <div className="flex shrink-0 items-start justify-between border-b border-gray-100 p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h2 id={TITLE_ID} className="text-lg font-bold text-gray-900">
            {t("admin_ops.roles_permissions", "Roles & Permissions")}
          </h2>
          <p className="text-sm text-gray-500">
            {t("admin_ops.role_permissions_desc", "View system role permissions")}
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
  );
}

function RolePermissionsContent({
  t,
  isLoading,
  isError,
  activeRole,
  groups,
  roles,
  selectedRole,
  onRetry,
  onSelectRole,
}: RolePermissionsContentProps) {
  if (isLoading) return <LoadingPermissions t={t} />;
  if (isError) return <PermissionLoadError t={t} onRetry={onRetry} />;
  if (!activeRole || groups.length === 0) return <EmptyPermissions t={t} />;

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="space-y-5">
        <SystemRolesNotice t={t} />
        <RoleSelector t={t} roles={roles} selectedRole={selectedRole} onSelectRole={onSelectRole} />
        <RoleSummary t={t} activeRole={activeRole} />
        <PermissionGroups t={t} activeRole={activeRole} groups={groups} />
      </div>
    </div>
  );
}

interface RolePermissionsContentProps {
  t: TranslationFn;
  isLoading: boolean;
  isError: boolean;
  activeRole?: AdminSchoolRolePermission;
  groups: readonly AdminSchoolPermissionGroup[];
  roles: readonly AdminSchoolRolePermission[];
  selectedRole: AdminSchoolUserRole;
  onRetry: () => void;
  onSelectRole: (role: AdminSchoolUserRole) => void;
}

function LoadingPermissions({ t }: { t: TranslationFn }) {
  return (
    <CenteredState>
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      <p className="text-sm">{t("admin_ops.loading_permissions", "Loading permissions")}</p>
    </CenteredState>
  );
}

function PermissionLoadError({ t, onRetry }: { t: TranslationFn; onRetry: () => void }) {
  return (
    <CenteredState className="text-center">
      <AlertCircle className="h-9 w-9 text-rose-500" />
      <p className="text-sm text-gray-600">
        {t("admin_ops.permissions_load_error", "Could not load role permissions.")}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
      >
        {t("common.retry", "Retry")}
      </button>
    </CenteredState>
  );
}

function EmptyPermissions({ t }: { t: TranslationFn }) {
  return (
    <CenteredState className="text-center text-gray-500">
      <ShieldCheck className="h-9 w-9 text-gray-300" />
      <p className="text-sm">
        {t("admin_ops.no_permissions_configured", "No role permissions are configured.")}
      </p>
    </CenteredState>
  );
}

function CenteredState({ children, className = "text-gray-500" }: CenteredStateProps) {
  return (
    <div className={`flex-1 overflow-y-auto p-6 ${className}`}>
      <div className="flex flex-col items-center justify-center gap-3 py-14">{children}</div>
    </div>
  );
}

interface CenteredStateProps {
  children: ReactNode;
  className?: string;
}

function SystemRolesNotice({ t }: { t: TranslationFn }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-3">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
      <p className="text-xs text-blue-700">
        {t(
          "admin_ops.system_roles_info",
          "Roles are system-defined. Assign users to the appropriate role when creating or editing their account.",
        )}
      </p>
    </div>
  );
}

function RoleSelector({ t, roles, selectedRole, onSelectRole }: RoleSelectorProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {roles.map((role) => (
        <button
          key={role.role}
          type="button"
          aria-pressed={selectedRole === role.role}
          onClick={() => onSelectRole(role.role)}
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
  );
}

interface RoleSelectorProps {
  t: TranslationFn;
  roles: readonly AdminSchoolRolePermission[];
  selectedRole: AdminSchoolUserRole;
  onSelectRole: (role: AdminSchoolUserRole) => void;
}

function RoleSummary({
  t,
  activeRole,
}: {
  t: TranslationFn;
  activeRole: AdminSchoolRolePermission;
}) {
  return (
    <div className="rounded-xl bg-gray-50 p-4">
      <h3 className="mb-1 text-sm font-semibold capitalize text-gray-900">
        {t(`admin_ops.role_${activeRole.role}`, activeRole.role)}
      </h3>
      <p className="text-xs text-gray-500">
        {t(`admin_ops.role_${activeRole.role}_description`, activeRole.description)}
      </p>
    </div>
  );
}

function PermissionGroups({ t, activeRole, groups }: PermissionGroupsProps) {
  const grantedPermissions = useMemo(
    () => new Set<AdminSchoolPermissionCode>(activeRole.permissions),
    [activeRole.permissions],
  );

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <PermissionGroupCard
          key={group.key}
          t={t}
          group={group}
          grantedPermissions={grantedPermissions}
        />
      ))}
    </div>
  );
}

interface PermissionGroupsProps {
  t: TranslationFn;
  activeRole: AdminSchoolRolePermission;
  groups: readonly AdminSchoolPermissionGroup[];
}

function PermissionGroupCard({ t, group, grantedPermissions }: PermissionGroupCardProps) {
  const grantedCount = group.permissions.filter((permission) =>
    grantedPermissions.has(permission),
  ).length;

  return (
    <div className="rounded-xl border border-gray-100 p-4">
      <div className="mb-2 flex items-center gap-2">
        <div
          className={`h-2 w-2 rounded-full ${getPermissionStatusClass(
            grantedCount,
            group.permissions.length,
          )}`}
        />
        <span className="text-sm font-semibold text-gray-800">
          {t(`admin_ops.permission_group_${group.key}`, group.label)}
        </span>
        <span className="ms-auto text-xs text-gray-400">
          {grantedCount}/{group.permissions.length}
        </span>
      </div>
      <PermissionRows t={t} group={group} grantedPermissions={grantedPermissions} />
    </div>
  );
}

interface PermissionGroupCardProps {
  t: TranslationFn;
  group: AdminSchoolPermissionGroup;
  grantedPermissions: ReadonlySet<AdminSchoolPermissionCode>;
}

function PermissionRows({ t, group, grantedPermissions }: PermissionGroupCardProps) {
  return (
    <div className="grid grid-cols-2 gap-2 ps-4">
      {group.permissions.map((permission) => (
        <PermissionRow
          key={permission}
          t={t}
          permission={permission}
          granted={grantedPermissions.has(permission)}
        />
      ))}
    </div>
  );
}

function PermissionRow({ t, permission, granted }: PermissionRowProps) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`flex h-3.5 w-3.5 items-center justify-center rounded border ${
          granted ? "border-indigo-500 bg-indigo-500 text-white" : "border-gray-300 bg-gray-100"
        }`}
      >
        {granted ? <Check className="h-2.5 w-2.5" /> : null}
      </div>
      <span className={`text-xs ${granted ? "text-gray-700" : "text-gray-400"}`}>
        {t(`admin_ops.permission_${permission}`, formatPermissionLabel(permission))}
      </span>
    </div>
  );
}

interface PermissionRowProps {
  t: TranslationFn;
  permission: AdminSchoolPermissionCode;
  granted: boolean;
}

function getPermissionStatusClass(grantedCount: number, permissionCount: number) {
  if (grantedCount === permissionCount) return "bg-emerald-500";
  if (grantedCount > 0) return "bg-amber-400";
  return "bg-gray-300";
}

function RolePermissionsFooter({ t, onClose }: { t: TranslationFn; onClose: () => void }) {
  return (
    <div className="flex shrink-0 items-center justify-end gap-3 border-t border-gray-100 p-6">
      <button
        type="button"
        onClick={onClose}
        className="rounded-xl bg-gray-100 px-5 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
      >
        {t("common.close", "Close")}
      </button>
    </div>
  );
}
