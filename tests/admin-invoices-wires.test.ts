import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin invoice wires", () => {
  it("uses shared invoice contracts in hooks, types, page, and modal", () => {
    const shared = read("shared/admin-invoices.ts");
    const srcTypes = read("src/types/index.ts");
    const hooks = read("src/hooks/admin-school/useInvoices.ts");
    const page = read("src/pages/admin-school/Finance/Invoices/index.tsx");
    const modal = read(
      "src/pages/admin-school/Finance/Invoices/CreateInvoiceModal.tsx",
    );

    expect(shared).toContain("AdminInvoiceSuccessResponse");
    expect(shared).toContain("AdminInvoicePaginatedSuccessResponse");
    expect(shared).toContain("AdminInvoiceCreatePayload");
    expect(shared).toContain("AdminInvoiceUpdatePayload");
    expect(shared).toContain("adminInvoiceStatuses");
    expect(shared).toContain("adminInvoiceTypes");

    expect(srcTypes).toContain("../../shared/admin-invoices");
    expect(hooks).toContain("../../../shared/admin-invoices");
    expect(hooks).toContain("AdminInvoiceListResponse");
    expect(hooks).toContain("AdminInvoiceDeleteResponse");
    expect(hooks).toContain("InvoiceFilters = AdminInvoiceFilters");
    expect(hooks).toContain("invoiceQueryKey");
    expect(hooks).not.toContain("data.data as");
    expect(hooks).not.toContain("toast.");

    expect(page).toContain("AdminInvoice");
    expect(page).toContain("type InvoiceFilters");
    expect(page).toContain("adminInvoiceMaxLimit");
    expect(page).toContain("activeInvoiceFilters");
    expect(page).toContain("allInvoices");
    expect(page).toContain("useInvoices(activeInvoiceFilters)");
    expect(page).toContain("openEditModal");
    expect(page).toContain("invoice={editTarget}");
    expect(page).toContain("<Edit2");
    expect(page).not.toContain("Send Reminders");
    expect(page).not.toContain("forEach((inv)");

    expect(modal).toContain("useStudents");
    expect(modal).toContain("useCreateInvoice");
    expect(modal).toContain("useUpdateInvoice");
    expect(modal).toContain("invoice?: AdminInvoice | null");
    expect(modal).toContain("updateInvoice.mutate");
    expect(modal).toContain("<select");
    expect(modal).not.toContain("Student ID");
    expect(modal).not.toContain("as InvoiceStatus");
  });

  it("hardens invoice routes as admin-only, school-scoped, and strictly validated", () => {
    const route = read("backend/routes/invoices.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(invoiceListSchema)");
    expect(route).toContain("validate(invoiceIdSchema)");
    expect(route).toContain("validate(invoiceCreateSchema)");
    expect(route).toContain("validate(invoiceUpdateSchema)");
    expect(route).toContain("requireSameSchoolStudent");
    expect(route).toContain("i.deleted_at IS NULL");
    expect(route).toContain('res.json({ status: "success", data');
    expect(route).not.toContain("message: \"Invoice voided\"");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("catch(() => undefined)");

    expect(validations).toContain("export const invoiceListSchema");
    expect(validations).toContain("export const invoiceIdSchema");
    expect(validations).toContain("export const invoiceCreateSchema");
    expect(validations).toContain("export const invoiceUpdateSchema");
    expect(validations).toContain("At least one invoice field is required");
    expect(validations).toContain("Date must use YYYY-MM-DD");
    expect(validations).toContain("Invalid invoice due date");
    expect(validations).toContain("adminInvoiceStatuses");
    expect(validations).toContain("adminInvoiceTypes");
  });
});
