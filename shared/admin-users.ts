export interface AdminUsersSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminUsersPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminUsersPaginatedResponse<T> {
  status: "success";
  data: T[];
  pagination: AdminUsersPagination;
}

export interface AdminUsersMutationResult {
  id: string;
}

export const adminSchoolUserRoles = ["teacher", "parent", "student"] as const;

export type AdminSchoolUserRole = (typeof adminSchoolUserRoles)[number];

export const adminSchoolPermissionGroups = [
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

export type AdminSchoolPermissionGroup =
  (typeof adminSchoolPermissionGroups)[number];

export type AdminSchoolPermissionGroupKey =
  AdminSchoolPermissionGroup["key"];

export type AdminSchoolPermissionCode =
  AdminSchoolPermissionGroup["permissions"][number];

export interface AdminSchoolRolePermission {
  role: AdminSchoolUserRole;
  description: string;
  permissions: readonly AdminSchoolPermissionCode[];
}

export const adminSchoolRolePermissions = [
  {
    role: "teacher",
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
    role: "parent",
    description: "View student information",
    permissions: ["view_students", "view_courses"],
  },
  {
    role: "student",
    description: "Access learning portal",
    permissions: ["view_courses"],
  },
] as const satisfies readonly AdminSchoolRolePermission[];

export interface AdminSchoolRolePermissionsData {
  groups: readonly AdminSchoolPermissionGroup[];
  roles: readonly AdminSchoolRolePermission[];
}

export const adminSchoolDirectoryRoles = [
  "teacher",
  "parent",
  "student",
  "staff",
] as const;

export type AdminSchoolDirectoryRole =
  (typeof adminSchoolDirectoryRoles)[number];

export const adminHrStaffDirectoryRoles = ["teacher", "staff"] as const;

export type AdminHrStaffDirectoryRole =
  (typeof adminHrStaffDirectoryRoles)[number];

export type AdminHrStaffDirectoryMember = Omit<
  AdminSchoolUser,
  "role"
> & {
  role: AdminHrStaffDirectoryRole;
};

export type AdminStaffDirectoryMember = Omit<AdminSchoolUser, "role"> & {
  role: "staff";
};

export interface AdminHrStaffDirectorySummary {
  total: number;
  teachers: number;
  staff: number;
}

export const adminUserSortColumns = [
  "name",
  "email",
  "role",
  "created_at",
] as const;

export type AdminUserSortColumn = (typeof adminUserSortColumns)[number];

export const adminInvitationStatuses = [
  "pending",
  "accepted",
  "expired",
  "revoked",
] as const;

export type AdminInvitationStatus = (typeof adminInvitationStatuses)[number];

export const adminUserNameMaxLength = 120;
export const adminUserPhoneMaxLength = 40;
export const adminUserSearchMaxLength = 100;
export const adminUsersDefaultPage = 1;
export const adminUsersDefaultLimit = 25;
export const adminUsersMaxLimit = 100;

export function isAdminSchoolUserRole(
  value: string,
): value is AdminSchoolUserRole {
  return adminSchoolUserRoles.includes(value as AdminSchoolUserRole);
}

const adminHrStaffDirectoryRoleSet: ReadonlySet<AdminSchoolDirectoryRole> =
  new Set<AdminSchoolDirectoryRole>(adminHrStaffDirectoryRoles);

export function isAdminHrStaffDirectoryRole(
  value: AdminSchoolDirectoryRole,
): value is AdminHrStaffDirectoryRole {
  return adminHrStaffDirectoryRoleSet.has(value);
}

export interface AdminSchoolUser {
  id: string;
  email: string;
  role: AdminSchoolDirectoryRole;
  name: string | null;
  phone: string | null;
  school_id: string;
  email_verified: number;
  created_at: string;
  updated_at: string;
}

export interface AdminSchoolUserListParams {
  role?: AdminSchoolDirectoryRole;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: AdminUserSortColumn;
  sortDir?: "asc" | "desc";
}

export interface AdminSchoolUserCreatePayload {
  email: string;
  password: string;
  role: AdminSchoolUserRole;
  name: string;
  phone?: string;
}

export interface AdminSchoolUserUpdatePayload {
  id: string;
  email?: string;
  role?: AdminSchoolUserRole;
  name?: string;
  phone?: string;
}

export interface AdminSchoolUserPasswordResetPayload {
  id: string;
  newPassword: string;
}

export interface AdminInvitation {
  id: string;
  email: string;
  role: AdminSchoolUserRole;
  status: AdminInvitationStatus;
  sent_at: string;
  expires_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminInvitationCreatePayload {
  email: string;
  role?: AdminSchoolUserRole;
}

export type AdminSchoolUserListResponse =
  AdminUsersPaginatedResponse<AdminSchoolUser>;
export type AdminSchoolUserResponse =
  AdminUsersSuccessResponse<AdminSchoolUser>;
export type AdminSchoolRolePermissionsResponse =
  AdminUsersSuccessResponse<AdminSchoolRolePermissionsData>;
export type AdminSchoolUserDeleteResponse =
  AdminUsersSuccessResponse<AdminUsersMutationResult>;
export type AdminSchoolUserPasswordResetResponse =
  AdminUsersSuccessResponse<AdminUsersMutationResult>;

export type AdminInvitationListResponse =
  AdminUsersSuccessResponse<AdminInvitation[]>;
export type AdminInvitationResponse =
  AdminUsersSuccessResponse<AdminInvitation>;
export type AdminInvitationMutationResponse =
  AdminUsersSuccessResponse<AdminUsersMutationResult>;
