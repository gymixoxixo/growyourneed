import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import attendanceRouter from "../backend/routes/attendance";
import parentAttendanceRouter from "../backend/routes/parent/attendance";
import studentAttendanceRouter from "../backend/routes/student/attendance";
import teacherAttendanceRouter from "../backend/routes/teacher/attendance";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-attendance-auth-report-school";

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let teacherId: string;
let otherTeacherId: string;
let assignedStudentId: string;
let unassignedStudentId: string;
let assignedAttendanceId: string;
let unassignedAttendanceId: string;
let assignedCourseId: string;
let unassignedCourseId: string;

function cleanAttendanceAuthorizationTables() {
  cleanTable("attendance", SCHOOL);
  cleanTable("guardian_student_relationships", SCHOOL);
  cleanTable("enrollments", SCHOOL);
  cleanTable("courses", SCHOOL);
  cleanTable("students", SCHOOL);
  cleanTable("users", SCHOOL);
}

describe("Attendance authorization and reporting", () => {
  beforeAll(() => {
    cleanAttendanceAuthorizationTables();

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "attendance-auth-admin@test.edu",
      name: "Attendance Admin",
    }).token;

    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "attendance-auth-teacher@test.edu",
      name: "Attendance Teacher",
    });
    teacherId = teacher.id;
    teacherToken = teacher.token;

    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "attendance-auth-other-teacher@test.edu",
      name: "Other Attendance Teacher",
    });
    otherTeacherId = otherTeacher.id;

    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: "attendance-auth-parent@test.edu",
      name: "Attendance Parent",
    });
    parentToken = parent.token;

    assignedStudentId = uuidv4();
    unassignedStudentId = uuidv4();
    assignedCourseId = uuidv4();
    unassignedCourseId = uuidv4();
    assignedAttendanceId = uuidv4();
    unassignedAttendanceId = uuidv4();

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, 'Grade 5', 'active', ?, ?, ?)`,
    ).run(
      assignedStudentId,
      "Assigned Attendance Student",
      "assigned-attendance-student@test.edu",
      "Attendance Parent",
      parent.email,
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, 'Grade 6', 'active', ?, ?, ?)`,
    ).run(
      unassignedStudentId,
      "Unassigned Attendance Student",
      "unassigned-attendance-student@test.edu",
      "Other Parent",
      "other-attendance-parent@test.edu",
      SCHOOL,
    );

    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: "assigned-attendance-student@test.edu",
      name: "Assigned Attendance Student",
    }).token;

    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, 'Assigned Attendance Course', ?, ?, 'Attendance course', 3, 'active', ?)`,
    ).run(assignedCourseId, `AAC-${assignedCourseId.slice(0, 8)}`, teacherId, SCHOOL);

    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, 'Unassigned Attendance Course', ?, ?, 'Other course', 3, 'active', ?)`,
    ).run(
      unassignedCourseId,
      `UAC-${unassignedCourseId.slice(0, 8)}`,
      otherTeacherId,
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO enrollments (
         id, student_id, course_id, enrollment_date, status, school_id
       ) VALUES (?, ?, ?, '2026-01-01', 'active', ?), (?, ?, ?, '2026-01-01', 'active', ?)`,
    ).run(
      uuidv4(),
      assignedStudentId,
      assignedCourseId,
      SCHOOL,
      uuidv4(),
      unassignedStudentId,
      unassignedCourseId,
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO attendance (id, student_id, date, status, notes, school_id)
       VALUES (?, ?, '2026-05-01', 'present', 'Assigned present', ?),
              (?, ?, '2026-05-01', 'late', 'Unassigned late', ?),
              (?, ?, '2026-05-03', 'absent', 'Assigned absent', ?)`,
    ).run(
      assignedAttendanceId,
      assignedStudentId,
      SCHOOL,
      unassignedAttendanceId,
      unassignedStudentId,
      SCHOOL,
      uuidv4(),
      assignedStudentId,
      SCHOOL,
    );

    app = buildApp(
      { path: "/api/attendance", router: attendanceRouter },
      { path: "/api/teacher/attendance", router: teacherAttendanceRouter },
      { path: "/api/student/attendance", router: studentAttendanceRouter },
      { path: "/api/parent/attendance", router: parentAttendanceRouter },
    );
  });

  afterAll(() => {
    cleanAttendanceAuthorizationTables();
  });

  it("keeps school admins school-wide and reports date-range attendance", async () => {
    const listRes = await request(app)
      .get("/api/attendance?date_from=2026-05-01&date_to=2026-05-02")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(2);
    expect(
      listRes.body.data.map((row: { student_id: string }) => row.student_id),
    ).toEqual(expect.arrayContaining([assignedStudentId, unassignedStudentId]));

    const reportRes = await request(app)
      .get("/api/attendance/report?date_from=2026-05-01&date_to=2026-05-02")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.summary).toEqual(
      expect.objectContaining({
        total: 2,
        present: 1,
        late: 1,
        rate: 50,
      }),
    );
    expect(reportRes.body.data.by_student).toHaveLength(2);
  });

  it("limits teacher reads and writes to actively enrolled students", async () => {
    const listRes = await request(app)
      .get("/api/teacher/attendance")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(listRes.status).toBe(200);
    expect(
      listRes.body.data.every(
        (row: { student_id: string }) => row.student_id === assignedStudentId,
      ),
    ).toBe(true);

    const reportRes = await request(app)
      .get("/api/teacher/attendance/report?date_from=2026-05-01&date_to=2026-05-02")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.summary.total).toBe(1);
    expect(reportRes.body.data.by_student).toHaveLength(1);

    const assignedCreateRes = await request(app)
      .post("/api/teacher/attendance")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        student_id: assignedStudentId,
        date: "2026-05-04",
        status: "present",
        notes: "Teacher owns this student",
      });

    expect(assignedCreateRes.status).toBe(201);
    expect(assignedCreateRes.body.data.student_id).toBe(assignedStudentId);

    const unassignedCreateRes = await request(app)
      .post("/api/teacher/attendance")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        student_id: unassignedStudentId,
        date: "2026-05-04",
        status: "present",
      });

    expect(unassignedCreateRes.status).toBe(403);

    const unassignedGetRes = await request(app)
      .get(`/api/teacher/attendance/${unassignedAttendanceId}`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(unassignedGetRes.status).toBe(404);
  });

  it("limits student attendance to the authenticated student's own records", async () => {
    const res = await request(app)
      .get("/api/student/attendance?date=2026-05-01")
      .set("Authorization", `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toEqual(
      expect.objectContaining({
        student_id: assignedStudentId,
        status: "present",
      }),
    );
    expect(res.body.summary).toEqual({
      total: 1,
      present: 1,
      absent: 0,
      late: 0,
      excused: 0,
      rate: 100,
    });

    const teacherAsStudentRouteRes = await request(app)
      .get("/api/student/attendance")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherAsStudentRouteRes.status).toBe(403);
  });

  it("keeps parent attendance limited to authorized children with date filters", async () => {
    const res = await request(app)
      .get("/api/parent/attendance?date_from=2026-05-01&date_to=2026-05-02")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toEqual(
      expect.objectContaining({
        student_id: assignedStudentId,
        student_name: "Assigned Attendance Student",
      }),
    );
    expect(res.body.summary).toEqual({
      total: 1,
      present: 1,
      absent: 0,
      late: 0,
      rate: 100,
    });

    const teacherAsParentRouteRes = await request(app)
      .get("/api/parent/attendance")
      .set("Authorization", `Bearer ${teacherToken}`);
    const invalidParentFilterRes = await request(app)
      .get("/api/parent/attendance?student_id=not-allowed")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(teacherAsParentRouteRes.status).toBe(403);
    expect(invalidParentFilterRes.status).toBe(400);
  });
});
