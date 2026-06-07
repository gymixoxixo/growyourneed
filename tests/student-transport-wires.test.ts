import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentTransportRouter from "../backend/routes/student/transport";
import type {
  StudentTransportAssignment,
  StudentTransportAssignmentStatus,
  StudentTransportRouteStatus,
} from "../shared/student-transport";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-transport-wires";
const OTHER_SCHOOL = "test-student-transport-wires-other";
const LOCATION_UPDATED_AT = "2026-05-20T08:00:00.000Z";
const root = process.cwd();

const app = buildApp({
  path: "/api/student/transport",
  router: studentTransportRouter,
});

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function cleanStudentTransportTables() {
  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    db.prepare("DELETE FROM student_transport_assignments WHERE school_id = ?").run(
      schoolId,
    );
    db.prepare("DELETE FROM transportation WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
  }
}

function createStudentWorkspace({
  email,
  name = "Transport Student",
  schoolId = SCHOOL,
  seedStudent = true,
  studentStatus = "active",
}: {
  email: string;
  name?: string;
  schoolId?: string;
  seedStudent?: boolean;
  studentStatus?: "active" | "inactive" | "graduated" | "transferred";
}) {
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name,
  });
  const studentId = uuidv4();

  if (seedStudent) {
    db.prepare(
      `INSERT INTO students (
         id,
         name,
         email,
         grade,
         status,
         school_id
       ) VALUES (?, ?, ?, 'Grade 10', ?, ?)`,
    ).run(studentId, name, email, studentStatus, schoolId);
  }

  return { user, studentId };
}

function seedTransportRoute({
  schoolId = SCHOOL,
  routeName = "Morning Route",
  driverName = "Driver Name",
  driverPhone = "555-1700",
  vehicleNumber = "BUS-17",
  capacity = 32,
  stops = "North Gate, Campus",
  currentLatitude = 33.9905,
  currentLongitude = -6.8704,
  locationAccuracyMeters = 8,
  locationSource = "fleet-gps",
  locationUpdatedAt = LOCATION_UPDATED_AT,
  status = "active",
}: {
  schoolId?: string;
  routeName?: string;
  driverName?: string | null;
  driverPhone?: string | null;
  vehicleNumber?: string | null;
  capacity?: number | null;
  stops?: string | null;
  currentLatitude?: number | null;
  currentLongitude?: number | null;
  locationAccuracyMeters?: number | null;
  locationSource?: string | null;
  locationUpdatedAt?: string | null;
  status?: StudentTransportRouteStatus;
}) {
  const routeId = uuidv4();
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
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    routeId,
    routeName,
    driverName,
    driverPhone,
    vehicleNumber,
    capacity,
    stops,
    currentLatitude,
    currentLongitude,
    locationAccuracyMeters,
    locationSource,
    locationUpdatedAt,
    status,
    schoolId,
  );
  return routeId;
}

function seedTransportAssignment({
  schoolId = SCHOOL,
  studentId,
  routeId,
  pickupStop = "North Gate",
  dropoffStop = "Campus",
  pickupTime = "07:05",
  dropoffTime = "15:40",
  status = "active",
}: {
  schoolId?: string;
  studentId: string;
  routeId: string;
  pickupStop?: string | null;
  dropoffStop?: string | null;
  pickupTime?: string | null;
  dropoffTime?: string | null;
  status?: StudentTransportAssignmentStatus;
}) {
  const assignmentId = uuidv4();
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
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    assignmentId,
    studentId,
    routeId,
    pickupStop,
    dropoffStop,
    pickupTime,
    dropoffTime,
    status,
    schoolId,
  );
  return assignmentId;
}

beforeEach(() => {
  cleanStudentTransportTables();
});

afterEach(() => {
  cleanStudentTransportTables();
});

describe("student transport wires", () => {
  it("returns only the signed-in active student's school-scoped transport assignment", async () => {
    const { user, studentId } = createStudentWorkspace({
      email: "student-transport-primary@test.edu",
      name: "Primary Transport Student",
    });
    const { studentId: classmateId } = createStudentWorkspace({
      email: "student-transport-classmate@test.edu",
      name: "Classmate Transport Student",
    });
    const { studentId: otherSchoolStudentId } = createStudentWorkspace({
      email: "student-transport-other-school@test.edu",
      name: "Other School Transport Student",
      schoolId: OTHER_SCHOOL,
    });

    const routeId = seedTransportRoute({});
    const assignmentId = seedTransportAssignment({ studentId, routeId });
    const classmateRouteId = seedTransportRoute({
      routeName: "Classmate Route",
      vehicleNumber: "BUS-20",
    });
    seedTransportAssignment({
      studentId: classmateId,
      routeId: classmateRouteId,
      pickupStop: "Classmate Stop",
    });
    const otherSchoolRouteId = seedTransportRoute({
      schoolId: OTHER_SCHOOL,
      routeName: "Other School Route",
      vehicleNumber: "BUS-90",
    });
    seedTransportAssignment({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      routeId: otherSchoolRouteId,
      pickupStop: "Other School Stop",
    });

    const res = await request(app)
      .get("/api/student/transport")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    const assignment = res.body.data as StudentTransportAssignment;
    expect(assignment).toEqual(
      expect.objectContaining({
        assignment_id: assignmentId,
        student_id: studentId,
        student_name: "Primary Transport Student",
        transport_id: routeId,
        route_name: "Morning Route",
        vehicle_number: "BUS-17",
        driver_name: "Driver Name",
        driver_phone: "555-1700",
        capacity: 32,
        stops: "North Gate, Campus",
        pickup_stop: "North Gate",
        dropoff_stop: "Campus",
        pickup_time: "07:05",
        dropoff_time: "15:40",
        assignment_status: "active",
        current_latitude: 33.9905,
        current_longitude: -6.8704,
        location_accuracy_meters: 8,
        location_source: "fleet-gps",
        location_updated_at: LOCATION_UPDATED_AT,
        status: "active",
        school_id: SCHOOL,
      }),
    );
    expect(assignment.student_id).not.toBe(classmateId);
    expect(assignment.student_id).not.toBe(otherSchoolStudentId);
  });

  it("sanitizes unsafe driver phones from the student transport API", async () => {
    const unsafe = createStudentWorkspace({
      email: "student-transport-unsafe-phone@test.edu",
      name: "Unsafe Phone Student",
    });
    const safe = createStudentWorkspace({
      email: "student-transport-safe-phone@test.edu",
      name: "Safe Phone Student",
    });

    const unsafeRouteId = seedTransportRoute({
      routeName: "Unsafe Phone Route",
      driverPhone: "javascript:alert(1)",
    });
    seedTransportAssignment({
      studentId: unsafe.studentId,
      routeId: unsafeRouteId,
    });

    const safeRouteId = seedTransportRoute({
      routeName: "Safe Phone Route",
      driverPhone: "+1 (555) 170-0000",
    });
    seedTransportAssignment({
      studentId: safe.studentId,
      routeId: safeRouteId,
    });

    const unsafeRes = await request(app)
      .get("/api/student/transport")
      .set("Authorization", `Bearer ${unsafe.user.token}`);

    expect(unsafeRes.status).toBe(200);
    expect(
      (unsafeRes.body.data as StudentTransportAssignment).driver_phone,
    ).toBeNull();

    const safeRes = await request(app)
      .get("/api/student/transport")
      .set("Authorization", `Bearer ${safe.user.token}`);

    expect(safeRes.status).toBe(200);
    expect(
      (safeRes.body.data as StudentTransportAssignment).driver_phone,
    ).toBe("+1 (555) 170-0000");
  });

  it("returns null for missing inactive or unassigned active student transport records", async () => {
    const missingProfile = createStudentWorkspace({
      email: "student-transport-missing@test.edu",
      seedStudent: false,
    });
    const inactiveProfile = createStudentWorkspace({
      email: "student-transport-inactive@test.edu",
      studentStatus: "inactive",
    });
    const unassignedProfile = createStudentWorkspace({
      email: "student-transport-unassigned@test.edu",
    });

    const inactiveRouteId = seedTransportRoute({
      routeName: "Inactive Profile Route",
    });
    seedTransportAssignment({
      studentId: inactiveProfile.studentId,
      routeId: inactiveRouteId,
    });

    const missingRes = await request(app)
      .get("/api/student/transport")
      .set("Authorization", `Bearer ${missingProfile.user.token}`);
    expect(missingRes.status).toBe(200);
    expect(missingRes.body).toEqual({ status: "success", data: null });

    const inactiveRes = await request(app)
      .get("/api/student/transport")
      .set("Authorization", `Bearer ${inactiveProfile.user.token}`);
    expect(inactiveRes.status).toBe(200);
    expect(inactiveRes.body).toEqual({ status: "success", data: null });

    const unassignedRes = await request(app)
      .get("/api/student/transport")
      .set("Authorization", `Bearer ${unassignedProfile.user.token}`);
    expect(unassignedRes.status).toBe(200);
    expect(unassignedRes.body).toEqual({ status: "success", data: null });
  });

  it("rejects query filters and enforces student-only access", async () => {
    const { user } = createStudentWorkspace({
      email: "student-transport-validation@test.edu",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "student-transport-admin@test.edu",
      name: "Student Transport Admin",
    });

    const studentFilterRes = await request(app)
      .get("/api/student/transport?student_id=someone-else")
      .set("Authorization", `Bearer ${user.token}`);
    expect(studentFilterRes.status).toBe(400);

    const includeFilterRes = await request(app)
      .get("/api/student/transport?include=route")
      .set("Authorization", `Bearer ${user.token}`);
    expect(includeFilterRes.status).toBe(400);

    const unsupportedBodyRes = await request(app)
      .get("/api/student/transport")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ include: "route" });
    expect(unsupportedBodyRes.status).toBe(400);

    const adminRes = await request(app)
      .get("/api/student/transport")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);
  });

  it("uses safe driver phones before rendering transport call links", () => {
    const shared = read("shared/student-transport.ts");
    const route = read("backend/routes/student/transport.ts");
    const page = read("src/pages/student/Transport/index.tsx");

    expect(shared).toContain("getSafeStudentTransportDriverPhone");
    expect(shared).toContain("getStudentTransportDriverPhoneHref");
    expect(route).toContain("getSafeStudentTransportDriverPhone");
    expect(page).toContain("getStudentTransportDriverPhoneHref");
    expect(page).toContain('data-testid="student-transport-driver-phone-link"');
    expect(page).not.toContain('href={`tel:${transport.driver_phone}`}');
  });
});
