import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8");
}

function sliceFrom(source: string, marker: string): string {
  const startIndex = source.indexOf(marker);
  expect(startIndex).toBeGreaterThanOrEqual(0);
  return source.slice(startIndex);
}

describe("billing webhook query-layer wires", () => {
  it("keeps webhook receipt persistence on the shared async query layer", () => {
    const projection = read("backend/services/billing/projection.ts");
    const webhookSlice = sliceFrom(projection, "export async function getBillingWebhookEvent");

    expect(projection).toContain('import { qGet, qRun } from "../../db-query"');
    expect(webhookSlice).toContain("qGet<BillingWebhookEventRow>");
    expect(webhookSlice).toContain("await qRun(");
    expect(webhookSlice).toContain("WHERE provider = ? AND provider_event_id = ?");
    expect(webhookSlice).toContain('provider: PaymentProviderId = "stripe"');
    expect(webhookSlice).not.toContain("db.prepare");
  });

  it("awaits billing webhook receipt writes at Stripe and PayPal handler boundaries", () => {
    const stripeService = read("backend/services/billing/webhooks.ts");
    const providerRoute = read("backend/routes/billing/webhooks.ts");

    expect(stripeService).toContain("const existingEvent = await getBillingWebhookEvent");
    expect(stripeService).toContain("await recordWebhookReceipt({");
    expect(stripeService).toContain("await markWebhookProcessed(");
    expect(stripeService).toContain("await markWebhookFailed({");
    expect(stripeService).toContain("providerEventId: input.event.id");

    expect(providerRoute).toContain("const existing = await getBillingWebhookEvent");
    expect(providerRoute).toContain("await recordWebhookReceipt({");
    expect(providerRoute).toContain("await markWebhookProcessed(input.event.id");
    expect(providerRoute).toContain("await markWebhookFailed({");
    expect(providerRoute).toContain('provider: "paypal"');
  });
});
