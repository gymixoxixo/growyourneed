import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import academicYearsRouter from "../backend/routes/academic-years";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-academic-years-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-academic-years-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-academic-years-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let foreignYearId: string;

describe("admin academic year APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/academic-years", router: academicYearsRouter });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    schoollessAdminToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `schoolless-admin@${EMAIL_DOMAIN}`,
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

    foreignYearId = uuidv4();
    db.prepare(
      `INSERT INTO academic_years (
        id, name, start_date, end_date, is_current, status, school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignYearId,
      "Foreign 2026",
      "2026-01-01",
      "2026-12-31",
      1,
      "active",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("rollover_logs", schoolId);
      cleanTable("academic_years", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage academic years with exact envelopes", async () => {
    const emptyListRes = await request(app)
      .get("/api/academic-years")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });

    const currentEmptyRes = await request(app)
      .get("/api/academic-years/current")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(currentEmptyRes.status).toBe(200);
    expect(currentEmptyRes.body).toEqual({ status: "success", data: null });

    const activeRes = await request(app)
      .post("/api/academic-years")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "2025-2026",
        start_date: "2025-09-01",
        end_date: "2026-06-30",
        is_current: true,
      });

    expect(activeRes.status).toBe(201);
    expect(activeRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        name: "2025-2026",
        is_current: 1,
        status: "active",
        school_id: SCHOOL,
      }),
    });
    const activeId = String(activeRes.body.data.id);

    const planningRes = await request(app)
      .post("/api/academic-years")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "2026-2027",
        start_date: "2026-09-01",
        end_date: "2027-06-30",
        status: "planning",
      });

    expect(planningRes.status).toBe(201);
    const planningId = String(planningRes.body.data.id);

    const updateRes = await request(app)
      .put(`/api/academic-years/${planningId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "2026-2027 Updated",
        is_current: false,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: planningId,
        name: "2026-2027 Updated",
        is_current: 0,
      }),
    );

    const currentRes = await request(app)
      .get("/api/academic-years/current")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(currentRes.status).toBe(200);
    expect(currentRes.body.data).toEqual(
      expect.objectContaining({ id: activeId, name: "2025-2026" }),
    );

    const rolloverRes = await request(app)
      .post("/api/academic-years/rollover")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        from_year_id: activeId,
        to_year_id: planningId,
        action: "retain",
      });

    expect(rolloverRes.status).toBe(200);
    expect(rolloverRes.body).toEqual({
      status: "success",
      data: {
        id: expect.any(String),
        affected_students: 0,
        affected_sections: 0,
      },
    });

    const logsRes = await request(app)
      .get("/api/academic-years/rollover/logs")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data).toEqual([
      expect.objectContaining({
        from_year_id: activeId,
        to_year_id: planningId,
        action: "retain",
        status: "completed",
        from_year_name: "2025-2026",
        to_year_name: "2026-2027 Updated",
      }),
    ]);

    const deleteArchivedRes = await request(app)
      .delete(`/api/academic-years/${activeId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteArchivedRes.status).toBe(200);
    expect(deleteArchivedRes.body).toEqual({
      status: "success",
      data: { id: activeId },
    });

    const deleteCurrentRes = await request(app)
      .delete(`/api/academic-years/${planningId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteCurrentRes.status).toBe(400);
    expect(deleteCurrentRes.body.message).toContain(
      "Cannot delete the current academic year",
    );
  });

  it("denies academic-year reads and writes to non-admin roles and schoolless admins", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const [listRes, createRes] = await Promise.all([
        request(app)
          .get("/api/academic-years")
          .set("Authorization", `Bearer ${token}`),
        request(app)
          .post("/api/academic-years")
          .set("Authorization", `Bearer ${token}`)
          .send({
            name: "Denied",
            start_date: "2026-01-01",
            end_date: "2026-12-31",
          }),
      ]);

      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/academic-years")
      .set("Authorization", `Bearer ${schoollessAdminToken}`);

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped admin access required",
    );

    const anonymousRes = await request(app).get("/api/academic-years");
    expect(anonymousRes.status).toBe(401);
  });

  it("rejects invalid academic-year params, queries, bodies, and empty updates", async () => {
    const [unknownListQueryRes, unknownLogsQueryRes, invalidIdRes, emptyUpdateRes] =
      await Promise.all([
        request(app)
          .get("/api/academic-years?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/academic-years/rollover/logs?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/academic-years/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/academic-years/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
      ]);

    expect(unknownListQueryRes.status).toBe(400);
    expect(unknownLogsQueryRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);

    const invalidCreateRes = await request(app)
      .post("/api/academic-years")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Bad Dates",
        start_date: "2026-12-31",
        end_date: "2026-01-01",
        status: "draft",
        unexpected: true,
      });

    expect(invalidCreateRes.status).toBe(400);

    const createRes = await request(app)
      .post("/api/academic-years")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Validation Base",
        start_date: "2028-01-01",
        end_date: "2028-12-31",
      });
    const yearId = String(createRes.body.data.id);

    const invalidPartialDateRes = await request(app)
      .put(`/api/academic-years/${yearId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ start_date: "2029-01-01" });

    expect(invalidPartialDateRes.status).toBe(400);

    const invalidRolloverRes = await request(app)
      .post("/api/academic-years/rollover")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        from_year_id: yearId,
        to_year_id: yearId,
        action: "shuffle",
      });

    expect(invalidRolloverRes.status).toBe(400);

    await request(app)
      .delete(`/api/academic-years/${yearId}`)
      .set("Authorization", `Bearer ${adminToken}`);
  });

  it("keeps academic years school-scoped", async () => {
    const [foreignReadRes, foreignUpdateRes, foreignDeleteRes] =
      await Promise.all([
        request(app)
          .get(`/api/academic-years/${foreignYearId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/academic-years/${foreignYearId}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ name: "Should not update" }),
        request(app)
          .delete(`/api/academic-years/${foreignYearId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(foreignReadRes.status).toBe(404);
    expect(foreignUpdateRes.status).toBe(404);
    expect(foreignDeleteRes.status).toBe(404);
  });
});
