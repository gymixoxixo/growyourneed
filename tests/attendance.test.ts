import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import attendanceRouter from "../backend/routes/attendance";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-attendance-school";
let app: ReturnType<typeof buildApp>;
let token: string;
let userId: string;
let studentId: string;
let attendanceId: string;

describe("GET /api/attendance", () => {
  beforeAll(() => {
    cleanTable("attendance", SCHOOL);
    cleanTable("students", SCHOOL);
    cleanTable("users", SCHOOL);

    const user = createTestUser({ role: "admin", school_id: SCHOOL });
    token = user.token;
    userId = user.id;

    // Seed a student
    studentId = uuidv4();
    db.prepare(
      `INSERT OR IGNORE INTO students (id, name, email, school_id, status) VALUES (?, 'Alice', 'alice@test.edu', ?, 'active')`,
    ).run(studentId, SCHOOL);

    app = buildApp({ path: "/api/attendance", router: attendanceRouter });
  });

  afterAll(() => {
    cleanTable("attendance", SCHOOL);
    cleanTable("students", SCHOOL);
    cleanTable("users", SCHOOL);
  });

  it("returns 401 without auth", async () => {
    const res = await request(app).get("/api/attendance");
    expect(res.status).toBe(401);
  });

  it("returns empty list initially", async () => {
    const res = await request(app)
      .get("/api/attendance")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it("creates an attendance record", async () => {
    const res = await request(app)
      .post("/api/attendance")
      .set("Authorization", `Bearer ${token}`)
      .send({
        student_id: studentId,
        date: "2026-03-23",
        status: "present",
        notes: "On time",
      });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("success");
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.student_name).toBe("Alice");
    attendanceId = res.body.data.id;
  });

  it("lists created records", async () => {
    const res = await request(app)
      .get("/api/attendance")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it("bulk creates attendance records with joined student names", async () => {
    const res = await request(app)
      .post("/api/attendance/bulk")
      .set("Authorization", `Bearer ${token}`)
      .send({
        records: [
          {
            student_id: studentId,
            date: "2026-03-24",
            status: "present",
            notes: "Morning session",
          },
          {
            student_id: studentId,
            date: "2026-03-25",
            status: "absent",
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe("success");
    expect(res.body.data).toHaveLength(2);
    expect(
      res.body.data.every(
        (record: { student_name: string | null }) =>
          record.student_name === "Alice",
      ),
    ).toBe(true);
  });

  it("filters attendance by status with a standard paginated envelope", async () => {
    const res = await request(app)
      .get("/api/attendance?status=absent&limit=10")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "success",
      data: [
        expect.objectContaining({
          student_id: studentId,
          student_name: "Alice",
          status: "absent",
        }),
      ],
      pagination: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      },
    });
  });

  it("rejects invalid attendance filters, params, and bodies", async () => {
    const badQueryRes = await request(app)
      .get("/api/attendance?unexpected=1")
      .set("Authorization", `Bearer ${token}`);

    expect(badQueryRes.status).toBe(400);
    expect(String(badQueryRes.body.message)).toContain("Unrecognized key");

    const badRangeRes = await request(app)
      .get("/api/attendance?date_from=2026-03-24&date_to=2026-03-23")
      .set("Authorization", `Bearer ${token}`);

    expect(badRangeRes.status).toBe(400);
    expect(String(badRangeRes.body.message)).toContain(
      "date_from must be on or before date_to",
    );

    const impossibleDateQueryRes = await request(app)
      .get("/api/attendance?date=2026-02-31")
      .set("Authorization", `Bearer ${token}`);

    expect(impossibleDateQueryRes.status).toBe(400);
    expect(String(impossibleDateQueryRes.body.message)).toContain(
      "Invalid attendance date",
    );

    const badParamRes = await request(app)
      .get("/api/attendance/not-a-uuid")
      .set("Authorization", `Bearer ${token}`);

    expect(badParamRes.status).toBe(400);
    expect(String(badParamRes.body.message)).toContain(
      "Invalid attendance record ID",
    );

    const badBodyRes = await request(app)
      .post("/api/attendance")
      .set("Authorization", `Bearer ${token}`)
      .send({
        student_id: studentId,
        date: "2026/03/25",
        status: "present",
        extra: "not allowed",
      });

    expect(badBodyRes.status).toBe(400);
    expect(String(badBodyRes.body.message)).toContain("Unrecognized key");

    const impossibleDateCreateRes = await request(app)
      .post("/api/attendance")
      .set("Authorization", `Bearer ${token}`)
      .send({
        student_id: studentId,
        date: "2026-02-31",
        status: "present",
      });

    expect(impossibleDateCreateRes.status).toBe(400);
    expect(String(impossibleDateCreateRes.body.message)).toContain(
      "Invalid attendance date",
    );

    const impossibleDateUpdateRes = await request(app)
      .put(`/api/attendance/${attendanceId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        student_id: studentId,
        date: "2026-06-31",
        status: "late",
      });

    expect(impossibleDateUpdateRes.status).toBe(400);
    expect(String(impossibleDateUpdateRes.body.message)).toContain(
      "Invalid attendance date",
    );

    const badBulkRes = await request(app)
      .post("/api/attendance/bulk")
      .set("Authorization", `Bearer ${token}`)
      .send({ records: [], extra: "not allowed" });

    expect(badBulkRes.status).toBe(400);
    expect(String(badBulkRes.body.message)).toContain(
      "At least one attendance record is required",
    );
    expect(String(badBulkRes.body.message)).toContain("Unrecognized key");
  });

  it("updates and deletes attendance with standard success envelopes", async () => {
    const updateRes = await request(app)
      .put(`/api/attendance/${attendanceId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        student_id: studentId,
        date: "2026-03-24",
        status: "late",
        notes: "Arrived after first period",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual(
      expect.objectContaining({
        status: "success",
        data: expect.objectContaining({
          id: attendanceId,
          student_name: "Alice",
          status: "late",
        }),
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/attendance/${attendanceId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: attendanceId },
    });
  });
});
