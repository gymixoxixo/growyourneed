import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin grades wires", () => {
  it("uses shared grade contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-grades.ts");
    const srcTypes = read("apps/web/src/types/index.ts");
    const hook = read("apps/web/src/hooks/admin-school/useGrades.ts");

    expect(shared).toContain("AdminGradeRecord");
    expect(shared).toContain("AdminGradeCreatePayload");
    expect(shared).toContain("AdminGradeUpdatePayload");
    expect(shared).toContain("AdminGradeDeleteResponse");
    expect(shared).toContain("adminGradePublishStatuses");

    expect(srcTypes).toContain("../../shared/admin-grades");
    expect(hook).toContain("../../../shared/admin-grades");
    expect(hook).toContain("AdminGradeListResponse");
    expect(hook).toContain("AdminGradeResponse");
    expect(hook).toContain("AdminGradeSummaryResponse");
    expect(hook).toContain("AdminGradeDeleteResponse");
    expect(hook).toContain("adminGradeKeys");
    expect(hook).toContain("params: { limit: 100, ...filters }");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("data.data as Grade");
    expect(hook).not.toContain("toast.");
  });

  it("wires the admin grading UI to selectors, real status mutations, and create/edit/delete widgets", () => {
    const page = read("apps/web/src/pages/admin-school/TeacherCockpit/Grading/index.tsx");
    const modal = read(
      "apps/web/src/pages/admin-school/TeacherCockpit/Grading/GradeEditorModal.tsx",
    );

    expect(page).toContain('useGrades({ publish_status: "draft" })');
    expect(page).toContain('useGrades({ publish_status: "published" })');
    expect(page).toContain('useGrades({ publish_status: "finalized" })');
    expect(page).toContain("useGradeSummary");
    expect(page).toContain("usePublishGrade");
    expect(page).toContain("useFinalizeGrade");
    expect(page).toContain("useReopenGrade");
    expect(page).toContain("openCreate");
    expect(page).toContain("openEdit");
    expect(page).toContain("setDeleteTarget");
    expect(page).toContain("<GradeEditorModal");
    expect(page).toContain("<ConfirmModal");
    expect(page).not.toContain("setPendingFilter");
    expect(page).not.toContain('t("subnav.filter") +');
    expect(page).not.toContain("editingGradeId");
    expect(page).not.toContain("Ã¢â‚¬â€");

    expect(modal).toContain("useStudents");
    expect(modal).toContain("useCourses");
    expect(modal).toContain("useCreateGrade");
    expect(modal).toContain("useUpdateGrade");
    expect(modal).toContain("grade?: Grade | null");
    expect(modal).toContain("Select a student");
    expect(modal).toContain("Select a course");
    expect(modal).not.toContain("Student ID");
    expect(modal).not.toContain("Course ID");
    expect(modal).not.toContain("Enter course UUID");
    expect(modal).not.toContain("setTimeout");
    expect(modal).not.toContain("as CreateGradePayload");
  });

  it("hardens grade routes as admin-only with strict validation and exact envelopes", () => {
    const route = read("backend/routes/grades.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped grade access required");
    expect(route).toContain("validate(gradeListSchema)");
    expect(route).toContain("validate(gradeSummarySchema)");
    expect(route).toContain("validate(gradeIdSchema)");
    expect(route).toContain("validate(gradeCreateSchema)");
    expect(route).toContain("validate(gradeUpdateSchema)");
    expect(route).toContain("assertCanGradeStudentInCourse");
    expect(route).toContain("assertCategoryBelongsToCourse");
    expect(route).toContain("WHERE g.id = ? AND g.school_id = ?");
    expect(route).toContain('res.json({ status: "success", data');
    expect(route).toContain("data: { id: existing.id }");
    expect(route).not.toContain('restrictTo("admin", "teacher")');
    expect(route).not.toContain("results:");
    expect(route).not.toContain('message: "Grade deleted"');

    expect(validations).toContain("export const gradeListSchema");
    expect(validations).toContain("export const gradeSummarySchema");
    expect(validations).toContain("export const gradeCreateSchema");
    expect(validations).toContain("export const gradeUpdateSchema");
    expect(validations).toContain("adminGradePublishStatuses");
    expect(validations).toContain("At least one grade field is required");
  });
});
