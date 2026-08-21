import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function read(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("exam access query-layer wiring", () => {
  it("keeps shared exam authorization and attendee seeding on async query helpers", () => {
    const service = read("backend/services/exam-access.ts");

    expect(service).toContain('import { knex, qAll, qGet } from "../db-query"');
    expect(service).toContain("export async function getManageableExam");
    expect(service).toContain("export async function assertManageableExam");
    expect(service).toContain("export async function assertCanManageExamCourse");
    expect(service).toContain("export async function assertExamStudentEligible");
    expect(service).toContain("export async function upsertExamAttendees");
    expect(service).toContain("export async function seedExamAttendeesFromEnrollments");
    expect(service).toContain("export async function getManageableExamResult");
    expect(service).toContain("qGet<ExamAccessRow>");
    expect(service).toContain("qGet<ExamResultAccessRow>");
    expect(service).toContain("qAll<EnrollmentStudentRow>");
    expect(service).toContain("await knex.transaction");

    expect(service).not.toContain('from "../db"');
    expect(service).not.toContain("db.prepare");
    expect(service).not.toContain("db.transaction");
    expect(service).not.toContain("SELECT *");
  });
});

describe("admin and teacher exam route query-layer wiring", () => {
  it("keeps exam routes on typed query helpers and async authorization checks", () => {
    const adminRoute = read("backend/routes/exams.ts");
    const teacherRoute = read("backend/routes/teacher/exams.ts");

    expect(adminRoute).toContain('import { qAll, qGet, qRun } from "../db-query"');
    expect(adminRoute).toContain("await assertCanManageExamCourse");
    expect(adminRoute).toContain("await assertManageableExam");
    expect(adminRoute).toContain("await assertExamStudentEligible");
    expect(adminRoute).toContain("await getManageableExamResult");
    expect(adminRoute).toContain("await upsertExamAttendees");
    expect(adminRoute).toContain("qAll<AdminExam>");
    expect(adminRoute).toContain("qAll<AdminExamAttendee>");
    expect(adminRoute).toContain("qAll<AdminExamResult>");
    expect(adminRoute).toContain("qGet<AdminExam>");
    expect(adminRoute).toContain("qGet<AdminExamResult>");
    expect(adminRoute).toContain("await qRun(");

    expect(teacherRoute).toContain('import { knex, qAll, qGet, qRun } from "../../db-query"');
    expect(teacherRoute).toContain("await assertCanManageExamCourse");
    expect(teacherRoute).toContain("await assertManageableExam");
    expect(teacherRoute).toContain("await assertExamStudentEligible");
    expect(teacherRoute).toContain("await getManageableExamResult");
    expect(teacherRoute).toContain("await upsertExamAttendees");
    expect(teacherRoute).toContain("await knex.transaction");
    expect(teacherRoute).toContain("qAll<ExamRow>");
    expect(teacherRoute).toContain("qAll<ExamAttendeeRow>");
    expect(teacherRoute).toContain("qAll<ExamResultRow>");
    expect(teacherRoute).toContain("qGet<ExamRow>");
    expect(teacherRoute).toContain("qGet<ExamResultRow>");
    expect(teacherRoute).toContain("await qRun(");

    for (const route of [adminRoute, teacherRoute]) {
      expect(route).not.toContain("db.prepare");
      expect(route).not.toContain("db.transaction");
      expect(route).not.toContain("SELECT *");
    }

    expect(adminRoute).not.toContain('from "../db"');
    expect(teacherRoute).not.toContain('from "../../db"');
  });
});
