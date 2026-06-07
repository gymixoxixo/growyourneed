import {
  ChevronLeft,
  ChevronRight,
  Edit2,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  Send,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useCreateInvitation,
  useInvitations,
  useResendInvitation,
  useRevokeInvitation,
} from "../../../../hooks/admin-school/useInvitations";
import {
  useDeleteUser,
  useUsers,
} from "../../../../hooks/admin-school/useUsers";
import {
  adminSchoolUserRoles,
  isAdminSchoolUserRole,
  type AdminSchoolUser,
  type AdminSchoolUserRole,
} from "../../../../../shared/admin-users";
import AddUserModal from "./AddUserModal";
import EditUserModal from "./EditUserModal";
import RolePermissionsModal from "./RolePermissionsModal";

type UsersSummaryItem = {
  key: string;
  label: string;
  value: number;
  icon: LucideIcon;
  iconClassName: string;
  ringClassName: string;
  bgClassName: string;
};
type ManagedAdminUser = AdminSchoolUser & { role: AdminSchoolUserRole };

const ROLES = [...adminSchoolUserRoles];
const ROLE_COLORS: Record<AdminSchoolUserRole, string> = {
  teacher: "bg-blue-50 text-blue-700 border-blue-200",
  parent: "bg-amber-50 text-amber-700 border-amber-200",
  student: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const getRoleColor = (role: AdminSchoolUserRole) => ROLE_COLORS[role];

const TABS = [
  { key: "users", label: "Users", icon: Users },
  { key: "invitations", label: "Invitations", icon: Send },
  { key: "roles", label: "Roles", icon: Shield },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function UsersPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabKey>("users");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<AdminSchoolUserRole | "all">(
    "all",
  );
  const [page, setPage] = useState(1);
  const [showAddUser, setShowAddUser] = useState(false);
  const [showRolePermissions, setShowRolePermissions] = useState(false);
  const [detailUser, setDetailUser] = useState<ManagedAdminUser | null>(null);
  const [editUser, setEditUser] = useState<ManagedAdminUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] =
    useState<AdminSchoolUserRole>("teacher");

  const {
    data: usersResponse,
    isLoading,
    isError,
  } = useUsers({
    role: roleFilter === "all" ? undefined : roleFilter,
    search: search || undefined,
    page,
    limit: 25,
  });
  const { data: invitations, isLoading: invLoading } = useInvitations();
  const deleteUser = useDeleteUser();
  const createInvitation = useCreateInvitation();
  const resendInvitation = useResendInvitation();
  const revokeInvitation = useRevokeInvitation();

  const users = useMemo<ManagedAdminUser[]>(
    () =>
      (usersResponse?.data ?? []).filter(
        (user): user is ManagedAdminUser => isAdminSchoolUserRole(user.role),
      ),
    [usersResponse],
  );
  const pagination = usersResponse?.pagination;

  const userStats = useMemo(() => {
    const total = pagination?.total ?? users.length;
    const teachers = users.filter((u) => u.role === "teacher").length;
    const students = users.filter((u) => u.role === "student").length;
    const pendingInvites =
      invitations?.filter((invitation) => invitation.status === "pending")
        .length ?? 0;
    return { total, teachers, students, pendingInvites };
  }, [users, pagination, invitations]);

  const summaryItems = useMemo<UsersSummaryItem[]>(
    () => [
      {
        key: "total",
        label: t("admin_ops.total_users", "Total Users"),
        value: userStats.total,
        icon: Users,
        iconClassName: "text-indigo-600",
        ringClassName: "ring-indigo-100",
        bgClassName: "bg-indigo-50",
      },
      {
        key: "teachers",
        label: t("admin_ops.teachers", "Teachers"),
        value: userStats.teachers,
        icon: Shield,
        iconClassName: "text-sky-600",
        ringClassName: "ring-sky-100",
        bgClassName: "bg-sky-50",
      },
      {
        key: "students",
        label: t("admin_ops.students", "Students"),
        value: userStats.students,
        icon: UserPlus,
        iconClassName: "text-emerald-600",
        ringClassName: "ring-emerald-100",
        bgClassName: "bg-emerald-50",
      },
      {
        key: "pending",
        label: t("admin_ops.pending_invitations", "Pending Invites"),
        value: userStats.pendingInvites,
        icon: Send,
        iconClassName: "text-amber-600",
        ringClassName: "ring-amber-100",
        bgClassName: "bg-amber-50",
      },
    ],
    [t, userStats],
  );

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    try {
      await deleteUser.mutateAsync(deleteTarget);
      if (detailUser?.id === deleteTarget) setDetailUser(null);
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    try {
      await createInvitation.mutateAsync({
        email: inviteEmail,
        role: inviteRole,
      });
      toast.success(t("admin_ops.invitation_sent", "Invitation sent"));
      setInviteEmail("");
    } catch {
      toast.error(
        t("admin_ops.invitation_failed", "Failed to send invitation"),
      );
    }
  };

  const handleRoleFilter = (role: AdminSchoolUserRole) => {
    setRoleFilter(roleFilter === role ? "all" : role);
    setPage(1);
  };

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <div className="flex shrink-0 flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <SummaryChipStrip
          items={summaryItems.map((item) => ({
            key: item.key,
            label: item.label,
            value: item.value,
            icon: item.icon,
            iconClassName: item.iconClassName,
            iconContainerClassName: item.bgClassName,
            surfaceClassName: item.ringClassName,
          }))}
          leading={TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-all ${activeTab === tab.key ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25" : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"}`}
            >
              <tab.icon className="h-4 w-4" />
              {t(`admin_ops.tab_${tab.key}`, tab.label)}
            </button>
          ))}
        />
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        {activeTab === "users" && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {t("admin_ops.users", "User Management")}
                </h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  {pagination?.total ?? 0} {t("admin_ops.total_users", "users")}
                </p>
              </div>
              <button
                onClick={() => setShowAddUser(true)}
                className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 flex items-center gap-2 cursor-pointer shrink-0"
              >
                <UserPlus className="w-4 h-4" />{" "}
                {t("admin_ops.add_user", "Add User")}
              </button>
            </div>

            <div className="flex flex-wrap gap-2 mb-5 shrink-0">
              {ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleRoleFilter(r)}
                  className={`${ROLE_COLORS[r]} border rounded-xl px-4 py-2 text-xs font-semibold uppercase tracking-wider cursor-pointer transition-all ${roleFilter === r ? "ring-2 ring-indigo-400 shadow-sm" : "hover:shadow-sm"}`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="mb-4 shrink-0">
              <div className="relative">
                <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder={t("admin_ops.search_users", "Search users...")}
                  value={search}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                  <tr>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("common.user", "User")}
                    </th>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden md:table-cell">
                      {t("common.email", "Email")}
                    </th>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("common.role", "Role")}
                    </th>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                      {t("common.phone", "Phone")}
                    </th>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("common.actions", "Actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {users.length > 0 ? (
                    users.map((u) => (
                      <tr
                        key={u.id}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold shrink-0">
                              {(u.name || u.email)?.[0]?.toUpperCase()}
                            </div>
                            <div>
                              <div className="font-medium text-gray-900 text-sm">
                                {u.name || "-"}
                              </div>
                              <div className="text-xs text-gray-400 md:hidden">
                                {u.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-sm text-gray-600 hidden md:table-cell">
                          {u.email}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${getRoleColor(u.role)}`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-sm text-gray-500 hidden lg:table-cell">
                          {u.phone || "-"}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => setDetailUser(u)}
                              className="p-1.5 hover:bg-gray-100 rounded-lg"
                              title={t("common.view", "View")}
                            >
                              <Eye className="w-4 h-4 text-gray-500" />
                            </button>
                            <button
                              onClick={() => setEditUser(u)}
                              className="p-1.5 hover:bg-blue-50 rounded-lg"
                              title={t("common.edit", "Edit")}
                            >
                              <Edit2 className="w-4 h-4 text-blue-500" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(u.id)}
                              className="p-1.5 hover:bg-red-50 rounded-lg"
                              title={t("common.delete", "Delete")}
                            >
                              <Trash2 className="w-4 h-4 text-red-400" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-12 text-center text-gray-400"
                      >
                        {t("admin_ops.no_users", "No users found")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div className="flex items-center justify-between mt-4 shrink-0">
                <p className="text-sm text-gray-500">
                  {t("common.page", "Page")} {pagination.page}{" "}
                  {t("common.of", "of")} {pagination.totalPages}
                </p>
                <div className="flex gap-1">
                  <button
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page <= 1}
                    className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      setPage(Math.min(pagination.totalPages, page + 1))
                    }
                    disabled={page >= pagination.totalPages}
                    className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === "invitations" && (
          <>
            <div className="mb-5 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                {t("admin_ops.invitations", "Invitations")}
              </h2>
              <p className="text-sm text-gray-500 mt-0.5">
                {t(
                  "admin_ops.invite_desc",
                  "Invite new users to join your school",
                )}
              </p>
            </div>
            <form onSubmit={handleInvite} className="flex gap-2 mb-6 shrink-0">
              <input
                type="email"
                placeholder={t(
                  "admin_ops.email_placeholder",
                  "Email address...",
                )}
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <select
                value={inviteRole}
                onChange={(e) =>
                  isAdminSchoolUserRole(e.target.value)
                    ? setInviteRole(e.target.value)
                    : setInviteRole("teacher")
                }
                className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={createInvitation.isPending}
                className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 disabled:opacity-50 flex items-center gap-2"
              >
                <Send className="w-4 h-4" /> {t("admin_ops.invite", "Invite")}
              </button>
            </form>
            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10">
                  <tr>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("common.email", "Email")}
                    </th>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("common.role", "Role")}
                    </th>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("common.status", "Status")}
                    </th>
                    <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("common.actions", "Actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {invLoading ? (
                    <tr>
                      <td colSpan={4} className="py-12 text-center">
                        <Loader2 className="w-6 h-6 text-indigo-500 animate-spin mx-auto" />
                      </td>
                    </tr>
                  ) : (invitations ?? []).length > 0 ? (
                    (invitations ?? []).map((inv) => (
                      <tr key={inv.id} className="hover:bg-gray-50/50">
                        <td className="py-3 px-4 text-sm font-medium text-gray-900">
                          {inv.email}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${getRoleColor(inv.role)}`}
                          >
                            {inv.role}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-medium ${inv.status === "accepted" ? "text-emerald-600" : inv.status === "expired" ? "text-rose-600" : "text-amber-600"}`}
                          >
                            {inv.status || "pending"}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex gap-1">
                            <button
                              onClick={() => {
                                resendInvitation
                                  .mutateAsync(inv.id)
                                  .then(() =>
                                    toast.success(
                                      t("admin_ops.resent", "Resent"),
                                    ),
                                  )
                                  .catch(() =>
                                    toast.error(t("common.failed", "Failed")),
                                  );
                              }}
                              className="p-1.5 hover:bg-gray-100 rounded-lg"
                              title={t("admin_ops.resend", "Resend")}
                            >
                              <RefreshCw className="w-4 h-4 text-gray-500" />
                            </button>
                            <button
                              onClick={() => {
                                revokeInvitation
                                  .mutateAsync(inv.id)
                                  .then(() =>
                                    toast.success(
                                      t("admin_ops.revoked", "Revoked"),
                                    ),
                                  )
                                  .catch(() =>
                                    toast.error(t("common.failed", "Failed")),
                                  );
                              }}
                              className="p-1.5 hover:bg-red-50 rounded-lg"
                              title={t("admin_ops.revoke", "Revoke")}
                            >
                              <Trash2 className="w-4 h-4 text-red-400" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-12 text-center text-gray-400"
                      >
                        {t(
                          "admin_ops.no_invitations",
                          "No invitations sent yet",
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {activeTab === "roles" && (
          <>
            <div className="flex items-center justify-between mb-5 shrink-0">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {t("admin_ops.roles_permissions", "Roles & Permissions")}
                </h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  {t("admin_ops.access_control", "Manage access control")}
                </p>
              </div>
              <button
                onClick={() => setShowRolePermissions(true)}
                className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 flex items-center gap-2 cursor-pointer"
              >
                <Shield className="w-4 h-4" />{" "}
                {t("admin_ops.view_permissions", "View Permissions")}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto pb-4">
              {ROLES.map((r) => (
                <div
                  key={r}
                  className={`p-5 border rounded-2xl ${ROLE_COLORS[r]} hover:shadow-md transition-shadow`}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-white/50 flex items-center justify-center">
                      <Shield className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 capitalize">
                        {r}
                      </h3>
                      <span className="text-xs">
                        {t("admin_ops.system_role", "System role")}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-600">
                    {t(
                      "admin_ops.system_role_desc",
                      "System-defined role with standard permissions for {{role}}s.",
                      { role: r },
                    )}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Detail panel */}
      {detailUser && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setDetailUser(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold">
                  {t("admin_ops.user_details", "User Details")}
                </h2>
                <button
                  onClick={() => setDetailUser(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center text-lg font-bold">
                  {(detailUser.name || detailUser.email)?.[0]?.toUpperCase()}
                </div>
                <div>
                  <div className="text-xl font-bold">
                    {detailUser.name || t("common.unnamed", "Unnamed")}
                  </div>
                  <div className="text-white/70 text-sm">
                    {detailUser.email}
                  </div>
                </div>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase mb-1">
                    {t("common.role", "Role")}
                  </div>
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${getRoleColor(detailUser.role)}`}
                  >
                    {detailUser.role}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase mb-1">
                    {t("common.phone", "Phone")}
                  </div>
                  <div className="text-sm font-medium text-gray-900">
                    {detailUser.phone || "-"}
                  </div>
                </div>
              </div>
              <div className="text-xs text-gray-400">
                {t("common.joined", "Joined")}:{" "}
                {detailUser.created_at
                  ? new Date(detailUser.created_at).toLocaleDateString()
                  : "-"}
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => {
                    setEditUser(detailUser);
                    setDetailUser(null);
                  }}
                  className="flex-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Edit2 className="w-4 h-4" /> {t("common.edit", "Edit")}
                </button>
                <button
                  onClick={() => {
                    setDeleteTarget(detailUser.id);
                    setDetailUser(null);
                  }}
                  className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" /> {t("common.delete", "Delete")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAddUser && (
        <AddUserModal
          isOpen={showAddUser}
          onClose={() => setShowAddUser(false)}
        />
      )}
      {editUser && (
        <EditUserModal
          key={editUser.id}
          isOpen={!!editUser}
          onClose={() => setEditUser(null)}
          user={editUser}
        />
      )}
      {showRolePermissions && (
        <RolePermissionsModal
          isOpen={showRolePermissions}
          onClose={() => setShowRolePermissions(false)}
        />
      )}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("admin_ops.delete_user", "Delete User")}
        message={t(
          "admin_ops.delete_user_confirm",
          "Are you sure? This action cannot be undone.",
        )}
        onConfirm={handleDeleteUser}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteUser.isPending}
      />
    </motion.div>
  );
}
