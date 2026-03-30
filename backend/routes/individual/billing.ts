import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest } from "../../middleware/auth";
import { listBillingPlans } from "../../services/billing/catalog";
import { getIndividualAccountById } from "../../utils/ownership";
import { AppError, catchAsync } from "../../utils/error-handler";
import type {
  IndividualAccountRow,
  IndividualBillingEventRow,
} from "../../types/individual";

interface UsageRow {
  documents: number;
  conversations: number;
  tickets: number;
  training_sources: number;
  notifications: number;
}

const router = Router();

const getAccount = (accountId: string) =>
  getIndividualAccountById(accountId) as IndividualAccountRow | undefined;

router.get(
  "/billing",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = req.user.individual_account_id;
    if (!accountId) {
      throw new AppError("Individual account not found.", 404);
    }

    const account = getAccount(accountId);
    if (!account) {
      throw new AppError("Individual account not found.", 404);
    }

    const usage = db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM documents WHERE individual_account_id = ?) AS documents,
           (SELECT COUNT(*) FROM conversations WHERE individual_account_id = ? AND user_id = ?) AS conversations,
           (SELECT COUNT(*) FROM support_tickets WHERE individual_account_id = ?) AS tickets,
           (SELECT COUNT(*) FROM training_sources WHERE individual_account_id = ?) AS training_sources,
           (SELECT COUNT(*) FROM notifications WHERE individual_account_id = ? AND user_id = ?) AS notifications`,
      )
      .get(
        accountId,
        accountId,
        req.user.id,
        accountId,
        accountId,
        accountId,
        req.user.id,
      ) as UsageRow;

    const history = db
      .prepare(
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
      )
      .all(accountId) as IndividualBillingEventRow[];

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
          plan_id: string | null;
          status: string;
          billing_interval: string | null;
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
           brand,
           last4,
           exp_month,
           exp_year,
           funding,
           country
         FROM billing_payment_methods
         WHERE individual_account_id = ?
         ORDER BY is_default DESC, updated_at DESC
         LIMIT 1`,
      )
      .get(accountId) as
      | {
          brand: string | null;
          last4: string | null;
          exp_month: number | null;
          exp_year: number | null;
          funding: string | null;
          country: string | null;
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
         LIMIT 8`,
      )
      .all(accountId) as Array<Record<string, unknown>>;

    res.json({
      status: "success",
      data: {
        account,
        usage,
        history,
        subscription: subscription
          ? {
              ...subscription,
              cancel_at_period_end: subscription.cancel_at_period_end === 1,
            }
          : null,
        payment_method: paymentMethod ?? null,
        invoices,
      },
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

    const account = getAccount(accountId);
    if (!account) {
      throw new AppError("Individual account not found.", 404);
    }

    res.json({
      status: "success",
      data: {
        current_plan: account.plan,
        plans: listBillingPlans(),
      },
    });
  }),
);

export default router;
