import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import teacherReportsRouter from "../backend/routes/teacher/reports";
import type {
  TeacherClassAnalyticsReport,
  TeacherStudentProgressReport,
} from "../shared/teacher-reports";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-teacher-reports-school";

let app: ReturnType<typeof buildApp>;
let teacherToken: string;
let teacherId: string;
let courseId: string;
let firstStudentId: string;
let secondStudentId: string;

function cleanTeacherReportTables() {
  cleanTable("attendance", SCHOOL);
  cleanTable("grades", SCHOOL);
  cleanTable("classes", SCHOOL);
  cleanTable("enrollments", SCHOOL);
  cleanTable("courses", SCHOOL);
  cleanTable("students", SCHOOL);
  cleanTable("users", SCHOOL);
}

function insertStudent(id: string, name: string, email: string) {
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, parent_name, parent_email, school_id
     ) VALUES (?, ?, ?, 'Grade 8', 'active', 'Report Parent', ?, ?)`,
  ).run(id, name, email, `parent-${email}`, SCHOOL);
}

function insertGrade(
  studentId: string,
  grade: string,
  score: number,
  createdAt: string,
) {
  db.prepare(
    `INSERT INTO grades (
       id, student_id, course_id, grade, score, semester, publish_status,
       school_id, created_at
     ) VALUES (?, ?, ?, ?, ?, 'Term 1', 'draft', ?, ?)`,
  ).run(uuidv4(), studentId, courseId, grade, score, SCHOOL, createdAt);
}

function insertAttendance(studentId: string, status: string, date: string) {
  db.prepare(
    `INSERT INTO attendance (id, student_id, date, status, notes, school_id)
     VALUES (?, ?, ?, ?, NULL, ?)`,
  ).run(uuidv4(), studentId, date, status, SCHOOL);
}

describe("Teacher reports", () => {
  beforeEach(() => {
    cleanTeacherReportTables();

    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "reports-teacher@test.edu",
      name: "Reports Teacher",
    });
    teacherId = teacher.id;
    teacherToken = teacher.token;

    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "reports-other-teacher@test.edu",
      name: "Other Reports Teacher",
    });

    courseId = uuidv4();
    const otherCourseId = uuidv4();
    firstStudentId = uuidv4();
    secondStudentId = uuidv4();
    const otherStudentId = uuidv4();

    insertStudent(firstStudentId, "Low Score Student", "low-score@test.edu");
    insertStudent(secondStudentId, "Strong Score Student", "strong-score@test.edu");
    insertStudent(otherStudentId, "Other Teacher Student", "other-score@test.edu");

    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, 'Reports Algebra', ?, ?, 'Reports course', 3, 'active', ?)`,
    ).run(courseId, `RPT-${courseId.slice(0, 8)}`, teacherId, SCHOOL);

    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, 'Other Reports Algebra', ?, ?, 'Other course', 3, 'active', ?)`,
    ).run(
      otherCourseId,
      `ORPT-${otherCourseId.slice(0, 8)}`,
      otherTeacher.id,
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO classes (id, course_id, room, schedule, capacity, school_id)
       VALUES (?, ?, '201', 'MWF 09:00', 30, ?)`,
    ).run(uuidv4(), courseId, SCHOOL);

    db.prepare(
      `INSERT INTO classes (id, course_id, room, schedule, capacity, school_id)
       VALUES (?, ?, '202', 'TTH 10:00', 30, ?)`,
    ).run(uuidv4(), otherCourseId, SCHOOL);

    for (const studentId of [firstStudentId, secondStudentId]) {
      db.prepare(
        `INSERT INTO enrollments (
           id, student_id, course_id, enrollment_date, status, school_id
         ) VALUES (?, ?, ?, '2026-01-01', 'active', ?)`,
      ).run(uuidv4(), studentId, courseId, SCHOOL);
    }

    db.prepare(
      `INSERT INTO enrollments (
         id, student_id, course_id, enrollment_date, status, school_id
       ) VALUES (?, ?, ?, '2026-01-01', 'active', ?)`,
    ).run(uuidv4(), otherStudentId, otherCourseId, SCHOOL);

    insertGrade(firstStudentId, "F", 55, "2026-05-01T08:00:00.000Z");
    insertGrade(firstStudentId, "F", 50, "2026-05-08T08:00:00.000Z");
    insertGrade(secondStudentId, "A", 92, "2026-05-08T08:00:00.000Z");

    db.prepare(
      `INSERT INTO grades (
         id, student_id, course_id, grade, score, semester, publish_status,
         school_id, created_at
       ) VALUES (?, ?, ?, 'A', 98, 'Term 1', 'draft', ?, ?)`,
    ).run(
      uuidv4(),
      otherStudentId,
      otherCourseId,
      SCHOOL,
      "2026-05-08T08:00:00.000Z",
    );

    const today = new Date().toISOString().slice(0, 10);
    insertAttendance(firstStudentId, "absent", today);
    insertAttendance(firstStudentId, "absent", today);
    insertAttendance(firstStudentId, "absent", today);
    insertAttendance(firstStudentId, "present", today);
    insertAttendance(secondStudentId, "present", today);
    insertAttendance(otherStudentId, "present", today);

    app = buildApp({ path: "/api/teacher/reports", router: teacherReportsRouter });
  });

  afterEach(() => {
    cleanTeacherReportTables();
  });

  it("returns API-backed class analytics scoped to the authenticated teacher", async () => {
    const res = await request(app)
      .get("/api/teacher/reports/class-analytics")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(res.status).toBe(200);
    const report = res.body.data as TeacherClassAnalyticsReport;
    expect(report.summary.student_count).toBe(2);
    expect(report.summary.class_count).toBe(1);
    expect(report.summary.course_count).toBe(1);
    expect(report.summary.grade_record_count).toBe(3);
    expect(report.summary.pass_rate).toBe(33);
    expect(report.summary.at_risk_count).toBe(1);
    expect(report.grade_distribution).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ grade: "A", count: 1, average_score: 92 }),
        expect.objectContaining({ grade: "F", count: 2, average_score: 52.5 }),
      ]),
    );
    expect(report.attendance_breakdown).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ status: "present", count: 2 }),
        expect.objectContaining({ status: "absent", count: 3 }),
      ]),
    );
  });

  it("returns student progress with evidence-based risk levels", async () => {
    const res = await request(app)
      .get("/api/teacher/reports/student-progress")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(res.status).toBe(200);
    const students = res.body.data as TeacherStudentProgressReport[];
    expect(students).toHaveLength(2);

    const lowScoreStudent = students.find(
      (student) => student.student_id === firstStudentId,
    );
    const strongStudent = students.find(
      (student) => student.student_id === secondStudentId,
    );

    expect(lowScoreStudent).toMatchObject({
      student_name: "Low Score Student",
      grade_count: 2,
      average_score: 52.5,
      latest_score: 50,
      absent_count: 3,
      attendance_rate: 25,
      risk_level: "high",
    });
    expect(lowScoreStudent?.risk_reasons).toEqual(
      expect.arrayContaining([
        "low_average_score",
        "high_absences",
        "low_attendance_rate",
      ]),
    );
    expect(strongStudent).toMatchObject({
      student_name: "Strong Score Student",
      average_score: 92,
      attendance_rate: 100,
      risk_level: "on_track",
    });
  });
});
