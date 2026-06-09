import type { Knex } from "knex";
import { v4 as uuidv4 } from "uuid";
import { knex } from "../db-query";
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

interface NormalizedProvisionIndividualAccountInput {
  email: string;
  name: string;
  password: string;
  emailVerified: number;
  source: ProvisionIndividualAccountInput["source"];
  plan: BillingPlan;
  status: NonNullable<ProvisionIndividualAccountInput["status"]>;
  billingEmail: string;
  timezone: string;
  country: string | null;
  initialNote: string | null;
}

interface ExistingSlugRow {
  id: string;
}

interface ProvisionWorkspaceIds {
  userId: string;
  accountId: string;
  slug: string;
  displayName: string;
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

const ensureUniqueAccountSlug = async (trx: Knex.Transaction, baseLabel: string) => {
  const baseSlug = slugify(baseLabel) || "individual-account";
  let slug = baseSlug;
  let attempt = 1;

  while (await trx<ExistingSlugRow>("individual_accounts").select("id").where({ slug }).first()) {
    attempt += 1;
    slug = `${baseSlug}-${attempt}`;
  }

  return slug;
};

const buildProvisionWorkspaceIds = async (
  trx: Knex.Transaction,
  input: NormalizedProvisionIndividualAccountInput,
): Promise<ProvisionWorkspaceIds> => ({
  userId: uuidv4(),
  accountId: uuidv4(),
  displayName: buildAccountName(input.name),
  slug: await ensureUniqueAccountSlug(trx, `${input.name} ${input.email.split("@")[0]}`),
});

const insertProvisionIdentityRows = async (
  trx: Knex.Transaction,
  input: NormalizedProvisionIndividualAccountInput,
  ids: ProvisionWorkspaceIds,
): Promise<void> => {
  await trx("users").insert({
    id: ids.userId,
    email: input.email,
    password: input.password,
    role: "individual",
    name: input.name,
    school_id: null,
    individual_account_id: ids.accountId,
    email_verified: input.emailVerified,
  });

  await trx("individual_accounts").insert({
    id: ids.accountId,
    user_id: ids.userId,
    slug: ids.slug,
    display_name: ids.displayName,
    status: input.status,
    plan: input.plan,
    billing_email: input.billingEmail,
    timezone: input.timezone,
    country: input.country,
  });

  await trx("individual_profiles").insert({
    user_id: ids.userId,
    individual_account_id: ids.accountId,
    display_name: input.name,
    timezone: input.timezone,
    country: input.country,
    marketing_opt_in: 0,
  });
};

const insertProvisionAuditRows = async (
  trx: Knex.Transaction,
  input: NormalizedProvisionIndividualAccountInput,
  ids: ProvisionWorkspaceIds,
): Promise<void> => {
  await trx("audit_logs").insert([
    {
      id: uuidv4(),
      user_id: ids.userId,
      action: "CREATE_ACCOUNT",
      entity_type: "INDIVIDUAL_ACCOUNT",
      entity_id: ids.accountId,
      details: `Created personal account via ${input.source}`,
      school_id: null,
      individual_account_id: ids.accountId,
    },
    {
      id: uuidv4(),
      user_id: ids.userId,
      action: input.source === "oauth" ? "OAUTH_REGISTER" : "REGISTER",
      entity_type: "USER",
      entity_id: ids.userId,
      details: `Created individual account for ${input.email}`,
      school_id: null,
      individual_account_id: ids.accountId,
    },
  ]);
};

const insertProvisionWelcomeNotification = async (
  trx: Knex.Transaction,
  ids: ProvisionWorkspaceIds,
): Promise<void> => {
  await trx("notifications").insert({
    id: uuidv4(),
    user_id: ids.userId,
    title: "Welcome to your account",
    message:
      "Your personal dashboard is ready. You can upload files, use AI, manage billing, and contact support from one place.",
    type: "success",
    school_id: null,
    individual_account_id: ids.accountId,
  });
};

const buildProvisionBillingNote = (input: NormalizedProvisionIndividualAccountInput) => {
  if (input.initialNote) return input.initialNote;

  if (input.source === "provider_invite") {
    return `Provider created and invited ${input.email} to a ${input.plan} individual account.`;
  }

  if (input.source === "provider_temp_password") {
    return `Provider created ${input.email} with a one-time temporary password on the ${input.plan} plan.`;
  }

  if (input.source === "oauth") {
    return `Individual account activated from ${input.source} sign-in on the ${input.plan} plan.`;
  }

  return "Starter personal account activated for a new self-service individual.";
};

const insertProvisionBillingEvent = async (
  trx: Knex.Transaction,
  input: NormalizedProvisionIndividualAccountInput,
  ids: ProvisionWorkspaceIds,
): Promise<void> => {
  await trx("account_billing_events").insert({
    id: uuidv4(),
    school_id: null,
    individual_account_id: ids.accountId,
    event_type: "note",
    new_value: input.plan,
    notes: buildProvisionBillingNote(input),
    created_by: ids.userId,
  });
};

const toProvisionResult = (
  input: NormalizedProvisionIndividualAccountInput,
  ids: ProvisionWorkspaceIds,
): IndividualAccountUser => ({
  id: ids.userId,
  email: input.email,
  name: input.name,
  role: "individual",
  school_id: null,
  individual_account_id: ids.accountId,
});

const createIndividualWorkspaceInTransaction = async (
  input: NormalizedProvisionIndividualAccountInput,
): Promise<IndividualAccountUser> =>
  knex.transaction(async (trx) => {
    const ids = await buildProvisionWorkspaceIds(trx, input);
    await insertProvisionIdentityRows(trx, input, ids);
    await insertProvisionAuditRows(trx, input, ids);
    await insertProvisionWelcomeNotification(trx, ids);
    await insertProvisionBillingEvent(trx, input, ids);
    return toProvisionResult(input, ids);
  });

const normalizeProvisionInput = (
  input: ProvisionIndividualAccountInput,
): NormalizedProvisionIndividualAccountInput => ({
  email: input.email.trim().toLowerCase(),
  name: input.name.trim(),
  password: input.password,
  emailVerified: input.emailVerified ? 1 : 0,
  source: input.source,
  plan: input.plan ?? "starter",
  status: input.status ?? "active",
  billingEmail: (input.billingEmail || input.email).trim().toLowerCase(),
  timezone: input.timezone?.trim() || "UTC",
  country: input.country?.trim() || "US",
  initialNote: input.initialNote?.trim() || null,
});

const logProvisionAttempt = (
  input: NormalizedProvisionIndividualAccountInput,
  attempt: number,
): void => {
  logger.info("provisionIndividualWorkspace: attempt", {
    attempt,
    email: input.email,
    source: input.source,
  });
};

const logProvisionSuccess = (
  input: NormalizedProvisionIndividualAccountInput,
  result: IndividualAccountUser,
): void => {
  logger.info("provisionIndividualWorkspace: success", {
    userId: result.id,
    individual_account_id: result.individual_account_id,
    email: input.email,
    source: input.source,
  });
};

const logProvisionError = (
  input: NormalizedProvisionIndividualAccountInput,
  error: unknown,
  attempt: number,
  maxAttempts: number,
): boolean => {
  const message = getErrorMessage(error);
  const retrying =
    (message.includes("database is locked") || message.includes("SQLITE_BUSY")) &&
    attempt < maxAttempts;
  const details = {
    attempt,
    email: input.email,
    source: input.source,
    message,
    stack: getErrorStack(error),
  };

  logger.warn("provisionIndividualWorkspace: error", {
    ...details,
    retrying,
  });

  if (!retrying) {
    logger.error("provisionIndividualWorkspace: failing permanently", details);
  }

  return retrying;
};

const waitBeforeProvisionRetry = async (
  input: NormalizedProvisionIndividualAccountInput,
  attempt: number,
): Promise<void> => {
  const waitMs = 50 * 2 ** (attempt - 1) + Math.floor(Math.random() * 25);
  logger.info("provisionIndividualWorkspace: backing off before retry", {
    attempt,
    waitMs,
    email: input.email,
    source: input.source,
  });
  await new Promise((resolve) => setTimeout(resolve, waitMs));
};

export async function provisionIndividualWorkspace(
  input: ProvisionIndividualAccountInput,
): Promise<IndividualAccountUser> {
  const normalizedInput = normalizeProvisionInput(input);
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      logProvisionAttempt(normalizedInput, attempt);
      const result = await withLock("provision_individual", () =>
        createIndividualWorkspaceInTransaction(normalizedInput),
      );
      logProvisionSuccess(normalizedInput, result);
      return result;
    } catch (err: unknown) {
      if (!logProvisionError(normalizedInput, err, attempt, maxAttempts)) {
        throw err;
      }
      await waitBeforeProvisionRetry(normalizedInput, attempt);
    }
  }

  throw new Error("Failed to provision individual workspace after retries");
}

export const provisionIndividualAccount = provisionIndividualWorkspace;
