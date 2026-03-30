import config from "../../config";
import db from "../../db";
import type {
  BillingPlanPriceRow,
  BillingPlanSummary,
  BillingPlanRow,
} from "../../types/billing";

const parseFeatures = (value: string | null) => {
  if (!value) return [] as string[];

  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
};

export function listBillingPlans(): BillingPlanSummary[] {
  const plans = db
    .prepare(
      `SELECT
         id,
         name,
         description,
         tagline,
         accent,
         features_json,
         position,
         is_active,
         is_default,
         created_at,
         updated_at
       FROM billing_plans
       WHERE is_active = 1
       ORDER BY position ASC, name ASC`,
    )
    .all() as BillingPlanRow[];

  const prices = db
    .prepare(
      `SELECT
         id,
         plan_id,
         billing_interval,
         currency,
         amount,
         stripe_price_id,
         is_active,
         is_default,
         created_at,
         updated_at
       FROM billing_plan_prices
       WHERE is_active = 1
       ORDER BY amount ASC, billing_interval ASC`,
    )
    .all() as BillingPlanPriceRow[];

  return plans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    description: plan.description,
    tagline: plan.tagline,
    accent: plan.accent,
    features: parseFeatures(plan.features_json),
    is_default: plan.is_default === 1,
    prices: prices
      .filter((price) => price.plan_id === plan.id)
      .map((price) => ({
        id: price.id,
        interval: price.billing_interval,
        currency: price.currency,
        amount: price.amount,
        stripe_price_id: price.stripe_price_id,
        is_default: price.is_default === 1,
        is_configured: Boolean(config.stripeSecretKey && price.stripe_price_id),
      })),
  }));
}

export function getBillingPriceById(priceId: string) {
  return db
    .prepare(
      `SELECT
         pr.id,
         pr.plan_id,
         pr.billing_interval,
         pr.currency,
         pr.amount,
         pr.stripe_price_id,
         pr.is_active,
         pr.is_default,
         pr.created_at,
         pr.updated_at
       FROM billing_plan_prices pr
       WHERE pr.id = ? AND pr.is_active = 1`,
    )
    .get(priceId) as BillingPlanPriceRow | undefined;
}

export function getBillingPriceByStripePriceId(stripePriceId: string) {
  return db
    .prepare(
      `SELECT
         pr.id,
         pr.plan_id,
         pr.billing_interval,
         pr.currency,
         pr.amount,
         pr.stripe_price_id,
         pr.is_active,
         pr.is_default,
         pr.created_at,
         pr.updated_at
       FROM billing_plan_prices pr
       WHERE pr.stripe_price_id = ?`,
    )
    .get(stripePriceId) as BillingPlanPriceRow | undefined;
}
