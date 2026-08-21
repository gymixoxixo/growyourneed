import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import paymentsRouter from "../backend/routes/payments";
import { getPaymentProviderDescriptors } from "../backend/services/payments/providers";
import {
  isPaymentProviderId,
  type PaymentProviderDescriptor,
  paymentProviderIds,
} from "../shared/payments";
import { buildApp, cleanupUser, createTestUser } from "./helpers";

const createdUserIds = new Set<string>();

describe("payment provider contracts", () => {
  afterEach(() => {
    for (const userId of createdUserIds) {
      cleanupUser(userId);
    }
    createdUserIds.clear();
  });

  it("defines the required production payment provider ids", () => {
    expect(paymentProviderIds).toEqual(["stripe", "paypal", "stripe_ach"]);
    expect(isPaymentProviderId("stripe")).toBe(true);
    expect(isPaymentProviderId("paypal")).toBe(true);
    expect(isPaymentProviderId("stripe_ach")).toBe(true);
    expect(isPaymentProviderId("cash")).toBe(false);
  });

  it("reports provider health without leaking secrets", async () => {
    const app = buildApp({ path: "/api/payments", router: paymentsRouter });
    const parent = createTestUser({
      role: "parent",
      school_id: "payment-provider-school",
      email: "payment-provider-parent@test.edu",
    });
    createdUserIds.add(parent.id);

    const res = await request(app)
      .get("/api/payments/providers")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    const providers = res.body.data as PaymentProviderDescriptor[];
    expect(providers.map((provider) => provider.id)).toEqual(paymentProviderIds);
    expect(providers.every((provider) => "message" in provider)).toBe(true);
    expect(JSON.stringify(providers)).not.toContain("SECRET");
    expect(JSON.stringify(providers)).not.toContain("sk_");
  });

  it("keeps descriptors aligned with the runtime service", () => {
    const descriptors = getPaymentProviderDescriptors();

    expect(descriptors.map((provider) => provider.id)).toEqual(paymentProviderIds);
    expect(descriptors.find((provider) => provider.id === "stripe")?.rail).toBe("card");
    expect(descriptors.find((provider) => provider.id === "stripe_ach")?.rail).toBe("ach");
    expect(descriptors.find((provider) => provider.id === "paypal")?.rail).toBe("card");
  });
});
