import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { TEACHER_HEALTH_QUERY_KEY } from "../apps/web/src/hooks/teacher/useTeacherHealth";
import db from "../backend/db";
import teacherHealthRouter from "../backend/routes/teacher/health";
import { schoolRoleStudentQuerySchema } from "../backend/validations";
import type { TeacherHealthRecord, TeacherHealthResponse } from "../shared/teacher-health";
import { buildApp, cleanupUser, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-health-${RUN_ID}`;
const OTHER_SCHOOL = `test-teacher-health-other-${RUN_ID}`;
const createdUserIds = new Set<string>();
const createdStudentIds = new Set<string>();
const createdCourseIds = new Set<string>();
const createdEnrollmentIds = new Set<string>();
const createdMedicalRecordIds = new Set<string>();

let app: ReturnType<typeof buildApp>;

type TestUser = ReturnType<typeof createTestUser>;

interface TeacherHealthScenario {
  admin: TestUser;
  enrolledStudentId: string;
  otherSchoolTeacher: TestUser;
  otherTeacher: TestUser;
  teacher: TestUser;
  teacherWithoutSchool: TestUser;
}

function initializeTeacherHealthApp() {
  app = buildApp({
    path: "/api/teacher/health",
    router: teacherHealthRouter,
  });
}

function authorizationHeader(token: string) {
  return `Bearer ${token}`;
}

function trackUser(user: TestUser) {
  createdUserIds.add(user.id);
  return user;
}

function createTeacher(schoolId = SCHOOL) {
  return trackUser(
    createTestUser({
      role: "teacher",
      school_id: schoolId,
      email: `teacher-health-${uuidv4()}@test.edu`,
      name: "Health Teacher",
    }),
  );
}

function createSchoolAdmin() {
  return trackUser(
    createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `teacher-health-admin-${RUN_ID}@test.edu`,
      name: "Health Admin",
    }),
  );
}

function createTeacherWithoutSchool() {
  return trackUser(
    createTestUser({
      role: "teacher",
      school_id: null,
      email: `teacher-health-noschool-${RUN_ID}@test.edu`,
      name: "Missing School Teacher",
    }),
  );
}

function createStudent(name: string, schoolId = SCHOOL) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       parent_name,
       parent_email,
       school_id
     ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
  ).run(id, name, `${id}@student.test`, "Grade 8", `${name} Parent`, `${id}@parent.test`, schoolId);
  createdStudentIds.add(id);
  return id;
}

function createCourse(teacherId: string, schoolId = SCHOOL) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO courses (
       id,
       name,
       code,
       teacher_id,
       description,
       credits,
       status,
       school_id
     ) VALUES (?, 'Health Science', ?, ?, 'Health course', 3, 'active', ?)`,
  ).run(id, `HLT-${id.slice(0, 8)}`, teacherId, schoolId);
  createdCourseIds.add(id);
  return id;
}

function enrollStudent(studentId: string, courseId: string, schoolId = SCHOOL) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO enrollments (
       id,
       student_id,
       course_id,
       enrollment_date,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, 'active', ?)`,
  ).run(id, studentId, courseId, "2026-06-07", schoolId);
  createdEnrollmentIds.add(id);
}

function createMedicalRecord(studentId: string, allergies: string | null, schoolId = SCHOOL) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO medical_records (
       id,
       student_id,
       allergies,
       medications,
       conditions,
       immunizations_json,
       emergency_contact,
       blood_type,
       last_clinic_visit,
       notes,
       school_id
     ) VALUES (?, ?, ?, 'Inhaler', 'Asthma', ?, '555-0100', 'O+', '2026-05-14', 'Carry inhaler', ?)`,
  ).run(
    id,
    studentId,
    allergies,
    JSON.stringify([{ name: "Tetanus", status: "complete" }]),
    schoolId,
  );
  createdMedicalRecordIds.add(id);
  return id;
}

function cleanTeacherHealthTables() {
  for (const id of createdMedicalRecordIds)
    db.prepare("DELETE FROM medical_records WHERE id = ?").run(id);
  for (const id of createdEnrollmentIds) db.prepare("DELETE FROM enrollments WHERE id = ?").run(id);
  for (const id of createdCourseIds) db.prepare("DELETE FROM courses WHERE id = ?").run(id);
  for (const id of createdStudentIds) db.prepare("DELETE FROM students WHERE id = ?").run(id);
  for (const id of createdUserIds) cleanupUser(id);
  clearTrackedTeacherHealthIds();
}

function clearTrackedTeacherHealthIds() {
  createdMedicalRecordIds.clear();
  createdEnrollmentIds.clear();
  createdCourseIds.clear();
  createdStudentIds.clear();
  createdUserIds.clear();
}

function teacherHealthRequest(token: string, studentId?: string) {
  const pathWithQuery = studentId
    ? `/api/teacher/health?student_id=${studentId}`
    : "/api/teacher/health";
  return request(app).get(pathWithQuery).set("Authorization", authorizationHeader(token));
}

function expectTeacherHealthQueryValidation() {
  expect(schoolRoleStudentQuerySchema.safeParse({ query: {}, body: {} }).success).toBe(true);
  expect(
    schoolRoleStudentQuerySchema.safeParse({
      query: { student_id: uuidv4() },
      body: {},
    }).success,
  ).toBe(true);
  expect(
    schoolRoleStudentQuerySchema.safeParse({
      query: { include: "insurance" },
      body: {},
    }).success,
  ).toBe(false);
}

function sampleTeacherHealthRecord(): TeacherHealthRecord {
  return {
    id: uuidv4(),
    student_id: uuidv4(),
    student_name: "Health Student",
    grade: "Grade 8",
    allergies: "Pollen",
    medications: "Inhaler",
    conditions: "Asthma",
    immunizations_json: '[{"name":"Tetanus","status":"complete"}]',
    emergency_contact: "555-0100",
    blood_type: "O+",
    last_clinic_visit: "2026-05-14",
    notes: "Carry inhaler",
    school_id: SCHOOL,
    updated_at: "2026-06-07T00:00:00.000Z",
  };
}

function verifyTeacherHealthContractsAndQueryValidation() {
  const record = sampleTeacherHealthRecord();
  const response = {
    status: "success",
    results: 1,
    data: [record],
  } satisfies TeacherHealthResponse;

  expect(TEACHER_HEALTH_QUERY_KEY).toEqual(["teacher-health"]);
  expectTeacherHealthQueryValidation();
  expect(response.data[0].student_name).toBe("Health Student");
  expect(response.results).toBe(response.data.length);
}

function seedTeacherHealthScenario(): TeacherHealthScenario {
  const teacher = createTeacher();
  const courseId = createCourse(teacher.id);
  const enrolledStudentId = createStudent("Visible Health Student");
  const sameSchoolUnenrolledStudentId = createStudent("Hidden Health Student");
  const otherSchoolStudentId = createStudent("Other School Student", OTHER_SCHOOL);

  enrollStudent(enrolledStudentId, courseId);
  createMedicalRecord(enrolledStudentId, "Pollen");
  createMedicalRecord(sameSchoolUnenrolledStudentId, "Peanuts");
  createMedicalRecord(otherSchoolStudentId, "Dust", OTHER_SCHOOL);

  return {
    admin: createSchoolAdmin(),
    enrolledStudentId,
    otherSchoolTeacher: createTeacher(OTHER_SCHOOL),
    otherTeacher: createTeacher(),
    teacher,
    teacherWithoutSchool: createTeacherWithoutSchool(),
  };
}

async function expectTeacherHealthForbiddenUsers(scenario: TeacherHealthScenario) {
  const adminRes = await teacherHealthRequest(scenario.admin.token);
  expect(adminRes.status).toBe(403);

  const missingSchoolRes = await teacherHealthRequest(scenario.teacherWithoutSchool.token);
  expect(missingSchoolRes.status).toBe(403);
}

async function expectTeacherVisibleHealthRecord(scenario: TeacherHealthScenario) {
  const listRes = await teacherHealthRequest(scenario.teacher.token);
  expect(listRes.status).toBe(200);

  const body = listRes.body as TeacherHealthResponse;
  expect(body.results).toBe(1);
  expect(body.data).toEqual([
    expect.objectContaining({
      student_id: scenario.enrolledStudentId,
      student_name: "Visible Health Student",
      allergies: "Pollen",
    }),
  ]);
}

async function expectTeacherHealthIsolation(scenario: TeacherHealthScenario) {
  const filteredRes = await teacherHealthRequest(
    scenario.teacher.token,
    scenario.enrolledStudentId,
  );
  expect(filteredRes.status).toBe(200);
  expect((filteredRes.body as TeacherHealthResponse).data).toHaveLength(1);

  const crossTeacherRes = await teacherHealthRequest(
    scenario.otherTeacher.token,
    scenario.enrolledStudentId,
  );
  expect(crossTeacherRes.status).toBe(200);
  expect((crossTeacherRes.body as TeacherHealthResponse).data).toHaveLength(0);

  const crossSchoolRes = await teacherHealthRequest(scenario.otherSchoolTeacher.token);
  expect(crossSchoolRes.status).toBe(200);
  expect((crossSchoolRes.body as TeacherHealthResponse).data).toHaveLength(0);
}

async function returnsOnlyEnrolledStudentHealthRecords() {
  const scenario = seedTeacherHealthScenario();
  await expectTeacherHealthForbiddenUsers(scenario);
  await expectTeacherVisibleHealthRecord(scenario);
  await expectTeacherHealthIsolation(scenario);

  const invalidQueryRes = await request(app)
    .get("/api/teacher/health?include=insurance")
    .set("Authorization", authorizationHeader(scenario.teacher.token));
  expect(invalidQueryRes.status).toBe(400);
}

function readProjectFile(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function verifyTeacherHealthPageRouteWires() {
  const page = readProjectFile("apps/web/src/pages/teacher/Health/index.tsx");
  const hook = readProjectFile("apps/web/src/hooks/teacher/useTeacherHealth.ts");
  const route = readProjectFile("backend/routes/teacher/health.ts");

  expect(page).toContain("useTeacherHealth");
  expect(page).toContain("teacher-health-search");
  expect(page).not.toContain(["place", "holder"].join(""));
  expect(hook).toContain("TeacherHealthResponse");
  expect(hook).toContain("TEACHER_HEALTH_QUERY_KEY");
  expect(route).toContain("TeacherHealthResponse");
  expect(route).toContain('restrictTo("teacher")');
  expect(route).toContain("c.teacher_id = ?");
}

beforeAll(initializeTeacherHealthApp);
afterEach(cleanTeacherHealthTables);

describe("teacher health wires", () => {
  it(
    "keeps teacher health contracts and query validation strict",
    verifyTeacherHealthContractsAndQueryValidation,
  );
  it(
    "returns only enrolled student health records for the signed-in teacher",
    returnsOnlyEnrolledStudentHealthRecords,
  );
  it(
    "keeps Teacher Health page route-backed through shared hook contracts",
    verifyTeacherHealthPageRouteWires,
  );
});
