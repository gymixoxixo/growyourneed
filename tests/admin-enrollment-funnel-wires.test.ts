import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  adminEnrollmentLeadSources,
  adminEnrollmentLeadStages,
} from "../shared/admin-enrollment-funnel";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin enrollment funnel wires", () => {
  it("defines shared Enrollment Funnel contracts and literal unions", () => {
    expect(adminEnrollmentLeadStages).toEqual([
      "inquiry",
      "contacted",
      "toured",
      "applied",
      "enrolled",
      "lost",
    ]);
    expect(adminEnrollmentLeadSources).toEqual([
      "website",
      "referral",
      "event",
      "social",
      "other",
    ]);

    const shared = read("shared/admin-enrollment-funnel.ts");
    expect(shared).toContain("export interface AdminEnrollmentLead");
    expect(shared).toContain("export interface AdminEnrollmentFunnelStats");
    expect(shared).toContain("export type AdminEnrollmentLeadListResponse");
    expect(shared).toContain("export type AdminEnrollmentLeadDeleteResponse");
  });

  it("types the hook from shared contracts and unwraps exact envelopes", () => {
    const hook = read(
      "src/hooks/admin-school/useAdminEnrollmentFunnel.ts",
    );

    expect(hook).toContain("../../../shared/admin-enrollment-funnel");
    expect(hook).toContain("AdminEnrollmentLeadListResponse");
    expect(hook).toContain("AdminEnrollmentFunnelStatsResponse");
    expect(hook).toContain("AdminEnrollmentLeadDeleteResponse");
    expect(hook).toContain("params: cleanLeadParams(filters)");
    expect(hook).toContain("return data.data");
    expect(hook).toContain("return data.data.id");
    expect(hook).not.toContain("URLSearchParams");
    expect(hook).not.toContain("interface EnrollmentLead");
    expect(hook).not.toContain("status: string");
  });

  it("hardens Enrollment Funnel routes as admin-only, school-scoped, and strictly validated", () => {
    const route = read("backend/routes/admin/enrollment-funnel.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped enrollment funnel access required");
    expect(route).toContain("validate(enrollmentLeadListSchema)");
    expect(route).toContain("validate(enrollmentFunnelStatsSchema)");
    expect(route).toContain("validate(enrollmentLeadCreateSchema)");
    expect(route).toContain("validate(enrollmentLeadUpdateSchema)");
    expect(route).toContain("validate(enrollmentLeadIdSchema)");
    expect(route).toContain("WHERE l.id = ? AND l.school_id = ?");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("data: { id: existing.id }");
    expect(route).toContain("conversion_rate");
    expect(route).not.toContain('restrictTo("admin", "staff")');
    expect(route).not.toContain("data: null");
    expect(route).not.toContain("SELECT *");

    expect(validations).toContain("export const enrollmentLeadListSchema");
    expect(validations).toContain("export const enrollmentFunnelStatsSchema");
    expect(validations).toContain("export const enrollmentLeadIdSchema");
    expect(validations).toContain("export const enrollmentLeadUpdateSchema");
    expect(validations).toContain("z.enum(adminEnrollmentLeadSources)");
    expect(validations).toContain("z.enum(adminEnrollmentLeadStages)");
    expect(validations).toContain(".strict()");
  });

  it("wires the page to route-backed filters, shared constants, source selectors, and delete loading", () => {
    const page = read(
      "src/pages/admin-school/Admissions/EnrollmentFunnel/index.tsx",
    );

    expect(page).toContain("adminEnrollmentLeadStages");
    expect(page).toContain("adminEnrollmentLeadSources");
    expect(page).toContain("sourceFilter");
    expect(page).toContain("stage: stageFilter || undefined");
    expect(page).toContain("source: sourceFilter || undefined");
    expect(page).toContain("refetchLeads");
    expect(page).toContain("refetchStats");
    expect(page).toContain("funnel.load_failed");
    expect(page).toContain("getErrorMessage");
    expect(page).toContain("isAxiosError");
    expect(page).toContain("leads.map((lead)");
    expect(page).toContain("sourceLabel(lead.source)");
    expect(page).toContain("All Sources");
    expect(page).toContain("loading={deleteLead.isPending}");
    expect(page).not.toContain("errors.load_failed");
    expect(page).not.toContain("interface EnrollmentLead");
    expect(page).not.toContain("const STAGES");
    expect(page).not.toContain("filtered =");
    expect(page).not.toContain("placeholder=");
    expect(page).not.toContain("â");
    expect(page).not.toContain("Â");
  });
});
