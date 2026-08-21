import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin visitor wires", () => {
  it("uses shared visitor contracts in hooks and fully wired page actions", () => {
    const shared = read("shared/admin-visitors.ts");
    const hook = read("apps/web/src/hooks/admin-school/useVisitors.ts");
    const page = read("apps/web/src/pages/admin-school/SchoolLife/Visitors.tsx");

    expect(shared).toContain("AdminVisitorSuccessResponse");
    expect(shared).toContain("AdminVisitor");
    expect(shared).toContain("adminVisitorStatuses");
    expect(shared).toContain('"checked-in"');
    expect(shared).toContain('"checked-out"');
    expect(shared).toContain("AdminVisitorDeleteResponse");
    expect(shared).toContain("email?: string | null");
    expect(shared).toContain("id_type?: AdminVisitorIdType | null");
    expect(shared).toContain("AdminVisitorFilters");

    expect(hook).toContain("../../../shared/admin-visitors");
    expect(hook).toContain("AdminVisitorListResponse");
    expect(hook).toContain("AdminVisitorResponse");
    expect(hook).toContain("AdminVisitorStatsResponse");
    expect(hook).toContain("AdminVisitorDeleteResponse");
    expect(hook).toContain("return data.data");
    expect(hook).toContain("function textParam");
    expect(hook).toContain("date: textParam(filters?.date)");
    expect(hook).toContain("purpose: filters?.purpose");
    expect(hook).not.toContain("URLSearchParams");
    expect(hook).not.toContain("status: string");
    expect(hook).not.toContain("as Visitor");
    expect(hook).not.toContain("|| undefined");

    expect(page).toContain("useUpdateVisitor");
    expect(page).toContain("ConfirmModal");
    expect(page).toContain("editingVisitor");
    expect(page).toContain("AdminVisitorFilters");
    expect(page).toContain("AdminVisitorPurpose");
    expect(page).toContain("useMemo<AdminVisitorFilters>");
    expect(page).toContain("date: filterDate");
    expect(page).toContain("purpose: filterPurpose");
    expect(page).toContain("useVisitors(visitorFilters)");
    expect(page).toContain("isFetching");
    expect(page).toContain("clearFilters");
    expect(page).toContain("isVisitorPurpose");
    expect(page).toContain("buildCreateVisitorPayload");
    expect(page).toContain("buildUpdateVisitorPayload");
    expect(page).toContain("nullableIdType");
    expect(page).toContain("nullableTextField(values.email)");
    expect(page).toContain("isAxiosError");
    expect(page).toContain("getErrorMessage");
    expect(page).toContain("school_life.visitors_load_error");
    expect(page).toContain("school_life.save_visitor_error");
    expect(page).toContain("school_life.delete_visitor_error");
    expect(page).toContain("adminVisitorPurposes");
    expect(page).toContain("adminVisitorIdTypes");
    expect(page).toContain("adminVisitorStatuses.map");
    expect(page).toContain("if (saving) return");
    expect(page).toContain("if (!deleteVisitor.isPending) setDeleteTarget(null)");
    expect(page).toContain('"checked-in"');
    expect(page).toContain('"checked-out"');
    expect(page).not.toContain('value="checked_in"');
    expect(page).not.toContain('value="checked_out"');
    expect(page).not.toContain('status === "checked_in"');
    expect(page).not.toContain('status === "checked_out"');
    expect(page).not.toContain("deleteVisitor.mutate(");
    expect(page).not.toContain("? err.message");
    expect(page).not.toContain("err instanceof Error");
    expect(page).not.toContain("|| undefined");
    expect(page).not.toContain("Ã¢â‚¬â€œ");
    expect(page).not.toContain("ÃƒÂ¢");
  });

  it("hardens visitor routes and validation for admin school scope", () => {
    const route = read("backend/routes/visitors.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("string | null | undefined");
    expect(route).toContain("validate(visitorListSchema)");
    expect(route).toContain("validate(visitorStatsSchema)");
    expect(route).toContain("validate(visitorIdSchema)");
    expect(route).toContain("validate(visitorCreateSchema)");
    expect(route).toContain("validate(visitorUpdateSchema)");
    expect(route).toContain('"checked-in"');
    expect(route).toContain("'checked-out'");
    expect(route).toContain('visitor.status !== "checked-in"');
    expect(route).toContain("Only checked-in visitors can be checked out");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain('res.json({ status: "success", data: { id: req.params.id } })');
    expect(route).not.toContain("status = 'checked_in'");
    expect(route).not.toContain("status = 'checked_out'");
    expect(route).not.toContain('"checked_in"');
    expect(route).not.toContain('"checked_out"');
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("results:");

    expect(validations).toContain("export const visitorListSchema");
    expect(validations).toContain("export const visitorStatsSchema");
    expect(validations).toContain("export const visitorIdSchema");
    expect(validations).toContain("export const visitorCreateSchema");
    expect(validations).toContain("export const visitorUpdateSchema");
    expect(validations).toContain("adminVisitorStatuses");
    expect(validations).toContain("Date.UTC(year, month - 1, day)");
    expect(validations).toContain("const visitorUpdateBody");
    expect(validations).toContain("email: visitorEmail.nullable().optional()");
    expect(validations).toContain("id_type: z.enum(adminVisitorIdTypes).nullable().optional()");
    expect(validations).toContain("At least one visitor field is required");
  });
});
