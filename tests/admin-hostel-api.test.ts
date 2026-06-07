import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import hostelRouter from "../backend/routes/hostel";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-hostel-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-hostel-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-hostel-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let studentId: string;
let secondStudentId: string;
let otherStudentId: string;
let roomId: string;
let fullRoomId: string;
let foreignRoomId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function seedStudent(id: string, schoolId: string, name: string) {
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Grade 8', 'active', ?)`,
  ).run(id, name, `${id}@${EMAIL_DOMAIN}`, schoolId);
}

function seedRoom({
  id = uuidv4(),
  schoolId = SCHOOL,
  buildingName = "North Hall",
  roomNumber = "N-101",
  capacity = 2,
  occupied = 0,
  status = "available",
}: {
  id?: string;
  schoolId?: string;
  buildingName?: string;
  roomNumber?: string;
  capacity?: number;
  occupied?: number;
  status?: string;
}) {
  db.prepare(
    `INSERT INTO hostel_rooms (
       id,
       building_name,
       room_number,
       floor,
       room_type,
       capacity,
       occupied,
       gender,
       amenities,
       monthly_fee,
       status,
       school_id
     ) VALUES (?, ?, ?, 1, 'shared', ?, ?, 'any', 'WiFi', 0, ?, ?)`,
  ).run(id, buildingName, roomNumber, capacity, occupied, status, schoolId);
  return id;
}

function seedAllocation({
  id = uuidv4(),
  schoolId = SCHOOL,
  targetRoomId = roomId,
  targetStudentId = studentId,
  status = "active",
  bedNumber = "B1",
}: {
  id?: string;
  schoolId?: string;
  targetRoomId?: string;
  targetStudentId?: string;
  status?: string;
  bedNumber?: string;
}) {
  db.prepare(
    `INSERT INTO hostel_allocations (
       id,
       room_id,
       student_id,
       bed_number,
       check_in,
       meal_plan,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, '2026-01-10', 'full', ?, ?)`,
  ).run(id, targetRoomId, targetStudentId, bedNumber, status, schoolId);
  return id;
}

describe("admin hostel APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/hostel", router: hostelRouter });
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
    teacherToken = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    }).token;
    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student-user@${EMAIL_DOMAIN}`,
    }).token;
    parentToken = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent@${EMAIL_DOMAIN}`,
    }).token;
    staffToken = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
    }).token;
    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      email: `provider@${EMAIL_DOMAIN}`,
      is_super_admin: 1,
    }).token;
  });

  beforeEach(() => {
    cleanTable("hostel_allocations", SCHOOL);
    cleanTable("hostel_allocations", OTHER_SCHOOL);
    cleanTable("hostel_rooms", SCHOOL);
    cleanTable("hostel_rooms", OTHER_SCHOOL);
    cleanTable("students", SCHOOL);
    cleanTable("students", OTHER_SCHOOL);

    studentId = uuidv4();
    secondStudentId = uuidv4();
    otherStudentId = uuidv4();
    roomId = uuidv4();
    fullRoomId = uuidv4();
    foreignRoomId = uuidv4();

    seedStudent(studentId, SCHOOL, "Amina Boarder");
    seedStudent(secondStudentId, SCHOOL, "Bashir Boarder");
    seedStudent(otherStudentId, OTHER_SCHOOL, "Foreign Boarder");
    seedRoom({ id: roomId });
    seedRoom({
      id: fullRoomId,
      buildingName: "Full Hall",
      roomNumber: "F-201",
      capacity: 1,
      occupied: 1,
      status: "full",
    });
    seedRoom({
      id: foreignRoomId,
      schoolId: OTHER_SCHOOL,
      buildingName: "Foreign Hall",
      roomNumber: "X-101",
    });
  });

  afterAll(() => {
    cleanTable("hostel_allocations", SCHOOL);
    cleanTable("hostel_allocations", OTHER_SCHOOL);
    cleanTable("hostel_rooms", SCHOOL);
    cleanTable("hostel_rooms", OTHER_SCHOOL);
    cleanTable("students", SCHOOL);
    cleanTable("students", OTHER_SCHOOL);
    cleanTable("users", SCHOOL);
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to list, create, update, and delete rooms with exact envelopes", async () => {
    const createRes = await request(app)
      .post("/api/hostel/rooms")
      .set(authHeader(adminToken))
      .send({
        building_name: "South Hall",
        room_number: "S-001",
        floor: 0,
        room_type: "single",
        capacity: 1,
        gender: "female",
        amenities: "",
        monthly_fee: 0,
        status: "available",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        building_name: "South Hall",
        room_number: "S-001",
        floor: 0,
        monthly_fee: 0,
        amenities: null,
        status: "available",
        school_id: SCHOOL,
      }),
    });
    const createdRoomId = String(createRes.body.data.id);

    const listRes = await request(app)
      .get("/api/hostel/rooms?status=available&search=South")
      .set(authHeader(adminToken));

    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id: createdRoomId })],
    });

    const updateRes = await request(app)
      .put(`/api/hostel/rooms/${createdRoomId}`)
      .set(authHeader(adminToken))
      .send({ monthly_fee: 0, capacity: 2, status: "maintenance" });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: createdRoomId,
        capacity: 2,
        monthly_fee: 0,
        status: "maintenance",
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/hostel/rooms/${createdRoomId}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: createdRoomId },
    });
  });

  it("allows a school admin to create, list, and vacate allocations while updating stats", async () => {
    const createRes = await request(app)
      .post("/api/hostel/allocations")
      .set(authHeader(adminToken))
      .send({
        room_id: roomId,
        student_id: studentId,
        bed_number: "B1",
        check_in: "2026-01-10",
        meal_plan: "breakfast-only",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        room_id: roomId,
        student_id: studentId,
        bed_number: "B1",
        meal_plan: "breakfast-only",
        status: "active",
        building_name: "North Hall",
        student_name: "Amina Boarder",
      }),
    });
    const allocationId = String(createRes.body.data.id);

    const listRes = await request(app)
      .get(`/api/hostel/allocations?status=active&room_id=${roomId}`)
      .set(authHeader(adminToken));

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual([
      expect.objectContaining({ id: allocationId, status: "active" }),
    ]);

    const activeStatsRes = await request(app)
      .get("/api/hostel/stats")
      .set(authHeader(adminToken));

    expect(activeStatsRes.status).toBe(200);
    expect(activeStatsRes.body.data).toEqual(
      expect.objectContaining({
        total_rooms: 2,
        total_beds: 3,
        occupied_beds: 2,
        active_allocations: 1,
      }),
    );

    const vacateRes = await request(app)
      .put(`/api/hostel/allocations/${allocationId}/vacate`)
      .set(authHeader(adminToken))
      .send({});

    expect(vacateRes.status).toBe(200);
    expect(vacateRes.body.data).toEqual(
      expect.objectContaining({
        id: allocationId,
        status: "vacated",
        check_out: expect.any(String),
      }),
    );

    const finalStatsRes = await request(app)
      .get("/api/hostel/stats")
      .set(authHeader(adminToken));

    expect(finalStatsRes.body.data).toEqual(
      expect.objectContaining({
        occupied_beds: 1,
        active_allocations: 0,
      }),
    );
  });

  it("denies hostel routes to non-admin roles, schoolless admins, and anonymous users", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const [roomsRes, allocationsRes, createRes] = await Promise.all([
        request(app).get("/api/hostel/rooms").set(authHeader(token)),
        request(app).get("/api/hostel/allocations").set(authHeader(token)),
        request(app)
          .post("/api/hostel/rooms")
          .set(authHeader(token))
          .send({ building_name: "Denied", room_number: "D-1" }),
      ]);
      expect(roomsRes.status).toBe(403);
      expect(allocationsRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/hostel/rooms")
      .set(authHeader(adminNoSchoolToken));

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toBe(
      "School-scoped hostel access required",
    );

    const anonymousRes = await request(app).get("/api/hostel/rooms");
    expect(anonymousRes.status).toBe(401);
  });

  it("keeps room and allocation reads and writes school-scoped", async () => {
    const foreignAllocationId = seedAllocation({
      schoolId: OTHER_SCHOOL,
      targetRoomId: foreignRoomId,
      targetStudentId: otherStudentId,
    });

    const listRoomsRes = await request(app)
      .get("/api/hostel/rooms?search=Foreign")
      .set(authHeader(adminToken));

    expect(listRoomsRes.status).toBe(200);
    expect(listRoomsRes.body.data).toEqual([]);

    for (const reqBuilder of [
      request(app).put(`/api/hostel/rooms/${foreignRoomId}`).send({
        status: "maintenance",
      }),
      request(app).delete(`/api/hostel/rooms/${foreignRoomId}`),
      request(app).put(`/api/hostel/allocations/${foreignAllocationId}/vacate`),
    ]) {
      const res = await reqBuilder.set(authHeader(adminToken));
      expect(res.status).toBe(404);
    }

    const foreignRoomAllocationRes = await request(app)
      .post("/api/hostel/allocations")
      .set(authHeader(adminToken))
      .send({
        room_id: foreignRoomId,
        student_id: studentId,
        check_in: "2026-01-10",
      });
    expect(foreignRoomAllocationRes.status).toBe(404);

    const foreignStudentAllocationRes = await request(app)
      .post("/api/hostel/allocations")
      .set(authHeader(adminToken))
      .send({
        room_id: roomId,
        student_id: otherStudentId,
        check_in: "2026-01-10",
      });
    expect(foreignStudentAllocationRes.status).toBe(404);
  });

  it("rejects invalid query params, UUID params, bodies, empty updates, and invalid enum drift", async () => {
    const invalidRequests = [
      request(app).get("/api/hostel/rooms?unexpected=1").set(authHeader(adminToken)),
      request(app).get("/api/hostel/rooms?status=cleaning").set(authHeader(adminToken)),
      request(app).put("/api/hostel/rooms/not-a-uuid").set(authHeader(adminToken)).send({
        status: "available",
      }),
      request(app).put(`/api/hostel/rooms/${roomId}`).set(authHeader(adminToken)).send({}),
      request(app).post("/api/hostel/rooms").set(authHeader(adminToken)).send({
        building_name: "Bad",
        room_number: "B-1",
        room_type: "suite",
      }),
      request(app).get("/api/hostel/allocations?status=reserved").set(authHeader(adminToken)),
      request(app).post("/api/hostel/allocations").set(authHeader(adminToken)).send({
        room_id: roomId,
        student_id: studentId,
        check_in: "2026-01-10",
        meal_plan: "half",
      }),
      request(app).post("/api/hostel/allocations").set(authHeader(adminToken)).send({
        room_id: roomId,
        student_id: studentId,
        check_in: "2026-02-31",
      }),
      request(app)
        .put("/api/hostel/allocations/not-a-uuid/vacate")
        .set(authHeader(adminToken))
        .send({}),
      request(app).get("/api/hostel/stats?unexpected=1").set(authHeader(adminToken)),
    ];

    const responses = await Promise.all(invalidRequests);
    for (const res of responses) {
      expect(res.status).toBe(400);
    }
  });

  it("rejects unsafe allocation and room mutations that would corrupt occupancy", async () => {
    const fullRoomRes = await request(app)
      .post("/api/hostel/allocations")
      .set(authHeader(adminToken))
      .send({
        room_id: fullRoomId,
        student_id: studentId,
        check_in: "2026-01-10",
      });
    expect(fullRoomRes.status).toBe(400);

    const allocationRes = await request(app)
      .post("/api/hostel/allocations")
      .set(authHeader(adminToken))
      .send({
        room_id: roomId,
        student_id: studentId,
        bed_number: "B1",
        check_in: "2026-01-10",
      });
    expect(allocationRes.status).toBe(201);
    const allocationId = String(allocationRes.body.data.id);

    const duplicateStudentRes = await request(app)
      .post("/api/hostel/allocations")
      .set(authHeader(adminToken))
      .send({
        room_id: roomId,
        student_id: studentId,
        bed_number: "B2",
        check_in: "2026-01-11",
      });
    expect(duplicateStudentRes.status).toBe(409);

    const duplicateBedRes = await request(app)
      .post("/api/hostel/allocations")
      .set(authHeader(adminToken))
      .send({
        room_id: roomId,
        student_id: secondStudentId,
        bed_number: "B1",
        check_in: "2026-01-11",
      });
    expect(duplicateBedRes.status).toBe(409);

    const deleteOccupiedRoomRes = await request(app)
      .delete(`/api/hostel/rooms/${roomId}`)
      .set(authHeader(adminToken));
    expect(deleteOccupiedRoomRes.status).toBe(400);

    const shrinkRoomRes = await request(app)
      .put(`/api/hostel/rooms/${roomId}`)
      .set(authHeader(adminToken))
      .send({ capacity: 0 });
    expect(shrinkRoomRes.status).toBe(400);

    const firstVacateRes = await request(app)
      .put(`/api/hostel/allocations/${allocationId}/vacate`)
      .set(authHeader(adminToken))
      .send({});
    expect(firstVacateRes.status).toBe(200);

    const secondVacateRes = await request(app)
      .put(`/api/hostel/allocations/${allocationId}/vacate`)
      .set(authHeader(adminToken))
      .send({});
    expect(secondVacateRes.status).toBe(400);
  });
});
