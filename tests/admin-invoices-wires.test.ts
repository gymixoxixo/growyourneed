import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin invoice wires", () => {
  it("uses shared invoice contracts in hooks, types, page, and modal", assertInvoiceContracts);
  it("hardens invoice routes as admin-only, school-scoped, and strictly validated", assertInvoiceRoute);
});

function assertInvoiceContracts() {
  const shared = read("shared/admin-invoices.ts");
  const srcTypes = read("apps/web/src/types/index.ts");
  const hooks = read("apps/web/src/hooks/admin-school/useInvoices.ts");
  const page = read("apps/web/src/pages/admin-school/Finance/Invoices/index.tsx");
  const modal = read("apps/web/src/pages/admin-school/Finance/Invoices/CreateInvoiceModal.tsx");

  assertSharedInvoice(shared);
  assertInvoiceHook(hooks);
  assertInvoicePage(page);
  assertInvoiceModal(modal);
  expect(srcTypes).toContain("../../shared/admin-invoices");
}

function assertSharedInvoice(shared: string) {
  expect(shared).toContain("AdminInvoiceSuccessResponse");
  expect(shared).toContain("AdminInvoicePaginatedSuccessResponse");
  expect(shared).toContain("AdminInvoiceCreatePayload");
  expect(shared).toContain("AdminInvoiceUpdatePayload");
  expect(shared).toContain("adminInvoiceStatuses");
  expect(shared).toContain("adminInvoiceTypes");
}

function assertInvoiceHook(hooks: string) {
  expect(hooks).toContain("../../../shared/admin-invoices");
  expect(hooks).toContain("AdminInvoiceListResponse");
  expect(hooks).toContain("AdminInvoiceDeleteResponse");
  expect(hooks).toContain("InvoiceFilters = AdminInvoiceFilters");
  expect(hooks).toContain("invoiceQueryKey");
  expect(hooks).not.toContain("data.data as");
  expect(hooks).not.toContain("toast.");
}

function assertInvoicePage(page: string) {
  expect(page).toContain("AdminInvoice");
  expect(page).toContain("type InvoiceFilters");
  expect(page).toContain("adminInvoiceMaxLimit");
  expect(page).toContain("activeInvoiceFilters");
  expect(page).toContain("allInvoices");
  expect(page).toContain("useInvoices(activeInvoiceFilters)");
  expect(page).toContain("openEditModal");
  expect(page).toContain("invoice={controller.ui.editTarget}");
  expect(page).toContain("icon={Edit2}");
  expect(page).not.toContain("Send Reminders");
  expect(page).not.toContain("forEach((inv)");
}

function assertInvoiceModal(modal: string) {
  expect(modal).toContain("useStudents");
  expect(modal).toContain("useCreateInvoice");
  expect(modal).toContain("useUpdateInvoice");
  expect(modal).toContain("invoice?: AdminInvoice | null");
  expect(modal).toContain("updateInvoice.mutate");
  expect(modal).toContain("<select");
  expect(modal).not.toContain("Student ID");
  expect(modal).not.toContain("as InvoiceStatus");
}

function assertInvoiceRoute() {
  const route = read("backend/routes/invoices.ts");
  const validations = read("backend/validations/index.ts");

  assertInvoiceRouteHardening(route);
  assertInvoiceValidationSchemas(validations);
}

function assertInvoiceRouteHardening(route: string) {
  expect(route).toContain('router.use(restrictTo("admin"))');
  expect(route).toContain("School-scoped admin access required");
  expect(route).toContain("validate(invoiceListSchema)");
  expect(route).toContain("validate(invoiceIdSchema)");
  expect(route).toContain("validate(invoiceCreateSchema)");
  expect(route).toContain("validate(invoiceUpdateSchema)");
  expect(route).toContain("requireSameSchoolStudent");
  expect(route).toContain("i.deleted_at IS NULL");
  expect(route).toContain('res.json({ status: "success", data');
  expect(route).toContain('from "../db-query"');
  expect(route).toContain("qAll<AdminInvoice>");
  expect(route).toContain("qGet<AdminInvoice>");
  expect(route).toContain("qRun(");
  expect(route).toContain('from "../utils/logger"');
  expect(route).not.toContain('message: "Invoice voided"');
  expect(route).not.toContain("SELECT *");
  expect(route).not.toContain("catch(() => undefined)");
  expect(route).not.toContain("console.warn");
  expect(route).not.toContain("db.prepare");
}

function assertInvoiceValidationSchemas(validations: string) {
  expect(validations).toContain("export const invoiceListSchema");
  expect(validations).toContain("export const invoiceIdSchema");
  expect(validations).toContain("export const invoiceCreateSchema");
  expect(validations).toContain("export const invoiceUpdateSchema");
  expect(validations).toContain("At least one invoice field is required");
  expect(validations).toContain("Date must use YYYY-MM-DD");
  expect(validations).toContain("Invalid invoice due date");
  expect(validations).toContain("adminInvoiceStatuses");
  expect(validations).toContain("adminInvoiceTypes");
}
