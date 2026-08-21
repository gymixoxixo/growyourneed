import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin discipline wires", () => {
  it("uses shared discipline contracts in hooks and selector-backed page wiring", () => {
    const shared = read("shared/admin-discipline.ts");
    const hook = read("apps/web/src/hooks/admin-school/useDiscipline.ts");
    const page = read("apps/web/src/pages/admin-school/SchoolLife/Discipline.tsx");

    expect(shared).toContain("AdminDisciplineSuccessResponse");
    expect(shared).toContain("AdminDisciplineRecord");
    expect(shared).toContain("adminDisciplineIncidentTypes");
    expect(shared).toContain("adminDisciplineCategories");
    expect(shared).toContain("adminDisciplineStatuses");
    expect(shared).toContain("AdminDisciplineDeleteResponse");

    expect(hook).toContain("../../../shared/admin-discipline");
    expect(hook).toContain("AdminDisciplineListResponse");
    expect(hook).toContain("AdminDisciplineResponse");
    expect(hook).toContain("AdminDisciplineStatsResponse");
    expect(hook).toContain("AdminDisciplineDeleteResponse");
    expect(hook).toContain("return data.data");
    expect(hook).toContain("function textParam");
    expect(hook).toContain("student_id: textParam(filters?.student_id)");
    expect(hook).not.toContain("URLSearchParams");
    expect(hook).not.toContain("status: string");
    expect(hook).not.toContain("as DisciplineRecord");
    expect(hook).not.toContain("|| undefined");

    expect(page).toContain("useStudents");
    expect(page).toContain("isAxiosError");
    expect(page).toContain("getApiErrorMessage");
    expect(page).toContain("studentNameById");
    expect(page).toContain("buildCreateDisciplinePayload");
    expect(page).toContain("buildUpdateDisciplinePayload");
    expect(page).toContain("description: textField(formData.description)");
    expect(page).toContain("action_taken: textField(formData.action_taken)");
    expect(page).toContain("date: optionalDate(formData.date)");
    expect(page).toContain("adminDisciplineIncidentTypes");
    expect(page).toContain("adminDisciplineCategories");
    expect(page).toContain("adminDisciplineStatuses");
    expect(page).toContain("setFilterCategory");
    expect(page).toContain("filterIncidentType");
    expect(page).toContain("setFilterIncidentType");
    expect(page).toContain("filterStatus");
    expect(page).toContain("setFilterStatus");
    expect(page).toContain("isDisciplineIncidentType");
    expect(page).toContain("isDisciplineStatus");
    expect(page).toContain("incident_type:");
    expect(page).toContain("status:");
    expect(page).toContain("student_name");
    expect(page).toContain("disabled={saving}");
    expect(page).not.toContain("err instanceof Error");
    expect(page).not.toContain("Student ID is required");
    expect(page).not.toContain('incident_type: z.string().default("behavioral")');
    expect(page).not.toContain('category: z.string().default("minor")');
    expect(page).not.toContain("description: formData.description || undefined");
    expect(page).not.toContain("action_taken: formData.action_taken || undefined");
    expect(page).not.toContain("date: formData.date || undefined");
    expect(page).not.toContain('title="View details"');
    expect(page).not.toContain("slice(0, 8)");
  });

  it("hardens discipline routes and validation for admin school scope", () => {
    const route = read("backend/routes/discipline.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(adminDisciplineListSchema)");
    expect(route).toContain("validate(adminDisciplineStatsSchema)");
    expect(route).toContain("validate(adminDisciplineIdSchema)");
    expect(route).toContain("validate(adminDisciplineCreateSchema)");
    expect(route).toContain("validate(adminDisciplineUpdateSchema)");
    expect(route).toContain("assertStudentBelongsToSchool");
    expect(route).toContain("assertStudentBelongsToSchool(studentId, schoolId)");
    expect(route).toContain("assertReporterBelongsToSchool");
    expect(route).toContain("INNER JOIN students");
    expect(route).toContain("WHERE dr.id = ? AND dr.school_id = ?");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("data: { id: req.params.id, student_id: existing.student_id }");
    expect(route).not.toContain("incident_type || 'behavioral'");
    expect(route).not.toContain("category || 'minor'");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("results:");

    expect(validations).toContain("export const adminDisciplineListSchema");
    expect(validations).toContain("export const adminDisciplineStatsSchema");
    expect(validations).toContain("export const adminDisciplineIdSchema");
    expect(validations).toContain("export const adminDisciplineCreateSchema");
    expect(validations).toContain("export const adminDisciplineUpdateSchema");
    expect(validations).toContain("adminDisciplineIncidentTypes");
    expect(validations).toContain("adminDisciplineCategories");
    expect(validations).toContain("At least one discipline field is required");
  });
});
