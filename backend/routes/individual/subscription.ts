import { type Response, Router } from "express";
import config from "../../config";
import { qAll, qGet } from "../../db-query";
import type { AuthRequest } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { getBillingPriceById } from "../../services/billing/catalog";
import { createHostedCheckoutSession } from "../../services/billing/checkout";
import { createBillingPortalSession } from "../../services/billing/portal";
import type {
  IndividualAccountRow,
  IndividualBillingInvoiceRow,
  IndividualSubscriptionSnapshot,
} from "../../types/individual";
import { AppError, catchAsync } from "../../utils/error-handler";
import { getIndividualAccountById } from "../../utils/ownership";
import { individualCheckoutSessionSchema, individualPortalSessionSchema } from "../../validations";

const router = Router();

const getAccount = async (accountId: string) =>
  (await getIndividualAccountById(accountId)) as IndividualAccountRow | undefined;

type BooleanFlagRowValue = boolean | number | string | null;

type BillingCustomerSnapshotRow = NonNullable<IndividualSubscriptionSnapshot["customer"]>;

type BillingSubscriptionSnapshotStorageRow = Omit<
  NonNullable<IndividualSubscriptionSnapshot["subscription"]>,
  "cancel_at_period_end"
> & {
  cancel_at_period_end: BooleanFlagRowValue;
};

type BillingPaymentMethodSnapshotRow = NonNullable<
  IndividualSubscriptionSnapshot["payment_method"]
>;

const toBooleanFlag = (value: BooleanFlagRowValue | undefined) =>
  value === true || value === 1 || value === "1";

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
    throw new AppError("Billing return path must stay on this application.", 400);
  }

  let resolvedUrl: URL;
  try {
    resolvedUrl =
      candidate.startsWith("http://") || candidate.startsWith("https://")
        ? new URL(candidate)
        : new URL(candidate.startsWith("/") ? candidate : `/${candidate}`, frontendBaseUrl);
  } catch {
    throw new AppError("Billing return path is invalid.", 400);
  }

  if (resolvedUrl.origin !== frontendBaseUrl.origin) {
    throw new AppError("Billing return path must stay on this application.", 400);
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

    const account = await getAccount(accountId);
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

    const [billingCustomer, subscription, paymentMethod, invoices] = await Promise.all([
      qGet<BillingCustomerSnapshotRow>(
        `SELECT
           id,
           provider_customer_id,
           email,
           name
         FROM billing_customers
         WHERE individual_account_id = ?`,
        [accountId],
      ),
      qGet<BillingSubscriptionSnapshotStorageRow>(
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
        [accountId],
      ),
      qGet<BillingPaymentMethodSnapshotRow>(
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
        [accountId],
      ),
      qAll<IndividualBillingInvoiceRow>(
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
        [accountId],
      ),
    ]);

    snapshot.customer = billingCustomer ?? null;
    snapshot.subscription = subscription
      ? {
          ...subscription,
          cancel_at_period_end: toBooleanFlag(subscription.cancel_at_period_end),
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

    const account = await getAccount(accountId);
    if (!account) {
      throw new AppError("Individual account not found.", 404);
    }

    const { price_id, success_path, cancel_path } = req.body as {
      price_id: string;
      success_path?: string;
      cancel_path?: string;
    };

    const price = await getBillingPriceById(price_id);
    if (!price) {
      throw new AppError("Billing price not found.", 404);
    }
    if (!(config.stripeSecretKey && price.stripe_price_id)) {
      throw new AppError("Stripe checkout is not configured for this billing price.", 503);
    }

    const customer = await qGet<{ provider_customer_id: string }>(
      `SELECT provider_customer_id
       FROM billing_customers
       WHERE individual_account_id = ?`,
      [accountId],
    );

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
      successUrl: normalizeReturnUrl(success_path, "/i/billing/plan?checkout=success"),
      cancelUrl: normalizeReturnUrl(cancel_path, "/i/billing/plan?checkout=cancelled"),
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

    if (!(config.stripeSecretKey && config.stripeBillingPortalEnabled)) {
      throw new AppError("Stripe billing portal is not configured.", 503);
    }

    const customer = await qGet<{ provider_customer_id: string }>(
      `SELECT provider_customer_id
       FROM billing_customers
       WHERE individual_account_id = ?`,
      [accountId],
    );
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
