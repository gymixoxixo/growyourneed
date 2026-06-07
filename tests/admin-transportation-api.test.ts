import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import transportationRouter from "../backend/routes/transportation";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-transport-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-transport-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-transport-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let studentId: string;
let secondStudentId: string;
let foreignStudentId: string;
let routeId: string;
let foreignRouteId: string;
let assignmentId: string;
let foreignAssignmentId: string;

function insertStudent(id: string, schoolId: string, name: string) {
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, parent_name, parent_email, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    name,
    `${id.slice(0, 8)}@${EMAIL_DOMAIN}`,
    "Grade 8",
    "active",
    `${name} Parent`,
    `parent-${id.slice(0, 8)}@${EMAIL_DOMAIN}`,
    schoolId,
  );
}

function insertRoute(id: string, schoolId: string, routeName: string) {
  db.prepare(
    `INSERT INTO transportation (
       id, route_name, driver_name, driver_phone, vehicle_number, capacity,
       stops, current_latitude, current_longitude, location_accuracy_meters,
       location_source, location_updated_at, status, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    routeName,
    "Driver One",
    "555-0101",
    `BUS-${id.slice(0, 4)}`,
    30,
    "North Gate, Campus",
    34.0209,
    -6.8416,
    8,
    "seed-gps",
    new Date().toISOString(),
    "active",
    schoolId,
  );
}

function insertAssignment(
  id: string,
  schoolId: string,
  assignedStudentId: string,
  assignedRouteId: string,
) {
  db.prepare(
    `INSERT INTO student_transport_assignments (
       id, student_id, transport_id, pickup_stop, dropoff_stop,
       pickup_time, dropoff_time, status, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    assignedStudentId,
    assignedRouteId,
    "North Gate",
    "Campus",
    "07:05",
    "15:40",
    "active",
    schoolId,
  );
}

describe("admin transportation APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/transportation", router: transportationRouter });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    adminNoSchoolToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
    }).token;
    staffToken = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
    }).token;
    teacherToken = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    }).token;
    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student@${EMAIL_DOMAIN}`,
    }).token;
    parentToken = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent@${EMAIL_DOMAIN}`,
    }).token;
    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      email: `provider@${EMAIL_DOMAIN}`,
      is_super_admin: 1,
    }).token;

    studentId = uuidv4();
    secondStudentId = uuidv4();
    foreignStudentId = uuidv4();
    routeId = uuidv4();
    foreignRouteId = uuidv4();
    assignmentId = uuidv4();
    foreignAssignmentId = uuidv4();

    insertStudent(studentId, SCHOOL, "Transport Student");
    insertStudent(secondStudentId, SCHOOL, "Second Transport Student");
    insertStudent(foreignStudentId, OTHER_SCHOOL, "Foreign Transport Student");
    insertRoute(routeId, SCHOOL, "Seed Route");
    insertRoute(foreignRouteId, OTHER_SCHOOL, "Foreign Route");
    insertAssignment(assignmentId, SCHOOL, studentId, routeId);
    insertAssignment(
      foreignAssignmentId,
      OTHER_SCHOOL,
      foreignStudentId,
      foreignRouteId,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("student_transport_assignments", schoolId);
      cleanTable("transportation", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage transport routes with exact envelopes", async () => {
    const listRes = await request(app)
      .get("/api/transportation")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.status).toBe("success");
    expect(listRes.body).not.toHaveProperty("results");
    expect(listRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: routeId,
          route_name: "Seed Route",
          school_id: SCHOOL,
        }),
      ]),
    );

    const createRes = await request(app)
      .post("/api/transportation")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        route_name: "Zero Capacity Route",
        driver_name: "Driver Zero",
        driver_phone: "",
        vehicle_number: "BUS-000",
        capacity: 0,
        stops: "Gate A",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        route_name: "Zero Capacity Route",
        driver_phone: null,
        capacity: 0,
        status: "active",
        school_id: SCHOOL,
      }),
    });

    const createdRouteId = String(createRes.body.data.id);
    const updateRes = await request(app)
      .put(`/api/transportation/${createdRouteId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        capacity: 0,
        driver_phone: "555-0202",
        status: "maintenance",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: createdRouteId,
        capacity: 0,
        driver_phone: "555-0202",
        status: "maintenance",
      }),
    );

    const reportedAt = new Date(Date.now() - 60_000).toISOString();
    const locationRes = await request(app)
      .put(`/api/transportation/${createdRouteId}/location`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        current_latitude: 34.0333,
        current_longitude: -6.8561,
        location_accuracy_meters: 0,
        location_source: "fleet-gps",
        location_updated_at: reportedAt,
      });

    expect(locationRes.status).toBe(200);
    expect(locationRes.body.data).toEqual(
      expect.objectContaining({
        id: createdRouteId,
        current_latitude: 34.0333,
        current_longitude: -6.8561,
        location_accuracy_meters: 0,
        location_source: "fleet-gps",
        location_updated_at: reportedAt,
      }),
    );

    const filteredRes = await request(app)
      .get("/api/transportation?status=maintenance")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: createdRouteId,
          status: "maintenance",
        }),
      ]),
    );

    const deleteRes = await request(app)
      .delete(`/api/transportation/${createdRouteId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: createdRouteId },
    });
  });

  it("allows a school admin to manage transport assignments", async () => {
    const listRes = await request(app)
      .get("/api/transportation/assignments")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body).not.toHaveProperty("results");
    expect(listRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          assignment_id: assignmentId,
          student_id: studentId,
          transport_id: routeId,
          route_name: "Seed Route",
        }),
      ]),
    );

    const routeFilteredListRes = await request(app)
      .get(`/api/transportation/assignments?transport_id=${routeId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(routeFilteredListRes.status).toBe(200);
    expect(routeFilteredListRes.body).toEqual({
      status: "success",
      data: [
        expect.objectContaining({
          assignment_id: assignmentId,
          student_id: studentId,
          transport_id: routeId,
        }),
      ],
    });

    const createRes = await request(app)
      .post("/api/transportation/assignments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: secondStudentId,
        transport_id: routeId,
        pickup_stop: "South Gate",
        dropoff_stop: "Campus East",
        pickup_time: "07:25",
        dropoff_time: "15:55",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        student_id: secondStudentId,
        transport_id: routeId,
        assignment_status: "active",
      }),
    );

    const createdAssignmentId = String(createRes.body.data.assignment_id);
    const duplicateRes = await request(app)
      .post("/api/transportation/assignments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: secondStudentId,
        transport_id: routeId,
      });

    expect(duplicateRes.status).toBe(409);

    const updateRes = await request(app)
      .put(`/api/transportation/assignments/${createdAssignmentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        pickup_stop: "",
        dropoff_stop: "",
        pickup_time: "",
        dropoff_time: "",
        status: "paused",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        assignment_id: createdAssignmentId,
        pickup_stop: null,
        dropoff_stop: null,
        pickup_time: null,
        dropoff_time: null,
        assignment_status: "paused",
      }),
    );
    expect(updateRes.body.data).not.toBeNull();

    const deleteRes = await request(app)
      .delete(`/api/transportation/assignments/${createdAssignmentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: createdAssignmentId },
    });
  });

  it("denies transport management routes to non-admin roles and providers", async () => {
    const deniedTokens = [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ];

    for (const token of deniedTokens) {
      const responses = await Promise.all([
        request(app)
          .get("/api/transportation")
          .set("Authorization", `Bearer ${token}`),
        request(app)
          .get("/api/transportation/assignments")
          .set("Authorization", `Bearer ${token}`),
        request(app)
          .post("/api/transportation")
          .set("Authorization", `Bearer ${token}`)
          .send({ route_name: "Denied Route" }),
        request(app)
          .put(`/api/transportation/${uuidv4()}/location`)
          .set("Authorization", `Bearer ${token}`)
          .send({
            current_latitude: 34,
            current_longitude: -6,
          }),
      ]);

      for (const response of responses) {
        expect(response.status).toBe(403);
      }
    }
  });

  it("rejects school-admin access without a school context", async () => {
    const [listRes, createRes] = await Promise.all([
      request(app)
        .get("/api/transportation")
        .set("Authorization", `Bearer ${adminNoSchoolToken}`),
      request(app)
        .post("/api/transportation")
        .set("Authorization", `Bearer ${adminNoSchoolToken}`)
        .send({ route_name: "Schoolless Route" }),
    ]);

    expect(listRes.status).toBe(403);
    expect(listRes.body.message).toContain("School-scoped admin access required");
    expect(createRes.status).toBe(403);
    expect(createRes.body.message).toContain(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid params, query strings, bodies, and empty updates", async () => {
    const invalidResponses = await Promise.all([
      request(app)
        .get("/api/transportation?unexpected=1")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/transportation?status=retired")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/transportation/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .put(`/api/transportation/${uuidv4()}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({}),
      request(app)
        .post("/api/transportation")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          route_name: "Invalid Route",
          unexpected: true,
        }),
      request(app)
        .put(`/api/transportation/${uuidv4()}/location`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          current_latitude: 34,
          current_longitude: -6,
          location_updated_at: "not-a-date",
        }),
      request(app)
        .get("/api/transportation/assignments?student_id=not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .put(`/api/transportation/assignments/${uuidv4()}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({}),
    ]);

    for (const response of invalidResponses) {
      expect(response.status).toBe(400);
    }
  });

  it("keeps route and assignment reads, updates, and deletes school-scoped", async () => {
    const responses = await Promise.all([
      request(app)
        .get(`/api/transportation/${foreignRouteId}`)
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .put(`/api/transportation/${foreignRouteId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "maintenance" }),
      request(app)
        .delete(`/api/transportation/${foreignRouteId}`)
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .post("/api/transportation/assignments")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          student_id: foreignStudentId,
          transport_id: routeId,
        }),
      request(app)
        .put(`/api/transportation/assignments/${foreignAssignmentId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "paused" }),
      request(app)
        .delete(`/api/transportation/assignments/${foreignAssignmentId}`)
        .set("Authorization", `Bearer ${adminToken}`),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(404);
    }
  });
});
