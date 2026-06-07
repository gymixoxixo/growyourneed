import { Response, Router } from "express";
import config from "../../config";
import db from "../../db";
import { AuthRequest } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { getBillingPriceById } from "../../services/billing/catalog";
import { createHostedCheckoutSession } from "../../services/billing/checkout";
import { createBillingPortalSession } from "../../services/billing/portal";
import { AppError, catchAsync } from "../../utils/error-handler";
import { getIndividualAccountById } from "../../utils/ownership";
import {
  individualCheckoutSessionSchema,
  individualPortalSessionSchema,
} from "../../validations";
import type {
  IndividualAccountRow,
  IndividualSubscriptionSnapshot,
} from "../../types/individual";

const router = Router();

const getAccount = (accountId: string) =>
  getIndividualAccountById(accountId) as IndividualAccountRow | undefined;

const getFrontendBaseUrl = () => {
  try {
    return new URL(config.frontendUrl);
  } catch {
    throw new AppError("Frontend URL is not configured correctly.", 500);
  }
};

const normalizeReturnUrl = (path: string | undefined, fallback: string) => {
  const frontendBaseUrl = getFrontendBaseUrl();
  const fallbackUrl = new URL(fallback, frontendBaseUrl).toString();
  const candidate = path?.trim();

  if (!candidate) {
    return fallbackUrl;
  }

  if (candidate.startsWith("//") || candidate.includes("\\")) {
    throw new AppError(
      "Billing return path must stay on this application.",
      400,
    );
  }

  let resolvedUrl: URL;
  try {
    resolvedUrl =
      candidate.startsWith("http://") || candidate.startsWith("https://")
        ? new URL(candidate)
        : new URL(
            candidate.startsWith("/") ? candidate : `/${candidate}`,
            frontendBaseUrl,
          );
  } catch {
    throw new AppError("Billing return path is invalid.", 400);
  }

  if (resolvedUrl.origin !== frontendBaseUrl.origin) {
    throw new AppError(
      "Billing return path must stay on this application.",
      400,
    );
  }

  return resolvedUrl.toString();
};

router.get(
  "/billing/subscription",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = req.user.individual_account_id;
    if (!accountId) {
      throw new AppError("Individual account not found.", 404);
    }

    const account = getAccount(accountId);
    if (!account) {
      throw new AppError("Individual account not found.", 404);
    }

    const snapshot: IndividualSubscriptionSnapshot = {
      account,
      customer: null,
      subscription: null,
      payment_method: null,
      invoices: [],
      portal_available: false,
      configuration_ready: Boolean(config.stripeSecretKey),
    };

    const billingCustomer = db
      .prepare(
        `SELECT
           id,
           provider_customer_id,
           email,
           name
         FROM billing_customers
         WHERE individual_account_id = ?`,
      )
      .get(accountId) as
      | {
          id: string;
          provider_customer_id: string;
          email: string | null;
          name: string | null;
        }
      | undefined;

    const subscription = db
      .prepare(
        `SELECT
           id,
           provider_subscription_id,
           plan_id,
           status,
           billing_interval,
           currency,
           unit_amount,
           cancel_at_period_end,
           current_period_start,
           current_period_end,
           trial_ends_at,
           canceled_at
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
      .get(accountId) as
      | {
          id: string;
          provider_subscription_id: string;
          plan_id: "starter" | "professional" | "enterprise" | null;
          status:
            | "incomplete"
            | "incomplete_expired"
            | "trialing"
            | "active"
            | "past_due"
            | "canceled"
            | "unpaid"
            | "paused";
          billing_interval: "monthly" | "annual" | null;
          currency: string | null;
          unit_amount: number | null;
          cancel_at_period_end: number;
          current_period_start: string | null;
          current_period_end: string | null;
          trial_ends_at: string | null;
          canceled_at: string | null;
        }
      | undefined;

    const paymentMethod = db
      .prepare(
        `SELECT
           id,
           brand,
           last4,
           exp_month,
           exp_year,
           funding,
           country,
           type
         FROM billing_payment_methods
         WHERE individual_account_id = ?
         ORDER BY is_default DESC, updated_at DESC
         LIMIT 1`,
      )
      .get(accountId) as
      | {
          id: string;
          brand: string | null;
          last4: string | null;
          exp_month: number | null;
          exp_year: number | null;
          funding: string | null;
          country: string | null;
          type: string | null;
        }
      | undefined;

    const invoices = db
      .prepare(
        `SELECT
           id,
           provider_invoice_id,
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
           created_at
         FROM billing_invoices
         WHERE individual_account_id = ?
         ORDER BY created_at DESC
         LIMIT 20`,
      )
      .all(accountId) as IndividualSubscriptionSnapshot["invoices"];

    snapshot.customer = billingCustomer ?? null;
    snapshot.subscription = subscription
      ? {
          ...subscription,
          cancel_at_period_end: subscription.cancel_at_period_end === 1,
        }
      : null;
    snapshot.payment_method = paymentMethod ?? null;
    snapshot.invoices = invoices;
    snapshot.portal_available = Boolean(
      config.stripeSecretKey &&
        config.stripeBillingPortalEnabled &&
        billingCustomer?.provider_customer_id,
    );

    res.json({
      status: "success",
      data: snapshot,
    });
  }),
);

router.post(
  "/billing/checkout-session",
  validate(individualCheckoutSessionSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = req.user.individual_account_id;
    if (!accountId) {
      throw new AppError("Individual account not found.", 404);
    }

    const account = getAccount(accountId);
    if (!account) {
      throw new AppError("Individual account not found.", 404);
    }

    const { price_id, success_path, cancel_path } = req.body as {
      price_id: string;
      success_path?: string;
      cancel_path?: string;
    };

    const price = getBillingPriceById(price_id);
    if (!price) {
      throw new AppError("Billing price not found.", 404);
    }
    if (!config.stripeSecretKey || !price.stripe_price_id) {
      throw new AppError(
        "Stripe checkout is not configured for this billing price.",
        503,
      );
    }

    const customer = db
      .prepare(
        `SELECT provider_customer_id
         FROM billing_customers
         WHERE individual_account_id = ?`,
      )
      .get(accountId) as { provider_customer_id: string } | undefined;

    const session = await createHostedCheckoutSession({
      ownerType: "individual",
      ownerId: accountId,
      userId: req.user.id,
      userEmail: req.user.email,
      userName: req.user.name,
      priceId: price.id,
      stripePriceId: price.stripe_price_id,
      planId: price.plan_id,
      customerId: customer?.provider_customer_id,
      successUrl: normalizeReturnUrl(
        success_path,
        "/i/billing/plan?checkout=success",
      ),
      cancelUrl: normalizeReturnUrl(
        cancel_path,
        "/i/billing/plan?checkout=cancelled",
      ),
      accountLabel: account.display_name,
    });

    res.status(201).json({
      status: "success",
      data: session,
    });
  }),
);

router.post(
  "/billing/portal-session",
  validate(individualPortalSessionSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = req.user.individual_account_id;
    if (!accountId) {
      throw new AppError("Individual account not found.", 404);
    }

    if (!config.stripeSecretKey || !config.stripeBillingPortalEnabled) {
      throw new AppError("Stripe billing portal is not configured.", 503);
    }

    const customer = db
      .prepare(
        `SELECT provider_customer_id
         FROM billing_customers
         WHERE individual_account_id = ?`,
      )
      .get(accountId) as { provider_customer_id: string } | undefined;
    if (!customer?.provider_customer_id) {
      throw new AppError(
        "Billing portal is unavailable until a Stripe customer profile exists.",
        409,
      );
    }

    const { return_path } = req.body as { return_path?: string };
    const session = await createBillingPortalSession({
      customerId: customer.provider_customer_id,
      returnUrl: normalizeReturnUrl(return_path, "/i/billing/plan"),
    });

    res.status(201).json({
      status: "success",
      data: session,
    });
  }),
);

export default router;
