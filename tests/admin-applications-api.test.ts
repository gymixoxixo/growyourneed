import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import applicationsRouter from "../backend/routes/applications";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-applications-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-applications-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-applications-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let foreignApplicationId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function applicationPayload(overrides: Partial<{
  student_name: string;
  parent_name: string;
  email: string;
  phone: string;
  grade_applying_for: string;
  notes: string;
}> = {}) {
  return {
    student_name: "Casey Rivera",
    parent_name: "Morgan Rivera",
    email: `casey-${uuidv4().slice(0, 8)}@${EMAIL_DOMAIN}`,
    phone: "555-0101",
    grade_applying_for: "Grade 5",
    notes: "Initial school-admin admissions record.",
    ...overrides,
  };
}

describe("admin applications APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/applications", router: applicationsRouter });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Applications Admin",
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

    foreignApplicationId = uuidv4();
    db.prepare(
      `INSERT INTO applications (
         id, student_name, parent_name, email, phone, grade_applying_for,
         status, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignApplicationId,
      "Foreign Student",
      "Foreign Parent",
      `foreign@${EMAIL_DOMAIN}`,
      null,
      "Grade 8",
      "submitted",
      "Other school application",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("applications", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows school admins to create, list, filter, read, update, status-update, and delete applications", async () => {
    const emptyRes = await request(app)
      .get("/api/applications")
      .set(authHeader(adminToken));

    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body).toEqual({ status: "success", data: [] });
    expect(emptyRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/applications")
      .set(authHeader(adminToken))
      .send(applicationPayload({ phone: "", notes: "" }));

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        student_name: "Casey Rivera",
        parent_name: "Morgan Rivera",
        phone: null,
        notes: null,
        status: "submitted",
        school_id: SCHOOL,
      }),
    });
    const id = String(createRes.body.data.id);

    const filteredRes = await request(app)
      .get("/api/applications?status=submitted&search=Casey")
      .set(authHeader(adminToken));

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id })],
    });

    const getRes = await request(app)
      .get(`/api/applications/${id}`)
      .set(authHeader(adminToken));
    expect(getRes.status).toBe(200);
    expect(getRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({ id, email: createRes.body.data.email }),
    });

    const updateRes = await request(app)
      .put(`/api/applications/${id}`)
      .set(authHeader(adminToken))
      .send(
        applicationPayload({
          student_name: "Casey Rivera-Lane",
          email: `casey-updated@${EMAIL_DOMAIN}`,
          phone: "555-0202",
          grade_applying_for: "",
          notes: "Reviewed by admissions.",
        }),
      );

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id,
        student_name: "Casey Rivera-Lane",
        phone: "555-0202",
        grade_applying_for: null,
        notes: "Reviewed by admissions.",
        status: "submitted",
      }),
    });

    const statusRes = await request(app)
      .patch(`/api/applications/${id}/status`)
      .set(authHeader(adminToken))
      .send({ status: "accepted" });

    expect(statusRes.status).toBe(200);
    expect(statusRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({ id, status: "accepted" }),
    });

    const deleteRes = await request(app)
      .delete(`/api/applications/${id}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id },
    });
  });

  it("allows only school admins and denies schoolless admins", async () => {
    for (const token of [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ]) {
      const res = await request(app)
        .get("/api/applications")
        .set(authHeader(token));
      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/applications")
      .set(authHeader(adminNoSchoolToken));
    expect(schoollessRes.status).toBe(403);
    expect(String(schoollessRes.body.message)).toContain(
      "School-scoped access required",
    );
  });

  it("rejects invalid inputs and cross-school records", async () => {
    const badQueryRes = await request(app)
      .get("/api/applications?unexpected=1")
      .set(authHeader(adminToken));
    expect(badQueryRes.status).toBe(400);

    const badStatusQueryRes = await request(app)
      .get("/api/applications?status=pending")
      .set(authHeader(adminToken));
    expect(badStatusQueryRes.status).toBe(400);

    const badIdRes = await request(app)
      .get("/api/applications/not-a-uuid")
      .set(authHeader(adminToken));
    expect(badIdRes.status).toBe(400);

    const badBodyRes = await request(app)
      .post("/api/applications")
      .set(authHeader(adminToken))
      .send({
        student_name: "A",
        email: "not-an-email",
        unexpected: "field",
      });
    expect(badBodyRes.status).toBe(400);

    const emptyUpdateRes = await request(app)
      .put(`/api/applications/${uuidv4()}`)
      .set(authHeader(adminToken))
      .send({});
    expect(emptyUpdateRes.status).toBe(400);

    const badStatusUpdateRes = await request(app)
      .patch(`/api/applications/${uuidv4()}/status`)
      .set(authHeader(adminToken))
      .send({ status: "pending" });
    expect(badStatusUpdateRes.status).toBe(400);

    for (const method of ["get", "put", "patch", "delete"] as const) {
      const path =
        method === "patch"
          ? `/api/applications/${foreignApplicationId}/status`
          : `/api/applications/${foreignApplicationId}`;
      const req = request(app)[method](path).set(authHeader(adminToken));
      const res =
        method === "put"
          ? await req.send(applicationPayload({ student_name: "Cross School" }))
          : method === "patch"
            ? await req.send({ status: "accepted" })
            : await req;
      expect(res.status).toBe(404);
    }
  });
});
