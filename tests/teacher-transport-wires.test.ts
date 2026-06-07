import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import teacherTransportRouter from "../backend/routes/teacher/transport";
import { schoolRoleStudentQuerySchema } from "../backend/validations";
import type {
  TeacherTransportAssignment,
  TeacherTransportResponse,
} from "../shared/teacher-transport";
import { TEACHER_TRANSPORT_QUERY_KEY } from "../src/hooks/teacher/useTeacherTransport";
import { buildApp, cleanupUser, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-transport-${RUN_ID}`;
const OTHER_SCHOOL = `test-teacher-transport-other-${RUN_ID}`;
const createdUserIds = new Set<string>();
const createdStudentIds = new Set<string>();
const createdCourseIds = new Set<string>();
const createdEnrollmentIds = new Set<string>();
const createdRouteIds = new Set<string>();
const createdAssignmentIds = new Set<string>();

let app: ReturnType<typeof buildApp>;

function trackUser(user: ReturnType<typeof createTestUser>) {
  createdUserIds.add(user.id);
  return user;
}

function createTeacher(schoolId = SCHOOL) {
  return trackUser(
    createTestUser({
      role: "teacher",
      school_id: schoolId,
      email: `teacher-transport-${uuidv4()}@test.edu`,
      name: "Transport Teacher",
    }),
  );
}

function createSchoolAdmin() {
  return trackUser(
    createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `teacher-transport-admin-${RUN_ID}@test.edu`,
      name: "Transport Admin",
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
     ) VALUES (?, ?, ?, 'Grade 8', 'active', ?, ?, ?)`,
  ).run(
    id,
    name,
    `${id}@student.test`,
    `${name} Parent`,
    `${id}@parent.test`,
    schoolId,
  );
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
     ) VALUES (?, 'Transport Science', ?, ?, 'Transport course', 3, 'active', ?)`,
  ).run(id, `TRN-${id.slice(0, 8)}`, teacherId, schoolId);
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
     ) VALUES (?, ?, ?, '2026-06-07', 'active', ?)`,
  ).run(id, studentId, courseId, schoolId);
  createdEnrollmentIds.add(id);
}

function createRoute(driverPhone: string | null, schoolId = SCHOOL) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO transportation (
       id,
       route_name,
       driver_name,
       driver_phone,
       vehicle_number,
       capacity,
       stops,
       current_latitude,
       current_longitude,
       location_accuracy_meters,
       location_source,
       location_updated_at,
       status,
       school_id
     ) VALUES (?, 'Route A', 'Driver A', ?, 'BUS-12', 32, '[]', 34.0209, -6.8416, 8, 'gps', '2026-06-07T00:00:00.000Z', 'active', ?)`,
  ).run(id, driverPhone, schoolId);
  createdRouteIds.add(id);
  return id;
}

function assignTransport(
  studentId: string,
  transportId: string,
  schoolId = SCHOOL,
) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO student_transport_assignments (
       id,
       student_id,
       transport_id,
       pickup_stop,
       dropoff_stop,
       pickup_time,
       dropoff_time,
       status,
       school_id
     ) VALUES (?, ?, ?, 'North Gate', 'Campus', '07:05', '15:40', 'active', ?)`,
  ).run(id, studentId, transportId, schoolId);
  createdAssignmentIds.add(id);
  return id;
}

function cleanTeacherTransportTables() {
  for (const id of createdAssignmentIds) {
    db.prepare("DELETE FROM student_transport_assignments WHERE id = ?").run(id);
  }
  for (const id of createdRouteIds) {
    db.prepare("DELETE FROM transportation WHERE id = ?").run(id);
  }
  for (const id of createdEnrollmentIds) {
    db.prepare("DELETE FROM enrollments WHERE id = ?").run(id);
  }
  for (const id of createdCourseIds) {
    db.prepare("DELETE FROM courses WHERE id = ?").run(id);
  }
  for (const id of createdStudentIds) {
    db.prepare("DELETE FROM students WHERE id = ?").run(id);
  }
  for (const id of createdUserIds) {
    cleanupUser(id);
  }
  createdAssignmentIds.clear();
  createdRouteIds.clear();
  createdEnrollmentIds.clear();
  createdCourseIds.clear();
  createdStudentIds.clear();
  createdUserIds.clear();
}

describe("teacher transport wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/teacher/transport",
      router: teacherTransportRouter,
    });
  });

  afterEach(() => {
    cleanTeacherTransportTables();
  });

  it("keeps teacher transport contracts and query validation strict", () => {
    expect(TEACHER_TRANSPORT_QUERY_KEY).toEqual(["teacher-transport"]);
    expect(
      schoolRoleStudentQuerySchema.safeParse({
        query: { student_id: uuidv4() },
        body: {},
      }).success,
    ).toBe(true);
    expect(
      schoolRoleStudentQuerySchema.safeParse({
        query: { include: "route" },
        body: {},
      }).success,
    ).toBe(false);

    const assignment = {
      assignment_id: uuidv4(),
      student_id: uuidv4(),
      student_name: "Transport Student",
      transport_id: uuidv4(),
      route_name: "Route A",
      vehicle_number: "BUS-12",
      driver_name: "Driver A",
      driver_phone: "555-0100",
      capacity: 32,
      stops: "[]",
      pickup_stop: "North Gate",
      dropoff_stop: "Campus",
      pickup_time: "07:05",
      dropoff_time: "15:40",
      assignment_status: "active",
      current_latitude: 34.0209,
      current_longitude: -6.8416,
      location_accuracy_meters: 8,
      location_source: "gps",
      location_updated_at: "2026-06-07T00:00:00.000Z",
      status: "active",
      school_id: SCHOOL,
      created_at: "2026-06-07T00:00:00.000Z",
      updated_at: "2026-06-07T00:00:00.000Z",
    } satisfies TeacherTransportAssignment;
    const response = {
      status: "success",
      results: 1,
      data: [assignment],
    } satisfies TeacherTransportResponse;

    expect(response.data[0].route_name).toBe("Route A");
    expect(response.results).toBe(response.data.length);
  });

  it("returns only enrolled student transport assignments for the signed-in teacher", async () => {
    const teacher = createTeacher();
    const otherTeacher = createTeacher();
    const otherSchoolTeacher = createTeacher(OTHER_SCHOOL);
    const admin = createSchoolAdmin();
    const teacherWithoutSchool = trackUser(
      createTestUser({
        role: "teacher",
        school_id: null,
        email: `teacher-transport-noschool-${RUN_ID}@test.edu`,
        name: "Missing School Teacher",
      }),
    );
    const courseId = createCourse(teacher.id);
    const enrolledStudentId = createStudent("Visible Transport Student");
    const sameSchoolUnenrolledStudentId = createStudent(
      "Hidden Transport Student",
    );
    const otherSchoolStudentId = createStudent(
      "Other School Student",
      OTHER_SCHOOL,
    );
    enrollStudent(enrolledStudentId, courseId);
    const safeRouteId = createRoute("+1 (555) 010-1000");
    const unsafeRouteId = createRoute("javascript:alert(1)");
    const otherSchoolRouteId = createRoute("555-0200", OTHER_SCHOOL);
    const assignmentId = assignTransport(enrolledStudentId, safeRouteId);
    assignTransport(sameSchoolUnenrolledStudentId, unsafeRouteId);
    assignTransport(otherSchoolStudentId, otherSchoolRouteId, OTHER_SCHOOL);

    const adminRes = await request(app)
      .get("/api/teacher/transport")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);

    const missingSchoolRes = await request(app)
      .get("/api/teacher/transport")
      .set("Authorization", `Bearer ${teacherWithoutSchool.token}`);
    expect(missingSchoolRes.status).toBe(403);

    const listRes = await request(app)
      .get("/api/teacher/transport")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(listRes.status).toBe(200);
    const body = listRes.body as TeacherTransportResponse;
    expect(body.results).toBe(1);
    expect(body.data).toEqual([
      expect.objectContaining({
        assignment_id: assignmentId,
        student_id: enrolledStudentId,
        route_name: "Route A",
        driver_phone: "+1 (555) 010-1000",
      }),
    ]);

    const filteredRes = await request(app)
      .get(`/api/teacher/transport?student_id=${enrolledStudentId}`)
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(filteredRes.status).toBe(200);
    expect((filteredRes.body as TeacherTransportResponse).data).toHaveLength(1);

    const crossTeacherRes = await request(app)
      .get(`/api/teacher/transport?student_id=${enrolledStudentId}`)
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(crossTeacherRes.status).toBe(200);
    expect((crossTeacherRes.body as TeacherTransportResponse).data).toHaveLength(
      0,
    );

    const crossSchoolRes = await request(app)
      .get("/api/teacher/transport")
      .set("Authorization", `Bearer ${otherSchoolTeacher.token}`);
    expect(crossSchoolRes.status).toBe(200);
    expect((crossSchoolRes.body as TeacherTransportResponse).data).toHaveLength(
      0,
    );

    const invalidQueryRes = await request(app)
      .get("/api/teacher/transport?include=route")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(invalidQueryRes.status).toBe(400);
  });

  it("sanitizes unsafe driver phones before returning teacher transport data", async () => {
    const teacher = createTeacher();
    const courseId = createCourse(teacher.id);
    const studentId = createStudent("Unsafe Phone Student");
    enrollStudent(studentId, courseId);
    const routeId = createRoute("javascript:alert(1)");
    assignTransport(studentId, routeId);

    const res = await request(app)
      .get("/api/teacher/transport")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(res.status).toBe(200);
    expect(
      (res.body as TeacherTransportResponse).data[0].driver_phone,
    ).toBeNull();
  });

  it("keeps Teacher Transport page route-backed through shared hook contracts", () => {
    const page = fs.readFileSync(
      path.join(process.cwd(), "src/pages/teacher/Transport/index.tsx"),
      "utf8",
    );
    const hook = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/teacher/useTeacherTransport.ts"),
      "utf8",
    );
    const route = fs.readFileSync(
      path.join(process.cwd(), "backend/routes/teacher/transport.ts"),
      "utf8",
    );

    expect(page).toContain("useTeacherTransport");
    expect(page).toContain("teacher-transport-search");
    expect(page).toContain("getSafeTelephoneHref");
    expect(page).not.toContain(["place", "holder"].join(""));
    expect(hook).toContain("TeacherTransportResponse");
    expect(hook).toContain("TEACHER_TRANSPORT_QUERY_KEY");
    expect(route).toContain("TeacherTransportResponse");
    expect(route).toContain("getSafeStudentTransportDriverPhone");
    expect(route).toContain("c.teacher_id = ?");
  });
});
