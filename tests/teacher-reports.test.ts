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

type TestUser = ReturnType<typeof createTestUser>;

interface CourseSeed {
  description: string;
  id: string;
  name: string;
  ownerTeacherId: string;
  prefix: string;
}

interface GradeSeed {
  createdAt: string;
  grade: string;
  score: number;
  studentId: string;
  targetCourseId: string;
}

function cleanTeacherReportTables() {
  cleanTable("attendance", SCHOOL);
  cleanTable("grades", SCHOOL);
  cleanTable("classes", SCHOOL);
  cleanTable("enrollments", SCHOOL);
  cleanTable("courses", SCHOOL);
  cleanTable("students", SCHOOL);
  cleanTable("users", SCHOOL);
}

function authorizationHeader(token: string) {
  return `Bearer ${token}`;
}

function insertStudent(id: string, name: string, email: string) {
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, parent_name, parent_email, school_id
     ) VALUES (?, ?, ?, 'Grade 8', 'active', 'Report Parent', ?, ?)`,
  ).run(id, name, email, `parent-${email}`, SCHOOL);
}

function insertCourse(seed: CourseSeed) {
  db.prepare(
    `INSERT INTO courses (
       id, name, code, teacher_id, description, credits, status, school_id
     ) VALUES (?, ?, ?, ?, ?, 3, 'active', ?)`,
  ).run(
    seed.id,
    seed.name,
    `${seed.prefix}-${seed.id.slice(0, 8)}`,
    seed.ownerTeacherId,
    seed.description,
    SCHOOL,
  );
}

function insertClass(targetCourseId: string, room: string, schedule: string) {
  db.prepare(
    `INSERT INTO classes (id, course_id, room, schedule, capacity, school_id)
     VALUES (?, ?, ?, ?, 30, ?)`,
  ).run(uuidv4(), targetCourseId, room, schedule, SCHOOL);
}

function insertEnrollment(studentId: string, targetCourseId: string) {
  db.prepare(
    `INSERT INTO enrollments (
       id, student_id, course_id, enrollment_date, status, school_id
     ) VALUES (?, ?, ?, '2026-01-01', 'active', ?)`,
  ).run(uuidv4(), studentId, targetCourseId, SCHOOL);
}

function insertGrade(seed: GradeSeed) {
  db.prepare(
    `INSERT INTO grades (
       id, student_id, course_id, grade, score, semester, publish_status,
       school_id, created_at
     ) VALUES (?, ?, ?, ?, ?, 'Term 1', 'draft', ?, ?)`,
  ).run(
    uuidv4(),
    seed.studentId,
    seed.targetCourseId,
    seed.grade,
    seed.score,
    SCHOOL,
    seed.createdAt,
  );
}

function insertAttendance(studentId: string, status: string, date: string) {
  db.prepare(
    `INSERT INTO attendance (id, student_id, date, status, notes, school_id)
     VALUES (?, ?, ?, ?, NULL, ?)`,
  ).run(uuidv4(), studentId, date, status, SCHOOL);
}

function createTeacherReportUsers() {
  const teacher = createTestUser({
    role: "teacher",
    school_id: SCHOOL,
    email: "reports-teacher@test.edu",
    name: "Reports Teacher",
  });
  const otherTeacher = createTestUser({
    role: "teacher",
    school_id: SCHOOL,
    email: "reports-other-teacher@test.edu",
    name: "Other Reports Teacher",
  });
  teacherId = teacher.id;
  teacherToken = teacher.token;
  return { otherTeacher, teacher };
}

function seedTeacherReportStudents() {
  firstStudentId = uuidv4();
  secondStudentId = uuidv4();
  const otherStudentId = uuidv4();

  insertStudent(firstStudentId, "Low Score Student", "low-score@test.edu");
  insertStudent(secondStudentId, "Strong Score Student", "strong-score@test.edu");
  insertStudent(otherStudentId, "Other Teacher Student", "other-score@test.edu");
  return otherStudentId;
}

function seedTeacherReportCourses(otherTeacher: TestUser) {
  courseId = uuidv4();
  const otherCourseId = uuidv4();
  insertCourse({
    id: courseId,
    name: "Reports Algebra",
    prefix: "RPT",
    ownerTeacherId: teacherId,
    description: "Reports course",
  });
  insertCourse({
    id: otherCourseId,
    name: "Other Reports Algebra",
    prefix: "ORPT",
    ownerTeacherId: otherTeacher.id,
    description: "Other course",
  });
  insertClass(courseId, "201", "MWF 09:00");
  insertClass(otherCourseId, "202", "TTH 10:00");
  return otherCourseId;
}

function seedTeacherReportEnrollments(otherStudentId: string, otherCourseId: string) {
  for (const studentId of [firstStudentId, secondStudentId]) {
    insertEnrollment(studentId, courseId);
  }
  insertEnrollment(otherStudentId, otherCourseId);
}

function seedTeacherReportGrades(otherStudentId: string, otherCourseId: string) {
  insertGrade({
    studentId: firstStudentId,
    targetCourseId: courseId,
    grade: "F",
    score: 55,
    createdAt: "2026-05-01T08:00:00.000Z",
  });
  insertGrade({
    studentId: firstStudentId,
    targetCourseId: courseId,
    grade: "F",
    score: 50,
    createdAt: "2026-05-08T08:00:00.000Z",
  });
  insertGrade({
    studentId: secondStudentId,
    targetCourseId: courseId,
    grade: "A",
    score: 92,
    createdAt: "2026-05-08T08:00:00.000Z",
  });
  insertGrade({
    studentId: otherStudentId,
    targetCourseId: otherCourseId,
    grade: "A",
    score: 98,
    createdAt: "2026-05-08T08:00:00.000Z",
  });
}

function seedTeacherReportAttendance(otherStudentId: string) {
  const today = new Date().toISOString().slice(0, 10);
  insertAttendance(firstStudentId, "absent", today);
  insertAttendance(firstStudentId, "absent", today);
  insertAttendance(firstStudentId, "absent", today);
  insertAttendance(firstStudentId, "present", today);
  insertAttendance(secondStudentId, "present", today);
  insertAttendance(otherStudentId, "present", today);
}

function seedTeacherReportFixture() {
  cleanTeacherReportTables();
  const { otherTeacher } = createTeacherReportUsers();
  const otherStudentId = seedTeacherReportStudents();
  const otherCourseId = seedTeacherReportCourses(otherTeacher);

  seedTeacherReportEnrollments(otherStudentId, otherCourseId);
  seedTeacherReportGrades(otherStudentId, otherCourseId);
  seedTeacherReportAttendance(otherStudentId);
  app = buildApp({ path: "/api/teacher/reports", router: teacherReportsRouter });
}

async function fetchTeacherReport(route: string) {
  return request(app).get(route).set("Authorization", authorizationHeader(teacherToken));
}

function expectClassAnalyticsSummary(report: TeacherClassAnalyticsReport) {
  expect(report.summary.student_count).toBe(2);
  expect(report.summary.class_count).toBe(1);
  expect(report.summary.course_count).toBe(1);
  expect(report.summary.grade_record_count).toBe(3);
  expect(report.summary.pass_rate).toBe(33);
  expect(report.summary.at_risk_count).toBe(1);
}

function expectClassAnalyticsBreakdowns(report: TeacherClassAnalyticsReport) {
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
}

async function returnClassAnalyticsForAuthenticatedTeacher() {
  const res = await fetchTeacherReport("/api/teacher/reports/class-analytics");
  expect(res.status).toBe(200);

  const report = res.body.data as TeacherClassAnalyticsReport;
  expectClassAnalyticsSummary(report);
  expectClassAnalyticsBreakdowns(report);
}

function expectLowScoreStudentProgress(students: TeacherStudentProgressReport[]) {
  const lowScoreStudent = students.find((student) => student.student_id === firstStudentId);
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
    expect.arrayContaining(["low_average_score", "high_absences", "low_attendance_rate"]),
  );
}

function expectStrongStudentProgress(students: TeacherStudentProgressReport[]) {
  const strongStudent = students.find((student) => student.student_id === secondStudentId);
  expect(strongStudent).toMatchObject({
    student_name: "Strong Score Student",
    average_score: 92,
    attendance_rate: 100,
    risk_level: "on_track",
  });
}

async function returnEvidenceBasedStudentProgress() {
  const res = await fetchTeacherReport("/api/teacher/reports/student-progress");
  expect(res.status).toBe(200);

  const students = res.body.data as TeacherStudentProgressReport[];
  expect(students).toHaveLength(2);
  expectLowScoreStudentProgress(students);
  expectStrongStudentProgress(students);
}

beforeEach(seedTeacherReportFixture);
afterEach(cleanTeacherReportTables);

describe("Teacher reports", () => {
  it(
    "returns API-backed class analytics scoped to the authenticated teacher",
    returnClassAnalyticsForAuthenticatedTeacher,
  );
  it(
    "returns student progress with evidence-based risk levels",
    returnEvidenceBasedStudentProgress,
  );
});
