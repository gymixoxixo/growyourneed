import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin inquiries wires", () => {
  it("uses shared inquiry contracts in hooks and real-status page wiring", () => {
    const shared = read("shared/admin-inquiries.ts");
    const hook = read("apps/web/src/hooks/admin-school/useInquiries.ts");
    const page = read("apps/web/src/pages/admin-school/Admissions/Inquiries/index.tsx");
    const types = read("apps/web/src/types/index.ts");

    expect(shared).toContain("AdminInquirySuccessResponse");
    expect(shared).toContain("adminInquiryStatuses");
    expect(shared).toContain("AdminInquiryFilters");
    expect(shared).toContain("AdminInquiryDeleteResponse");

    expect(hook).toContain("../../../shared/admin-inquiries");
    expect(hook).toContain("AdminInquiryListResponse");
    expect(hook).toContain("AdminInquiryResponse");
    expect(hook).toContain("AdminInquiryDeleteResponse");
    expect(hook).toContain("inquiryFiltersKey");
    expect(hook).toContain("params: inquiryRequestParams(filters)");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("return data.data as Inquiry");

    expect(page).toContain("adminInquiryStatuses");
    expect(page).toContain("useInquiries(inquiryFilters)");
    expect(page).toContain("useInquiries()");
    expect(page).toContain("useUpdateInquiry");
    expect(page).toContain("editingInquiry");
    expect(page).toContain("openEdit");
    expect(page).toContain("buildUpdateInquiryPayload");
    expect(page).toContain("handleSave");
    expect(page).toContain("isAxiosError");
    expect(page).toContain("getErrorMessage");
    expect(page).toContain("admissions.inquiries_load_error");
    expect(page).toContain("refetchSummary");
    expect(page).toContain("refetchList");
    expect(page).toContain("setDetailItem((current)");
    expect(page).not.toContain("grade_interested");
    expect(page).not.toContain('"new"');
    expect(page).not.toContain('"in-progress"');
    expect(page).not.toContain('"archived"');
    expect(page).not.toContain("handleCreate");
    expect(page).not.toContain("err instanceof Error ? err.message");
    expect(page).not.toContain("<ErrorState />");
    expect(page).not.toContain("React.FormEvent");
    expect(page).not.toContain("Ã¢â‚¬â€");

    expect(types).toContain("AdminInquiryStatus as InquiryStatus");
  });

  it("hardens inquiry routes and validation for admin school scope", () => {
    const route = read("backend/routes/inquiries.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped access required");
    expect(route).toContain("validate(inquiryListSchema)");
    expect(route).toContain("validate(inquiryIdSchema)");
    expect(route).toContain("validate(inquiryCreateSchema)");
    expect(route).toContain("validate(inquiryUpdateSchema)");
    expect(route).toContain("validate(inquiryStatusUpdateSchema)");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("data: { id: req.params.id }");
    expect(route).not.toContain("results:");
    expect(route).not.toContain('message: "Inquiry deleted"');
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("statusUpdateSchema");

    expect(validations).toContain("export const inquiryListSchema");
    expect(validations).toContain("export const inquiryIdSchema");
    expect(validations).toContain("export const inquiryCreateSchema");
    expect(validations).toContain("export const inquiryUpdateSchema");
    expect(validations).toContain("export const inquiryStatusUpdateSchema");
    expect(validations).toContain("adminInquiryStatuses");
    expect(validations).toContain("adminInquirySearchMaxLength");
  });
});
