import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8");
}

function expectNoRawDbAccess(source: string): void {
  expect(source).not.toContain('from "../../db"');
  expect(source).not.toContain("db.prepare(");
  expect(source).not.toMatch(/\bdb\s*\./);
}

describe("individual billing and overview query-layer wires", () => {
  it("keeps billing summary reads on async query helpers with explicit row normalization", () => {
    const route = read("backend/routes/individual/billing.ts");

    expect(route).toContain('import { qAll, qGet } from "../../db-query"');
    expect(route).toContain("qGet<IndividualUsageStorageRow>");
    expect(route).toContain("qAll<IndividualBillingEventRow>");
    expect(route).toContain("qGet<BillingSubscriptionStorageRow>");
    expect(route).toContain("qGet<IndividualBillingPaymentMethodRow>");
    expect(route).toContain("qAll<IndividualBillingInvoiceRow>");
    expect(route).toContain("const mapUsageRow");
    expect(route).toContain("const toBooleanFlag");
    expect(route).toContain("payment_method: paymentMethod ?? null");
    expectNoRawDbAccess(route);
  });

  it("keeps subscription checkout and portal reads on async query helpers", () => {
    const route = read("backend/routes/individual/subscription.ts");

    expect(route).toContain('import { qAll, qGet } from "../../db-query"');
    expect(route).toContain("qGet<BillingCustomerSnapshotRow>");
    expect(route).toContain("qGet<BillingSubscriptionSnapshotStorageRow>");
    expect(route).toContain("qGet<BillingPaymentMethodSnapshotRow>");
    expect(route).toContain("qAll<IndividualBillingInvoiceRow>");
    expect(route).toContain("const customer = await qGet<{ provider_customer_id: string }>");
    expect(route).toContain("cancel_at_period_end: toBooleanFlag");
    expectNoRawDbAccess(route);
  });

  it("keeps overview counts and activity reads portable across SQLite and PostgreSQL", () => {
    const route = read("backend/routes/individual/overview.ts");

    expect(route).toContain('import { qAll, qGet } from "../../db-query"');
    expect(route).toContain('import { parseDatabaseTimestampMs } from "../../utils/timestamps"');
    expect(route).toContain("const getCount = async");
    expect(route).toContain("const getDaysSince");
    expect(route).toContain("qGet<CreatedAtRow>");
    expect(route).toContain("qAll<IndividualActivityRow>");
    expect(route).not.toContain("julianday");
    expectNoRawDbAccess(route);
  });
});
