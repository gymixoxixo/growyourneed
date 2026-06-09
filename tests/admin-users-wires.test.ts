import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

describe("admin users and invitations wiring", () => {
  it("defines shared managed-role contracts and exports admin-specific type aliases", () => {
    const shared = read("shared/admin-users.ts");
    const srcTypes = read("apps/web/src/types/index.ts");

    expect(shared).toContain('adminSchoolUserRoles = ["teacher", "parent", "student"] as const');
    expect(shared).toContain("adminSchoolDirectoryRoles");
    expect(shared).toContain("AdminSchoolUser");
    expect(shared).toContain("AdminInvitation");
    expect(shared).toContain("AdminSchoolUserCreatePayload");
    expect(shared).toContain("AdminInvitationCreatePayload");
    expect(shared).toContain("adminSchoolPermissionGroups");
    expect(shared).toContain("adminSchoolRolePermissions");
    expect(shared).toContain("AdminSchoolRolePermissionsResponse");
    expect(srcTypes).toContain("../../shared/admin-users");
    expect(srcTypes).toContain("AdminSchoolUserCreatePayload as CreateUserPayload");
    expect(srcTypes).toContain("AdminInvitation as Invitation");
    expect(srcTypes).not.toContain("role: string;");
    expect(srcTypes).not.toContain("role?: UserRole;");
  });

  it("types admin user and invitation hooks through shared envelopes", () => {
    const usersHook = read("apps/web/src/hooks/admin-school/useUsers.ts");
    const invitationsHook = read("apps/web/src/hooks/admin-school/useInvitations.ts");

    expect(usersHook).toContain("../../../shared/admin-users");
    expect(usersHook).toContain("AdminSchoolUserListResponse");
    expect(usersHook).toContain("AdminSchoolRolePermissionsResponse");
    expect(usersHook).toContain("useUserRolePermissions");
    expect(usersHook).toContain('"/users/role-permissions"');
    expect(usersHook).toContain("AdminSchoolUserDeleteResponse");
    expect(usersHook).toContain("AdminSchoolUserPasswordResetResponse");
    expect(usersHook).toContain("return data.data.id");
    expect(usersHook).not.toContain("useMutation<void");
    expect(usersHook).not.toContain('apiClient.get("/users"');

    expect(invitationsHook).toContain("../../../shared/admin-users");
    expect(invitationsHook).toContain("AdminInvitationListResponse");
    expect(invitationsHook).toContain("AdminInvitationMutationResponse");
    expect(invitationsHook).toContain("return data.data.id");
    expect(invitationsHook).not.toContain("role: string");
    expect(invitationsHook).not.toContain("useMutation<void");
  });

  it("hardens backend routes with admin-only school scope and managed-role ownership", () => {
    const usersRoute = read("backend/routes/users.ts");
    const invitationsRoute = read("backend/routes/invitations.ts");
    const validations = read("backend/validations/index.ts");

    expect(usersRoute).toContain('router.use(restrictTo("admin"))');
    expect(usersRoute).toContain("School-scoped admin access required");
    expect(usersRoute).toContain('"/role-permissions"');
    expect(usersRoute).toContain("validate(userRolePermissionsSchema)");
    expect(usersRoute).toContain("adminSchoolPermissionGroups");
    expect(usersRoute).toContain("adminSchoolRolePermissions");
    expect(usersRoute).toContain("role IN (${SCHOOL_MANAGED_ROLE_LIST})");
    expect(usersRoute).toContain("getManagedSchoolUser");
    expect(usersRoute).toContain('res.json({ status: "success", data: { id: req.params.id } })');
    expect(usersRoute).not.toContain("COALESCE(?, email)");
    expect(usersRoute).not.toContain('message: "User deleted"');

    expect(invitationsRoute).toContain('router.use(restrictTo("admin"))');
    expect(invitationsRoute).toContain("School-scoped admin access required");
    expect(invitationsRoute).toContain("invitationListSchema");
    expect(invitationsRoute).toContain("invitationIdSchema");
    expect(invitationsRoute).toContain(
      'res.json({ status: "success", data: { id: req.params.id } })',
    );
    expect(invitationsRoute).not.toContain("data: null");

    expect(validations).toContain("adminSchoolUserRoles");
    expect(validations).toContain("userIdSchema");
    expect(validations).toContain("userRolePermissionsSchema");
    expect(validations).toContain("invitationListSchema");
    expect(validations).toContain("invitationIdSchema");
    expect(validations).toContain("At least one user field is required");
    expect(validations).not.toContain('z.enum(["admin", "teacher", "parent", "student", "staff"])');
  });

  it("wires admin-school users UI to managed roles and a permissions viewer", () => {
    const page = read("apps/web/src/pages/admin-school/AdminOps/Users/index.tsx");
    const addModal = read("apps/web/src/pages/admin-school/AdminOps/Users/AddUserModal.tsx");
    const editModal = read("apps/web/src/pages/admin-school/AdminOps/Users/EditUserModal.tsx");
    const permissionsModal = read(
      "apps/web/src/pages/admin-school/AdminOps/Users/RolePermissionsModal.tsx",
    );

    expect(page).toContain("adminSchoolUserRoles");
    expect(page).toContain("isAdminSchoolUserRole");
    expect(page).toContain("RolePermissionsModal");
    expect(page).toContain("showRolePermissions");
    expect(page).not.toContain("showCreateRole");
    expect(page).not.toContain("Admins");
    expect(page).not.toContain("admins");
    expect(page).not.toContain("as SchoolManagedUserRole");
    expect(page).not.toContain("as AdminSchoolUserRole");

    expect(addModal).toContain("adminSchoolUserRoles");
    expect(addModal).toContain("AdminSchoolUserRole");
    expect(addModal).not.toContain('from "../../../../types"');
    expect(addModal).not.toContain("type { UserRole");

    expect(editModal).toContain("user: ManagedAdminUser");
    expect(editModal).toContain("role: user.role");
    expect(editModal).not.toContain(': "teacher"');
    expect(editModal).not.toContain('from "../../../../types"');
    expect(editModal).not.toContain("type { UserRole");

    expect(permissionsModal).toContain("RolePermissionsModal");
    expect(permissionsModal).toContain("useUserRolePermissions");
    expect(permissionsModal).toContain("AdminSchoolUserRole");
    expect(permissionsModal).toContain("isLoading");
    expect(permissionsModal).toContain("isError");
    expect(permissionsModal).not.toContain("PERMISSION_GROUPS");
    expect(permissionsModal).not.toContain("SYSTEM_ROLES");
    expect(permissionsModal).not.toContain("CreateRoleModal");
  });
});
