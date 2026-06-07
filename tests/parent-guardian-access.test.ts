import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import parentAbsencesRouter from "../backend/routes/parent/absences";
import parentAttendanceRouter from "../backend/routes/parent/attendance";
import parentChildrenRouter from "../backend/routes/parent/children";
import parentFormsRouter from "../backend/routes/parent/forms";
import parentGradesRouter from "../backend/routes/parent/grades";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-parent-guardian-school";

let app: ReturnType<typeof buildApp>;
let parentToken: string;
let parentId: string;
let parentEmail: string;
let teacherToken: string;
let schoollessParentToken: string;
let linkedStudentId: string;
let revokedLegacyStudentId: string;
let unrelatedStudentId: string;
let courseId: string;
let formId: string;

function cleanGuardianAccessTables() {
  cleanTable("permission_form_responses", SCHOOL);
  cleanTable("permission_forms", SCHOOL);
  cleanTable("parent_absence_reports", SCHOOL);
  cleanTable("guardian_student_relationships", SCHOOL);
  cleanTable("attendance", SCHOOL);
  cleanTable("grades", SCHOOL);
  cleanTable("courses", SCHOOL);
  cleanTable("students", SCHOOL);
  cleanTable("users", SCHOOL);
  db.prepare("DELETE FROM users WHERE email LIKE ?").run(
    "guardian-access-%@test.edu",
  );
}

describe("Parent guardian authorization", () => {
  beforeAll(() => {
    cleanGuardianAccessTables();

    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: "guardian-access-parent@test.edu",
      name: "Guardian Access Parent",
    });
    parentId = parent.id;
    parentToken = parent.token;
    parentEmail = parent.email;
    teacherToken = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "guardian-access-teacher@test.edu",
      name: "Guardian Access Teacher",
    }).token;
    schoollessParentToken = createTestUser({
      role: "parent",
      school_id: null,
      email: "guardian-access-schoolless-parent@test.edu",
      name: "Guardian Access Schoolless Parent",
    }).token;

    linkedStudentId = uuidv4();
    revokedLegacyStudentId = uuidv4();
    unrelatedStudentId = uuidv4();
    courseId = uuidv4();
    formId = uuidv4();

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
    ).run(
      linkedStudentId,
      "Explicit Guardian Child",
      "explicit-guardian-child@test.edu",
      "Grade 5",
      "Different Adult",
      "different-adult@test.edu",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
    ).run(
      revokedLegacyStudentId,
      "Revoked Legacy Child",
      "revoked-legacy-child@test.edu",
      "Grade 6",
      "Guardian Access Parent",
      parentEmail,
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
    ).run(
      unrelatedStudentId,
      "Unrelated Child",
      "unrelated-guardian-child@test.edu",
      "Grade 7",
      "Other Parent",
      "other-parent@test.edu",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO guardian_student_relationships (
         id, school_id, student_id, guardian_user_id, guardian_email,
         guardian_name, relationship, can_view_grades, status
       ) VALUES (?, ?, ?, ?, ?, ?, 'guardian', 0, 'active')`,
    ).run(
      uuidv4(),
      SCHOOL,
      linkedStudentId,
      parentId,
      parentEmail,
      "Guardian Access Parent",
    );

    db.prepare(
      `INSERT INTO guardian_student_relationships (
         id, school_id, student_id, guardian_user_id, guardian_email,
         guardian_name, relationship, status
       ) VALUES (?, ?, ?, ?, ?, ?, 'parent', 'revoked')`,
    ).run(
      uuidv4(),
      SCHOOL,
      revokedLegacyStudentId,
      parentId,
      parentEmail,
      "Guardian Access Parent",
    );

    db.prepare(
      `INSERT INTO attendance (id, student_id, date, status, notes, school_id)
       VALUES (?, ?, ?, 'present', ?, ?), (?, ?, ?, 'absent', ?, ?)`,
    ).run(
      uuidv4(),
      linkedStudentId,
      "2026-05-01",
      "Explicit guardian attendance",
      SCHOOL,
      uuidv4(),
      revokedLegacyStudentId,
      "2026-05-02",
      "Revoked relationship attendance",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, 'Guardian Algebra', ?, NULL, 'Guardian access course', 3, 'active', ?)`,
    ).run(courseId, `GUA-${courseId.slice(0, 8)}`, SCHOOL);

    db.prepare(
      `INSERT INTO grades (
         id, student_id, course_id, grade, score, semester, comments, school_id
       ) VALUES (?, ?, ?, 'A', 95, 'Spring', 'Should be hidden by permission', ?)`,
    ).run(uuidv4(), linkedStudentId, courseId, SCHOOL);

    db.prepare(
      `INSERT INTO permission_forms (
         id, title, description, due_date, target_grade, status, school_id
       ) VALUES (?, 'Field Trip Consent', 'Trip consent', '2026-06-15', NULL, 'active', ?)`,
    ).run(formId, SCHOOL);

    app = buildApp(
      { path: "/api/parent/children", router: parentChildrenRouter },
      { path: "/api/parent/attendance", router: parentAttendanceRouter },
      { path: "/api/parent/grades", router: parentGradesRouter },
      { path: "/api/parent/forms", router: parentFormsRouter },
      { path: "/api/parent/absences", router: parentAbsencesRouter },
    );
  });

  afterAll(() => {
    cleanGuardianAccessTables();
  });

  it("uses explicit guardian relationships instead of only parent_email", async () => {
    const childrenRes = await request(app)
      .get("/api/parent/children")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(childrenRes.status).toBe(200);
    expect(childrenRes.body.data).toHaveLength(1);
    expect(childrenRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: linkedStudentId,
        name: "Explicit Guardian Child",
      }),
    );

    const attendanceRes = await request(app)
      .get("/api/parent/attendance")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(attendanceRes.status).toBe(200);
    expect(attendanceRes.body.data).toHaveLength(1);
    expect(attendanceRes.body.data[0]).toEqual(
      expect.objectContaining({
        student_id: linkedStudentId,
        notes: "Explicit guardian attendance",
      }),
    );
  });

  it("keeps parent children list parent-only and strictly validates requests", async () => {
    const [teacherRes, schoollessParentRes, invalidQueryRes] =
      await Promise.all([
        request(app)
          .get("/api/parent/children")
          .set("Authorization", `Bearer ${teacherToken}`),
        request(app)
          .get("/api/parent/children")
          .set("Authorization", `Bearer ${schoollessParentToken}`),
        request(app)
          .get("/api/parent/children?student_id=not-allowed")
          .set("Authorization", `Bearer ${parentToken}`),
      ]);

    expect(teacherRes.status).toBe(403);
    expect(schoollessParentRes.status).toBe(403);
    expect(invalidQueryRes.status).toBe(400);
  });

  it("honors per-scope permissions and suppresses revoked legacy fallback", async () => {
    const gradesRes = await request(app)
      .get("/api/parent/grades")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(gradesRes.status).toBe(200);
    expect(gradesRes.body.data).toEqual([]);

    const attendanceRes = await request(app)
      .get("/api/parent/attendance")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(
      attendanceRes.body.data.some(
        (row: { student_id: string }) => row.student_id === revokedLegacyStudentId,
      ),
    ).toBe(false);
  });

  it("allows signed forms and absence reports only for authorized children", async () => {
    const formRes = await request(app)
      .post("/api/parent/forms/respond")
      .set("Authorization", `Bearer ${parentToken}`)
      .send({
        form_id: formId,
        student_id: linkedStudentId,
        response: "approved",
        signature_name: "Guardian Access Parent",
      });

    expect(formRes.status).toBe(201);
    expect(formRes.body.data.id).toBeTruthy();

    const unauthorizedFormRes = await request(app)
      .post("/api/parent/forms/respond")
      .set("Authorization", `Bearer ${parentToken}`)
      .send({
        form_id: formId,
        student_id: unrelatedStudentId,
        response: "approved",
        signature_name: "Guardian Access Parent",
      });

    expect(unauthorizedFormRes.status).toBe(403);

    const absenceRes = await request(app)
      .post("/api/parent/absences")
      .set("Authorization", `Bearer ${parentToken}`)
      .send({
        student_id: linkedStudentId,
        absence_date: "2026-05-10",
        reason: "sick",
        notes: "Doctor visit",
      });

    expect(absenceRes.status).toBe(201);
    expect(absenceRes.body.data.id).toBeTruthy();

    const unauthorizedAbsenceRes = await request(app)
      .post("/api/parent/absences")
      .set("Authorization", `Bearer ${parentToken}`)
      .send({
        student_id: unrelatedStudentId,
        absence_date: "2026-05-11",
        reason: "other",
      });

    expect(unauthorizedAbsenceRes.status).toBe(403);
  });
});
