import db from "../db";
import type { AuthUser } from "../middleware/auth";

export type PlatformRole =
  | "provider"
  | "admin"
  | "teacher"
  | "student"
  | "parent"
  | "staff"
  | "individual";

export type OwnershipKind = "provider" | "school" | "individual";

export interface OwnershipScope {
  kind: OwnershipKind;
  schoolId: string | null;
  individualAccountId: string | null;
  scopeId: string | null;
}

export interface ProviderProfileRow {
  user_id: string;
  display_name: string | null;
  company_name: string | null;
  support_email: string | null;
  created_at: string;
  updated_at: string;
}

export interface IndividualProfileRow {
  user_id: string;
  individual_account_id: string;
  display_name: string | null;
  timezone: string | null;
  country: string | null;
  marketing_opt_in: number;
  created_at: string;
  updated_at: string;
}

export interface IndividualAccountRow {
  id: string;
  user_id: string;
  slug: string;
  display_name: string;
  status: "trial" | "active" | "suspended" | "cancelled";
  plan: "starter" | "professional" | "enterprise";
  billing_email: string;
  timezone: string;
  country: string | null;
  created_at: string;
  updated_at: string;
}

const prefixColumn = (column: string, alias?: string) =>
  alias ? `${alias}.${column}` : column;

export function isProviderRole(role?: string | null): role is "provider" {
  return role === "provider";
}

export function isIndividualRole(role?: string | null): role is "individual" {
  return role === "individual";
}

export function getOwnershipScope(user: AuthUser): OwnershipScope {
  if (isProviderRole(user.role)) {
    return {
      kind: "provider",
      schoolId: null,
      individualAccountId: null,
      scopeId: null,
    };
  }

  if (isIndividualRole(user.role)) {
    return {
      kind: "individual",
      schoolId: null,
      individualAccountId: user.individual_account_id ?? null,
      scopeId: user.individual_account_id ?? null,
    };
  }

  return {
    kind: "school",
    schoolId: user.school_id ?? null,
    individualAccountId: null,
    scopeId: user.school_id ?? null,
  };
}

export function requireIndividualAccountId(user: AuthUser) {
  if (!user.individual_account_id) {
    throw new Error("Authenticated individual user is missing an account id.");
  }

  return user.individual_account_id;
}

export function buildOwnershipWhere(
  user: AuthUser,
  options: {
    alias?: string;
    schoolColumn?: string;
    individualColumn?: string;
    allowProvider?: boolean;
  } = {},
) {
  const schoolColumn = prefixColumn(options.schoolColumn ?? "school_id", options.alias);
  const individualColumn = prefixColumn(
    options.individualColumn ?? "individual_account_id",
    options.alias,
  );

  if (isProviderRole(user.role)) {
    if (options.allowProvider) {
      return { clause: "1 = 1", params: [] as Array<string | number | null> };
    }
    throw new Error("Provider access does not support a tenant-scoped filter.");
  }

  if (isIndividualRole(user.role)) {
    return {
      clause: `${individualColumn} = ?`,
      params: [requireIndividualAccountId(user)] as Array<string | number | null>,
    };
  }

  if (!user.school_id) {
    throw new Error("School-scoped user is missing a school id.");
  }

  return {
    clause: `${schoolColumn} = ?`,
    params: [user.school_id] as Array<string | number | null>,
  };
}

export function getIndividualAccountById(accountId: string) {
  return db
    .prepare(
      `SELECT
         id,
         user_id,
         slug,
         display_name,
         status,
         plan,
         billing_email,
         timezone,
         country,
         created_at,
         updated_at
       FROM individual_accounts
       WHERE id = ?`,
    )
    .get(accountId) as IndividualAccountRow | undefined;
}

export function getIndividualAccountForUser(userId: string) {
  return db
    .prepare(
      `SELECT
         id,
         user_id,
         slug,
         display_name,
         status,
         plan,
         billing_email,
         timezone,
         country,
         created_at,
         updated_at
       FROM individual_accounts
       WHERE user_id = ?`,
    )
    .get(userId) as IndividualAccountRow | undefined;
}

export function getIndividualProfile(userId: string) {
  return db
    .prepare(
      `SELECT
         user_id,
         individual_account_id,
         display_name,
         timezone,
         country,
         marketing_opt_in,
         created_at,
         updated_at
       FROM individual_profiles
       WHERE user_id = ?`,
    )
    .get(userId) as IndividualProfileRow | undefined;
}

export function getProviderProfile(userId: string) {
  return db
    .prepare(
      `SELECT
         user_id,
         display_name,
         company_name,
         support_email,
         created_at,
         updated_at
       FROM provider_profiles
       WHERE user_id = ?`,
    )
    .get(userId) as ProviderProfileRow | undefined;
}
