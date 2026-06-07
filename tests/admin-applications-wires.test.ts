import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin applications wires", () => {
  it("uses shared application contracts in hooks and server-backed page filters", () => {
    const shared = read("shared/admin-applications.ts");
    const hook = read("src/hooks/admin-school/useApplications.ts");
    const page = read(
      "src/pages/admin-school/Admissions/Applications/index.tsx",
    );

    expect(shared).toContain("AdminApplicationSuccessResponse");
    expect(shared).toContain("adminApplicationStatuses");
    expect(shared).toContain("AdminApplication");
    expect(shared).toContain("AdminApplicationFilters");
    expect(shared).toContain("AdminApplicationDeleteResponse");

    expect(hook).toContain("../../../shared/admin-applications");
    expect(hook).toContain("AdminApplicationListResponse");
    expect(hook).toContain("AdminApplicationResponse");
    expect(hook).toContain("AdminApplicationDeleteResponse");
    expect(hook).toContain("applicationFiltersKey");
    expect(hook).toContain("params: applicationRequestParams(filters)");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("data.data as Application");
    expect(hook).not.toContain("as AdminApplication");

    expect(page).toContain("adminApplicationStatuses");
    expect(page).toContain("useApplications(applicationFilters)");
    expect(page).toContain("useApplications()");
    expect(page).toContain("isAxiosError");
    expect(page).toContain("getErrorMessage");
    expect(page).toContain("buildApplicationPayload");
    expect(page).toContain("buildUpdateApplicationPayload");
    expect(page).toContain("refetchStats");
    expect(page).toContain("refetchList");
    expect(page).toContain("applications_load_error");
    expect(page).toContain("statusLabel");
    expect(page).toContain("tabLabel");
    expect(page).toContain("disabled={updateStatus.isPending}");
    expect(page).toContain("setDetailApp((current)");
    expect(page).toContain('"Parent / Guardian Name"');
    expect(page).not.toContain("const filtered = (applications ?? []).filter");
    expect(page).not.toContain("setDetailApp({ ...detailApp, status: s })");
    expect(page).not.toContain("<ErrorState />");
    expect(page).not.toContain("catch {");
    expect(page).not.toContain('toast.error("Failed');
  });

  it("hardens application routes and validation for admin school scope", () => {
    const route = read("backend/routes/applications.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped access required");
    expect(route).toContain("validate(applicationListSchema)");
    expect(route).toContain("validate(applicationIdSchema)");
    expect(route).toContain("validate(applicationCreateSchema)");
    expect(route).toContain("validate(applicationUpdateSchema)");
    expect(route).toContain("validate(applicationStatusUpdateSchema)");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("data: { id: req.params.id }");
    expect(route).not.toContain("results:");
    expect(route).not.toContain('message: "Application deleted"');
    expect(route).not.toContain("SELECT *");

    expect(validations).toContain("export const applicationListSchema");
    expect(validations).toContain("export const applicationIdSchema");
    expect(validations).toContain("export const applicationCreateSchema");
    expect(validations).toContain("export const applicationUpdateSchema");
    expect(validations).toContain(
      "export const applicationStatusUpdateSchema",
    );
    expect(validations).toContain("adminApplicationStatuses");
    expect(validations).toContain("adminApplicationSearchMaxLength");
  });
});
