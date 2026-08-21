import { v4 as uuidv4 } from "uuid";
import type { PaymentProviderId } from "../../../shared/payments";
import db from "../../db";
import { qGet, qRun } from "../../db-query";
import type {
  BillingCustomerRow,
  BillingInterval,
  BillingInvoiceRow,
  BillingPaymentMethodRow,
  BillingPlan,
  BillingSubscriptionRow,
  BillingWebhookEventRow,
  SubscriptionStatus,
} from "../../types/billing";

interface SchoolBillingStateRow {
  id: string;
  plan: BillingPlan;
  status: "trial" | "active" | "suspended" | "cancelled";
  trial_ends_at: string | null;
}

interface IndividualBillingStateRow {
  id: string;
  plan: BillingPlan;
  status: "trial" | "active" | "suspended" | "cancelled";
}

export interface BillingOwnerRef {
  ownerType: "school" | "individual";
  schoolId: string | null;
  individualAccountId: string | null;
  ownerId: string;
}

const resolveOwner = (input: {
  schoolId?: string | null;
  individualAccountId?: string | null;
}): BillingOwnerRef => {
  if (input.individualAccountId) {
    return {
      ownerType: "individual",
      schoolId: null,
      individualAccountId: input.individualAccountId,
      ownerId: input.individualAccountId,
    };
  }

  if (input.schoolId) {
    return {
      ownerType: "school",
      schoolId: input.schoolId,
      individualAccountId: null,
      ownerId: input.schoolId,
    };
  }

  throw new Error("Billing owner is required.");
};

const ownerWhere = (owner: BillingOwnerRef) =>
  owner.ownerType === "school"
    ? {
        clause: "school_id = ?",
        params: [owner.schoolId] as Array<string | number | null>,
      }
    : {
        clause: "individual_account_id = ?",
        params: [owner.individualAccountId] as Array<string | number | null>,
      };

export function getSchoolBillingState(schoolId: string) {
  return db
    .prepare(
      `SELECT id, plan, status, trial_ends_at
       FROM schools
       WHERE id = ?`,
    )
    .get(schoolId) as SchoolBillingStateRow | undefined;
}

export function getIndividualAccountBillingState(individualAccountId: string) {
  return db
    .prepare(
      `SELECT id, plan, status
       FROM individual_accounts
       WHERE id = ?`,
    )
    .get(individualAccountId) as IndividualBillingStateRow | undefined;
}

export function getBillingCustomerBySchoolId(schoolId: string) {
  return db
    .prepare(
      `SELECT
         id,
         school_id,
         individual_account_id,
         provider,
         provider_customer_id,
         email,
         name,
         default_payment_method_id,
         created_at,
         updated_at
       FROM billing_customers
       WHERE school_id = ?`,
    )
    .get(schoolId) as BillingCustomerRow | undefined;
}

export function getBillingCustomerByIndividualAccountId(individualAccountId: string) {
  return db
    .prepare(
      `SELECT
         id,
         school_id,
         individual_account_id,
         provider,
         provider_customer_id,
         email,
         name,
         default_payment_method_id,
         created_at,
         updated_at
       FROM billing_customers
       WHERE individual_account_id = ?`,
    )
    .get(individualAccountId) as BillingCustomerRow | undefined;
}

export function getBillingCustomerByProviderId(
  providerCustomerId: string,
  provider: PaymentProviderId = "stripe",
) {
  return db
    .prepare(
      `SELECT
         id,
         school_id,
         individual_account_id,
         provider,
         provider_customer_id,
         email,
         name,
         default_payment_method_id,
         created_at,
         updated_at
       FROM billing_customers
       WHERE provider = ? AND provider_customer_id = ?`,
    )
    .get(provider, providerCustomerId) as BillingCustomerRow | undefined;
}

export function upsertBillingCustomer(input: {
  provider?: PaymentProviderId;
  schoolId?: string | null;
  individualAccountId?: string | null;
  providerCustomerId: string;
  email?: string | null;
  name?: string | null;
  defaultPaymentMethodId?: string | null;
}) {
  const owner = resolveOwner(input);
  const now = new Date().toISOString();
  const provider = input.provider ?? "stripe";
  const existing = getBillingCustomerByProviderId(input.providerCustomerId, provider);

  if (existing) {
    db.prepare(
      `UPDATE billing_customers
       SET school_id = ?,
           individual_account_id = ?,
           email = COALESCE(?, email),
           name = COALESCE(?, name),
           default_payment_method_id = COALESCE(?, default_payment_method_id),
           updated_at = ?
       WHERE id = ?`,
    ).run(
      owner.schoolId,
      owner.individualAccountId,
      input.email ?? null,
      input.name ?? null,
      input.defaultPaymentMethodId ?? null,
      now,
      existing.id,
    );
  } else {
    db.prepare(
      `INSERT INTO billing_customers (
         id,
         school_id,
         individual_account_id,
         provider,
         provider_customer_id,
         email,
         name,
         default_payment_method_id,
         created_at,
         updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      owner.schoolId,
      owner.individualAccountId,
      provider,
      input.providerCustomerId,
      input.email ?? null,
      input.name ?? null,
      input.defaultPaymentMethodId ?? null,
      now,
      now,
    );
  }

  return owner.ownerType === "school"
    ? getBillingCustomerBySchoolId(owner.ownerId)
    : getBillingCustomerByIndividualAccountId(owner.ownerId);
}

export function getCurrentBillingSubscription(schoolId: string) {
  return db
    .prepare(
      `SELECT
         id,
         school_id,
         individual_account_id,
         customer_id,
         provider,
         provider_subscription_id,
         provider_customer_id,
         plan_id,
         price_id,
         status,
         billing_interval,
         currency,
         unit_amount,
         cancel_at_period_end,
         current_period_start,
         current_period_end,
         trial_ends_at,
         canceled_at,
         provider_payload,
         created_at,
         updated_at
       FROM billing_subscriptions
       WHERE school_id = ?
       ORDER BY
         CASE
           WHEN status IN ('active', 'trialing', 'past_due', 'unpaid', 'paused', 'incomplete') THEN 0
           ELSE 1
         END ASC,
         COALESCE(current_period_end, updated_at) DESC,
         updated_at DESC
       LIMIT 1`,
    )
    .get(schoolId) as BillingSubscriptionRow | undefined;
}

export function getCurrentBillingSubscriptionForIndividual(individualAccountId: string) {
  return db
    .prepare(
      `SELECT
         id,
         school_id,
         individual_account_id,
         customer_id,
         provider,
         provider_subscription_id,
         provider_customer_id,
         plan_id,
         price_id,
         status,
         billing_interval,
         currency,
         unit_amount,
         cancel_at_period_end,
         current_period_start,
         current_period_end,
         trial_ends_at,
         canceled_at,
         provider_payload,
         created_at,
         updated_at
       FROM billing_subscriptions
       WHERE individual_account_id = ?
       ORDER BY
         CASE
           WHEN status IN ('active', 'trialing', 'past_due', 'unpaid', 'paused', 'incomplete') THEN 0
           ELSE 1
         END ASC,
         COALESCE(current_period_end, updated_at) DESC,
         updated_at DESC
       LIMIT 1`,
    )
    .get(individualAccountId) as BillingSubscriptionRow | undefined;
}

export function getBillingSubscriptionByProviderId(
  providerSubscriptionId: string,
  provider: PaymentProviderId = "stripe",
) {
  return db
    .prepare(
      `SELECT
         id,
         school_id,
         individual_account_id,
         customer_id,
         provider,
         provider_subscription_id,
         provider_customer_id,
         plan_id,
         price_id,
         status,
         billing_interval,
         currency,
         unit_amount,
         cancel_at_period_end,
         current_period_start,
         current_period_end,
         trial_ends_at,
         canceled_at,
         provider_payload,
         created_at,
         updated_at
       FROM billing_subscriptions
       WHERE provider = ? AND provider_subscription_id = ?`,
    )
    .get(provider, providerSubscriptionId) as BillingSubscriptionRow | undefined;
}

export function upsertBillingSubscription(input: {
  provider?: PaymentProviderId;
  schoolId?: string | null;
  individualAccountId?: string | null;
  providerSubscriptionId: string;
  providerCustomerId: string;
  planId: BillingPlan | null;
  priceId: string | null;
  status: SubscriptionStatus;
  billingInterval: BillingInterval | null;
  currency: string | null;
  unitAmount: number | null;
  cancelAtPeriodEnd: boolean;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
  trialEndsAt?: string | null;
  canceledAt?: string | null;
  providerPayload?: string | null;
}) {
  const owner = resolveOwner(input);
  const now = new Date().toISOString();
  const provider = input.provider ?? "stripe";
  const customer = getBillingCustomerByProviderId(input.providerCustomerId, provider);
  const existing = getBillingSubscriptionByProviderId(input.providerSubscriptionId, provider);

  if (existing) {
    db.prepare(
      `UPDATE billing_subscriptions
       SET school_id = ?,
           individual_account_id = ?,
           customer_id = ?,
           provider_customer_id = ?,
           plan_id = ?,
           price_id = ?,
           status = ?,
           billing_interval = ?,
           currency = ?,
           unit_amount = ?,
           cancel_at_period_end = ?,
           current_period_start = ?,
           current_period_end = ?,
           trial_ends_at = ?,
           canceled_at = ?,
           provider_payload = ?,
           updated_at = ?
       WHERE id = ?`,
    ).run(
      owner.schoolId,
      owner.individualAccountId,
      customer?.id ?? null,
      input.providerCustomerId,
      input.planId,
      input.priceId,
      input.status,
      input.billingInterval,
      input.currency,
      input.unitAmount,
      input.cancelAtPeriodEnd ? 1 : 0,
      input.currentPeriodStart ?? null,
      input.currentPeriodEnd ?? null,
      input.trialEndsAt ?? null,
      input.canceledAt ?? null,
      input.providerPayload ?? null,
      now,
      existing.id,
    );
  } else {
    db.prepare(
      `INSERT INTO billing_subscriptions (
         id,
         school_id,
         individual_account_id,
         customer_id,
         provider,
         provider_subscription_id,
         provider_customer_id,
         plan_id,
         price_id,
         status,
         billing_interval,
         currency,
         unit_amount,
         cancel_at_period_end,
         current_period_start,
         current_period_end,
         trial_ends_at,
         canceled_at,
         provider_payload,
         created_at,
         updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      owner.schoolId,
      owner.individualAccountId,
      customer?.id ?? null,
      provider,
      input.providerSubscriptionId,
      input.providerCustomerId,
      input.planId,
      input.priceId,
      input.status,
      input.billingInterval,
      input.currency,
      input.unitAmount,
      input.cancelAtPeriodEnd ? 1 : 0,
      input.currentPeriodStart ?? null,
      input.currentPeriodEnd ?? null,
      input.trialEndsAt ?? null,
      input.canceledAt ?? null,
      input.providerPayload ?? null,
      now,
      now,
    );
  }

  return getBillingSubscriptionByProviderId(input.providerSubscriptionId, provider);
}

export function getBillingInvoicesForSchool(schoolId: string, limit = 12) {
  return db
    .prepare(
      `SELECT
         id,
         school_id,
         individual_account_id,
         customer_id,
         subscription_id,
         provider,
         provider_invoice_id,
         provider_customer_id,
         provider_subscription_id,
         status,
         currency,
         amount_due,
         amount_paid,
         amount_remaining,
         hosted_invoice_url,
         invoice_pdf,
         billing_reason,
         period_start,
         period_end,
         due_date,
         paid_at,
         provider_payload,
         created_at,
         updated_at
       FROM billing_invoices
       WHERE school_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
    )
    .all(schoolId, limit) as BillingInvoiceRow[];
}

export function getBillingInvoicesForIndividual(individualAccountId: string, limit = 12) {
  return db
    .prepare(
      `SELECT
         id,
         school_id,
         individual_account_id,
         customer_id,
         subscription_id,
         provider,
         provider_invoice_id,
         provider_customer_id,
         provider_subscription_id,
         status,
         currency,
         amount_due,
         amount_paid,
         amount_remaining,
         hosted_invoice_url,
         invoice_pdf,
         billing_reason,
         period_start,
         period_end,
         due_date,
         paid_at,
         provider_payload,
         created_at,
         updated_at
       FROM billing_invoices
       WHERE individual_account_id = ?
       ORDER BY created_at DESC
       LIMIT ?`,
    )
    .all(individualAccountId, limit) as BillingInvoiceRow[];
}

export function getBillingInvoiceByProviderId(
  providerInvoiceId: string,
  provider: PaymentProviderId = "stripe",
) {
  return db
    .prepare(
      `SELECT
         id,
         school_id,
         individual_account_id,
         customer_id,
         subscription_id,
         provider,
         provider_invoice_id,
         provider_customer_id,
         provider_subscription_id,
         status,
         currency,
         amount_due,
         amount_paid,
         amount_remaining,
         hosted_invoice_url,
         invoice_pdf,
         billing_reason,
         period_start,
         period_end,
         due_date,
         paid_at,
         provider_payload,
         created_at,
         updated_at
       FROM billing_invoices
       WHERE provider = ? AND provider_invoice_id = ?`,
    )
    .get(provider, providerInvoiceId) as BillingInvoiceRow | undefined;
}

export function upsertBillingInvoice(input: {
  provider?: PaymentProviderId;
  schoolId?: string | null;
  individualAccountId?: string | null;
  providerInvoiceId: string;
  providerCustomerId?: string | null;
  providerSubscriptionId?: string | null;
  status: string;
  currency?: string | null;
  amountDue?: number | null;
  amountPaid?: number | null;
  amountRemaining?: number | null;
  hostedInvoiceUrl?: string | null;
  invoicePdf?: string | null;
  billingReason?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  dueDate?: string | null;
  paidAt?: string | null;
  providerPayload?: string | null;
}) {
  const owner = resolveOwner(input);
  const now = new Date().toISOString();
  const provider = input.provider ?? "stripe";
  const customer = input.providerCustomerId
    ? getBillingCustomerByProviderId(input.providerCustomerId, provider)
    : undefined;
  const subscription = input.providerSubscriptionId
    ? getBillingSubscriptionByProviderId(input.providerSubscriptionId, provider)
    : undefined;
  const existing = getBillingInvoiceByProviderId(input.providerInvoiceId, provider);

  if (existing) {
    db.prepare(
      `UPDATE billing_invoices
       SET school_id = ?,
           individual_account_id = ?,
           customer_id = ?,
           subscription_id = ?,
           provider_customer_id = ?,
           provider_subscription_id = ?,
           status = ?,
           currency = ?,
           amount_due = ?,
           amount_paid = ?,
           amount_remaining = ?,
           hosted_invoice_url = ?,
           invoice_pdf = ?,
           billing_reason = ?,
           period_start = ?,
           period_end = ?,
           due_date = ?,
           paid_at = ?,
           provider_payload = ?,
           updated_at = ?
       WHERE id = ?`,
    ).run(
      owner.schoolId,
      owner.individualAccountId,
      customer?.id ?? null,
      subscription?.id ?? null,
      input.providerCustomerId ?? null,
      input.providerSubscriptionId ?? null,
      input.status,
      input.currency ?? null,
      input.amountDue ?? null,
      input.amountPaid ?? null,
      input.amountRemaining ?? null,
      input.hostedInvoiceUrl ?? null,
      input.invoicePdf ?? null,
      input.billingReason ?? null,
      input.periodStart ?? null,
      input.periodEnd ?? null,
      input.dueDate ?? null,
      input.paidAt ?? null,
      input.providerPayload ?? null,
      now,
      existing.id,
    );
  } else {
    db.prepare(
      `INSERT INTO billing_invoices (
         id,
         school_id,
         individual_account_id,
         customer_id,
         subscription_id,
         provider,
         provider_invoice_id,
         provider_customer_id,
         provider_subscription_id,
         status,
         currency,
         amount_due,
         amount_paid,
         amount_remaining,
         hosted_invoice_url,
         invoice_pdf,
         billing_reason,
         period_start,
         period_end,
         due_date,
         paid_at,
         provider_payload,
         created_at,
         updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      owner.schoolId,
      owner.individualAccountId,
      customer?.id ?? null,
      subscription?.id ?? null,
      provider,
      input.providerInvoiceId,
      input.providerCustomerId ?? null,
      input.providerSubscriptionId ?? null,
      input.status,
      input.currency ?? null,
      input.amountDue ?? null,
      input.amountPaid ?? null,
      input.amountRemaining ?? null,
      input.hostedInvoiceUrl ?? null,
      input.invoicePdf ?? null,
      input.billingReason ?? null,
      input.periodStart ?? null,
      input.periodEnd ?? null,
      input.dueDate ?? null,
      input.paidAt ?? null,
      input.providerPayload ?? null,
      now,
      now,
    );
  }

  return getBillingInvoiceByProviderId(input.providerInvoiceId, provider);
}

export function getDefaultPaymentMethodForSchool(schoolId: string) {
  return db
    .prepare(
      `SELECT
         id,
         school_id,
         individual_account_id,
         customer_id,
         provider,
         provider_payment_method_id,
         provider_customer_id,
         type,
         brand,
         last4,
         exp_month,
         exp_year,
         funding,
         country,
         is_default,
         provider_payload,
         created_at,
         updated_at
       FROM billing_payment_methods
       WHERE school_id = ?
       ORDER BY is_default DESC, updated_at DESC
       LIMIT 1`,
    )
    .get(schoolId) as BillingPaymentMethodRow | undefined;
}

export function getDefaultPaymentMethodForIndividual(individualAccountId: string) {
  return db
    .prepare(
      `SELECT
         id,
         school_id,
         individual_account_id,
         customer_id,
         provider,
         provider_payment_method_id,
         provider_customer_id,
         type,
         brand,
         last4,
         exp_month,
         exp_year,
         funding,
         country,
         is_default,
         provider_payload,
         created_at,
         updated_at
       FROM billing_payment_methods
       WHERE individual_account_id = ?
       ORDER BY is_default DESC, updated_at DESC
       LIMIT 1`,
    )
    .get(individualAccountId) as BillingPaymentMethodRow | undefined;
}

export function getBillingPaymentMethodByProviderId(
  providerPaymentMethodId: string,
  provider: PaymentProviderId = "stripe",
) {
  return db
    .prepare(
      `SELECT
         id,
         school_id,
         individual_account_id,
         customer_id,
         provider,
         provider_payment_method_id,
         provider_customer_id,
         type,
         brand,
         last4,
         exp_month,
         exp_year,
         funding,
         country,
         is_default,
         provider_payload,
         created_at,
         updated_at
       FROM billing_payment_methods
       WHERE provider = ? AND provider_payment_method_id = ?`,
    )
    .get(provider, providerPaymentMethodId) as BillingPaymentMethodRow | undefined;
}

export function upsertBillingPaymentMethod(input: {
  provider?: PaymentProviderId;
  schoolId?: string | null;
  individualAccountId?: string | null;
  providerPaymentMethodId: string;
  providerCustomerId?: string | null;
  type?: string | null;
  brand?: string | null;
  last4?: string | null;
  expMonth?: number | null;
  expYear?: number | null;
  funding?: string | null;
  country?: string | null;
  isDefault?: boolean;
  providerPayload?: string | null;
}) {
  const owner = resolveOwner(input);
  const now = new Date().toISOString();
  const provider = input.provider ?? "stripe";
  const existing = getBillingPaymentMethodByProviderId(input.providerPaymentMethodId, provider);
  const customer = input.providerCustomerId
    ? getBillingCustomerByProviderId(input.providerCustomerId, provider)
    : undefined;

  if (input.isDefault) {
    const where = ownerWhere(owner);
    db.prepare(
      `UPDATE billing_payment_methods
       SET is_default = 0
       WHERE ${where.clause}`,
    ).run(...where.params);
  }

  if (existing) {
    db.prepare(
      `UPDATE billing_payment_methods
       SET school_id = ?,
           individual_account_id = ?,
           customer_id = ?,
           provider_customer_id = ?,
           type = ?,
           brand = ?,
           last4 = ?,
           exp_month = ?,
           exp_year = ?,
           funding = ?,
           country = ?,
           is_default = ?,
           provider_payload = ?,
           updated_at = ?
       WHERE id = ?`,
    ).run(
      owner.schoolId,
      owner.individualAccountId,
      customer?.id ?? null,
      input.providerCustomerId ?? null,
      input.type ?? null,
      input.brand ?? null,
      input.last4 ?? null,
      input.expMonth ?? null,
      input.expYear ?? null,
      input.funding ?? null,
      input.country ?? null,
      input.isDefault ? 1 : 0,
      input.providerPayload ?? null,
      now,
      existing.id,
    );
  } else {
    db.prepare(
      `INSERT INTO billing_payment_methods (
         id,
         school_id,
         individual_account_id,
         customer_id,
         provider,
         provider_payment_method_id,
         provider_customer_id,
         type,
         brand,
         last4,
         exp_month,
         exp_year,
         funding,
         country,
         is_default,
         provider_payload,
         created_at,
         updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      owner.schoolId,
      owner.individualAccountId,
      customer?.id ?? null,
      provider,
      input.providerPaymentMethodId,
      input.providerCustomerId ?? null,
      input.type ?? null,
      input.brand ?? null,
      input.last4 ?? null,
      input.expMonth ?? null,
      input.expYear ?? null,
      input.funding ?? null,
      input.country ?? null,
      input.isDefault ? 1 : 0,
      input.providerPayload ?? null,
      now,
      now,
    );
  }

  if (input.isDefault) {
    db.prepare(
      `UPDATE billing_customers
       SET default_payment_method_id = ?, updated_at = ?
       WHERE id = ?`,
    ).run(input.providerPaymentMethodId, now, customer?.id ?? null);
  }

  return owner.ownerType === "school"
    ? getDefaultPaymentMethodForSchool(owner.ownerId)
    : getDefaultPaymentMethodForIndividual(owner.ownerId);
}

export function findBillingOwnerByStripeCustomerId(providerCustomerId: string) {
  const row = db
    .prepare(
      `SELECT school_id, individual_account_id
       FROM billing_customers
       WHERE provider = 'stripe' AND provider_customer_id = ?`,
    )
    .get(providerCustomerId) as
    | { school_id: string | null; individual_account_id: string | null }
    | undefined;

  if (!(row?.school_id || row?.individual_account_id)) return null;
  return resolveOwner({
    schoolId: row?.school_id ?? null,
    individualAccountId: row?.individual_account_id ?? null,
  });
}

export function findBillingOwnerByStripeSubscriptionId(providerSubscriptionId: string) {
  const row = db
    .prepare(
      `SELECT school_id, individual_account_id
       FROM billing_subscriptions
       WHERE provider = 'stripe' AND provider_subscription_id = ?`,
    )
    .get(providerSubscriptionId) as
    | { school_id: string | null; individual_account_id: string | null }
    | undefined;

  if (!(row?.school_id || row?.individual_account_id)) return null;
  return resolveOwner({
    schoolId: row?.school_id ?? null,
    individualAccountId: row?.individual_account_id ?? null,
  });
}

export function findBillingOwnerByStripeInvoiceId(providerInvoiceId: string) {
  const row = db
    .prepare(
      `SELECT school_id, individual_account_id
       FROM billing_invoices
       WHERE provider = 'stripe' AND provider_invoice_id = ?`,
    )
    .get(providerInvoiceId) as
    | { school_id: string | null; individual_account_id: string | null }
    | undefined;

  if (!(row?.school_id || row?.individual_account_id)) return null;
  return resolveOwner({
    schoolId: row?.school_id ?? null,
    individualAccountId: row?.individual_account_id ?? null,
  });
}

export function findSchoolIdByStripeCustomerId(providerCustomerId: string) {
  return findBillingOwnerByStripeCustomerId(providerCustomerId)?.schoolId ?? null;
}

export function findSchoolIdByStripeSubscriptionId(providerSubscriptionId: string) {
  return findBillingOwnerByStripeSubscriptionId(providerSubscriptionId)?.schoolId ?? null;
}

export function findSchoolIdByStripeInvoiceId(providerInvoiceId: string) {
  return findBillingOwnerByStripeInvoiceId(providerInvoiceId)?.schoolId ?? null;
}

export function syncSchoolFromSubscription(input: {
  schoolId: string;
  planId: BillingPlan;
  status: "trial" | "active" | "suspended" | "cancelled";
  trialEndsAt?: string | null;
}) {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE schools
     SET plan = ?,
         status = ?,
         trial_ends_at = ?,
         updated_at = ?
     WHERE id = ?`,
  ).run(input.planId, input.status, input.trialEndsAt ?? null, now, input.schoolId);

  return getSchoolBillingState(input.schoolId);
}

export function syncIndividualAccountFromSubscription(input: {
  individualAccountId: string;
  planId: BillingPlan;
  status: "trial" | "active" | "suspended" | "cancelled";
}) {
  db.prepare(
    `UPDATE individual_accounts
     SET plan = ?,
         status = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
  ).run(input.planId, input.status, input.individualAccountId);

  return getIndividualAccountBillingState(input.individualAccountId);
}

export function appendSchoolBillingEvent(input: {
  schoolId: string;
  eventType:
    | "plan_change"
    | "trial_extension"
    | "payment"
    | "refund"
    | "suspension"
    | "reactivation"
    | "cancellation"
    | "note";
  oldValue?: string | null;
  newValue?: string | null;
  amount?: number | null;
  currency?: string | null;
  notes?: string | null;
  createdBy?: string | null;
}) {
  db.prepare(
    `INSERT INTO school_billing_events (
       id,
       school_id,
       event_type,
       old_value,
       new_value,
       amount,
       currency,
       notes,
       created_by
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    uuidv4(),
    input.schoolId,
    input.eventType,
    input.oldValue ?? null,
    input.newValue ?? null,
    input.amount ?? null,
    input.currency ?? "USD",
    input.notes ?? null,
    input.createdBy ?? "system:stripe",
  );
}

export function appendAccountBillingEvent(input: {
  schoolId?: string | null;
  individualAccountId?: string | null;
  eventType:
    | "plan_change"
    | "trial_extension"
    | "payment"
    | "refund"
    | "suspension"
    | "reactivation"
    | "cancellation"
    | "note";
  oldValue?: string | null;
  newValue?: string | null;
  amount?: number | null;
  currency?: string | null;
  notes?: string | null;
  createdBy?: string | null;
}) {
  db.prepare(
    `INSERT INTO account_billing_events (
       id,
       school_id,
       individual_account_id,
       event_type,
       old_value,
       new_value,
       amount,
       currency,
       notes,
       created_by
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    uuidv4(),
    input.schoolId ?? null,
    input.individualAccountId ?? null,
    input.eventType,
    input.oldValue ?? null,
    input.newValue ?? null,
    input.amount ?? null,
    input.currency ?? "USD",
    input.notes ?? null,
    input.createdBy ?? "system:stripe",
  );
}

export async function getBillingWebhookEvent(
  providerEventId: string,
  provider: PaymentProviderId = "stripe",
) {
  return qGet<BillingWebhookEventRow>(
    `SELECT
       id,
       provider,
       provider_event_id,
       school_id,
       individual_account_id,
       event_type,
       signature,
       payload,
       processed,
       received_at,
       processed_at,
       error_message
     FROM billing_webhook_events
     WHERE provider = ? AND provider_event_id = ?`,
    [provider, providerEventId],
  );
}

export async function recordWebhookReceipt(input: {
  provider?: PaymentProviderId;
  providerEventId: string;
  schoolId?: string | null;
  individualAccountId?: string | null;
  eventType: string;
  signature?: string | null;
  payload: string;
}) {
  const provider = input.provider ?? "stripe";
  const existing = await getBillingWebhookEvent(input.providerEventId, provider);
  if (existing) {
    return existing;
  }

  await qRun(
    `INSERT INTO billing_webhook_events (
       id,
       provider,
       provider_event_id,
       school_id,
       individual_account_id,
       event_type,
       signature,
       payload,
       processed,
       received_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    [
      uuidv4(),
      provider,
      input.providerEventId,
      input.schoolId ?? null,
      input.individualAccountId ?? null,
      input.eventType,
      input.signature ?? null,
      input.payload,
      new Date().toISOString(),
    ],
  );

  return getBillingWebhookEvent(input.providerEventId, provider);
}

export async function markWebhookProcessed(
  providerEventId: string,
  schoolId?: string | null,
  individualAccountId?: string | null,
  provider: PaymentProviderId = "stripe",
) {
  await qRun(
    `UPDATE billing_webhook_events
     SET processed = 1,
         school_id = COALESCE(?, school_id),
         individual_account_id = COALESCE(?, individual_account_id),
         processed_at = ?,
         error_message = NULL
     WHERE provider = ? AND provider_event_id = ?`,
    [
      schoolId ?? null,
      individualAccountId ?? null,
      new Date().toISOString(),
      provider,
      providerEventId,
    ],
  );
}

export async function markWebhookFailed(input: {
  providerEventId: string;
  errorMessage: string;
  schoolId?: string | null;
  individualAccountId?: string | null;
  provider?: PaymentProviderId;
}) {
  const provider = input.provider ?? "stripe";

  await qRun(
    `UPDATE billing_webhook_events
     SET school_id = COALESCE(?, school_id),
         individual_account_id = COALESCE(?, individual_account_id),
         processed = 0,
         processed_at = ?,
         error_message = ?
     WHERE provider = ? AND provider_event_id = ?`,
    [
      input.schoolId ?? null,
      input.individualAccountId ?? null,
      new Date().toISOString(),
      input.errorMessage,
      provider,
      input.providerEventId,
    ],
  );
}
