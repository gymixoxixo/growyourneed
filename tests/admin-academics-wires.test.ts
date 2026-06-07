import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin academics wires", () => {
  it("defines shared academics contracts and keeps legacy type aliases", () => {
    const shared = read("shared/admin-academics.ts");
    const srcTypes = read("src/types/index.ts");

    expect(shared).toContain("AdminAcademicOverview");
    expect(shared).toContain("AdminStudentAcademicRecord");
    expect(shared).toContain("AdminAcademicOverviewResponse");
    expect(shared).toContain("AdminStudentAcademicRecordResponse");
    expect(shared).toContain("adminEnrollmentStatuses");

    expect(srcTypes).toContain("../../shared/admin-academics");
    expect(srcTypes).toContain(
      "AdminAcademicOverview as AcademicOverview",
    );
    expect(srcTypes).toContain(
      "AdminStudentAcademicRecord as StudentAcademicRecord",
    );
    expect(srcTypes).not.toContain("export interface AcademicOverview");
    expect(srcTypes).not.toContain("export interface StudentAcademicRecord");
  });

  it("hardens academics routes with admin-only school scoping and strict validation", () => {
    const route = read("backend/routes/academics.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain("router.use(protect)");
    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(academicsOverviewSchema)");
    expect(route).toContain("validate(academicsStudentRecordSchema)");
    expect(route).toContain(
      "SELECT id FROM students WHERE id = ? AND school_id = ?",
    );
    expect(route).toContain("Student not found");
    expect(route).toContain("e.school_id = c.school_id");
    expect(route).toContain("g.school_id = ?");
    expect(route).toContain("WHERE e.student_id = ? AND e.school_id = ?");
    expect(route).toContain("WHERE g.student_id = ? AND g.school_id = ?");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("req.params.student_id");
    expect(route).not.toContain("restrictTo(\"admin\", \"staff\")");

    expect(validations).toContain("export const academicsOverviewSchema");
    expect(validations).toContain("export const academicsStudentRecordSchema");
    expect(validations).toContain("student_id: z.string().uuid");
    expect(validations).toContain("academicsEmptyQuerySchema");
    expect(validations).toContain(".strict()");
  });

  it("types academics hooks through shared envelopes and stable query keys", () => {
    const hooks = read("src/hooks/admin-school/useAcademics.ts");

    expect(hooks).toContain("../../../shared/admin-academics");
    expect(hooks).toContain("AdminAcademicOverviewResponse");
    expect(hooks).toContain("AdminStudentAcademicRecordResponse");
    expect(hooks).toContain("adminAcademicsQueryKeys");
    expect(hooks).toContain('apiClient.get<AdminAcademicOverviewResponse>("/academics")');
    expect(hooks).toContain("return data.data");
    expect(hooks).not.toContain("data.data as");
    expect(hooks).not.toContain("localStorage");
  });

  it("wires the Academics page to real overview data and truthful resource state", () => {
    const page = read(
      "src/pages/admin-school/StudentPortal/Academics/index.tsx",
    );

    expect(page).toContain("useAcademicsOverview");
    expect(page).toContain("overview?.courses");
    expect(page).toContain("overview?.grade_distribution");
    expect(page).toContain("overview?.attendance_summary");
    expect(page).toContain(
      "Academic resource catalog is not configured in the current Academics API.",
    );
    expect(page).toContain("ErrorState");
    expect(page).toContain("isLoading");
    expect(page).not.toContain("useCourses");
    expect(page).not.toContain("useGrades");
    expect(page).not.toContain("Academic Library");
    expect(page).not.toContain("Course Materials");
    expect(page).not.toContain("Online Resources");
    expect(page).not.toContain("Math.random");
    expect(page).not.toContain("localStorage");
    expect(page).not.toContain("catch {");
  });
});
