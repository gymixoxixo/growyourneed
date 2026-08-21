import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin student directory wires", () => {
  it("uses shared student contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-students.ts");
    const hook = read("apps/web/src/hooks/admin-school/useStudents.ts");
    const types = read("apps/web/src/types/index.ts");

    expect(shared).toContain("AdminStudent");
    expect(shared).toContain("adminStudentStatuses");
    expect(shared).toContain("AdminStudentListResponse");
    expect(shared).toContain("AdminStudentsPagination");
    expect(shared).toContain("AdminStudentDeleteResponse");

    expect(types).toContain("../../shared/admin-students");
    expect(types).toContain("AdminStudent as Student");
    expect(types).toContain("AdminStudentCreatePayload as CreateStudentPayload");
    expect(types).toContain("AdminStudentUpdatePayload as UpdateStudentPayload");

    expect(hook).toContain("../../../shared/admin-students");
    expect(hook).toContain("AdminStudentListResponse");
    expect(hook).toContain("AdminStudentDeleteResponse");
    expect(hook).toContain("adminStudentsMaxLimit");
    expect(hook).toContain("studentFiltersKey");
    expect(hook).toContain("useStudentOptions");
    expect(hook).toContain("return data.data");
    expect(hook).toContain("return data.data.id");
    expect(hook).not.toContain("as Student");
    expect(hook).not.toContain("data.data as");
  });

  it("hardens student routes with admin-only access, strict validation, and school scoping", () => {
    const route = read("backend/routes/students.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped student access required");
    expect(route).toContain("selectStudent");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("validate(studentListSchema)");
    expect(route).toContain("validate(studentCreateSchema)");
    expect(route).toContain("validate(studentUpdateSchema)");
    expect(route).toContain("validate(studentDeleteSchema)");
    expect(route).toContain("logAsyncFailure");
    expect(route).toContain("Student created webhook delivery failed");
    expect(route).toContain("Student updated webhook delivery failed");
    expect(route).toContain("Student deleted webhook delivery failed");
    expect(route).toContain("data: { id: req.params.id }");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain('message: "Student deleted"');
    expect(route).not.toContain("validate(studentSchema)");
    expect(route).not.toContain("catch(() => undefined)");

    expect(validations).toContain("export const studentListSchema");
    expect(validations).toContain("export const studentCreateSchema");
    expect(validations).toContain("export const studentUpdateSchema");
    expect(validations).toContain("export const studentDeleteSchema");
    expect(validations).toContain("adminStudentStatuses");
    expect(validations).toContain("Invalid date of birth");
    expect(validations).toContain("At least one student field is required");
  });

  it("uses max-size student option queries in existing admin selector workflows", () => {
    const selectorConsumers = [
      "apps/web/src/pages/admin-school/HRStaff/Attendance/index.tsx",
      "apps/web/src/pages/admin-school/Admissions/Enrollment/index.tsx",
      "apps/web/src/pages/admin-school/StudentPortal/Wellness/index.tsx",
      "apps/web/src/pages/admin-school/StudentPortal/StudyPlans/index.tsx",
      "apps/web/src/pages/admin-school/StudentPortal/Skills/index.tsx",
      "apps/web/src/pages/admin-school/StudentPortal/AtRisk/index.tsx",
      "apps/web/src/pages/admin-school/StudentPortal/Iep/index.tsx",
      "apps/web/src/pages/admin-school/StudentPortal/Medical/index.tsx",
      "apps/web/src/pages/admin-school/TeacherCockpit/Classes/index.tsx",
      "apps/web/src/pages/admin-school/TeacherCockpit/Grading/GradeEditorModal.tsx",
    ];

    for (const relativePath of selectorConsumers) {
      const page = read(relativePath);
      expect(page).toContain("useStudentOptions");
      expect(page).not.toContain("useStudents()");
    }
  });
});
