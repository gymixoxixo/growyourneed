import {
  ChevronLeft,
  ChevronRight,
  Edit2,
  Eye,
  Loader2,
  type LucideIcon,
  RefreshCw,
  Search,
  Send,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminInvitation,
  type AdminSchoolUser,
  type AdminSchoolUserRole,
  type AdminUsersPagination,
  adminSchoolUserRoles,
  isAdminSchoolUserRole,
} from "../../../../../shared/admin-users";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useCreateInvitation,
  useInvitations,
  useResendInvitation,
  useRevokeInvitation,
} from "../../../../hooks/admin-school/useInvitations";
import { useDeleteUser, useUsers } from "../../../../hooks/admin-school/useUsers";
import AddUserModal from "./AddUserModal";
import EditUserModal from "./EditUserModal";
import RolePermissionsModal from "./RolePermissionsModal";

type TranslationFn = ReturnType<typeof useTranslation>["t"];
type ManagedAdminUser = AdminSchoolUser & { role: AdminSchoolUserRole };
type RoleFilter = AdminSchoolUserRole | "all";

type UsersSummaryItem = {
  key: string;
  label: string;
  value: number;
  icon: LucideIcon;
  iconClassName: string;
  ringClassName: string;
  bgClassName: string;
};

const ROLES = [...adminSchoolUserRoles];
const ROLE_COLORS: Record<AdminSchoolUserRole, string> = {
  teacher: "bg-blue-50 text-blue-700 border-blue-200",
  parent: "bg-amber-50 text-amber-700 border-amber-200",
  student: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const TABS = [
  { key: "users", label: "Users", icon: Users },
  { key: "invitations", label: "Invitations", icon: Send },
  { key: "roles", label: "Roles", icon: Shield },
] as const;

type TabKey = (typeof TABS)[number]["key"];

interface UsersUiState {
  activeTab: TabKey;
  search: string;
  roleFilter: RoleFilter;
  page: number;
  showAddUser: boolean;
  showRolePermissions: boolean;
  detailUser: ManagedAdminUser | null;
  editUser: ManagedAdminUser | null;
  deleteTarget: string | null;
  inviteEmail: string;
  inviteRole: AdminSchoolUserRole;
}

const initialUsersUiState: UsersUiState = {
  activeTab: "users",
  search: "",
  roleFilter: "all",
  page: 1,
  showAddUser: false,
  showRolePermissions: false,
  detailUser: null,
  editUser: null,
  deleteTarget: null,
  inviteEmail: "",
  inviteRole: "teacher",
};

export default function UsersPage() {
  const { t } = useTranslation();
  const controller = useUsersPageController(t);

  if (controller.isLoading) return <UsersLoadingState />;
  if (controller.isError) return <ErrorState />;

  return <UsersPageShell t={t} controller={controller} />;
}

function useUsersPageController(t: TranslationFn): UsersPageController {
  const [ui, setUi] = useState<UsersUiState>(initialUsersUiState);
  const usersQuery = useUsers({
    role: ui.roleFilter === "all" ? undefined : ui.roleFilter,
    search: ui.search || undefined,
    page: ui.page,
    limit: 25,
  });
  const invitationsQuery = useInvitations();
  const mutations = useUsersMutations();
  const users = useManagedUsers(usersQuery.data?.data);
  const invitations = invitationsQuery.data ?? [];
  const summaryItems = useUsersSummaryItems(
    t,
    useUsersStats(users, usersQuery.data?.pagination, invitations),
  );
  const uiActions = useUsersUiActions(setUi);
  const mutationActions = useUsersMutationActions(t, ui, uiActions, mutations);

  return {
    ui,
    users,
    invitations,
    summaryItems,
    pagination: usersQuery.data?.pagination,
    isLoading: usersQuery.isLoading,
    isError: usersQuery.isError,
    isInvitationsLoading: invitationsQuery.isLoading,
    isCreatingInvitation: mutations.createInvitation.isPending,
    isDeletingUser: mutations.deleteUser.isPending,
    ...uiActions,
    ...mutationActions,
  };
}

function useUsersMutations() {
  return {
    deleteUser: useDeleteUser(),
    createInvitation: useCreateInvitation(),
    resendInvitation: useResendInvitation(),
    revokeInvitation: useRevokeInvitation(),
  };
}

function useManagedUsers(users?: AdminSchoolUser[]) {
  return useMemo<ManagedAdminUser[]>(
    () =>
      (users ?? []).filter((user): user is ManagedAdminUser => isAdminSchoolUserRole(user.role)),
    [users],
  );
}

function useUsersStats(
  users: ManagedAdminUser[],
  pagination: AdminUsersPagination | undefined,
  invitations: AdminInvitation[],
) {
  return useMemo(
    () => ({
      total: pagination?.total ?? users.length,
      teachers: users.filter((user) => user.role === "teacher").length,
      students: users.filter((user) => user.role === "student").length,
      pendingInvites: invitations.filter((invitation) => invitation.status === "pending").length,
    }),
    [users, pagination, invitations],
  );
}

function useUsersSummaryItems(t: TranslationFn, stats: UsersStats) {
  return useMemo<UsersSummaryItem[]>(
    () => [
      buildSummaryItem("total", t("admin_ops.total_users", "Total Users"), stats.total, Users),
      buildSummaryItem("teachers", t("admin_ops.teachers", "Teachers"), stats.teachers, Shield),
      buildSummaryItem("students", t("admin_ops.students", "Students"), stats.students, UserPlus),
      buildSummaryItem(
        "pending",
        t("admin_ops.pending_invitations", "Pending Invites"),
        stats.pendingInvites,
        Send,
      ),
    ],
    [t, stats],
  );
}

type UsersStats = {
  total: number;
  teachers: number;
  students: number;
  pendingInvites: number;
};

function buildSummaryItem(key: string, label: string, value: number, icon: LucideIcon) {
  const palette = getSummaryPalette(key);
  return { key, label, value, icon, ...palette };
}

function getSummaryPalette(key: string) {
  if (key === "teachers") return summaryPalette("text-sky-600", "ring-sky-100", "bg-sky-50");
  if (key === "students") {
    return summaryPalette("text-emerald-600", "ring-emerald-100", "bg-emerald-50");
  }
  if (key === "pending") return summaryPalette("text-amber-600", "ring-amber-100", "bg-amber-50");
  return summaryPalette("text-indigo-600", "ring-indigo-100", "bg-indigo-50");
}

function summaryPalette(iconClassName: string, ringClassName: string, bgClassName: string) {
  return { iconClassName, ringClassName, bgClassName };
}

function useUsersUiActions(setUi: React.Dispatch<React.SetStateAction<UsersUiState>>) {
  const updateUi = (patch: Partial<UsersUiState>) => setUi((current) => ({ ...current, ...patch }));

  return {
    setActiveTab: (activeTab: TabKey) => updateUi({ activeTab }),
    setShowAddUser: (showAddUser: boolean) => updateUi({ showAddUser }),
    setShowRolePermissions: (showRolePermissions: boolean) => updateUi({ showRolePermissions }),
    setDetailUser: (detailUser: ManagedAdminUser | null) => updateUi({ detailUser }),
    setEditUser: (editUser: ManagedAdminUser | null) => updateUi({ editUser }),
    setDeleteTarget: (deleteTarget: string | null) => updateUi({ deleteTarget }),
    setInviteEmail: (inviteEmail: string) => updateUi({ inviteEmail }),
    setInviteRole: (inviteRole: AdminSchoolUserRole) => updateUi({ inviteRole }),
    setPage: (page: number) => updateUi({ page }),
    handleSearch: (search: string) => updateUi({ search, page: 1 }),
    handleRoleFilter: (role: AdminSchoolUserRole) =>
      setUi((current) => ({
        ...current,
        roleFilter: current.roleFilter === role ? "all" : role,
        page: 1,
      })),
  };
}

function useUsersMutationActions(
  t: TranslationFn,
  ui: UsersUiState,
  uiActions: UsersUiActions,
  mutations: UsersMutations,
) {
  const handleDeleteUser = async () => {
    if (!ui.deleteTarget) return;
    try {
      await mutations.deleteUser.mutateAsync(ui.deleteTarget);
      if (ui.detailUser?.id === ui.deleteTarget) uiActions.setDetailUser(null);
    } finally {
      uiActions.setDeleteTarget(null);
    }
  };

  return {
    handleDeleteUser,
    handleInvite: createInviteHandler(t, ui, uiActions, mutations),
    handleResendInvitation: createInvitationRetryHandler(t, mutations.resendInvitation),
    handleRevokeInvitation: createInvitationRetryHandler(t, mutations.revokeInvitation, "revoked"),
  };
}

function createInviteHandler(
  t: TranslationFn,
  ui: UsersUiState,
  uiActions: UsersUiActions,
  mutations: UsersMutations,
) {
  return async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ui.inviteEmail.trim()) return;
    try {
      await mutations.createInvitation.mutateAsync({ email: ui.inviteEmail, role: ui.inviteRole });
      toast.success(t("admin_ops.invitation_sent", "Invitation sent"));
      uiActions.setInviteEmail("");
    } catch {
      toast.error(t("admin_ops.invitation_failed", "Failed to send invitation"));
    }
  };
}

function createInvitationRetryHandler(
  t: TranslationFn,
  mutation: { mutateAsync: (id: string) => Promise<unknown> },
  successKey: "resent" | "revoked" = "resent",
) {
  return async (id: string) => {
    try {
      await mutation.mutateAsync(id);
      toast.success(t(`admin_ops.${successKey}`, successKey === "resent" ? "Resent" : "Revoked"));
    } catch {
      toast.error(t("common.failed", "Failed"));
    }
  };
}

type UsersMutations = ReturnType<typeof useUsersMutations>;
type UsersUiActions = ReturnType<typeof useUsersUiActions>;
type UsersMutationActions = ReturnType<typeof useUsersMutationActions>;

interface UsersPageController extends UsersUiActions, UsersMutationActions {
  ui: UsersUiState;
  users: ManagedAdminUser[];
  invitations: AdminInvitation[];
  summaryItems: UsersSummaryItem[];
  pagination?: AdminUsersPagination;
  isLoading: boolean;
  isError: boolean;
  isInvitationsLoading: boolean;
  isCreatingInvitation: boolean;
  isDeletingUser: boolean;
}

function UsersLoadingState() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function UsersPageShell({ t, controller }: { t: TranslationFn; controller: UsersPageController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <UsersSummaryHeader t={t} controller={controller} />
      <UsersContentCard t={t} controller={controller} />
      <UserDetailDrawer t={t} controller={controller} />
      <UsersModalHost t={t} controller={controller} />
    </motion.div>
  );
}

function UsersSummaryHeader({ t, controller }: UsersControllerProps) {
  return (
    <div className="flex shrink-0 flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
      <SummaryChipStrip
        items={controller.summaryItems.map(toSummaryChip)}
        leading={TABS.map((tab) => (
          <TabButton
            key={tab.key}
            t={t}
            tab={tab}
            activeTab={controller.ui.activeTab}
            onSelect={controller.setActiveTab}
          />
        ))}
      />
    </div>
  );
}

interface UsersControllerProps {
  t: TranslationFn;
  controller: UsersPageController;
}

function toSummaryChip(item: UsersSummaryItem) {
  return {
    key: item.key,
    label: item.label,
    value: item.value,
    icon: item.icon,
    iconClassName: item.iconClassName,
    iconContainerClassName: item.bgClassName,
    surfaceClassName: item.ringClassName,
  };
}

function TabButton({ t, tab, activeTab, onSelect }: TabButtonProps) {
  const active = activeTab === tab.key;
  return (
    <button
      type="button"
      onClick={() => onSelect(tab.key)}
      className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-all ${
        active
          ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
          : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
      }`}
    >
      <tab.icon className="h-4 w-4" />
      {t(`admin_ops.tab_${tab.key}`, tab.label)}
    </button>
  );
}

interface TabButtonProps {
  t: TranslationFn;
  tab: (typeof TABS)[number];
  activeTab: TabKey;
  onSelect: (tab: TabKey) => void;
}

function UsersContentCard({ t, controller }: UsersControllerProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
      {controller.ui.activeTab === "users" ? <UsersTab t={t} controller={controller} /> : null}
      {controller.ui.activeTab === "invitations" ? (
        <InvitationsTab t={t} controller={controller} />
      ) : null}
      {controller.ui.activeTab === "roles" ? <RolesTab t={t} controller={controller} /> : null}
    </div>
  );
}

function UsersTab({ t, controller }: UsersControllerProps) {
  return (
    <>
      <UsersTabHeader
        t={t}
        total={controller.pagination?.total ?? 0}
        onAddUser={controller.setShowAddUser}
      />
      <RoleFilters
        roleFilter={controller.ui.roleFilter}
        onToggleRole={controller.handleRoleFilter}
      />
      <UserSearch t={t} search={controller.ui.search} onSearch={controller.handleSearch} />
      <UsersTable t={t} users={controller.users} controller={controller} />
      <UsersPagination t={t} controller={controller} />
    </>
  );
}

function UsersTabHeader({
  t,
  total,
  onAddUser,
}: {
  t: TranslationFn;
  total: number;
  onAddUser: (open: boolean) => void;
}) {
  return (
    <div className="mb-5 flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h2 className="text-xl font-bold text-gray-900">
          {t("admin_ops.users", "User Management")}
        </h2>
        <p className="mt-0.5 text-sm text-gray-500">
          {total} {t("admin_ops.total_users", "users")}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onAddUser(true)}
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700"
      >
        <UserPlus className="h-4 w-4" /> {t("admin_ops.add_user", "Add User")}
      </button>
    </div>
  );
}

function RoleFilters({ roleFilter, onToggleRole }: RoleFiltersProps) {
  return (
    <div className="mb-5 flex shrink-0 flex-wrap gap-2">
      {ROLES.map((role) => (
        <button
          key={role}
          type="button"
          onClick={() => onToggleRole(role)}
          className={`${ROLE_COLORS[role]} cursor-pointer rounded-xl border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-all ${
            roleFilter === role ? "shadow-sm ring-2 ring-indigo-400" : "hover:shadow-sm"
          }`}
        >
          {role}
        </button>
      ))}
    </div>
  );
}

interface RoleFiltersProps {
  roleFilter: RoleFilter;
  onToggleRole: (role: AdminSchoolUserRole) => void;
}

function UserSearch({ t, search, onSearch }: UserSearchProps) {
  return (
    <div className="mb-4 shrink-0">
      <div className="relative">
        <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          aria-label={t("admin_ops.search_users", "Search users...")}
          placeholder={t("admin_ops.search_users", "Search users...")}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 ps-10 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
    </div>
  );
}

interface UserSearchProps {
  t: TranslationFn;
  search: string;
  onSearch: (value: string) => void;
}

function UsersTable({ t, users, controller }: UsersTableProps) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
      <table className="w-full border-collapse text-start">
        <UsersTableHead t={t} />
        <tbody className="divide-y divide-gray-100">
          {users.length > 0 ? (
            users.map((user) => <UserRow key={user.id} t={t} user={user} controller={controller} />)
          ) : (
            <EmptyUsersRow t={t} />
          )}
        </tbody>
      </table>
    </div>
  );
}

interface UsersTableProps {
  t: TranslationFn;
  users: ManagedAdminUser[];
  controller: UsersPageController;
}

function UsersTableHead({ t }: { t: TranslationFn }) {
  return (
    <thead className="sticky top-0 z-10 bg-gray-50/50 backdrop-blur-sm">
      <tr>
        <TableHeader>{t("common.user", "User")}</TableHeader>
        <TableHeader className="hidden md:table-cell">{t("common.email", "Email")}</TableHeader>
        <TableHeader>{t("common.role", "Role")}</TableHeader>
        <TableHeader className="hidden lg:table-cell">{t("common.phone", "Phone")}</TableHeader>
        <TableHeader>{t("common.actions", "Actions")}</TableHeader>
      </tr>
    </thead>
  );
}

function TableHeader({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={`border-b border-gray-100 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 ${className}`}
    >
      {children}
    </th>
  );
}

function UserRow({ t, user, controller }: UserRowProps) {
  return (
    <tr className="transition-colors hover:bg-gray-50/50">
      <td className="px-4 py-3">
        <UserIdentity user={user} />
      </td>
      <td className="hidden px-4 py-3 text-sm text-gray-600 md:table-cell">{user.email}</td>
      <td className="px-4 py-3">
        <RoleBadge role={user.role} />
      </td>
      <td className="hidden px-4 py-3 text-sm text-gray-500 lg:table-cell">{user.phone || "-"}</td>
      <td className="px-4 py-3">
        <UserRowActions t={t} user={user} controller={controller} />
      </td>
    </tr>
  );
}

interface UserRowProps {
  t: TranslationFn;
  user: ManagedAdminUser;
  controller: UsersPageController;
}

function UserIdentity({ user }: { user: ManagedAdminUser }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
        {(user.name || user.email)?.[0]?.toUpperCase()}
      </div>
      <div>
        <div className="text-sm font-medium text-gray-900">{user.name || "-"}</div>
        <div className="text-xs text-gray-400 md:hidden">{user.email}</div>
      </div>
    </div>
  );
}

function RoleBadge({ role }: { role: AdminSchoolUserRole }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${ROLE_COLORS[role]}`}
    >
      {role}
    </span>
  );
}

function UserRowActions({ t, user, controller }: UserRowProps) {
  return (
    <div className="flex items-center gap-1">
      <IconActionButton
        label={t("common.view", "View")}
        onClick={() => controller.setDetailUser(user)}
        icon={Eye}
      />
      <IconActionButton
        label={t("common.edit", "Edit")}
        onClick={() => controller.setEditUser(user)}
        icon={Edit2}
        className="hover:bg-blue-50"
        iconClassName="text-blue-500"
      />
      <IconActionButton
        label={t("common.delete", "Delete")}
        onClick={() => controller.setDeleteTarget(user.id)}
        icon={Trash2}
        className="hover:bg-red-50"
        iconClassName="text-red-400"
      />
    </div>
  );
}

function IconActionButton({
  label,
  onClick,
  icon: Icon,
  className = "hover:bg-gray-100",
  iconClassName = "text-gray-500",
}: IconActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg p-1.5 ${className}`}
      title={label}
      aria-label={label}
    >
      <Icon className={`h-4 w-4 ${iconClassName}`} />
    </button>
  );
}

interface IconActionButtonProps {
  label: string;
  onClick: () => void;
  icon: LucideIcon;
  className?: string;
  iconClassName?: string;
}

function EmptyUsersRow({ t }: { t: TranslationFn }) {
  return (
    <tr>
      <td colSpan={5} className="py-12 text-center text-gray-400">
        {t("admin_ops.no_users", "No users found")}
      </td>
    </tr>
  );
}

function UsersPagination({ t, controller }: UsersControllerProps) {
  const pagination = controller.pagination;
  if (!pagination || pagination.totalPages <= 1) return null;

  return (
    <div className="mt-4 flex shrink-0 items-center justify-between">
      <p className="text-sm text-gray-500">
        {t("common.page", "Page")} {pagination.page} {t("common.of", "of")} {pagination.totalPages}
      </p>
      <div className="flex gap-1">
        <PageButton
          label={t("common.previous", "Previous")}
          disabled={controller.ui.page <= 1}
          onClick={() => controller.setPage(Math.max(1, controller.ui.page - 1))}
          icon={ChevronLeft}
        />
        <PageButton
          label={t("common.next", "Next")}
          disabled={controller.ui.page >= pagination.totalPages}
          onClick={() =>
            controller.setPage(Math.min(pagination.totalPages, controller.ui.page + 1))
          }
          icon={ChevronRight}
        />
      </div>
    </div>
  );
}

function PageButton({ label, disabled, onClick, icon: Icon }: PageButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="rounded-lg p-2 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-30"
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

interface PageButtonProps {
  label: string;
  disabled: boolean;
  onClick: () => void;
  icon: LucideIcon;
}

function InvitationsTab({ t, controller }: UsersControllerProps) {
  return (
    <>
      <SectionHeader
        title={t("admin_ops.invitations", "Invitations")}
        description={t("admin_ops.invite_desc", "Invite new users to join your school")}
      />
      <InviteForm t={t} controller={controller} />
      <InvitationsTable t={t} controller={controller} />
    </>
  );
}

function SectionHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-5 shrink-0">
      <h2 className="text-xl font-bold text-gray-900">{title}</h2>
      <p className="mt-0.5 text-sm text-gray-500">{description}</p>
    </div>
  );
}

function InviteForm({ t, controller }: UsersControllerProps) {
  return (
    <form onSubmit={controller.handleInvite} className="mb-6 flex shrink-0 gap-2">
      <input
        type="email"
        aria-label={t("admin_ops.email_placeholder", "Email address...")}
        placeholder={t("admin_ops.email_placeholder", "Email address...")}
        required
        value={controller.ui.inviteEmail}
        onChange={(event) => controller.setInviteEmail(event.target.value)}
        className="flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <InviteRoleSelect t={t} controller={controller} />
      <button
        type="submit"
        disabled={controller.isCreatingInvitation}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700 disabled:opacity-50"
      >
        <Send className="h-4 w-4" /> {t("admin_ops.invite", "Invite")}
      </button>
    </form>
  );
}

function InviteRoleSelect({ t, controller }: UsersControllerProps) {
  return (
    <select
      aria-label={t("common.role", "Role")}
      value={controller.ui.inviteRole}
      onChange={(event) =>
        controller.setInviteRole(
          isAdminSchoolUserRole(event.target.value) ? event.target.value : "teacher",
        )
      }
      className="cursor-pointer rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm"
    >
      {ROLES.map((role) => (
        <option key={role} value={role}>
          {role}
        </option>
      ))}
    </select>
  );
}

function InvitationsTable({ t, controller }: UsersControllerProps) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
      <table className="w-full border-collapse text-start">
        <InvitationsTableHead t={t} />
        <tbody className="divide-y divide-gray-100">
          <InvitationTableBody t={t} controller={controller} />
        </tbody>
      </table>
    </div>
  );
}

function InvitationsTableHead({ t }: { t: TranslationFn }) {
  return (
    <thead className="sticky top-0 z-10 bg-gray-50/50">
      <tr>
        <TableHeader>{t("common.email", "Email")}</TableHeader>
        <TableHeader>{t("common.role", "Role")}</TableHeader>
        <TableHeader>{t("common.status", "Status")}</TableHeader>
        <TableHeader>{t("common.actions", "Actions")}</TableHeader>
      </tr>
    </thead>
  );
}

function InvitationTableBody({ t, controller }: UsersControllerProps) {
  if (controller.isInvitationsLoading) return <InvitationsLoadingRow />;
  if (controller.invitations.length === 0) return <EmptyInvitationsRow t={t} />;

  return (
    <>
      {controller.invitations.map((invitation) => (
        <InvitationRow key={invitation.id} t={t} invitation={invitation} controller={controller} />
      ))}
    </>
  );
}

function InvitationsLoadingRow() {
  return (
    <tr>
      <td colSpan={4} className="py-12 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-indigo-500" />
      </td>
    </tr>
  );
}

function EmptyInvitationsRow({ t }: { t: TranslationFn }) {
  return (
    <tr>
      <td colSpan={4} className="py-12 text-center text-gray-400">
        {t("admin_ops.no_invitations", "No invitations sent yet")}
      </td>
    </tr>
  );
}

function InvitationRow({ t, invitation, controller }: InvitationRowProps) {
  return (
    <tr className="hover:bg-gray-50/50">
      <td className="px-4 py-3 text-sm font-medium text-gray-900">{invitation.email}</td>
      <td className="px-4 py-3">
        <RoleBadge role={invitation.role} />
      </td>
      <td className="px-4 py-3">
        <InvitationStatus status={invitation.status || "pending"} />
      </td>
      <td className="px-4 py-3">
        <InvitationActions t={t} invitation={invitation} controller={controller} />
      </td>
    </tr>
  );
}

interface InvitationRowProps {
  t: TranslationFn;
  invitation: AdminInvitation;
  controller: UsersPageController;
}

function InvitationStatus({ status }: { status: AdminInvitation["status"] }) {
  return (
    <span className={`text-xs font-medium ${getInvitationStatusClass(status)}`}>{status}</span>
  );
}

function getInvitationStatusClass(status: AdminInvitation["status"]) {
  if (status === "accepted") return "text-emerald-600";
  if (status === "expired") return "text-rose-600";
  return "text-amber-600";
}

function InvitationActions({ t, invitation, controller }: InvitationRowProps) {
  return (
    <div className="flex gap-1">
      <IconActionButton
        label={t("admin_ops.resend", "Resend")}
        onClick={() => {
          controller.handleResendInvitation(invitation.id);
        }}
        icon={RefreshCw}
      />
      <IconActionButton
        label={t("admin_ops.revoke", "Revoke")}
        onClick={() => {
          controller.handleRevokeInvitation(invitation.id);
        }}
        icon={Trash2}
        className="hover:bg-red-50"
        iconClassName="text-red-400"
      />
    </div>
  );
}

function RolesTab({ t, controller }: UsersControllerProps) {
  return (
    <>
      <RolesTabHeader t={t} onViewPermissions={() => controller.setShowRolePermissions(true)} />
      <div className="grid grid-cols-1 gap-4 overflow-y-auto pb-4 md:grid-cols-2 lg:grid-cols-3">
        {ROLES.map((role) => (
          <RoleCard key={role} t={t} role={role} />
        ))}
      </div>
    </>
  );
}

function RolesTabHeader({
  t,
  onViewPermissions,
}: {
  t: TranslationFn;
  onViewPermissions: () => void;
}) {
  return (
    <div className="mb-5 flex shrink-0 items-center justify-between">
      <SectionHeader
        title={t("admin_ops.roles_permissions", "Roles & Permissions")}
        description={t("admin_ops.access_control", "Manage access control")}
      />
      <button
        type="button"
        onClick={onViewPermissions}
        className="flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700"
      >
        <Shield className="h-4 w-4" /> {t("admin_ops.view_permissions", "View Permissions")}
      </button>
    </div>
  );
}

function RoleCard({ t, role }: { t: TranslationFn; role: AdminSchoolUserRole }) {
  return (
    <div
      className={`rounded-2xl border p-5 transition-shadow hover:shadow-md ${ROLE_COLORS[role]}`}
    >
      <div className="mb-3 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/50">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-bold capitalize text-gray-900">{role}</h3>
          <span className="text-xs">{t("admin_ops.system_role", "System role")}</span>
        </div>
      </div>
      <p className="text-xs text-gray-600">
        {t(
          "admin_ops.system_role_desc",
          "System-defined role with standard permissions for {{role}}s.",
          { role },
        )}
      </p>
    </div>
  );
}

function UserDetailDrawer({ t, controller }: UsersControllerProps) {
  const user = controller.ui.detailUser;
  if (!user) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        tabIndex={-1}
        aria-label={t("common.close", "Close")}
        onClick={() => controller.setDetailUser(null)}
        className="absolute inset-0 bg-black/30"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-user-detail-title"
        className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
      >
        <UserDetailHeader t={t} user={user} onClose={() => controller.setDetailUser(null)} />
        <UserDetailBody t={t} user={user} controller={controller} />
      </aside>
    </div>
  );
}

function UserDetailHeader({ t, user, onClose }: UserDetailHeaderProps) {
  return (
    <div className="border-b bg-linear-to-r from-indigo-600 to-purple-600 p-6 text-white">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="admin-user-detail-title" className="text-lg font-bold">
          {t("admin_ops.user_details", "User Details")}
        </h2>
        <button type="button" onClick={onClose} className="rounded-xl p-2 hover:bg-white/10">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-lg font-bold">
          {(user.name || user.email)?.[0]?.toUpperCase()}
        </div>
        <div>
          <div className="text-xl font-bold">{user.name || t("common.unnamed", "Unnamed")}</div>
          <div className="text-sm text-white/70">{user.email}</div>
        </div>
      </div>
    </div>
  );
}

interface UserDetailHeaderProps {
  t: TranslationFn;
  user: ManagedAdminUser;
  onClose: () => void;
}

function UserDetailBody({ t, user, controller }: UserRowProps) {
  return (
    <div className="space-y-4 p-6">
      <div className="grid grid-cols-2 gap-4">
        <UserDetailRole t={t} role={user.role} />
        <UserDetailPhone t={t} phone={user.phone} />
      </div>
      <div className="text-xs text-gray-400">
        {t("common.joined", "Joined")}: {formatJoinedDate(user.created_at)}
      </div>
      <UserDetailActions t={t} user={user} controller={controller} />
    </div>
  );
}

function UserDetailRole({ t, role }: { t: TranslationFn; role: AdminSchoolUserRole }) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium uppercase text-gray-400">
        {t("common.role", "Role")}
      </div>
      <RoleBadge role={role} />
    </div>
  );
}

function UserDetailPhone({ t, phone }: { t: TranslationFn; phone: string | null }) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium uppercase text-gray-400">
        {t("common.phone", "Phone")}
      </div>
      <div className="text-sm font-medium text-gray-900">{phone || "-"}</div>
    </div>
  );
}

function formatJoinedDate(value: string) {
  return value ? new Date(value).toLocaleDateString() : "-";
}

function UserDetailActions({ t, user, controller }: UserRowProps) {
  return (
    <div className="flex gap-2 pt-2">
      <DrawerActionButton
        label={t("common.edit", "Edit")}
        icon={Edit2}
        onClick={() => {
          controller.setEditUser(user);
          controller.setDetailUser(null);
        }}
        className="bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
      />
      <DrawerActionButton
        label={t("common.delete", "Delete")}
        icon={Trash2}
        onClick={() => {
          controller.setDeleteTarget(user.id);
          controller.setDetailUser(null);
        }}
        className="bg-red-50 text-red-600 hover:bg-red-100"
      />
    </div>
  );
}

function DrawerActionButton({ label, icon: Icon, onClick, className }: DrawerActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-colors ${className}`}
    >
      <Icon className="h-4 w-4" /> {label}
    </button>
  );
}

interface DrawerActionButtonProps {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  className: string;
}

function UsersModalHost({ t, controller }: UsersControllerProps) {
  return (
    <>
      {controller.ui.showAddUser ? (
        <AddUserModal
          isOpen={controller.ui.showAddUser}
          onClose={() => controller.setShowAddUser(false)}
        />
      ) : null}
      {controller.ui.editUser ? (
        <EditUserModal
          key={controller.ui.editUser.id}
          isOpen={Boolean(controller.ui.editUser)}
          onClose={() => controller.setEditUser(null)}
          user={controller.ui.editUser}
        />
      ) : null}
      {controller.ui.showRolePermissions ? (
        <RolePermissionsModal
          isOpen={controller.ui.showRolePermissions}
          onClose={() => controller.setShowRolePermissions(false)}
        />
      ) : null}
      <ConfirmModal
        isOpen={Boolean(controller.ui.deleteTarget)}
        title={t("admin_ops.delete_user", "Delete User")}
        message={t("admin_ops.delete_user_confirm", "Are you sure? This action cannot be undone.")}
        onConfirm={controller.handleDeleteUser}
        onCancel={() => controller.setDeleteTarget(null)}
        loading={controller.isDeletingUser}
      />
    </>
  );
}
