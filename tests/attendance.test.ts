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

describe("GET /api/attendance", () => {
  beforeAll(() => {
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
  });

  it("lists created records", async () => {
    const res = await request(app)
      .get("/api/attendance")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });
});
