import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin substitution wires", () => {
  it("uses shared substitution contracts in hooks and selector-backed page wiring", () => {
    const shared = read("shared/admin-substitutions.ts");
    const hook = read("src/hooks/admin-school/useSubstitutions.ts");
    const page = read("src/pages/admin-school/SchoolLife/Substitutions.tsx");

    expect(shared).toContain("AdminSubstitutionSuccessResponse");
    expect(shared).toContain("AdminSubstitution");
    expect(shared).toContain("adminSubstitutionStatuses");
    expect(shared).toContain("AdminSubstitutionFilters");
    expect(shared).toContain("AdminSubstitutionCreatePayload");
    expect(shared).toContain("AdminSubstitutionUpdatePayload");
    expect(shared).toContain("AdminSubstitutionDeleteResponse");

    expect(hook).toContain("../../../shared/admin-substitutions");
    expect(hook).toContain("AdminSubstitutionListResponse");
    expect(hook).toContain("AdminSubstitutionResponse");
    expect(hook).toContain("AdminSubstitutionDeleteResponse");
    expect(hook).toContain("return data.data");
    expect(hook).toContain("function textParam");
    expect(hook).toContain("date: textParam(filters?.date)");
    expect(hook).toContain(
      "original_teacher_id: textParam(filters?.original_teacher_id)",
    );
    expect(hook).toContain(
      "substitute_teacher_id: textParam(filters?.substitute_teacher_id)",
    );
    expect(hook).not.toContain("URLSearchParams");
    expect(hook).not.toContain("status: string");
    expect(hook).not.toContain("as Substitution");
    expect(hook).not.toContain("|| undefined");

    expect(page).toContain("useTeacherDirectory");
    expect(page).not.toContain(["use", "Users"].join(""));
    expect(page).toContain("useCourses");
    expect(page).toContain("AdminSubstitutionFilters");
    expect(page).toContain("useMemo<AdminSubstitutionFilters>");
    expect(page).toContain("date: filterDate");
    expect(page).toContain("original_teacher_id: filterOriginalTeacherId");
    expect(page).toContain("substitute_teacher_id: filterSubstituteTeacherId");
    expect(page).toContain("useSubstitutions(substitutionFilters)");
    expect(page).toContain("isFetching");
    expect(page).toContain("clearFilters");
    expect(page).toContain("buildCreateSubstitutionPayload");
    expect(page).toContain("buildUpdateSubstitutionPayload");
    expect(page).toContain("optionalCourseId");
    expect(page).toContain("nullableCourseId");
    expect(page).toContain("reason: textField(formData.reason)");
    expect(page).toContain("teacherNameById");
    expect(page).toContain("courseNameById");
    expect(page).toContain("teacherDisplayName");
    expect(page).toContain("substitute_teacher_name");
    expect(page).toContain("course_name");
    expect(page).toContain("isAxiosError");
    expect(page).toContain("getApiErrorMessage");
    expect(page).toContain("if (saving) return");
    expect(page).toContain("if (!deleteSub.isPending) setDeleteTarget(null)");
    expect(page).not.toContain(["Original Teacher", "ID"].join(" "));
    expect(page).not.toContain(["Substitute Teacher", "ID"].join(" "));
    expect(page).not.toContain(["Course", "ID"].join(" "));
    expect(page).not.toContain("err instanceof Error");
    expect(page).not.toContain("course_id: formData.course_id || undefined");
    expect(page).not.toContain("reason: formData.reason || undefined");
    expect(page).not.toMatch(/[\u00c3\u00a2\ufffd]/);
  });

  it("hardens substitution routes and validation for admin school scope", () => {
    const route = read("backend/routes/substitutions.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(substitutionListSchema)");
    expect(route).toContain("validate(substitutionIdSchema)");
    expect(route).toContain("validate(substitutionCreateSchema)");
    expect(route).toContain("validate(substitutionUpdateSchema)");
    expect(route).toContain("role = 'teacher'");
    expect(route).toContain("SELECT id FROM courses WHERE id = ? AND school_id = ?");
    expect(route).toContain("WHERE s.id = ? AND s.school_id = ?");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain('res.json({ status: "success", data: { id: req.params.id } })');
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("results:");

    expect(validations).toContain("export const substitutionListSchema");
    expect(validations).toContain("export const substitutionIdSchema");
    expect(validations).toContain("export const substitutionCreateSchema");
    expect(validations).toContain("export const substitutionUpdateSchema");
    expect(validations).toContain("adminSubstitutionStatuses");
    expect(validations).toContain("At least one substitution field is required");
  });
});
