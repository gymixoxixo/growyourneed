import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin classes wires", () => {
  it("uses shared class contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-classes.ts");
    const srcTypes = read("apps/web/src/types/index.ts");
    const hook = read("apps/web/src/hooks/admin-school/useClasses.ts");

    expect(shared).toContain("AdminClassRecord");
    expect(shared).toContain("AdminClassCreatePayload");
    expect(shared).toContain("AdminClassDeleteResponse");
    expect(shared).toContain("adminClassDefaultCapacity");

    expect(srcTypes).toContain("../../shared/admin-classes");
    expect(hook).toContain("../../../shared/admin-classes");
    expect(hook).toContain("AdminClassListResponse");
    expect(hook).toContain("AdminClassResponse");
    expect(hook).toContain("AdminClassDeleteResponse");
    expect(hook).toContain("adminClassKeys");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("data.data as ClassRecord");
    expect(hook).not.toContain("new URLSearchParams");
  });

  it("wires the admin classes UI to course selectors and real edit/delete widgets", () => {
    const page = read("apps/web/src/pages/admin-school/TeacherCockpit/Classes/index.tsx");
    const modal = read(
      "apps/web/src/pages/admin-school/TeacherCockpit/Classes/CreateClassModal.tsx",
    );

    expect(page).toContain("useDeleteClass");
    expect(page).toContain("openEdit");
    expect(page).toContain("setDeleteTarget");
    expect(page).toContain("<Pencil");
    expect(page).toContain("<Trash2");
    expect(page).toContain("classRecord={editClass}");
    expect(page).toContain("<ConfirmModal");
    expect(page).toContain("useRecordAttendanceBatch");
    expect(page).toContain("attendanceDrafts");
    expect(page).toContain("handleSaveAttendanceRecords");
    expect(page).toContain("recordAttendanceBatch.mutateAsync");
    expect(page).toContain('checked={draft.status === "present"}');
    expect(page).toContain('checked={draft.status === "late"}');
    expect(page).toContain('checked={draft.status === "absent"}');
    expect(page).toContain("retryLoadStudents");
    expect(page).not.toContain("document.querySelectorAll");
    expect(page).not.toContain("querySelector(");
    expect(page).not.toContain("data-attendance-row");
    expect(page).not.toContain("data-notes");
    expect(page).not.toContain("as AttendanceStatus");

    expect(modal).toContain("useCourses");
    expect(modal).toContain("Select a course");
    expect(modal).toContain("useUpdateClass");
    expect(modal).toContain("classRecord?: ClassRecord | null");
    expect(modal).not.toContain("Course ID");
    expect(modal).not.toContain("Enter course UUID");
    expect(modal).not.toContain("setTimeout");
    expect(modal).not.toContain("as CreateClassPayload");
  });

  it("hardens class routes as admin-only with strict validation and exact envelopes", () => {
    const route = read("backend/routes/classes.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped class access required");
    expect(route).toContain("validate(classListSchema)");
    expect(route).toContain("validate(classIdSchema)");
    expect(route).toContain("validate(classCreateSchema)");
    expect(route).toContain("validate(classUpdateSchema)");
    expect(route).toContain("ensureCourse");
    expect(route).toContain("LEFT JOIN courses");
    expect(route).toContain("WHERE cl.id = ? AND cl.school_id = ?");
    expect(route).toContain('res.json({ status: "success", data');
    expect(route).toContain("data: { id: req.params.id }");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("results:");
    expect(route).not.toContain('message: "Class deleted"');

    expect(validations).toContain("export const classListSchema");
    expect(validations).toContain("export const classCreateSchema");
    expect(validations).toContain("export const classUpdateSchema");
    expect(validations).toContain("adminClassMaxCapacity");
    expect(validations).toContain("At least one class field is required");
  });
});
