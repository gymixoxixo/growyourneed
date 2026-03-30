import { URLSearchParams } from "url";
import config from "../../config";

interface StripePortalSessionResponse {
  id: string;
  url: string;
}

const STRIPE_API_BASE = "https://api.stripe.com/v1";

export async function createBillingPortalSession(input: {
  customerId: string;
  returnUrl: string;
}) {
  if (!config.stripeSecretKey) {
    throw new Error("Stripe is not configured for this environment.");
  }

  const params = new URLSearchParams();
  params.set("customer", input.customerId);
  params.set("return_url", input.returnUrl);

  const response = await fetch(`${STRIPE_API_BASE}/billing_portal/sessions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.stripeSecretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  const payload = (await response.json()) as
    | StripePortalSessionResponse
    | { error?: { message?: string } };

  if (!response.ok) {
    throw new Error(
      (payload as { error?: { message?: string } }).error?.message ||
        "Failed to create the Stripe billing portal session.",
    );
  }

  return payload as StripePortalSessionResponse;
}
