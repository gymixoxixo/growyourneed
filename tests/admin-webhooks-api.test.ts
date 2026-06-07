import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import webhooksRouter from "../backend/routes/webhooks";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-webhooks-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-webhooks-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-webhooks-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let individualToken: string;
let foreignWebhookId: string;

interface CountRow {
  count: number;
}

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function seedWebhook(schoolId: string, name: string, url: string): string {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO webhooks (
       id, name, url, secret, events, is_active, school_id
     ) VALUES (?, ?, ?, ?, ?, 1, ?)`,
  ).run(
    id,
    name,
    url,
    "test-secret",
    JSON.stringify(["student.created"]),
    schoolId,
  );
  return id;
}

describe("admin webhooks API hardening", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/webhooks", router: webhooksRouter });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    schoollessAdminToken = createTestUser({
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
    individualToken = createTestUser({
      role: "individual",
      school_id: null,
      individual_account_id: `test-individual-webhooks-${RUN_ID}`,
      email: `individual@${EMAIL_DOMAIN}`,
    }).token;

    foreignWebhookId = seedWebhook(
      OTHER_SCHOOL,
      "Foreign Endpoint",
      `http://127.0.0.1:65535/foreign-${RUN_ID}`,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("webhook_deliveries", schoolId);
      cleanTable("webhooks", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("creates, lists, updates, and deletes school-scoped webhooks with exact envelopes", async () => {
    const createRes = await request(app)
      .post("/api/webhooks")
      .set(authHeader(adminToken))
      .send({
        name: "Student Sync",
        url: `http://127.0.0.1:65535/student-sync-${RUN_ID}`,
        events: ["student.created"],
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        name: "Student Sync",
        is_active: true,
        school_id: SCHOOL,
        events: ["student.created"],
      }),
    });

    const id = String(createRes.body.data.id);

    const listRes = await request(app)
      .get("/api/webhooks")
      .set(authHeader(adminToken));

    expect(listRes.status).toBe(200);
    expect(listRes.body).toEqual({
      status: "success",
      data: [
        expect.objectContaining({
          id,
          school_id: SCHOOL,
        }),
      ],
    });
    expect(listRes.body.data).not.toContainEqual(
      expect.objectContaining({ id: foreignWebhookId }),
    );

    const updateRes = await request(app)
      .put(`/api/webhooks/${id}`)
      .set(authHeader(adminToken))
      .send({
        is_active: false,
        events: ["invoice.paid"],
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id,
        is_active: false,
        events: ["invoice.paid"],
      }),
    );

    db.prepare(
      `INSERT INTO webhook_deliveries (
         id, webhook_id, event, payload, status, school_id
       ) VALUES (?, ?, 'invoice.paid', '{}', 'success', ?)`,
    ).run(uuidv4(), id, SCHOOL);

    const deleteRes = await request(app)
      .delete(`/api/webhooks/${id}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ status: "success", data: { id } });

    const deliveryCount = db
      .prepare(
        "SELECT COUNT(*) as count FROM webhook_deliveries WHERE webhook_id = ? AND school_id = ?",
      )
      .get(id, SCHOOL) as CountRow;
    expect(deliveryCount.count).toBe(0);
  });

  it("denies non-admin roles and schoolless admins", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
      individualToken,
    ]) {
      const res = await request(app)
        .get("/api/webhooks")
        .set(authHeader(token));

      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/webhooks")
      .set(authHeader(schoollessAdminToken));

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toBe(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid queries, params, bodies, empty updates, and cross-school records", async () => {
    const [unknownQueryRes, invalidIdRes, emptyUpdateRes, crossSchoolRes] =
      await Promise.all([
        request(app)
          .get("/api/webhooks?preview=true")
          .set(authHeader(adminToken)),
        request(app)
          .get("/api/webhooks/not-a-uuid")
          .set(authHeader(adminToken)),
        request(app)
          .put(`/api/webhooks/${uuidv4()}`)
          .set(authHeader(adminToken))
          .send({}),
        request(app)
          .get(`/api/webhooks/${foreignWebhookId}`)
          .set(authHeader(adminToken)),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);
    expect(crossSchoolRes.status).toBe(404);

    const invalidBodyRes = await request(app)
      .post("/api/webhooks")
      .set(authHeader(adminToken))
      .send({
        name: "Bad Endpoint",
        url: "ftp://example.com/hook",
        events: ["student.created"],
        unexpected: true,
      });

    expect(invalidBodyRes.status).toBe(400);

    const invalidDeliveryQueryRes = await request(app)
      .get(`/api/webhooks/${foreignWebhookId}/deliveries?extra=1`)
      .set(authHeader(adminToken));

    expect(invalidDeliveryQueryRes.status).toBe(400);
  });
});
