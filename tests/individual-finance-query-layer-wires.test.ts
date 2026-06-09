import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function sliceBefore(source: string, end: string) {
  const endIndex = source.indexOf(end);

  expect(endIndex).toBeGreaterThan(0);

  return source.slice(0, endIndex);
}

function sliceBetween(source: string, start: string, end: string) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex);

  expect(startIndex).toBeGreaterThanOrEqual(0);
  expect(endIndex).toBeGreaterThan(startIndex);

  return source.slice(startIndex, endIndex);
}

function expectNoRawDbAccess(source: string) {
  expect(source).not.toContain("db.prepare");
  expect(source).not.toContain("db.transaction");
  expect(source).not.toMatch(/\bdb\s*\./);
}

describe("individual finance route query-layer wiring", () => {
  it("keeps client, invoice, payment, line item, and template handlers on async query helpers", () => {
    const route = read("backend/routes/individual/finance.ts");
    const convertedRouteSlice = sliceBefore(route, '"/finance/import/clients/commit"');

    expect(convertedRouteSlice).toContain(
      'import { knex, qAll, qGet, qRun } from "../../db-query"',
    );
    expect(convertedRouteSlice).toContain("qGet<FinanceInvoiceDeliveryRow>");
    expect(convertedRouteSlice).toContain("qGet<FinanceInvoicePaymentRow>");
    expect(convertedRouteSlice).toContain("qGet<FinancePaymentNetRow>");
    expect(convertedRouteSlice).toContain("qGet<FinanceLineItemRow>");
    expect(convertedRouteSlice).toContain("qAll<FinanceTemplateListRow>");
    expect(convertedRouteSlice).toContain("await qRun(");
    expect(convertedRouteSlice).toContain("...(await fetchClientListPage");
    expect(convertedRouteSlice).toContain("...(await fetchInvoiceListPage");
    expect(convertedRouteSlice).toContain("await fetchInvoiceDetail");
    expect(convertedRouteSlice).toContain("await syncInvoiceSettlementState");

    expectNoRawDbAccess(convertedRouteSlice);
    expect(convertedRouteSlice).not.toContain("SELECT *");
  });

  it("keeps CSV import commits in an async Knex transaction without raw route db access", () => {
    const route = read("backend/routes/individual/finance.ts");
    const importCommitSlice = sliceBetween(
      route,
      '"/finance/import/clients/commit"',
      '"/finance/import/clients/history"',
    );

    expect(route).not.toContain('from "../../db"');
    expectNoRawDbAccess(route);
    expect(importCommitSlice).toContain("const commitImport = await knex.transaction");
    expect(importCommitSlice).toContain(
      "const match = await findImportMatch(accountId, row.email, trx);",
    );
    expect(importCommitSlice).toContain("await trx.raw(");
    expect(importCommitSlice).toContain("run: await createImportRunRecord({");
    expect(importCommitSlice).toContain("trx,");
    expect(importCommitSlice).not.toContain("SELECT *");
  });

  it("keeps finance import library helpers async and transaction-capable", () => {
    const financeLib = read("backend/routes/individual/finance-lib.ts");
    const importHistorySlice = sliceBetween(
      financeLib,
      "const fetchImportRunHistoryWithExecutor = async",
      "export const getInvoicePaymentNet",
    );
    const importMatchSlice = sliceBetween(
      financeLib,
      "export const findImportMatch = async",
      "export const buildImportPreview = async",
    );
    const importRunSlice = sliceBetween(
      financeLib,
      "export const createImportRunRecord = async",
      "export const fetchFinanceAccountProfile",
    );

    expect(financeLib).toContain('import { knex } from "../../db-query"');
    expect(financeLib).not.toContain('import db from "../../db"');
    expectNoRawDbAccess(financeLib);
    expect(importHistorySlice).toContain("rawAll<FinanceImportRunStorageRow>");
    expect(importMatchSlice).toContain("rawAll<FinanceImportMatchRow>");
    expect(importRunSlice).toContain("trx?: Knex.Transaction");
    expect(importRunSlice).toContain("await rawRun(");
    expect(importRunSlice).toContain("await fetchImportRunHistoryWithExecutor");

    for (const helperSlice of [importHistorySlice, importMatchSlice, importRunSlice]) {
      expectNoRawDbAccess(helperSlice);
      expect(helperSlice).not.toContain("SELECT *");
    }
  });

  it("keeps individual and footer wallet app finance data on awaited query-layer contracts", () => {
    const individualAppsService = read("backend/services/individual-apps/index.ts");
    const footerAppsService = read("backend/services/footer-apps/index.ts");

    expect(individualAppsService).toContain(
      "type FinanceReport = Awaited<ReturnType<typeof fetchFinanceReportData>>;",
    );
    expect(individualAppsService).toContain(
      "financeReport: await fetchFinanceReportData(accountId)",
    );
    expectNoRawDbAccess(individualAppsService);

    expect(footerAppsService).toContain('import { qAll, qGet } from "../../db-query"');
    expect(footerAppsService).not.toContain('import db from "../../db"');
    expect(footerAppsService).toContain("await qGet<FooterSchoolRow>");
    expect(footerAppsService).toContain("await qAll<SchoolBillingEventRow>");
    expect(footerAppsService).toContain("await qAll<IndividualBillingEventRow>");
    expect(footerAppsService).toContain("await qAll<IndividualFinanceEntryRow>");
    expect(footerAppsService).toContain("const financeReport = await fetchFinanceReportData");
    expect(footerAppsService).toContain("const financeInvoices = await fetchInvoiceListPage");
    expect(footerAppsService).toContain("history: await buildSchoolWalletHistory");
    expect(footerAppsService).toContain("history: await buildIndividualWalletHistory");
    expectNoRawDbAccess(footerAppsService);
  });
});
