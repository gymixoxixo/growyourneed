import { URLSearchParams } from "url";
import config from "../../config";

interface StripeCheckoutSessionInput {
  ownerType: "school" | "individual";
  ownerId: string;
  userId: string;
  userEmail: string;
  userName: string;
  priceId: string;
  stripePriceId: string;
  planId: string;
  customerId?: string | null;
  successUrl: string;
  cancelUrl: string;
  accountLabel?: string | null;
}

interface StripeCheckoutSessionResponse {
  id: string;
  url: string;
}

const STRIPE_API_BASE = "https://api.stripe.com/v1";

async function stripeFormRequest<T>(
  path: string,
  params: URLSearchParams,
): Promise<T> {
  if (!config.stripeSecretKey) {
    throw new Error("Stripe is not configured for this environment.");
  }

  const response = await fetch(`${STRIPE_API_BASE}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.stripeSecretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  const payload = (await response.json()) as
    | T
    | { error?: { message?: string } };

  if (!response.ok) {
    throw new Error(
      (payload as { error?: { message?: string } }).error?.message ||
        "Stripe request failed.",
    );
  }

  return payload as T;
}

export async function createHostedCheckoutSession(
  input: StripeCheckoutSessionInput,
) {
  const params = new URLSearchParams();
  params.set("mode", "subscription");
  params.set("line_items[0][price]", input.stripePriceId);
  params.set("line_items[0][quantity]", "1");
  params.set("success_url", input.successUrl);
  params.set("cancel_url", input.cancelUrl);
  params.set("allow_promotion_codes", "true");
  params.set("billing_address_collection", "auto");
  params.set("client_reference_id", input.ownerId);
  params.set("metadata[owner_type]", input.ownerType);
  params.set("metadata[owner_id]", input.ownerId);
  params.set("metadata[user_id]", input.userId);
  params.set("metadata[price_id]", input.priceId);
  params.set("metadata[plan_id]", input.planId);
  params.set("subscription_data[metadata][owner_type]", input.ownerType);
  params.set("subscription_data[metadata][owner_id]", input.ownerId);
  params.set("subscription_data[metadata][user_id]", input.userId);
  params.set("subscription_data[metadata][price_id]", input.priceId);
  params.set("subscription_data[metadata][plan_id]", input.planId);
  if (input.ownerType === "school") {
    params.set("metadata[school_id]", input.ownerId);
    params.set("subscription_data[metadata][school_id]", input.ownerId);
  } else {
    params.set("metadata[individual_account_id]", input.ownerId);
    params.set("subscription_data[metadata][individual_account_id]", input.ownerId);
  }

  if (input.customerId) {
    params.set("customer", input.customerId);
  } else {
    params.set("customer_email", input.userEmail);
    params.set("customer_creation", "always");
    params.set("metadata[user_email]", input.userEmail);
    params.set("metadata[user_name]", input.userName);
    if (input.accountLabel) {
      params.set("metadata[account_label]", input.accountLabel);
    }
  }

  const session = await stripeFormRequest<StripeCheckoutSessionResponse>(
    "/checkout/sessions",
    params,
  );

  return {
    id: session.id,
    url: session.url,
  };
}
