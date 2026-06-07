import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import customFormsRouter from "../backend/routes/custom-forms";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-custom-forms-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-custom-forms-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-custom-forms-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let foreignFormId: string;

const formFields = [
  {
    id: "arrival",
    label: "Arrival window",
    type: "select",
    required: true,
    options: ["Morning", "Afternoon"],
    metadata: { audience: "parents" },
  },
  {
    id: "rating",
    label: "Satisfaction",
    type: "rating",
    required: false,
  },
] as const;

function insertForm(schoolId: string, title: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO custom_forms (
      id, title, description, form_type, fields, target_audience, is_active,
      response_count, created_by, school_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    title,
    "Foreign form",
    "survey",
    JSON.stringify(formFields),
    "parents",
    1,
    0,
    null,
    schoolId,
  );
  return id;
}

describe("admin custom forms APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/custom-forms", router: customFormsRouter });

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
    foreignFormId = insertForm(OTHER_SCHOOL, "Foreign form");
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("form_responses", schoolId);
      cleanTable("custom_forms", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage forms and responses with structured envelopes", async () => {
    const emptyListRes = await request(app)
      .get("/api/custom-forms")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });

    const createRes = await request(app)
      .post("/api/custom-forms")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Field Trip RSVP",
        description: "Trip attendance",
        form_type: "rsvp",
        target_audience: "parents",
        fields: formFields,
        is_active: true,
        starts_at: "2027-01-01",
        ends_at: "2027-02-01",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        title: "Field Trip RSVP",
        description: "Trip attendance",
        form_type: "rsvp",
        target_audience: "parents",
        is_active: 1,
        response_count: 0,
        school_id: SCHOOL,
        fields: [
          expect.objectContaining({
            id: "arrival",
            label: "Arrival window",
            type: "select",
            metadata: { audience: "parents" },
          }),
          expect.objectContaining({
            id: "rating",
            type: "rating",
          }),
        ],
      }),
    });
    const formId = String(createRes.body.data.id);

    const filteredRes = await request(app)
      .get("/api/custom-forms?form_type=rsvp&is_active=true")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toEqual([
      expect.objectContaining({ id: formId, form_type: "rsvp" }),
    ]);

    const responseRes = await request(app)
      .post(`/api/custom-forms/${formId}/respond`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        respondent_name: "Ada Parent",
        respondent_email: "ada.parent@example.com",
        answers: {
          arrival: "Morning",
          rating: 5,
        },
      });

    expect(responseRes.status).toBe(201);
    expect(responseRes.body).toEqual({
      status: "success",
      data: { id: expect.any(String) },
    });

    const detailRes = await request(app)
      .get(`/api/custom-forms/${formId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data).toEqual(
      expect.objectContaining({
        id: formId,
        response_count: 1,
        responses: [
          expect.objectContaining({
            respondent_name: "Ada Parent",
            answers: {
              arrival: "Morning",
              rating: 5,
            },
          }),
        ],
      }),
    );

    const updateRes = await request(app)
      .put(`/api/custom-forms/${formId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Field Trip RSVP Updated",
        description: "",
        is_active: 0,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: formId,
        title: "Field Trip RSVP Updated",
        description: null,
        is_active: 0,
        fields: expect.any(Array),
      }),
    });

    const deleteRes = await request(app)
      .delete(`/api/custom-forms/${formId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: formId },
    });

    const deletedDetailRes = await request(app)
      .get(`/api/custom-forms/${formId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deletedDetailRes.status).toBe(404);
  });

  it("denies custom forms to non-admin roles, schoolless admins, and anonymous users", async () => {
    for (const token of [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ]) {
      const [listRes, createRes] = await Promise.all([
        request(app)
          .get("/api/custom-forms")
          .set("Authorization", `Bearer ${token}`),
        request(app)
          .post("/api/custom-forms")
          .set("Authorization", `Bearer ${token}`)
          .send({
            title: "Denied Form",
            fields: formFields,
          }),
      ]);

      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/custom-forms")
      .set("Authorization", `Bearer ${schoollessAdminToken}`);

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped admin access required",
    );

    const anonymousRes = await request(app).get("/api/custom-forms");
    expect(anonymousRes.status).toBe(401);
  });

  it("rejects invalid params, queries, bodies, and empty updates", async () => {
    const [unknownQueryRes, invalidTypeRes, invalidIdRes, emptyUpdateRes] =
      await Promise.all([
        request(app)
          .get("/api/custom-forms?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/custom-forms?form_type=application")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/custom-forms/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/custom-forms/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidTypeRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);

    for (const body of [
      {
        title: "x",
        fields: formFields,
      },
      {
        title: "Invalid Fields",
        fields: [{ label: "Broken", type: "unknown" }],
      },
      {
        title: "Missing Options",
        fields: [{ label: "Choice", type: "select" }],
      },
      {
        title: "Unexpected Body Key",
        fields: formFields,
        unexpected: true,
      },
    ]) {
      const res = await request(app)
        .post("/api/custom-forms")
        .set("Authorization", `Bearer ${adminToken}`)
        .send(body);

      expect(res.status).toBe(400);
    }

    const invalidResponseRes = await request(app)
      .post(`/api/custom-forms/${uuidv4()}/respond`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        answers: {
          valid: true,
          nested: { value: "not allowed" },
        },
      });

    expect(invalidResponseRes.status).toBe(400);
  });

  it("keeps reads, writes, responses, and deletes school-scoped", async () => {
    const [detailRes, updateRes, responseRes, deleteRes] = await Promise.all([
      request(app)
        .get(`/api/custom-forms/${foreignFormId}`)
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .put(`/api/custom-forms/${foreignFormId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "Cross-school update" }),
      request(app)
        .post(`/api/custom-forms/${foreignFormId}/respond`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ answers: { arrival: "Morning" } }),
      request(app)
        .delete(`/api/custom-forms/${foreignFormId}`)
        .set("Authorization", `Bearer ${adminToken}`),
    ]);

    expect(detailRes.status).toBe(404);
    expect(updateRes.status).toBe(404);
    expect(responseRes.status).toBe(404);
    expect(deleteRes.status).toBe(404);
  });
});
