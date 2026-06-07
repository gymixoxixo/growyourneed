import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import inquiriesRouter from "../backend/routes/inquiries";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-inquiries-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-inquiries-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-inquiries-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let foreignInquiryId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function inquiryPayload(overrides: Partial<{
  name: string;
  email: string;
  phone: string;
  message: string;
  source: string;
}> = {}) {
  return {
    name: "Jordan Parent",
    email: `jordan-${uuidv4().slice(0, 8)}@${EMAIL_DOMAIN}`,
    phone: "555-0404",
    message: "We would like to learn more about admissions.",
    source: "website",
    ...overrides,
  };
}

describe("admin inquiries APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/inquiries", router: inquiriesRouter });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Inquiries Admin",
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

    foreignInquiryId = uuidv4();
    db.prepare(
      `INSERT INTO inquiries (
         id, name, email, phone, message, status, notes, source, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignInquiryId,
      "Foreign Inquiry",
      `foreign@${EMAIL_DOMAIN}`,
      null,
      "Other school inquiry",
      "pending",
      "Foreign note",
      "website",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("inquiries", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows school admins to create, list, filter, read, update, status-update, and delete inquiries", async () => {
    const emptyRes = await request(app)
      .get("/api/inquiries")
      .set(authHeader(adminToken));

    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body).toEqual({ status: "success", data: [] });
    expect(emptyRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/inquiries")
      .set(authHeader(adminToken))
      .send(inquiryPayload({ phone: "", source: "" }));

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        name: "Jordan Parent",
        phone: null,
        source: null,
        status: "pending",
        school_id: SCHOOL,
      }),
    });
    const id = String(createRes.body.data.id);

    const filteredRes = await request(app)
      .get("/api/inquiries?status=pending&search=Jordan")
      .set(authHeader(adminToken));
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id })],
    });

    const getRes = await request(app)
      .get(`/api/inquiries/${id}`)
      .set(authHeader(adminToken));
    expect(getRes.status).toBe(200);
    expect(getRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({ id }),
    });

    const updateRes = await request(app)
      .put(`/api/inquiries/${id}`)
      .set(authHeader(adminToken))
      .send(
        inquiryPayload({
          name: "Jordan Updated",
          email: `updated@${EMAIL_DOMAIN}`,
          phone: "555-0505",
          message: "Updated inquiry message.",
          source: "referral",
        }),
      );

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id,
        name: "Jordan Updated",
        source: "referral",
        status: "pending",
      }),
    });

    const statusRes = await request(app)
      .patch(`/api/inquiries/${id}/status`)
      .set(authHeader(adminToken))
      .send({ status: "responded" });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({ id, status: "responded" }),
    });

    const deleteRes = await request(app)
      .delete(`/api/inquiries/${id}`)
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
        .get("/api/inquiries")
        .set(authHeader(token));
      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/inquiries")
      .set(authHeader(adminNoSchoolToken));
    expect(schoollessRes.status).toBe(403);
    expect(String(schoollessRes.body.message)).toContain(
      "School-scoped access required",
    );
  });

  it("rejects invalid inputs and cross-school records", async () => {
    const badQueryRes = await request(app)
      .get("/api/inquiries?unexpected=1")
      .set(authHeader(adminToken));
    expect(badQueryRes.status).toBe(400);

    const badStatusQueryRes = await request(app)
      .get("/api/inquiries?status=new")
      .set(authHeader(adminToken));
    expect(badStatusQueryRes.status).toBe(400);

    const badIdRes = await request(app)
      .get("/api/inquiries/not-a-uuid")
      .set(authHeader(adminToken));
    expect(badIdRes.status).toBe(400);

    const badBodyRes = await request(app)
      .post("/api/inquiries")
      .set(authHeader(adminToken))
      .send({
        name: "A",
        email: "not-an-email",
        message: "",
        grade_interested: "Grade 5",
      });
    expect(badBodyRes.status).toBe(400);

    const badStatusUpdateRes = await request(app)
      .patch(`/api/inquiries/${uuidv4()}/status`)
      .set(authHeader(adminToken))
      .send({ status: "archived" });
    expect(badStatusUpdateRes.status).toBe(400);

    for (const method of ["get", "put", "patch", "delete"] as const) {
      const path =
        method === "patch"
          ? `/api/inquiries/${foreignInquiryId}/status`
          : `/api/inquiries/${foreignInquiryId}`;
      const req = request(app)[method](path).set(authHeader(adminToken));
      const res =
        method === "put"
          ? await req.send(inquiryPayload({ name: "Cross School" }))
          : method === "patch"
            ? await req.send({ status: "closed" })
            : await req;
      expect(res.status).toBe(404);
    }
  });
});
