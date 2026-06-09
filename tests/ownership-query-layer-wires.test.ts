import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8");
}

function expectNoRawDbAccess(source: string): void {
  expect(source).not.toContain('from "../db"');
  expect(source).not.toContain("db.prepare(");
  expect(source).not.toMatch(/\bdb\s*\./);
}

describe("ownership query-layer wires", () => {
  it("keeps shared ownership account/profile lookups on the async query layer", () => {
    const ownership = read("backend/utils/ownership.ts");

    expect(ownership).toContain('import { qGet } from "../db-query"');
    expect(ownership).toContain("export async function getIndividualAccountById");
    expect(ownership).toContain("export async function getIndividualAccountForUser");
    expect(ownership).toContain("export async function getIndividualProfile");
    expect(ownership).toContain("export async function getProviderProfile");
    expect(ownership).toContain("qGet<IndividualAccountRow>");
    expect(ownership).toContain("qGet<IndividualProfileRow>");
    expect(ownership).toContain("qGet<ProviderProfileRow>");
    expectNoRawDbAccess(ownership);
  });

  it("awaits account ownership checks in individual routes and app loaders", () => {
    const billing = read("backend/routes/individual/billing.ts");
    const subscription = read("backend/routes/individual/subscription.ts");
    const overview = read("backend/routes/individual/overview.ts");
    const knowledgeVault = read("backend/routes/individual/knowledge-vault.ts");
    const digitalTwin = read("backend/routes/individual/digital-twin.ts");
    const individualApps = read("backend/services/individual-apps/index.ts");
    const footerApps = read("backend/services/footer-apps/index.ts");

    expect(billing).toContain("await getAccount(accountId)");
    expect(subscription).toContain("await getAccount(accountId)");
    expect(overview).toContain("await getAccount(accountId)");
    expect(knowledgeVault).toContain("const account = await getIndividualAccountById(accountId)");
    expect(digitalTwin).toContain("const account = (await getIndividualAccountById(accountId))");
    expect(individualApps).toContain(
      "type IndividualAccount = NonNullable<Awaited<ReturnType<typeof getIndividualAccountById>>>",
    );
    expect(individualApps).toContain("const account = await getIndividualAccountById(accountId)");
    expect(footerApps).toContain(
      "const account = await getIndividualAccountById(context.individual_account_id)",
    );
    expect(knowledgeVault).not.toContain("const account = getIndividualAccountById(accountId)");
    expect(individualApps).not.toContain("const account = getIndividualAccountById(accountId)");
    expect(footerApps).not.toContain(
      "const account = getIndividualAccountById(context.individual_account_id)",
    );
  });
});
