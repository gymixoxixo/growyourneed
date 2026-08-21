import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin substitute request wires", () => {
  it("uses shared substitute contracts in hooks and page wiring", () => {
    const shared = read("shared/admin-substitutes.ts");
    const hook = read("apps/web/src/hooks/admin-school/useAdminSubstitutes.ts");
    const page = read("apps/web/src/pages/admin-school/SchoolLife/Substitutes/index.tsx");

    expect(shared).toContain("AdminSubstituteSuccessResponse");
    expect(shared).toContain("AdminSubstituteRequestRow");
    expect(shared).toContain("AdminSubstituteRequest");
    expect(shared).toContain("class_ids: string[]");
    expect(shared).toContain("AdminAvailableSubstitute");
    expect(shared).toContain("adminSubstituteRequestStatuses");
    expect(shared).toContain("AdminSubstituteRequestFilters");

    expect(hook).toContain("../../../shared/admin-substitutes");
    expect(hook).toContain("AdminSubstituteRequestListResponse");
    expect(hook).toContain("AdminAvailableSubstituteListResponse");
    expect(hook).toContain("AdminSubstituteRequestResponse");
    expect(hook).toContain("return data.data");
    expect(hook).toContain("function textParam");
    expect(hook).toContain("date: textParam(filters?.date)");
    expect(hook).toContain("date: textParam(date)");
    expect(hook).not.toContain("status: string");
    expect(hook).not.toContain("URLSearchParams");
    expect(hook).not.toContain("interface SubstituteRequest");
    expect(hook).not.toContain("|| undefined");

    expect(page).toContain("useTeacherDirectory");
    expect(page).toContain("useClasses");
    expect(page).toContain("AdminSubstituteRequestFilters");
    expect(page).toContain("useMemo<AdminSubstituteRequestFilters>");
    expect(page).toContain("date: dateFilter");
    expect(page).toContain("useSubstituteRequests(requestFilters)");
    expect(page).toContain("isFetching");
    expect(page).toContain("clearFilters");
    expect(page).toContain('type="date"');
    expect(page).toContain("selectedClassIds");
    expect(page).toContain("classNameById");
    expect(page).toContain("isError");
    expect(page).toContain("refetch");
    expect(page).toContain("readErrorMessage");
    expect(page).toContain("isSubstituteRequestStatus");
    expect(page).toContain("isCreateDisabled");
    expect(page).toContain("isAssignDisabled");
    expect(page).toContain("statusLabel");
    expect(page).toContain("Record<SubstituteRequestStatus, string>");
    expect(page).toContain("substitutes.no_teachers");
    expect(page).toContain("substitutes.no_classes");
    expect(page).not.toContain("interface SubstituteRequest");
    expect(page).not.toContain("interface AvailableSubstitute");
    expect(page).not.toContain("JSON.parse");
    expect(page).not.toContain("parseClassIds");
    expect(page).not.toContain("request.class_ids_json");
    expect(page).not.toContain("useUsers");
    expect(page).not.toContain("Requesting Teacher ID");
    expect(page).not.toContain("Class IDs (comma-separated)");
    expect(page).not.toContain("requests as SubstituteRequest");
    expect(page).not.toContain("availableSubs as AvailableSubstitute");
    expect(page).not.toContain("as SubstituteRequestStatus");
    expect(page).not.toContain("createError instanceof Error");
    expect(page).not.toContain("catch {");
    expect(page).not.toMatch(/[\u00c3\u00a2\ufffd]/);
  });

  it("hardens substitute routes and validation while preserving existing staff access", () => {
    const route = read("backend/routes/admin/substitutes.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin", "staff"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(substituteListSchema)");
    expect(route).toContain("validate(substituteAvailableSchema)");
    expect(route).toContain("validate(substituteCreateSchema)");
    expect(route).toContain("validate(substituteAssignSchema)");
    expect(route).toContain("validate(substituteIdSchema)");
    expect(route).toContain("role = 'teacher'");
    expect(route).toContain("role IN ('teacher','staff')");
    expect(route).toContain("mapSubstituteRequest");
    expect(route).toContain("class_ids: decodeClassIds");
    expect(route).toContain("WHERE sr.id = ? AND sr.school_id = ?");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).not.toContain("SELECT sr.*");
    expect(route).not.toContain("data: null");

    expect(validations).toContain("export const substituteListSchema");
    expect(validations).toContain("export const substituteAvailableSchema");
    expect(validations).toContain("export const substituteCreateSchema");
    expect(validations).toContain("export const substituteAssignSchema");
    expect(validations).toContain("export const substituteIdSchema");
    expect(validations).toContain("adminSubstituteRequestStatuses");
    expect(validations).toContain("const substituteDateSchema");
    expect(validations).toContain("Date.UTC(year, month - 1, day)");
    expect(validations).toContain("date: substituteDateSchema.optional()");
    expect(validations).toContain("request_date: substituteDateSchema");
  });
});
