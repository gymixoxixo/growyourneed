import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("gradebook service query-layer wiring", () => {
  it("keeps shared grade authorization on typed query helpers", () => {
    const service = read("backend/services/gradebook.ts");

    expect(service).toContain('import { qGet } from "../db-query"');
    expect(service).toContain("export async function canManageCourse");
    expect(service).toContain("export async function assertCanManageCourse");
    expect(service).toContain("export async function canGradeStudentInCourse");
    expect(service).toContain("export async function assertCanGradeStudentInCourse");
    expect(service).toContain("export async function getManageableGrade");
    expect(service).toContain("export async function assertCategoryBelongsToCourse");
    expect(service).toContain("qGet<GradeAccessRow>");
    expect(service).toContain("qGet<IdRow>");
    expect(service).not.toContain('from "../db"');
    expect(service).not.toContain("db.prepare");
    expect(service).not.toContain("db.transaction");
    expect(service).not.toContain("SELECT *");
  });
});

describe("teacher grading query-layer wiring", () => {
  it("keeps teacher and legacy grading writes on the shared query layer", () => {
    const teacherRoute = read("backend/routes/teacher/grades.ts");
    const gradingRoute = read("backend/routes/grading.ts");

    expect(teacherRoute).toContain('import { knex, qAll, qGet, qRun } from "../../db-query"');
    expect(teacherRoute).toContain("await assertCanManageCourse");
    expect(teacherRoute).toContain("await assertCanGradeStudentInCourse");
    expect(teacherRoute).toContain("await assertCategoryBelongsToCourse");
    expect(teacherRoute).toContain("await getManageableGrade");
    expect(teacherRoute).toContain("await knex.transaction");
    expect(teacherRoute).toContain("qAll<GradeRow>");
    expect(teacherRoute).toContain("qGet<GradeRow>");
    expect(teacherRoute).toContain("await qRun(");
    expect(teacherRoute).not.toContain('from "../../db"');
    expect(teacherRoute).not.toContain("db.prepare");
    expect(teacherRoute).not.toContain("db.transaction");
    expect(teacherRoute).not.toContain("SELECT *");

    expect(gradingRoute).toContain('import { knex, qAll, qGet } from "../db-query"');
    expect(gradingRoute).toContain("await assertCanManageCourse");
    expect(gradingRoute).toContain("await assertCanGradeStudentInCourse");
    expect(gradingRoute).toContain("await assertCategoryBelongsToCourse");
    expect(gradingRoute).toContain("await knex.transaction");
    expect(gradingRoute).toContain("qAll<AdminGradeRecord>");
    expect(gradingRoute).toContain("qGet<GradeStatsRow>");
    expect(gradingRoute).not.toContain('from "../db"');
    expect(gradingRoute).not.toContain("db.prepare");
    expect(gradingRoute).not.toContain("db.transaction");
    expect(gradingRoute).not.toContain("SELECT *");
  });
});

describe("admin grading async authorization wiring", () => {
  it("keeps admin grade route callers aligned to the async authorization contract", () => {
    const adminRoute = read("backend/routes/grades.ts");

    expect(adminRoute).toContain("await assertCanGradeStudentInCourse");
    expect(adminRoute).toContain("await assertCategoryBelongsToCourse");
    expect(adminRoute).toContain("await getManageableGrade");
    expect(adminRoute).toContain('import { qAll, qGet, qRun } from "../db-query"');
  });
});
