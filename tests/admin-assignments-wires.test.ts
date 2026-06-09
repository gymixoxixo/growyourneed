import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin assignments wires", () => {
  it("uses shared assignment contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-assignments.ts");
    const srcTypes = read("apps/web/src/types/index.ts");
    const hook = read("apps/web/src/hooks/admin-school/useAssignments.ts");

    expect(shared).toContain("AdminAssignmentRecord");
    expect(shared).toContain("AdminAssignmentCreatePayload");
    expect(shared).toContain("AdminAssignmentUpdatePayload");
    expect(shared).toContain("AdminAssignmentDeleteResponse");
    expect(shared).toContain("adminAssignmentStatuses");

    expect(srcTypes).toContain("../../shared/admin-assignments");
    expect(hook).toContain("../../../shared/admin-assignments");
    expect(hook).toContain("AdminAssignmentListResponse");
    expect(hook).toContain("AdminAssignmentResponse");
    expect(hook).toContain("AdminAssignmentDeleteResponse");
    expect(hook).toContain("adminAssignmentKeys");
    expect(hook).toContain("params: filters");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("data.data as Assignment");
    expect(hook).not.toContain("await apiClient.delete(`/assignments/${id}`);");
  });

  it("wires the admin assignments UI to status-filtered hooks, course selectors, and real edit/delete widgets", () => {
    const page = read("apps/web/src/pages/admin-school/TeacherCockpit/Assignments/index.tsx");
    const modal = read(
      "apps/web/src/pages/admin-school/TeacherCockpit/Assignments/CreateAssignmentModal.tsx",
    );

    expect(page).toContain('useAssignments({ status: "active" })');
    expect(page).toContain('useAssignments({ status: "draft" })');
    expect(page).toContain('useAssignments({ status: "closed" })');
    expect(page).toContain("openEdit");
    expect(page).toContain("setDeleteTarget");
    expect(page).toContain("updateStatus");
    expect(page).toContain("<ConfirmModal");
    expect(page).toContain("assignment={editAssignment}");
    expect(page).not.toContain("editingId");
    expect(page).not.toContain("filter((a");
    expect(page).not.toContain("Course: {assignment.course_id.slice");
    expect(page).not.toContain("Ã¢â‚¬â€");

    expect(modal).toContain("useCourses");
    expect(modal).toContain("useUpdateAssignment");
    expect(modal).toContain("assignment?: Assignment | null");
    expect(modal).toContain("Select a course");
    expect(modal).not.toContain("Course ID");
    expect(modal).not.toContain("Enter course UUID");
    expect(modal).not.toContain("setTimeout");
    expect(modal).not.toContain("as CreateAssignmentPayload");
  });

  it("hardens assignment routes as admin-only with strict validation and exact envelopes", () => {
    const route = read("backend/routes/assignments.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped assignment access required");
    expect(route).toContain("validate(assignmentListSchema)");
    expect(route).toContain("validate(assignmentIdSchema)");
    expect(route).toContain("validate(assignmentCreateSchema)");
    expect(route).toContain("validate(assignmentUpdateSchema)");
    expect(route).toContain("ensureCourse");
    expect(route).toContain("JOIN courses");
    expect(route).toContain("WHERE a.id = ? AND a.school_id = ?");
    expect(route).toContain('res.json({ status: "success", data');
    expect(route).toContain("data: { id: existing.id }");
    expect(route).not.toContain('restrictTo("admin", "teacher")');
    expect(route).not.toContain("results:");
    expect(route).not.toContain('message: "Assignment deleted"');

    expect(validations).toContain("export const assignmentListSchema");
    expect(validations).toContain("export const assignmentCreateSchema");
    expect(validations).toContain("export const assignmentUpdateSchema");
    expect(validations).toContain("adminAssignmentStatuses");
    expect(validations).toContain("At least one assignment field is required");
  });
});
