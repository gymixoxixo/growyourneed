import { URLSearchParams } from "node:url";
import type {
  PaymentCheckoutSession,
  PaymentProviderDescriptor,
  PaymentProviderId,
  PaymentRefundReceipt,
} from "../../../shared/payments";
import config from "../../config";
import { AppError } from "../../utils/error-handler";

interface CheckoutSessionInput {
  provider: PaymentProviderId;
  paymentId: string;
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  description: string;
  successUrl: string;
  cancelUrl: string;
  schoolId: string;
  studentId: string;
}

interface StripeCheckoutSessionResponse {
  id: string;
  url: string;
  expires_at?: number;
}

interface PayPalTokenResponse {
  access_token: string;
}

interface PayPalOrderResponse {
  id: string;
  links?: Array<{
    href: string;
    rel: string;
  }>;
}

interface RefundPaymentInput {
  provider: PaymentProviderId;
  paymentId: string;
  providerPaymentId: string;
  amount: number;
  currency: string;
  reason: string | null;
}

interface ProviderRefundReceipt extends PaymentRefundReceipt {
  rawPayload: string;
}

interface StripeRefundResponse {
  id: string;
  status?: string;
}

interface PayPalRefundResponse {
  id: string;
  status?: string;
}

const STRIPE_API_BASE = "https://api.stripe.com/v1";

export const getPayPalApiBase = () =>
  config.paypalEnvironment === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

const toMinorUnits = (amount: number) => Math.round(amount * 100);

const normalizeCurrency = (currency: string) => currency.trim().toUpperCase();

export function getPaymentProviderDescriptors(): PaymentProviderDescriptor[] {
  const stripeConfigured = Boolean(config.stripeSecretKey && config.stripePublishableKey);
  const paypalConfigured = Boolean(config.paypalClientId && config.paypalClientSecret);

  return [
    {
      id: "stripe",
      label: "Stripe card",
      rail: "card",
      configured: stripeConfigured,
      state: stripeConfigured ? "ready" : "unavailable",
      environment: stripeConfigured ? "live" : null,
      message: stripeConfigured
        ? "Stripe card checkout is configured."
        : "Configure Stripe API keys to enable card checkout.",
    },
    {
      id: "paypal",
      label: "PayPal",
      rail: "card",
      configured: paypalConfigured,
      state: paypalConfigured ? "ready" : "unavailable",
      environment: paypalConfigured ? config.paypalEnvironment : null,
      message: paypalConfigured
        ? `PayPal ${config.paypalEnvironment} checkout is configured.`
        : "Configure PayPal API credentials to enable PayPal checkout.",
    },
    {
      id: "stripe_ach",
      label: "Stripe ACH",
      rail: "ach",
      configured: stripeConfigured && config.stripeAchEnabled,
      state: stripeConfigured && config.stripeAchEnabled ? "ready" : "unavailable",
      environment: stripeConfigured && config.stripeAchEnabled ? "live" : null,
      message:
        stripeConfigured && config.stripeAchEnabled
          ? "Stripe ACH checkout is configured."
          : "Configure Stripe API keys and enable ACH checkout.",
    },
  ];
}

export function requireConfiguredPaymentProvider(provider: PaymentProviderId) {
  const descriptor = getPaymentProviderDescriptors().find((entry) => entry.id === provider);
  if (descriptor?.state !== "ready") {
    throw new AppError(descriptor?.message ?? "Payment provider is unavailable.", 503);
  }

  return descriptor;
}

async function stripeFormRequest<T>(path: string, params: URLSearchParams): Promise<T> {
  if (!config.stripeSecretKey) {
    throw new AppError("Stripe is not configured for this environment.", 503);
  }

  const response = await fetch(`${STRIPE_API_BASE}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.stripeSecretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });
  const payload = (await response.json()) as T | { error?: { message?: string } };

  if (!response.ok) {
    const message =
      "error" in payload
        ? payload.error?.message || "Stripe request failed."
        : "Stripe request failed.";
    throw new AppError(message, 502);
  }

  return payload as T;
}

async function createStripePaymentCheckoutSession(
  input: CheckoutSessionInput,
): Promise<PaymentCheckoutSession> {
  const descriptor = requireConfiguredPaymentProvider(input.provider);
  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("payment_method_types[0]", descriptor.rail === "ach" ? "us_bank_account" : "card");
  params.set("line_items[0][price_data][currency]", normalizeCurrency(input.currency));
  params.set("line_items[0][price_data][unit_amount]", String(toMinorUnits(input.amount)));
  params.set("line_items[0][price_data][product_data][name]", input.description);
  params.set("line_items[0][quantity]", "1");
  params.set("success_url", input.successUrl);
  params.set("cancel_url", input.cancelUrl);
  params.set("client_reference_id", input.paymentId);
  params.set("metadata[payment_transaction_id]", input.paymentId);
  params.set("metadata[payment_provider]", input.provider);
  params.set("metadata[invoice_id]", input.invoiceId);
  params.set("metadata[invoice_number]", input.invoiceNumber);
  params.set("metadata[school_id]", input.schoolId);
  params.set("metadata[student_id]", input.studentId);
  params.set("payment_intent_data[metadata][payment_transaction_id]", input.paymentId);
  params.set("payment_intent_data[metadata][payment_provider]", input.provider);
  params.set("payment_intent_data[metadata][invoice_id]", input.invoiceId);
  params.set("payment_intent_data[metadata][school_id]", input.schoolId);
  params.set("payment_intent_data[metadata][student_id]", input.studentId);

  const session = await stripeFormRequest<StripeCheckoutSessionResponse>(
    "/checkout/sessions",
    params,
  );

  return {
    id: session.id,
    provider: input.provider,
    payment_id: input.paymentId,
    invoice_id: input.invoiceId,
    amount: input.amount,
    currency: normalizeCurrency(input.currency),
    status: "pending",
    checkout_url: session.url,
    expires_at: session.expires_at ? new Date(session.expires_at * 1000).toISOString() : null,
  };
}

export async function getPayPalAccessToken(): Promise<string> {
  if (!(config.paypalClientId && config.paypalClientSecret)) {
    throw new AppError("PayPal is not configured for this environment.", 503);
  }

  const credentials = Buffer.from(
    `${config.paypalClientId}:${config.paypalClientSecret}`,
    "utf8",
  ).toString("base64");
  const response = await fetch(`${getPayPalApiBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const payload = (await response.json()) as PayPalTokenResponse | { error_description?: string };

  if (!(response.ok && "access_token" in payload)) {
    throw new AppError(
      "error_description" in payload
        ? payload.error_description || "PayPal authentication failed."
        : "PayPal authentication failed.",
      502,
    );
  }

  return payload.access_token;
}

async function createPayPalCheckoutSession(
  input: CheckoutSessionInput,
): Promise<PaymentCheckoutSession> {
  requireConfiguredPaymentProvider("paypal");
  const accessToken = await getPayPalAccessToken();
  const response = await fetch(`${getPayPalApiBase()}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          custom_id: input.paymentId,
          invoice_id: input.invoiceNumber,
          description: input.description,
          amount: {
            currency_code: normalizeCurrency(input.currency),
            value: input.amount.toFixed(2),
          },
        },
      ],
      application_context: {
        return_url: input.successUrl,
        cancel_url: input.cancelUrl,
        shipping_preference: "NO_SHIPPING",
        user_action: "PAY_NOW",
      },
    }),
  });
  const payload = (await response.json()) as PayPalOrderResponse | { message?: string };

  if (!(response.ok && "id" in payload)) {
    throw new AppError(
      "message" in payload
        ? payload.message || "PayPal order creation failed."
        : "PayPal order creation failed.",
      502,
    );
  }

  const approvalUrl = payload.links?.find((link) => link.rel === "approve")?.href;
  if (!approvalUrl) {
    throw new AppError("PayPal did not return an approval URL.", 502);
  }

  return {
    id: payload.id,
    provider: "paypal",
    payment_id: input.paymentId,
    invoice_id: input.invoiceId,
    amount: input.amount,
    currency: normalizeCurrency(input.currency),
    status: "pending",
    checkout_url: approvalUrl,
    expires_at: null,
  };
}

export async function createPaymentCheckoutSession(
  input: CheckoutSessionInput,
): Promise<PaymentCheckoutSession> {
  if (input.provider === "paypal") {
    return createPayPalCheckoutSession(input);
  }

  return createStripePaymentCheckoutSession(input);
}

async function refundStripePayment(input: RefundPaymentInput): Promise<ProviderRefundReceipt> {
  requireConfiguredPaymentProvider(input.provider);
  const params = new URLSearchParams();
  params.set("payment_intent", input.providerPaymentId);
  params.set("amount", String(toMinorUnits(input.amount)));
  params.set("metadata[payment_transaction_id]", input.paymentId);
  params.set("metadata[payment_provider]", input.provider);
  if (input.reason) {
    params.set("metadata[refund_reason]", input.reason);
  }

  const refund = await stripeFormRequest<StripeRefundResponse>("/refunds", params);

  return {
    provider: input.provider,
    payment_id: input.paymentId,
    provider_payment_id: input.providerPaymentId,
    provider_refund_id: refund.id,
    amount: input.amount,
    currency: normalizeCurrency(input.currency),
    status: "refunded",
    refunded_at: new Date().toISOString(),
    rawPayload: JSON.stringify(refund),
  };
}

async function refundPayPalPayment(input: RefundPaymentInput): Promise<ProviderRefundReceipt> {
  requireConfiguredPaymentProvider("paypal");
  const accessToken = await getPayPalAccessToken();
  const response = await fetch(
    `${getPayPalApiBase()}/v2/payments/captures/${encodeURIComponent(
      input.providerPaymentId,
    )}/refund`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: {
          currency_code: normalizeCurrency(input.currency),
          value: input.amount.toFixed(2),
        },
        ...(input.reason ? { note_to_payer: input.reason.slice(0, 255) } : {}),
      }),
    },
  );
  const payload = (await response.json()) as PayPalRefundResponse | { message?: string };

  if (!(response.ok && "id" in payload)) {
    throw new AppError(
      "message" in payload ? payload.message || "PayPal refund failed." : "PayPal refund failed.",
      502,
    );
  }

  return {
    provider: "paypal",
    payment_id: input.paymentId,
    provider_payment_id: input.providerPaymentId,
    provider_refund_id: payload.id,
    amount: input.amount,
    currency: normalizeCurrency(input.currency),
    status: "refunded",
    refunded_at: new Date().toISOString(),
    rawPayload: JSON.stringify(payload),
  };
}

export async function refundProviderPayment(
  input: RefundPaymentInput,
): Promise<ProviderRefundReceipt> {
  if (input.provider === "paypal") {
    return refundPayPalPayment(input);
  }

  return refundStripePayment(input);
}
