export type StoredAuthRole =
  | "provider"
  | "admin"
  | "teacher"
  | "student"
  | "parent"
  | "staff"
  | "individual";

export interface StoredAuthUser {
  id?: string;
  email?: string;
  name?: string;
  role?: StoredAuthRole;
  school_id?: string | null;
  individual_account_id?: string | null;
  avatar_url?: string | null;
  is_super_admin?: number;
}

export function getDefaultRouteForUser(
  user?: Partial<StoredAuthUser> | null,
): string {
  switch (user?.role) {
    case "provider":
      return user.is_super_admin ? "/pv/overview/dashboard" : "/login";
    case "individual":
      return "/i/home/overview";
    case "teacher":
      return "/t/today/command-center";
    case "student":
      return "/s/today/command-center";
    case "parent":
      return "/p/dashboard/overview";
    default:
      return "/dashboard/overview";
  }
}
