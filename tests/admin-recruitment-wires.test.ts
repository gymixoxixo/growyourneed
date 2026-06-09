import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin recruitment wires", () => {
  it("defines shared recruitment contracts and aliases legacy app types", () => {
    const shared = read("shared/admin-recruitment.ts");
    const srcTypes = read("apps/web/src/types/index.ts");

    expect(shared).toContain("AdminRecruitmentSuccessResponse");
    expect(shared).toContain("AdminRecruitmentPosting");
    expect(shared).toContain("AdminRecruitmentFilters");
    expect(shared).toContain("AdminRecruitmentCreatePayload");
    expect(shared).toContain("AdminRecruitmentUpdatePayload");
    expect(shared).toContain("AdminRecruitmentDeleteResponse");
    expect(shared).toContain("adminRecruitmentStatuses");
    expect(shared).toContain('"on-hold"');
    expect(shared).not.toContain('"draft"');

    expect(srcTypes).toContain("../../shared/admin-recruitment");
    expect(srcTypes).toContain("AdminRecruitmentPosting as Recruitment");
    expect(srcTypes).not.toContain('export type RecruitmentStatus = "open"');
  });

  it("types recruitment hooks through shared envelopes and filter-aware keys", () => {
    const useHR = read("apps/web/src/hooks/admin-school/useHR.ts");
    const useRecruitment = read("apps/web/src/hooks/admin-school/useRecruitment.ts");

    expect(useHR).toContain("../../../shared/admin-recruitment");
    expect(useHR).toContain("AdminRecruitmentListResponse");
    expect(useHR).toContain("AdminRecruitmentResponse");
    expect(useHR).toContain("AdminRecruitmentDeleteResponse");
    expect(useHR).toContain("recruitmentFiltersKey");
    expect(useHR).toContain("search: textParam(filters?.search)");
    expect(useHR).toContain("return data.data.id");
    expect(useHR).not.toContain("interface RecruitmentListResponse");
    expect(useHR).not.toContain("await apiClient.delete(`/recruitment/${id}`);");

    expect(useRecruitment).toContain("AdminRecruitmentPosting as Recruitment");
    expect(useRecruitment).toContain("AdminRecruitmentFilters as RecruitmentFilters");
  });

  it("hardens recruitment routes and validation as school-admin-only", () => {
    const route = read("backend/routes/recruitment.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain("router.use(protect)");
    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(recruitmentListSchema)");
    expect(route).toContain("validate(recruitmentIdSchema)");
    expect(route).toContain("validate(recruitmentCreateSchema)");
    expect(route).toContain("validate(recruitmentUpdateSchema)");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain('res.json({ status: "success", data: { id } })');
    expect(route).not.toContain("results:");
    expect(route).not.toContain("Recruitment posting deleted");
    expect(route).not.toContain("SELECT *");

    expect(validations).toContain("export const recruitmentListSchema");
    expect(validations).toContain("export const recruitmentIdSchema");
    expect(validations).toContain("export const recruitmentCreateSchema");
    expect(validations).toContain("export const recruitmentUpdateSchema");
    expect(validations).toContain("adminRecruitmentStatuses");
    expect(validations).toContain("adminRecruitmentSearchMaxLength");
    expect(validations).toContain("At least one recruitment field is required");
    expect(validations).toContain("Date must use YYYY-MM-DD");
    expect(validations).toContain("Invalid recruitment deadline");
    expect(validations).toContain("Date.UTC");
  });

  it("wires the recruitment page to real filters, statuses, and mutation states", () => {
    const page = read("apps/web/src/pages/admin-school/HRStaff/Recruitment/index.tsx");

    expect(page).toContain("useRecruitment(recruitmentFilters)");
    expect(page).toContain("useRecruitment()");
    expect(page).toContain("adminRecruitmentStatuses");
    expect(page).toContain('"on-hold"');
    expect(page).not.toContain('"draft"');
    expect(page).toContain("setStatusFilter(status)");
    expect(page).toContain("setDetailTarget(job)");
    expect(page).toContain("mutationErrorMessage");
    expect(page).toContain("onRetry");
    expect(page).toContain("loading={deleteJob.isPending}");
    expect(page).not.toContain("setTimeout");
    expect(page).not.toContain("catch {");
    expect(page).not.toContain("Math.random");
    expect(page).not.toContain("localStorage");
    expect(page).not.toContain("Ã¢â‚¬Â¢");
  });
});
