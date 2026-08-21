import { type Response, Router } from "express";
import { qAll, qGet } from "../../db-query";
import type { AuthRequest } from "../../middleware/auth";
import { listBillingPlans } from "../../services/billing/catalog";
import type {
  IndividualAccountRow,
  IndividualBillingEventRow,
  IndividualBillingInvoiceRow,
  IndividualBillingPaymentMethodRow,
  IndividualBillingSubscriptionRow,
  IndividualBillingSummary,
  IndividualUsageRow,
} from "../../types/individual";
import { AppError, catchAsync } from "../../utils/error-handler";
import { getIndividualAccountById } from "../../utils/ownership";

const router = Router();

const getAccount = async (accountId: string) =>
  (await getIndividualAccountById(accountId)) as IndividualAccountRow | undefined;

type NumericRowValue = number | string | null;

type BooleanFlagRowValue = boolean | number | string | null;

type IndividualUsageStorageRow = {
  [Key in keyof IndividualUsageRow]: NumericRowValue;
};

type BillingSubscriptionStorageRow = Omit<
  IndividualBillingSubscriptionRow,
  "cancel_at_period_end"
> & {
  cancel_at_period_end: BooleanFlagRowValue;
};

const toFiniteNumber = (value: NumericRowValue | undefined) => {
  if (value == null) {
    return 0;
  }

  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

const toBooleanFlag = (value: BooleanFlagRowValue | undefined) =>
  value === true || value === 1 || value === "1";

const mapUsageRow = (row: IndividualUsageStorageRow | undefined): IndividualUsageRow => ({
  documents: toFiniteNumber(row?.documents),
  conversations: toFiniteNumber(row?.conversations),
  tickets: toFiniteNumber(row?.tickets),
  training_sources: toFiniteNumber(row?.training_sources),
  notifications: toFiniteNumber(row?.notifications),
});

router.get(
  "/billing",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = req.user.individual_account_id;
    if (!accountId) {
      throw new AppError("Individual account not found.", 404);
    }

    const account = await getAccount(accountId);
    if (!account) {
      throw new AppError("Individual account not found.", 404);
    }

    const [usageRow, history, subscription, paymentMethod, invoices] = await Promise.all([
      qGet<IndividualUsageStorageRow>(
        `SELECT
           (SELECT COUNT(*) FROM documents WHERE individual_account_id = ?) AS documents,
           (SELECT COUNT(*) FROM conversations WHERE individual_account_id = ? AND user_id = ?) AS conversations,
           (SELECT COUNT(*) FROM support_tickets WHERE individual_account_id = ? AND status IN ('open', 'in-progress')) AS tickets,
           (SELECT COUNT(*) FROM training_sources WHERE individual_account_id = ?) AS training_sources,
           (SELECT COUNT(*) FROM notifications WHERE individual_account_id = ? AND (user_id = ? OR user_id IS NULL)) AS notifications`,
        [accountId, accountId, req.user.id, accountId, accountId, accountId, req.user.id],
      ),
      qAll<IndividualBillingEventRow>(
        `SELECT
           id,
           event_type,
           old_value,
           new_value,
           amount,
           currency,
           notes,
           created_at
         FROM account_billing_events
         WHERE individual_account_id = ?
         ORDER BY created_at DESC`,
        [accountId],
      ),
      qGet<BillingSubscriptionStorageRow>(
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
      qGet<IndividualBillingPaymentMethodRow>(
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
         LIMIT 8`,
        [accountId],
      ),
    ]);

    const summary: IndividualBillingSummary = {
      account,
      usage: mapUsageRow(usageRow),
      history,
      subscription: subscription
        ? {
            ...subscription,
            cancel_at_period_end: toBooleanFlag(subscription.cancel_at_period_end),
          }
        : null,
      payment_method: paymentMethod ?? null,
      invoices,
    };

    res.json({
      status: "success",
      data: summary,
    });
  }),
);

router.get(
  "/billing/plans",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = req.user.individual_account_id;
    if (!accountId) {
      throw new AppError("Individual account not found.", 404);
    }

    const account = await getAccount(accountId);
    if (!account) {
      throw new AppError("Individual account not found.", 404);
    }

    res.json({
      status: "success",
      data: {
        current_plan: account.plan,
        plans: await listBillingPlans(),
      },
    });
  }),
);

export default router;
