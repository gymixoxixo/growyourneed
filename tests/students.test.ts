import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import studentsRouter from "../backend/routes/students";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-students-school";
let app: ReturnType<typeof buildApp>;
let adminToken: string;
let studentToken: string;
let createdId: string;

describe("Students API", () => {
  beforeAll(() => {
    const admin = createTestUser({ role: "admin", school_id: SCHOOL });
    adminToken = admin.token;

    const student = createTestUser({ role: "student", school_id: SCHOOL });
    studentToken = student.token;

    app = buildApp({ path: "/api/students", router: studentsRouter });
  });

  afterAll(() => {
    cleanTable("students", SCHOOL);
    cleanTable("users", SCHOOL);
  });

  // ── List ───────────────────────────────────────────
  describe("GET /api/students", () => {
    it("returns 401 without auth", async () => {
      const res = await request(app).get("/api/students");
      expect(res.status).toBe(401);
    });

    it("returns empty list when no students exist", async () => {
      const res = await request(app)
        .get("/api/students")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.pagination).toBeDefined();
    });
  });

  // ── Create ─────────────────────────────────────────
  describe("POST /api/students", () => {
    it("creates a student as admin", async () => {
      const res = await request(app)
        .post("/api/students")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Jane Doe",
          email: `jane-${Date.now()}@school.example`,
          grade: "10",
          status: "active",
        });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe("success");
      expect(res.body.data.id).toBeDefined();
      createdId = res.body.data.id;
    });

    it("returns 403 for non-admin", async () => {
      const res = await request(app)
        .post("/api/students")
        .set("Authorization", `Bearer ${studentToken}`)
        .send({
          name: "Unauthorized Student",
          email: `unauth-${Date.now()}@school.example`,
          grade: "9",
          status: "active",
        });

      expect(res.status).toBe(403);
    });

    it("returns 400 on missing required fields", async () => {
      const res = await request(app)
        .post("/api/students")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ grade: "10" }); // missing name

      expect(res.status).toBe(400);
    });
  });

  // ── Get by ID ──────────────────────────────────────
  describe("GET /api/students/:id", () => {
    it("returns the created student", async () => {
      const res = await request(app)
        .get(`/api/students/${createdId}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(createdId);
      expect(res.body.data.name).toBe("Jane Doe");
      expect(res.body.data.grade).toBe("10");
      // password must never be exposed
      expect(res.body.data.password).toBeUndefined();
    });

    it("returns 404 for unknown id", async () => {
      const res = await request(app)
        .get("/api/students/nonexistent-id")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
    });
  });

  // ── Update ─────────────────────────────────────────
  describe("PUT /api/students/:id", () => {
    it("updates a student", async () => {
      const res = await request(app)
        .put(`/api/students/${createdId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ name: "Jane Doe", grade: "11", status: "active" });

      expect(res.status).toBe(200);
      expect(res.body.data.grade).toBe("11");
    });
  });

  // ── List after create ──────────────────────────────
  describe("GET /api/students (after creation)", () => {
    it("returns at least 1 student", async () => {
      const res = await request(app)
        .get("/api/students")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.pagination.total).toBeGreaterThanOrEqual(1);
    });

    it("filters by grade", async () => {
      const res = await request(app)
        .get("/api/students?grade=11")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      for (const s of res.body.data) {
        expect(s.grade).toBe("11");
      }
    });
  });

  // ── Delete ─────────────────────────────────────────
  describe("DELETE /api/students/:id", () => {
    it("deletes the student", async () => {
      const res = await request(app)
        .delete(`/api/students/${createdId}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
    });

    it("returns 404 after deletion", async () => {
      const res = await request(app)
        .get(`/api/students/${createdId}`)
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
    });
  });
});
