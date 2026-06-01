import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import adminMedicalRouter from "../backend/routes/admin/medical";
import parentHealthRouter from "../backend/routes/parent/health";
import parentTransportRouter from "../backend/routes/parent/transport";
import studentHealthRouter from "../backend/routes/student/health";
import studentTransportRouter from "../backend/routes/student/transport";
import teacherHealthRouter from "../backend/routes/teacher/health";
import teacherTransportRouter from "../backend/routes/teacher/transport";
import transportationRouter from "../backend/routes/transportation";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-school-role-health-transport";
const OTHER_SCHOOL = "test-school-role-health-transport-other";

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let studentToken: string;
let teacherToken: string;
let parentToken: string;
let parentNoSchoolToken: string;
let providerToken: string;
let studentId: string;
let otherStudentId: string;
let clinicStudentId: string;
let foreignStudentId: string;
let routeId: string;
let assignmentId: string;

function today() {
  return new Date().toISOString().slice(0, 10);
}

describe("school role health and transport APIs", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/transportation", router: transportationRouter },
      { path: "/api/student/health", router: studentHealthRouter },
      { path: "/api/student/transport", router: studentTransportRouter },
      { path: "/api/teacher/health", router: teacherHealthRouter },
      { path: "/api/teacher/transport", router: teacherTransportRouter },
      { path: "/api/parent/health", router: parentHealthRouter },
      { path: "/api/parent/transport", router: parentTransportRouter },
      { path: "/api/admin/medical", router: adminMedicalRouter },
    );

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "role-admin@test.edu",
    }).token;
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "role-teacher@test.edu",
    });
    teacherToken = teacher.token;
    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: "role-student@test.edu",
    }).token;
    parentToken = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: "role-parent@test.edu",
    }).token;
    parentNoSchoolToken = createTestUser({
      role: "parent",
      school_id: null,
      email: "role-parent-no-school@test.edu",
    }).token;
    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      email: "role-provider@test.edu",
      is_super_admin: 1,
    }).token;

    studentId = uuidv4();
    otherStudentId = uuidv4();
    clinicStudentId = uuidv4();
    foreignStudentId = uuidv4();
    routeId = uuidv4();
    assignmentId = uuidv4();
    const courseId = uuidv4();

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      studentId,
      "Role Student",
      "role-student@test.edu",
      "Grade 8",
      "active",
      "Role Parent",
      "role-parent@test.edu",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      otherStudentId,
      "Other Student",
      "other-role-student@test.edu",
      "Grade 8",
      "active",
      "Other Parent",
      "other-role-parent@test.edu",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      clinicStudentId,
      "Clinic Student",
      "clinic-role-student@test.edu",
      "Grade 9",
      "active",
      "Clinic Parent",
      "clinic-role-parent@test.edu",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignStudentId,
      "Foreign Student",
      "foreign-role-student@test.edu",
      "Grade 9",
      "active",
      "Foreign Parent",
      "foreign-role-parent@test.edu",
      OTHER_SCHOOL,
    );

    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      courseId,
      "Role Science",
      `SCI-${courseId.slice(0, 8)}`,
      teacher.id,
      "Role course",
      3,
      "active",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO enrollments (
         id, student_id, course_id, enrollment_date, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(uuidv4(), studentId, courseId, today(), "active", SCHOOL);

    db.prepare(
      `INSERT INTO medical_records (
         id, student_id, allergies, medications, conditions, immunizations_json,
         emergency_contact, blood_type, last_clinic_visit, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      studentId,
      "Pollen",
      "Inhaler",
      "Asthma",
      JSON.stringify([{ name: "Tetanus", status: "complete" }]),
      "555-1000",
      "O+",
      today(),
      "Carry inhaler",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO medical_records (
         id, student_id, allergies, medications, conditions, immunizations_json,
         emergency_contact, blood_type, last_clinic_visit, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      uuidv4(),
      otherStudentId,
      "Peanuts",
      null,
      null,
      "[]",
      "555-2000",
      "A+",
      today(),
      "Not enrolled with teacher",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO transportation (
         id, route_name, driver_name, driver_phone, vehicle_number, capacity,
         stops, current_latitude, current_longitude, location_accuracy_meters,
         location_source, location_updated_at, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      routeId,
      "Role Route",
      "Driver Role",
      "555-3000",
      "BUS-88",
      28,
      "[]",
      34.0209,
      -6.8416,
      9,
      "gps-provider",
      new Date().toISOString(),
      "active",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO student_transport_assignments (
         id, student_id, transport_id, pickup_stop, dropoff_stop,
         pickup_time, dropoff_time, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      assignmentId,
      studentId,
      routeId,
      "North Gate",
      "Campus",
      "07:05",
      "15:40",
      "active",
      SCHOOL,
    );
  });

  afterAll(() => {
    cleanTable("student_transport_assignments", SCHOOL);
    cleanTable("transportation", SCHOOL);
    cleanTable("medical_records", SCHOOL);
    cleanTable("enrollments", SCHOOL);
    cleanTable("courses", SCHOOL);
    cleanTable("students", SCHOOL);
    cleanTable("students", OTHER_SCHOOL);
    cleanTable("users", SCHOOL);
    db.prepare("DELETE FROM users WHERE email = ?").run(
      "role-parent-no-school@test.edu",
    );
    db.prepare("DELETE FROM users WHERE email = ?").run("role-provider@test.edu");
  });

  it("lets the school admin manage real transport assignments", async () => {
    const res = await request(app)
      .get("/api/transportation/assignments")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toEqual(
      expect.objectContaining({
        assignment_id: assignmentId,
        student_id: studentId,
        transport_id: routeId,
        route_name: "Role Route",
        pickup_stop: "North Gate",
      }),
    );
  });

  it("persists full transport route metadata through admin create and update", async () => {
    const createRes = await request(app)
      .post("/api/transportation")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        route_name: "Metadata Route",
        driver_name: "Driver Meta",
        driver_phone: "555-4100",
        vehicle_number: "BUS-410",
        capacity: 44,
        stops: "Library 07:10, Campus 15:30",
        status: "active",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        route_name: "Metadata Route",
        driver_name: "Driver Meta",
        driver_phone: "555-4100",
        vehicle_number: "BUS-410",
        capacity: 44,
        stops: "Library 07:10, Campus 15:30",
        status: "active",
      }),
    );

    const createdRouteId = String(createRes.body.data.id);
    const updateRes = await request(app)
      .put(`/api/transportation/${createdRouteId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        route_name: "Metadata Route Updated",
        driver_name: "Driver Updated",
        driver_phone: "555-4200",
        vehicle_number: "BUS-420",
        capacity: 40,
        stops: "West Gate 07:20, Campus 15:45",
        status: "maintenance",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: createdRouteId,
        route_name: "Metadata Route Updated",
        driver_name: "Driver Updated",
        driver_phone: "555-4200",
        vehicle_number: "BUS-420",
        capacity: 40,
        stops: "West Gate 07:20, Campus 15:45",
        status: "maintenance",
      }),
    );

    const partialUpdateRes = await request(app)
      .put(`/api/transportation/${createdRouteId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        driver_phone: "",
      });

    expect(partialUpdateRes.status).toBe(200);
    expect(partialUpdateRes.body.data).toEqual(
      expect.objectContaining({
        id: createdRouteId,
        route_name: "Metadata Route Updated",
        driver_name: "Driver Updated",
        driver_phone: null,
        vehicle_number: "BUS-420",
        capacity: 40,
        stops: "West Gate 07:20, Campus 15:45",
        status: "maintenance",
      }),
    );

    const invalidStatusRes = await request(app)
      .get("/api/transportation?status=retired")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(invalidStatusRes.status).toBe(400);
  });

  it("lets the school admin update an existing transport assignment", async () => {
    const res = await request(app)
      .put(`/api/transportation/assignments/${assignmentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        pickup_stop: "South Gate",
        dropoff_stop: "Campus East",
        pickup_time: "07:25",
        dropoff_time: "15:55",
        status: "paused",
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(
      expect.objectContaining({
        assignment_id: assignmentId,
        pickup_stop: "South Gate",
        dropoff_stop: "Campus East",
        pickup_time: "07:25",
        dropoff_time: "15:55",
        assignment_status: "paused",
      }),
    );

    const clearRes = await request(app)
      .put(`/api/transportation/assignments/${assignmentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        pickup_stop: "",
        dropoff_stop: "",
        pickup_time: "",
        dropoff_time: "",
      });

    expect(clearRes.status).toBe(200);
    expect(clearRes.body.data).toEqual(
      expect.objectContaining({
        assignment_id: assignmentId,
        pickup_stop: null,
        dropoff_stop: null,
        pickup_time: null,
        dropoff_time: null,
        assignment_status: "paused",
      }),
    );
  });

  it("keeps admin medical record CRUD school-scoped and complete", async () => {
    const foreignRes = await request(app)
      .post("/api/admin/medical")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: foreignStudentId,
        allergies: "Should not create",
      });

    expect(foreignRes.status).toBe(404);

    const invalidJsonRes = await request(app)
      .post("/api/admin/medical")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: clinicStudentId,
        immunizations_json: "not-json",
      });

    expect(invalidJsonRes.status).toBe(400);

    const createRes = await request(app)
      .post("/api/admin/medical")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: clinicStudentId,
        allergies: "Dust",
        immunizations_json: JSON.stringify([
          { name: "MMR", status: "complete" },
        ]),
        last_clinic_visit: today(),
        notes: "Clinic visit recorded",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        student_id: clinicStudentId,
        student_name: "Clinic Student",
        allergies: "Dust",
        last_clinic_visit: today(),
      }),
    );

    const recordId = String(createRes.body.data.id);
    const updateRes = await request(app)
      .put(`/api/admin/medical/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        allergies: "",
        immunizations_json: "",
        last_clinic_visit: "",
        notes: "Cleared allergy and clinic visit",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: recordId,
        allergies: null,
        immunizations_json: "[]",
        last_clinic_visit: null,
        notes: "Cleared allergy and clinic visit",
      }),
    );

    const emptyUpdateRes = await request(app)
      .put(`/api/admin/medical/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(emptyUpdateRes.status).toBe(400);

    const listRes = await request(app)
      .get("/api/admin/medical?search=Clinic")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: recordId,
          student_id: clinicStudentId,
          student_name: "Clinic Student",
        }),
      ]),
    );

    const gradeSearchRes = await request(app)
      .get("/api/admin/medical?search=Grade%209")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(gradeSearchRes.status).toBe(200);
    expect(gradeSearchRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: recordId,
          student_id: clinicStudentId,
          grade: "Grade 9",
        }),
      ]),
    );

    const studentNumberSearchRes = await request(app)
      .get(`/api/admin/medical?search=${clinicStudentId.slice(0, 8)}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(studentNumberSearchRes.status).toBe(200);
    expect(studentNumberSearchRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: recordId,
          student_number: clinicStudentId,
        }),
      ]),
    );

    const deleteRes = await request(app)
      .delete(`/api/admin/medical/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);

    const getAfterDeleteRes = await request(app)
      .get(`/api/admin/medical/student/${clinicStudentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(getAfterDeleteRes.status).toBe(200);
    expect(getAfterDeleteRes.body.data).toBeNull();
  });

  it("returns the signed-in student's own health and transport records", async () => {
    const [healthRes, transportRes] = await Promise.all([
      request(app)
        .get("/api/student/health")
        .set("Authorization", `Bearer ${studentToken}`),
      request(app)
        .get("/api/student/transport")
        .set("Authorization", `Bearer ${studentToken}`),
    ]);

    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data).toEqual(
      expect.objectContaining({
        student_id: studentId,
        allergies: "Pollen",
        last_clinic_visit: today(),
      }),
    );
    expect(transportRes.status).toBe(200);
    expect(transportRes.body.data).toEqual(
      expect.objectContaining({
        assignment_id: assignmentId,
        student_id: studentId,
        route_name: "Role Route",
        current_latitude: 34.0209,
      }),
    );
  });

  it("limits teacher health and transport to enrolled students", async () => {
    const [healthRes, transportRes] = await Promise.all([
      request(app)
        .get("/api/teacher/health")
        .set("Authorization", `Bearer ${teacherToken}`),
      request(app)
        .get("/api/teacher/transport")
        .set("Authorization", `Bearer ${teacherToken}`),
    ]);

    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data).toHaveLength(1);
    expect(healthRes.body.data[0]).toEqual(
      expect.objectContaining({
        student_id: studentId,
        allergies: "Pollen",
      }),
    );
    expect(
      healthRes.body.data.some(
        (row: { student_id: string }) => row.student_id === otherStudentId,
      ),
    ).toBe(false);

    expect(transportRes.status).toBe(200);
    expect(transportRes.body.data).toHaveLength(1);
    expect(transportRes.body.data[0]).toEqual(
      expect.objectContaining({
        assignment_id: assignmentId,
        student_id: studentId,
        route_name: "Role Route",
      }),
    );

    const [invalidHealthFilterRes, invalidTransportFilterRes] = await Promise.all([
      request(app)
        .get("/api/teacher/health?student_id=not-a-student-id")
        .set("Authorization", `Bearer ${teacherToken}`),
      request(app)
        .get("/api/teacher/transport?student_id=not-a-student-id")
        .set("Authorization", `Bearer ${teacherToken}`),
    ]);

    expect(invalidHealthFilterRes.status).toBe(400);
    expect(invalidTransportFilterRes.status).toBe(400);
  });

  it("returns parent-visible child health and transport records", async () => {
    const [healthRes, transportRes, allRoutesRes] = await Promise.all([
      request(app)
        .get("/api/parent/health")
        .set("Authorization", `Bearer ${parentToken}`),
      request(app)
        .get("/api/parent/transport")
        .set("Authorization", `Bearer ${parentToken}`),
      request(app)
        .get("/api/parent/transport/all-routes")
        .set("Authorization", `Bearer ${parentToken}`),
    ]);

    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          student_id: studentId,
          allergies: "Pollen",
          last_clinic_visit: today(),
        }),
      ]),
    );

    expect(transportRes.status).toBe(200);
    expect(transportRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          student_id: studentId,
          assignment_id: assignmentId,
          route_name: "Role Route",
          current_latitude: 34.0209,
        }),
      ]),
    );

    expect(allRoutesRes.status).toBe(200);
    expect(allRoutesRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: routeId,
          route_name: "Role Route",
          current_latitude: 34.0209,
        }),
      ]),
    );
  });

  it("propagates admin GPS updates to student, teacher, and parent transport views", async () => {
    const reportedAt = new Date(Date.now() - 60_000).toISOString();
    const updateRes = await request(app)
      .put(`/api/transportation/${routeId}/location`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        current_latitude: 34.0333,
        current_longitude: -6.8561,
        location_accuracy_meters: 7.5,
        location_source: "fleet-gps",
        location_updated_at: reportedAt,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: routeId,
        current_latitude: 34.0333,
        current_longitude: -6.8561,
        location_accuracy_meters: 7.5,
        location_source: "fleet-gps",
        location_updated_at: reportedAt,
      }),
    );

    const [studentRes, teacherRes, parentRes] = await Promise.all([
      request(app)
        .get("/api/student/transport")
        .set("Authorization", `Bearer ${studentToken}`),
      request(app)
        .get("/api/teacher/transport")
        .set("Authorization", `Bearer ${teacherToken}`),
      request(app)
        .get("/api/parent/transport")
        .set("Authorization", `Bearer ${parentToken}`),
    ]);

    expect(studentRes.status).toBe(200);
    expect(studentRes.body.data).toEqual(
      expect.objectContaining({
        transport_id: routeId,
        current_latitude: 34.0333,
        current_longitude: -6.8561,
        location_source: "fleet-gps",
        location_updated_at: reportedAt,
      }),
    );

    expect(teacherRes.status).toBe(200);
    expect(teacherRes.body.data[0]).toEqual(
      expect.objectContaining({
        transport_id: routeId,
        current_latitude: 34.0333,
        current_longitude: -6.8561,
        location_source: "fleet-gps",
        location_updated_at: reportedAt,
      }),
    );

    expect(parentRes.status).toBe(200);
    expect(parentRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          transport_id: routeId,
          current_latitude: 34.0333,
          current_longitude: -6.8561,
          location_source: "fleet-gps",
          location_updated_at: reportedAt,
        }),
      ]),
    );
  });

  it("requires parent health and transport access to stay school-scoped", async () => {
    const [healthRes, transportRes] = await Promise.all([
      request(app)
        .get("/api/parent/health")
        .set("Authorization", `Bearer ${parentNoSchoolToken}`),
      request(app)
        .get("/api/parent/transport")
        .set("Authorization", `Bearer ${parentNoSchoolToken}`),
    ]);

    expect(healthRes.status).toBe(403);
    expect(transportRes.status).toBe(403);
  });

  it("keeps provider users out of school health and transport role APIs", async () => {
    const [studentHealthRes, teacherTransportRes] = await Promise.all([
      request(app)
        .get("/api/student/health")
        .set("Authorization", `Bearer ${providerToken}`),
      request(app)
        .get("/api/teacher/transport")
        .set("Authorization", `Bearer ${providerToken}`),
    ]);

    expect(studentHealthRes.status).toBe(403);
    expect(teacherTransportRes.status).toBe(403);
  });
});
