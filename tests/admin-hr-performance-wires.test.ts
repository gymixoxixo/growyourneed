import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin HR performance wires", () => {
  it("uses shared HR performance contracts in hooks and pages", () => {
    const shared = read("shared/admin-hr-performance.ts");
    const professionalDevHook = read("apps/web/src/hooks/admin-school/useAdminProfessionalDev.ts");
    const reviewsHook = read("apps/web/src/hooks/admin-school/useAdminReviews.ts");
    const staffHook = read("apps/web/src/hooks/admin-school/useStaff.ts");
    const professionalDevPage = read(
      "apps/web/src/pages/admin-school/HRStaff/ProfessionalDev/index.tsx",
    );
    const reviewsPage = read("apps/web/src/pages/admin-school/HRStaff/Reviews/index.tsx");

    expect(shared).toContain("AdminHrPerformanceSuccessResponse");
    expect(shared).toContain("AdminProfessionalDevRecord");
    expect(shared).toContain("AdminProfessionalDevSummaryEntry");
    expect(shared).toContain("AdminTeacherReview");
    expect(shared).toContain("adminProfessionalDevTypes");
    expect(shared).toContain("adminProfessionalDevStatuses");
    expect(shared).toContain("adminTeacherReviewStatuses");

    expect(professionalDevHook).toContain("../../../shared/admin-hr-performance");
    expect(professionalDevHook).toContain("AdminProfessionalDevListResponse");
    expect(professionalDevHook).toContain("AdminProfessionalDevSummaryResponse");
    expect(professionalDevHook).toContain("AdminProfessionalDevDeleteResponse");
    expect(professionalDevHook).toContain("return data.data");
    expect(professionalDevHook).not.toContain("as ProfessionalDev");

    expect(reviewsHook).toContain("../../../shared/admin-hr-performance");
    expect(reviewsHook).toContain("AdminTeacherReviewListResponse");
    expect(reviewsHook).toContain("AdminTeacherReviewDeleteResponse");
    expect(reviewsHook).toContain("return data.data");
    expect(reviewsHook).not.toContain("as TeacherReview");

    expect(staffHook).toContain("AdminTeacherOption");
    expect(staffHook).toContain("useTeacherDirectory");
    expect(staffHook).toContain('role: "teacher"');
    expect(staffHook).toContain("return data.data.map");

    for (const page of [professionalDevPage, reviewsPage]) {
      expect(page).toContain("useTeacherDirectory");
      expect(page).toContain("teachers.map");
      expect(page).toContain("disabled={teachersLoading || teachers.length === 0}");
      expect(page).not.toContain(["Teacher", "ID"].join(" "));
      expect(page).not.toContain("useStaffDirectory");
    }

    expect(reviewsPage).toContain(
      "useTeacherReviews(statusFilter ? { status: statusFilter } : undefined)",
    );
    expect(reviewsPage).not.toContain(
      ["reviews.filter((r) => r.status", "statusFilter)"].join(" === "),
    );

    expect(professionalDevPage).not.toContain("interface ProfessionalDev");
    expect(professionalDevPage).not.toContain("interface PdSummaryEntry");
    expect(professionalDevPage).not.toContain("records as ProfessionalDev");
    expect(professionalDevPage).not.toContain("summary as PdSummaryEntry");

    expect(reviewsPage).not.toContain("interface TeacherReview");
    expect(reviewsPage).not.toContain("reviews as TeacherReview");
  });

  it("keeps HR performance routes admin-only, school-scoped, and explicit", () => {
    const professionalDevRoute = read("backend/routes/admin/professional-dev.ts");
    const reviewsRoute = read("backend/routes/admin/reviews.ts");

    for (const route of [professionalDevRoute, reviewsRoute]) {
      expect(route).toContain('router.use(restrictTo("admin"))');
      expect(route).not.toContain('restrictTo("admin", "staff")');
      expect(route).toContain("School-scoped admin access required");
      expect(route).toContain("role = 'teacher'");
      expect(route).toContain("WHERE id = ? AND school_id = ?");
      expect(route).toContain('res.json({ status: "success", data');
      expect(route).not.toContain("data: null");
    }

    expect(professionalDevRoute).toContain("validate(professionalDevListSchema)");
    expect(professionalDevRoute).toContain("validate(professionalDevSummarySchema)");
    expect(professionalDevRoute).toContain("validate(professionalDevCreateSchema)");
    expect(professionalDevRoute).toContain("validate(professionalDevUpdateSchema)");
    expect(professionalDevRoute).toContain("validate(professionalDevIdSchema)");
    expect(professionalDevRoute).not.toContain("SELECT p.*");

    expect(reviewsRoute).toContain("validate(teacherReviewListSchema)");
    expect(reviewsRoute).toContain("validate(teacherReviewCreateSchema)");
    expect(reviewsRoute).toContain("validate(teacherReviewUpdateSchema)");
    expect(reviewsRoute).toContain("validate(teacherReviewIdSchema)");
    expect(reviewsRoute).not.toContain("SELECT r.*");
  });

  it("defines strict validation for HR performance filters and payloads", () => {
    const validations = read("backend/validations/index.ts");

    expect(validations).toContain("export const professionalDevListSchema");
    expect(validations).toContain("export const professionalDevSummarySchema");
    expect(validations).toContain("export const professionalDevCreateSchema");
    expect(validations).toContain("export const professionalDevUpdateSchema");
    expect(validations).toContain("export const teacherReviewListSchema");
    expect(validations).toContain("export const teacherReviewCreateSchema");
    expect(validations).toContain("export const teacherReviewUpdateSchema");
    expect(validations).toContain("adminProfessionalDevTypes");
    expect(validations).toContain("adminProfessionalDevStatuses");
    expect(validations).toContain("adminTeacherReviewStatuses");
    expect(validations).toContain("z.array(jsonValueSchema)");
    expect(validations).toContain("At least one professional development field is required");
    expect(validations).toContain("At least one teacher review field is required");
  });
});
