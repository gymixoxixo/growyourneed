import crypto from "node:crypto";
import { isPaymentProviderId, type PaymentProviderId } from "../../../shared/payments";
import type { BillingInterval, BillingPlan } from "../../types/billing";
import { applyProviderPaymentStatus } from "../payments/ledger";
import { getBillingPriceByStripePriceId } from "./catalog";
import {
  appendAccountBillingEvent,
  appendSchoolBillingEvent,
  type BillingOwnerRef,
  findBillingOwnerByStripeCustomerId,
  findBillingOwnerByStripeInvoiceId,
  findBillingOwnerByStripeSubscriptionId,
  getBillingCustomerByProviderId,
  getBillingWebhookEvent,
  getCurrentBillingSubscription,
  getCurrentBillingSubscriptionForIndividual,
  getIndividualAccountBillingState,
  getSchoolBillingState,
  markWebhookFailed,
  markWebhookProcessed,
  recordWebhookReceipt,
  syncIndividualAccountFromSubscription,
  syncSchoolFromSubscription,
  upsertBillingCustomer,
  upsertBillingInvoice,
  upsertBillingPaymentMethod,
  upsertBillingSubscription,
} from "./projection";

interface StripeEventLike {
  id: string;
  type: string;
  data?: {
    object?: Record<string, unknown>;
  };
}

const STRIPE_TOLERANCE_SECONDS = 300;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const asString = (value: unknown) => (typeof value === "string" && value.length > 0 ? value : null);

const asNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const centsToAmount = (value: unknown) => {
  const cents = asNumber(value);
  return cents == null ? null : cents / 100;
};

const unixToIso = (value: unknown) => {
  const timestamp = asNumber(value);
  return timestamp == null ? null : new Date(timestamp * 1000).toISOString();
};

const mapStripeInterval = (value: unknown): BillingInterval | null => {
  if (value === "month") return "monthly";
  if (value === "year") return "annual";
  return null;
};

const mapTenantStatus = (value: string) => {
  switch (value) {
    case "trialing":
      return "trial" as const;
    case "active":
      return "active" as const;
    case "canceled":
      return "cancelled" as const;
    default:
      return "suspended" as const;
  }
};

const determineEventType = (input: {
  previousPlan: BillingPlan;
  previousStatus: "trial" | "active" | "suspended" | "cancelled";
  nextPlan: BillingPlan;
  nextStatus: "trial" | "active" | "suspended" | "cancelled";
}) => {
  if (input.nextStatus === "cancelled") return "cancellation" as const;
  if (
    input.previousStatus === "suspended" &&
    (input.nextStatus === "trial" || input.nextStatus === "active")
  ) {
    return "reactivation" as const;
  }
  if (input.nextStatus === "suspended" && input.previousStatus !== "suspended") {
    return "suspension" as const;
  }
  if (input.previousPlan !== input.nextPlan) return "plan_change" as const;
  return "note" as const;
};

const getEventObject = (event: StripeEventLike) =>
  isRecord(event.data) && isRecord(event.data.object) ? event.data.object : {};

const getMetadata = (object: Record<string, unknown>) =>
  isRecord(object.metadata) ? object.metadata : {};

const getPaymentProviderFromMetadata = (metadata: Record<string, unknown>) => {
  const provider = asString(metadata.payment_provider);
  return provider && isPaymentProviderId(provider) ? provider : "stripe";
};

const getPaymentOwnershipFromMetadata = (metadata: Record<string, unknown>) => ({
  expectedSchoolId: asString(metadata.school_id),
  expectedStudentId: asString(metadata.student_id),
});

async function applyRequiredProviderPaymentStatus(input: {
  paymentId: string;
  provider: PaymentProviderId;
  status: "pending" | "completed" | "failed" | "refunded";
  providerPaymentId?: string | null;
  providerRefundId?: string | null;
  refundAmount?: number | null;
  providerPayload?: string | null;
  expectedSchoolId?: string | null;
  expectedStudentId?: string | null;
}) {
  const snapshot = await applyProviderPaymentStatus(input);
  if (!snapshot) {
    throw new Error("Payment transaction not found for provider webhook.");
  }

  return snapshot;
}

const getStripeRefundId = (object: Record<string, unknown>) => {
  if (isRecord(object.refunds) && Array.isArray(object.refunds.data)) {
    const [refund] = object.refunds.data;
    if (isRecord(refund)) {
      return asString(refund.id);
    }
  }

  return asString(object.refund);
};

const getCustomerId = (object: Record<string, unknown>) => {
  const direct = asString(object.customer);
  if (direct) return direct;
  if (isRecord(object.customer)) {
    return asString(object.customer.id);
  }
  return null;
};

const getSubscriptionId = (object: Record<string, unknown>) => {
  const direct = asString(object.subscription);
  if (direct) return direct;
  if (isRecord(object.subscription)) {
    return asString(object.subscription.id);
  }
  return null;
};

const extractStripePrice = (object: Record<string, unknown>) => {
  if (!(isRecord(object.items) && Array.isArray(object.items.data))) {
    return null;
  }

  const [item] = object.items.data;
  if (!(isRecord(item) && isRecord(item.price))) return null;

  const stripePriceId = asString(item.price.id);
  const currency = asString(item.price.currency);
  const unitAmount = centsToAmount(item.price.unit_amount);
  const recurring = isRecord(item.price.recurring) ? item.price.recurring : null;

  return {
    stripePriceId,
    currency,
    unitAmount,
    interval: recurring ? mapStripeInterval(recurring.interval) : null,
  };
};

const extractInvoicePeriod = (object: Record<string, unknown>) => {
  if (!(isRecord(object.lines) && Array.isArray(object.lines.data))) {
    return { start: null, end: null };
  }

  const [line] = object.lines.data;
  if (!(isRecord(line) && isRecord(line.period))) {
    return { start: null, end: null };
  }

  return {
    start: unixToIso(line.period.start),
    end: unixToIso(line.period.end),
  };
};

const resolveBillingOwner = async (
  eventType: string,
  object: Record<string, unknown>,
): Promise<BillingOwnerRef | null> => {
  const metadata = getMetadata(object);
  const ownerType = asString(metadata.owner_type);
  const ownerId = asString(metadata.owner_id);
  if (ownerType === "school" && ownerId) {
    return {
      ownerType: "school",
      schoolId: ownerId,
      individualAccountId: null,
      ownerId,
    };
  }
  if (ownerType === "individual" && ownerId) {
    return {
      ownerType: "individual",
      schoolId: null,
      individualAccountId: ownerId,
      ownerId,
    };
  }

  const metadataSchoolId = asString(metadata.school_id);
  if (metadataSchoolId) {
    return {
      ownerType: "school",
      schoolId: metadataSchoolId,
      individualAccountId: null,
      ownerId: metadataSchoolId,
    };
  }

  const metadataIndividualAccountId = asString(metadata.individual_account_id);
  if (metadataIndividualAccountId) {
    return {
      ownerType: "individual",
      schoolId: null,
      individualAccountId: metadataIndividualAccountId,
      ownerId: metadataIndividualAccountId,
    };
  }

  const clientReferenceId = asString(object.client_reference_id);
  if (clientReferenceId) {
    return {
      ownerType: "individual",
      schoolId: null,
      individualAccountId: clientReferenceId,
      ownerId: clientReferenceId,
    };
  }

  const customerId = getCustomerId(object);
  if (customerId) {
    const owner = await findBillingOwnerByStripeCustomerId(customerId);
    if (owner) return owner;
  }

  const subscriptionId = getSubscriptionId(object);
  if (subscriptionId) {
    const owner = await findBillingOwnerByStripeSubscriptionId(subscriptionId);
    if (owner) return owner;
  }

  if (eventType.startsWith("invoice.")) {
    const invoiceId = asString(object.id);
    if (invoiceId) {
      return findBillingOwnerByStripeInvoiceId(invoiceId);
    }
  }

  return null;
};

const appendOwnerBillingEvent = async (
  owner: BillingOwnerRef,
  input: Parameters<typeof appendAccountBillingEvent>[0],
) => {
  if (owner.ownerType === "school" && owner.schoolId) {
    await appendSchoolBillingEvent({
      schoolId: owner.schoolId,
      eventType: input.eventType,
      oldValue: input.oldValue,
      newValue: input.newValue,
      amount: input.amount,
      currency: input.currency,
      notes: input.notes,
      createdBy: input.createdBy,
    });
  }

  await appendAccountBillingEvent({
    schoolId: owner.schoolId,
    individualAccountId: owner.individualAccountId,
    eventType: input.eventType,
    oldValue: input.oldValue,
    newValue: input.newValue,
    amount: input.amount,
    currency: input.currency,
    notes: input.notes,
    createdBy: input.createdBy,
  });
};

export function verifyStripeSignature(input: {
  payload: string | Buffer;
  signatureHeader: string;
  webhookSecret: string;
}) {
  const payload =
    typeof input.payload === "string" ? input.payload : input.payload.toString("utf8");
  const parts = input.signatureHeader
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));

  if (!timestamp || signatures.length === 0) {
    return false;
  }

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > STRIPE_TOLERANCE_SECONDS) {
    return false;
  }

  const signedPayload = `${timestamp}.${payload}`;
  const expected = crypto
    .createHmac("sha256", input.webhookSecret)
    .update(signedPayload, "utf8")
    .digest("hex");

  return signatures.some((signature) => {
    const provided = Buffer.from(signature, "hex");
    const candidate = Buffer.from(expected, "hex");

    return provided.length === candidate.length && crypto.timingSafeEqual(provided, candidate);
  });
}

export async function processStripeWebhookEvent(input: {
  event: StripeEventLike;
  rawPayload: string;
  signatureHeader?: string | null;
}) {
  const object = getEventObject(input.event);
  let owner = await resolveBillingOwner(input.event.type, object);

  const existingEvent = await getBillingWebhookEvent(input.event.id);
  if (existingEvent?.processed === 1) {
    return {
      alreadyProcessed: true,
      schoolId: existingEvent.school_id,
      individualAccountId: existingEvent.individual_account_id,
    };
  }

  await recordWebhookReceipt({
    providerEventId: input.event.id,
    schoolId: owner?.schoolId ?? null,
    individualAccountId: owner?.individualAccountId ?? null,
    eventType: input.event.type,
    signature: input.signatureHeader ?? null,
    payload: input.rawPayload,
  });

  try {
    switch (input.event.type) {
      case "checkout.session.completed": {
        const metadata = getMetadata(object);
        const paymentTransactionId = asString(metadata.payment_transaction_id);
        if (paymentTransactionId) {
          await applyRequiredProviderPaymentStatus({
            paymentId: paymentTransactionId,
            provider: getPaymentProviderFromMetadata(metadata),
            status: asString(object.payment_status) === "paid" ? "completed" : "pending",
            providerPaymentId: asString(object.payment_intent) || asString(object.id),
            providerPayload: JSON.stringify(object),
            ...getPaymentOwnershipFromMetadata(metadata),
          });
          break;
        }

        const customerId = getCustomerId(object);
        owner = owner || (await resolveBillingOwner(input.event.type, object));

        if (owner && customerId) {
          const customerDetails = isRecord(object.customer_details) ? object.customer_details : {};

          await upsertBillingCustomer({
            schoolId: owner.schoolId,
            individualAccountId: owner.individualAccountId,
            providerCustomerId: customerId,
            email: asString(customerDetails.email) || asString(object.customer_email),
            name: asString(customerDetails.name),
          });

          await appendOwnerBillingEvent(owner, {
            eventType: "note",
            notes:
              owner.ownerType === "school"
                ? "Stripe checkout completed for the school subscription."
                : "Stripe checkout completed for the personal subscription.",
            createdBy: "system:stripe",
          });
        }
        break;
      }

      case "payment_intent.succeeded": {
        const metadata = getMetadata(object);
        const paymentTransactionId = asString(metadata.payment_transaction_id);
        if (paymentTransactionId) {
          await applyRequiredProviderPaymentStatus({
            paymentId: paymentTransactionId,
            provider: getPaymentProviderFromMetadata(metadata),
            status: "completed",
            providerPaymentId: asString(object.id),
            providerPayload: JSON.stringify(object),
            ...getPaymentOwnershipFromMetadata(metadata),
          });
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const metadata = getMetadata(object);
        const paymentTransactionId = asString(metadata.payment_transaction_id);
        if (paymentTransactionId) {
          await applyRequiredProviderPaymentStatus({
            paymentId: paymentTransactionId,
            provider: getPaymentProviderFromMetadata(metadata),
            status: "failed",
            providerPaymentId: asString(object.id),
            providerPayload: JSON.stringify(object),
            ...getPaymentOwnershipFromMetadata(metadata),
          });
        }
        break;
      }

      case "customer.updated": {
        const customerId = asString(object.id);
        const ownerFromCustomer = customerId
          ? await findBillingOwnerByStripeCustomerId(customerId)
          : null;

        if (customerId && ownerFromCustomer) {
          owner = owner || ownerFromCustomer;
          const invoiceSettings = isRecord(object.invoice_settings) ? object.invoice_settings : {};

          await upsertBillingCustomer({
            schoolId: ownerFromCustomer.schoolId,
            individualAccountId: ownerFromCustomer.individualAccountId,
            providerCustomerId: customerId,
            email: asString(object.email),
            name: asString(object.name),
            defaultPaymentMethodId: asString(invoiceSettings.default_payment_method),
          });
        }
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const customerId = getCustomerId(object);
        const subscriptionId = asString(object.id);

        if (!(customerId && subscriptionId)) {
          throw new Error("Missing Stripe customer or subscription identifier.");
        }

        owner = owner || (await findBillingOwnerByStripeCustomerId(customerId));
        if (!owner) {
          throw new Error("Unable to resolve billing owner for the subscription event.");
        }

        await upsertBillingCustomer({
          schoolId: owner.schoolId,
          individualAccountId: owner.individualAccountId,
          providerCustomerId: customerId,
        });

        const metadata = getMetadata(object);
        const stripePrice = extractStripePrice(object);
        const priceRecord = stripePrice?.stripePriceId
          ? await getBillingPriceByStripePriceId(stripePrice.stripePriceId)
          : undefined;

        const previousState =
          owner.ownerType === "school"
            ? await getSchoolBillingState(owner.ownerId)
            : await getIndividualAccountBillingState(owner.ownerId);
        if (!previousState) {
          throw new Error("Billing owner not found for subscription sync.");
        }

        const nextPlan = priceRecord?.plan_id || previousState.plan;
        const nextStatus = mapTenantStatus(asString(object.status) || "incomplete");
        const subscription = await upsertBillingSubscription({
          schoolId: owner.schoolId,
          individualAccountId: owner.individualAccountId,
          providerSubscriptionId: subscriptionId,
          providerCustomerId: customerId,
          planId: nextPlan,
          priceId: priceRecord?.id || asString(metadata.price_id),
          status:
            (asString(object.status) as
              | "incomplete"
              | "incomplete_expired"
              | "trialing"
              | "active"
              | "past_due"
              | "canceled"
              | "unpaid"
              | "paused") || "incomplete",
          billingInterval: priceRecord?.billing_interval || stripePrice?.interval,
          currency: priceRecord?.currency || stripePrice?.currency,
          unitAmount: priceRecord?.amount || stripePrice?.unitAmount,
          cancelAtPeriodEnd: object.cancel_at_period_end === true,
          currentPeriodStart: unixToIso(object.current_period_start),
          currentPeriodEnd: unixToIso(object.current_period_end),
          trialEndsAt: unixToIso(object.trial_end),
          canceledAt: unixToIso(object.canceled_at),
          providerPayload: JSON.stringify(object),
        });

        if (owner.ownerType === "school" && owner.schoolId) {
          await syncSchoolFromSubscription({
            schoolId: owner.schoolId,
            planId: nextPlan,
            status: nextStatus,
            trialEndsAt: subscription?.trial_ends_at ?? null,
          });
        } else if (owner.individualAccountId) {
          await syncIndividualAccountFromSubscription({
            individualAccountId: owner.individualAccountId,
            planId: nextPlan,
            status: nextStatus,
          });
        }

        await appendOwnerBillingEvent(owner, {
          eventType: determineEventType({
            previousPlan: previousState.plan,
            previousStatus: previousState.status,
            nextPlan,
            nextStatus,
          }),
          oldValue: previousState.plan,
          newValue: nextPlan,
          notes: `Stripe subscription status changed to ${subscription?.status ?? "unknown"}.`,
          createdBy: "system:stripe",
        });
        break;
      }

      case "invoice.created":
      case "invoice.updated":
      case "invoice.finalized":
      case "invoice.paid":
      case "invoice.payment_succeeded":
      case "invoice.payment_failed": {
        const invoiceId = asString(object.id);
        if (!invoiceId) {
          throw new Error("Missing Stripe invoice identifier.");
        }

        const customerId = getCustomerId(object);
        const subscriptionId = getSubscriptionId(object);
        if (!owner && customerId) {
          owner = await findBillingOwnerByStripeCustomerId(customerId);
        }
        if (!owner && subscriptionId) {
          owner = await findBillingOwnerByStripeSubscriptionId(subscriptionId);
        }

        if (!owner) {
          throw new Error("Unable to resolve billing owner for the invoice event.");
        }

        const period = extractInvoicePeriod(object);
        const invoice = await upsertBillingInvoice({
          schoolId: owner.schoolId,
          individualAccountId: owner.individualAccountId,
          providerInvoiceId: invoiceId,
          providerCustomerId: customerId,
          providerSubscriptionId: subscriptionId,
          status: asString(object.status) || "open",
          currency: asString(object.currency),
          amountDue: centsToAmount(object.amount_due),
          amountPaid: centsToAmount(object.amount_paid),
          amountRemaining: centsToAmount(object.amount_remaining),
          hostedInvoiceUrl: asString(object.hosted_invoice_url),
          invoicePdf: asString(object.invoice_pdf),
          billingReason: asString(object.billing_reason),
          periodStart: period.start,
          periodEnd: period.end,
          dueDate: unixToIso(object.due_date),
          paidAt: unixToIso(
            object.status_transitions && isRecord(object.status_transitions)
              ? object.status_transitions.paid_at
              : null,
          ),
          providerPayload: JSON.stringify(object),
        });

        if (
          input.event.type === "invoice.paid" ||
          input.event.type === "invoice.payment_succeeded"
        ) {
          await appendOwnerBillingEvent(owner, {
            eventType: "payment",
            amount: invoice?.amount_paid ?? invoice?.amount_due ?? null,
            currency: invoice?.currency ?? "USD",
            notes: "Stripe invoice payment succeeded.",
            createdBy: "system:stripe",
          });
        }

        if (input.event.type === "invoice.payment_failed") {
          await appendOwnerBillingEvent(owner, {
            eventType: "note",
            notes: "Stripe invoice payment failed for this account.",
            createdBy: "system:stripe",
          });
        }
        break;
      }

      case "payment_method.attached":
      case "payment_method.updated": {
        const paymentMethodId = asString(object.id);
        const customerId = getCustomerId(object);
        if (!(paymentMethodId && customerId)) {
          throw new Error("Missing Stripe payment method identifiers.");
        }

        owner = owner || (await findBillingOwnerByStripeCustomerId(customerId));
        if (!owner) {
          throw new Error("Unable to resolve billing owner for the payment method event.");
        }

        const currentCustomer = await getBillingCustomerByProviderId(customerId);
        const card = isRecord(object.card) ? object.card : {};
        const hasActiveSubscription =
          owner.ownerType === "school"
            ? Boolean(owner.schoolId && (await getCurrentBillingSubscription(owner.schoolId)))
            : Boolean(
                owner.individualAccountId &&
                  (await getCurrentBillingSubscriptionForIndividual(owner.individualAccountId)),
              );

        await upsertBillingPaymentMethod({
          schoolId: owner.schoolId,
          individualAccountId: owner.individualAccountId,
          providerPaymentMethodId: paymentMethodId,
          providerCustomerId: customerId,
          type: asString(object.type),
          brand: asString(card.brand),
          last4: asString(card.last4),
          expMonth: asNumber(card.exp_month),
          expYear: asNumber(card.exp_year),
          funding: asString(card.funding),
          country: asString(card.country),
          isDefault:
            currentCustomer?.default_payment_method_id === paymentMethodId ||
            !hasActiveSubscription,
          providerPayload: JSON.stringify(object),
        });
        break;
      }

      case "charge.refunded": {
        const metadata = getMetadata(object);
        const paymentTransactionId = asString(metadata.payment_transaction_id);
        if (paymentTransactionId) {
          await applyRequiredProviderPaymentStatus({
            paymentId: paymentTransactionId,
            provider: getPaymentProviderFromMetadata(metadata),
            status: "refunded",
            providerRefundId: getStripeRefundId(object),
            refundAmount: centsToAmount(object.amount_refunded),
            providerPayload: JSON.stringify(object),
            ...getPaymentOwnershipFromMetadata(metadata),
          });
        }

        const invoiceId = asString(object.invoice);
        const customerId = getCustomerId(object);
        if (!owner && invoiceId) {
          owner = await findBillingOwnerByStripeInvoiceId(invoiceId);
        }
        if (!owner && customerId) {
          owner = await findBillingOwnerByStripeCustomerId(customerId);
        }

        if (owner) {
          await appendOwnerBillingEvent(owner, {
            eventType: "refund",
            amount: centsToAmount(object.amount_refunded),
            currency: asString(object.currency) || "USD",
            notes: "Stripe refund recorded.",
            createdBy: "system:stripe",
          });
        }
        break;
      }

      default:
        break;
    }

    await markWebhookProcessed(
      input.event.id,
      owner?.schoolId ?? null,
      owner?.individualAccountId ?? null,
    );
    return {
      alreadyProcessed: false,
      schoolId: owner?.schoolId ?? null,
      individualAccountId: owner?.individualAccountId ?? null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown webhook failure";
    await markWebhookFailed({
      providerEventId: input.event.id,
      errorMessage: message,
      schoolId: owner?.schoolId ?? null,
      individualAccountId: owner?.individualAccountId ?? null,
    });
    throw error;
  }
}
