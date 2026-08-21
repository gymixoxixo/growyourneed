import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin enrollment wires", () => {
  it("uses shared enrollment contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-enrollment.ts");
    const hook = read("apps/web/src/hooks/admin-school/useEnrollments.ts");

    expect(shared).toContain("AdminEnrollment");
    expect(shared).toContain("adminEnrollmentStatuses");
    expect(shared).toContain("AdminEnrollmentListResponse");
    expect(shared).toContain("AdminEnrollmentPagination");

    expect(hook).toContain("../../../shared/admin-enrollment");
    expect(hook).toContain("AdminEnrollmentListResponse");
    expect(hook).toContain("AdminEnrollmentDeleteResponse");
    expect(hook).toContain("enrollmentFiltersKey");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("as EnrollmentWithDetails");
    expect(hook).not.toContain("new URLSearchParams");
    expect(hook).not.toContain("ApiError");
    expect(hook).not.toContain("react-hot-toast");
    expect(hook).not.toContain("toast.success");
  });

  it("wires the admin enrollment page to real student and course selectors", () => {
    const page = read("apps/web/src/pages/admin-school/Admissions/Enrollment/index.tsx");

    expect(page).toContain("useStudents");
    expect(page).toContain("useCourses");
    expect(page).toContain("adminEnrollmentStatuses");
    expect(page).toContain("useEnrollments()");
    expect(page).toContain("const enrollments = statsQuery.data ?? []");
    expect(page).toContain("const visibleRows = listQuery.data ?? []");
    expect(page).toContain("buildEnrollmentPayload");
    expect(page).toContain("statusLabel");
    expect(page).toContain("tabLabel");
    expect(page).toContain("statsQuery.refetch()");
    expect(page).toContain("listQuery.refetch()");
    expect(page).toContain("enrollment_load_failed");
    expect(page).toContain("Select a student");
    expect(page).toContain("Select a course");
    expect(page).not.toContain("Student ID *");
    expect(page).not.toContain("Course ID *");
    expect(page).not.toContain("Enter student UUID");
    expect(page).not.toContain("Enter course UUID");
    expect(page).not.toContain("mutateAsync");
    expect(page).not.toContain("catch {");
    expect(page).not.toContain("error: unknown");
    expect(page).not.toContain("<ErrorState />");
    expect(page).not.toContain("new FormData");
    expect(page).not.toContain("Ã¢");
    expect(page).not.toContain("Ãƒ");
  });

  it("hardens enrollment routes with admin-only access, strict validation, and school ownership checks", () => {
    const route = read("backend/routes/enrollment.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped enrollment access required");
    expect(route).toContain("ensureStudent");
    expect(route).toContain("ensureCourse");
    expect(route).toContain("selectEnrollment");
    expect(route).toContain("WHERE e.id = ? AND e.school_id = ?");
    expect(route).toContain("validate(enrollmentListSchema)");
    expect(route).toContain("validate(enrollmentCreateSchema)");
    expect(route).toContain("validate(enrollmentStatusUpdateSchema)");
    expect(route).toContain("validate(enrollmentIdSchema)");
    expect(route).not.toContain("statusUpdateSchema");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("results:");
    expect(route).not.toContain('message: "Enrollment deleted"');

    expect(validations).toContain("export const enrollmentListSchema");
    expect(validations).toContain("export const enrollmentCreateSchema");
    expect(validations).toContain("export const enrollmentStatusUpdateSchema");
    expect(validations).toContain("adminEnrollmentStatuses");
    expect(validations).toContain("adminEnrollmentPageMaxLimit");
  });
});
