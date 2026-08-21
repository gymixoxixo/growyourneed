import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin custom forms wires", () => {
  it("defines shared custom form contracts and preserves seeded field types", () => {
    const shared = read("shared/admin-custom-forms.ts");

    expect(shared).toContain("adminCustomFormTypes");
    expect(shared).toContain("adminCustomFormAudiences");
    expect(shared).toContain("adminCustomFormFieldTypes");
    expect(shared).toContain('"rating"');
    expect(shared).toContain("AdminCustomFormDetail");
    expect(shared).toContain("AdminCustomFormListResponse");
    expect(shared).toContain("AdminCustomFormDeleteResponse");
  });

  it("uses shared contracts in hooks without local duplicate row types or casts", () => {
    const hook = read("apps/web/src/hooks/admin-school/useCustomForms.ts");

    expect(hook).toContain("../../../shared/admin-custom-forms");
    expect(hook).toContain("AdminCustomFormListResponse");
    expect(hook).toContain("AdminCustomFormDetailResponse");
    expect(hook).toContain("AdminCustomFormDeleteResponse");
    expect(hook).toContain("customFormsQueryKeys");
    expect(hook).not.toContain("export interface CustomForm");
    expect(hook).not.toContain("fields: string");
    expect(hook).not.toContain("answers: string");
    expect(hook).not.toContain(" as CustomForm");
    expect(hook).not.toContain(" as { form:");
  });

  it("hardens the custom forms route with admin-only access and strict schemas", () => {
    const route = read("backend/routes/custom-forms.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(customFormListSchema)");
    expect(route).toContain("validate(customFormIdSchema)");
    expect(route).toContain("validate(customFormUpdateSchema)");
    expect(route).toContain("validate(customFormResponseRouteSchema)");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("DELETE FROM form_responses WHERE form_id = ? AND school_id = ?");
    expect(route).toContain("db.transaction");
    expect(route).not.toContain("data: null");
    expect(route).not.toContain("SELECT *");

    expect(validations).toContain("export const customFormFieldsSchema");
    expect(validations).toContain("export const customFormAnswersObjectSchema");
    expect(validations).toContain("export const customFormListSchema");
    expect(validations).toContain("export const customFormUpdateSchema");
    expect(validations).toContain("adminCustomFormTypes");
    expect(validations).toContain("adminCustomFormFieldTypes");
    expect(validations).not.toContain('"application"');
  });

  it("wires the admin custom forms page to real detail and shared options", () => {
    const page = read("apps/web/src/pages/admin-school/CustomForms/Forms.tsx");

    expect(page).toContain("../../../../shared/admin-custom-forms");
    expect(page).toContain("useCustomForm");
    expect(page).toContain("FormDetailModal");
    expect(page).toContain("onView={setViewFormId}");
    expect(page).toContain("isDeleting: deleteForm.isPending");
    expect(page).toContain("loading={deleteState.isDeleting}");
    expect(page).toContain("adminCustomFormFieldTypes.map");
    expect(page).toContain("metadata: field.metadata");
    expect(page).not.toContain("JSON.parse");
    expect(page).not.toContain('title="Preview"');
    expect(page).not.toContain("fields: string");
  });
});
