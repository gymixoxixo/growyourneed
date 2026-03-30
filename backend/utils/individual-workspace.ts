import { v4 as uuidv4 } from "uuid";
import db from "../db";
import type { BillingPlan } from "../types/billing";

export interface IndividualAccountUser {
  id: string;
  email: string;
  name: string;
  role: "individual";
  school_id: null;
  individual_account_id: string;
}

interface ProvisionIndividualAccountInput {
  email: string;
  name: string;
  password: string;
  emailVerified?: boolean;
  source:
    | "register"
    | "oauth"
    | "provider_invite"
    | "provider_temp_password";
  plan?: BillingPlan;
  status?: "trial" | "active" | "suspended" | "cancelled";
  billingEmail?: string;
  timezone?: string;
  country?: string | null;
  initialNote?: string | null;
}

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 48);

const buildAccountName = (name: string) => {
  const trimmed = name.trim();
  if (!trimmed) return "Personal Account";

  const [firstName] = trimmed.split(/\s+/);
  return `${firstName}'s Account`;
};

const ensureUniqueAccountSlug = (baseLabel: string) => {
  const baseSlug = slugify(baseLabel) || "individual-account";
  let slug = baseSlug;
  let attempt = 1;

  const existingStmt = db.prepare(
    "SELECT id FROM individual_accounts WHERE slug = ?",
  );
  while (existingStmt.get(slug)) {
    attempt += 1;
    slug = `${baseSlug}-${attempt}`;
  }

  return slug;
};

export function provisionIndividualWorkspace(
  input: ProvisionIndividualAccountInput,
): IndividualAccountUser {
  const transaction = db.transaction(
    (
      email: string,
      name: string,
      password: string,
      emailVerified: number,
      source:
        | "register"
        | "oauth"
        | "provider_invite"
        | "provider_temp_password",
      plan: BillingPlan,
      status: "trial" | "active" | "suspended" | "cancelled",
      billingEmail: string,
      timezone: string,
      country: string | null,
      initialNote: string | null,
    ) => {
      const userId = uuidv4();
      const accountId = uuidv4();
      const displayName = buildAccountName(name);
      const slug = ensureUniqueAccountSlug(`${name} ${email.split("@")[0]}`);

      db.prepare(
        `INSERT INTO users (
          id,
          email,
          password,
          role,
          name,
          school_id,
          individual_account_id,
          email_verified
        ) VALUES (?, ?, ?, 'individual', ?, NULL, ?, ?)`,
      ).run(userId, email, password, name, accountId, emailVerified);

      db.prepare(
        `INSERT INTO individual_accounts (
          id,
          user_id,
          slug,
          display_name,
          status,
          plan,
          billing_email,
          timezone,
          country
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        accountId,
        userId,
        slug,
        displayName,
        status,
        plan,
        billingEmail,
        timezone,
        country,
      );

      db.prepare(
        `INSERT INTO individual_profiles (
          user_id,
          individual_account_id,
          display_name,
          timezone,
          country,
          marketing_opt_in
        ) VALUES (?, ?, ?, ?, ?, 0)`,
      ).run(userId, accountId, name, timezone, country);

      db.prepare(
        `INSERT INTO audit_logs (
          id,
          user_id,
          action,
          entity_type,
          entity_id,
          details,
          school_id,
          individual_account_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        uuidv4(),
        userId,
        "CREATE_ACCOUNT",
        "INDIVIDUAL_ACCOUNT",
        accountId,
        `Created personal account via ${source}`,
        accountId,
        accountId,
      );

      db.prepare(
        `INSERT INTO audit_logs (
          id,
          user_id,
          action,
          entity_type,
          entity_id,
          details,
          school_id,
          individual_account_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        uuidv4(),
        userId,
        source === "oauth" ? "OAUTH_REGISTER" : "REGISTER",
        "USER",
        userId,
        `Created individual account for ${email}`,
        accountId,
        accountId,
      );

      db.prepare(
        `INSERT INTO notifications (
          id,
          user_id,
          title,
          message,
          type,
          school_id,
          individual_account_id
        ) VALUES (?, ?, ?, ?, 'success', ?, ?)`,
      ).run(
        uuidv4(),
        userId,
        "Welcome to your account",
        "Your personal dashboard is ready. You can upload files, use AI, manage billing, and contact support from one place.",
        accountId,
        accountId,
      );

      db.prepare(
        `INSERT INTO account_billing_events (
          id,
          school_id,
          individual_account_id,
          event_type,
          new_value,
          notes,
          created_by
        ) VALUES (?, NULL, ?, 'note', ?, ?, ?)`,
      ).run(
        uuidv4(),
        accountId,
        plan,
        initialNote ??
          (source === "provider_invite"
            ? `Provider created and invited ${email} to a ${plan} individual account.`
            : source === "provider_temp_password"
              ? `Provider created ${email} with a one-time temporary password on the ${plan} plan.`
              : source === "oauth"
                ? `Individual account activated from ${source} sign-in on the ${plan} plan.`
                : `Starter personal account activated for a new self-service individual.`),
        userId,
      );

      return {
        id: userId,
        email,
        name,
        role: "individual" as const,
        school_id: null,
        individual_account_id: accountId,
      };
    },
  );

  return transaction(
    input.email.trim().toLowerCase(),
    input.name.trim(),
    input.password,
    input.emailVerified ? 1 : 0,
    input.source,
    input.plan ?? "starter",
    input.status ?? "active",
    (input.billingEmail || input.email).trim().toLowerCase(),
    input.timezone?.trim() || "UTC",
    input.country?.trim() || "US",
    input.initialNote?.trim() || null,
  );
}

export const provisionIndividualAccount = provisionIndividualWorkspace;
