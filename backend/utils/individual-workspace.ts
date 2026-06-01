import { v4 as uuidv4 } from "uuid";
import db from "../db";
import type { BillingPlan } from "../types/billing";
import { getErrorMessage, getErrorStack } from "../utils/error-details";
import logger from "../utils/logger";

// In-process locks used to serialize provisioning operations.
const _provisionLocks: Record<string, Promise<void>> = {};

async function withLock<T>(key: string, fn: () => Promise<T> | T): Promise<T> {
  const ticket = _provisionLocks[key] || Promise.resolve();
  let release: () => void;
  const next = new Promise<void>((res) => {
    release = res;
  });
  _provisionLocks[key] = ticket.then(() => next);
  try {
    await ticket;
    const result = await Promise.resolve(fn());
    return result;
  } finally {
    release();
    if (_provisionLocks[key] === next) delete _provisionLocks[key];
  }
}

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
  source: "register" | "oauth" | "provider_invite" | "provider_temp_password";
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

export async function provisionIndividualWorkspace(
  input: ProvisionIndividualAccountInput,
): Promise<IndividualAccountUser> {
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
        null,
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
        null,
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
        null,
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

  const args = [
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
  ];

  // Retry on transient SQLITE_BUSY / database locked errors to reduce test flakiness
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      logger.info("provisionIndividualWorkspace: attempt", {
        attempt,
        email: args[0],
        source: args[4],
      });

      const result = await withLock("provision_individual", () =>
        Promise.resolve(
          transaction(...(args as Parameters<typeof transaction>)),
        ),
      );

      logger.info("provisionIndividualWorkspace: success", {
        userId: result.id,
        individual_account_id: result.individual_account_id,
        email: args[0],
        source: args[4],
      });

      return result;
    } catch (err: unknown) {
      const msg = getErrorMessage(err);
      const isBusy =
        msg.includes("database is locked") || msg.includes("SQLITE_BUSY");
      logger.warn("provisionIndividualWorkspace: error", {
        attempt,
        email: args[0],
        source: args[4],
        message: msg,
        stack: getErrorStack(err),
        retrying: isBusy && attempt < maxAttempts,
      });

      if (!isBusy || attempt === maxAttempts) {
        logger.error("provisionIndividualWorkspace: failing permanently", {
          attempt,
          email: args[0],
          source: args[4],
          message: msg,
          stack: getErrorStack(err),
        });
        throw err;
      }

      // small exponential backoff with jitter to avoid thundering retries
      const baseBackoff = 50;
      const backoffMs = baseBackoff * Math.pow(2, attempt - 1);
      const jitter = Math.floor(Math.random() * 25);
      const waitMs = backoffMs + jitter;
      logger.info("provisionIndividualWorkspace: backing off before retry", {
        attempt,
        waitMs,
        email: args[0],
        source: args[4],
      });
      await new Promise((res) => setTimeout(res, waitMs));
      // retry
    }
  }
  // Should never reach here
  throw new Error("Failed to provision individual workspace after retries");
}

export const provisionIndividualAccount = provisionIndividualWorkspace;
