import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import recruitmentRouter from "../backend/routes/recruitment";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-recruitment-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-recruitment-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-recruitment-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let foreignPostingId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function recruitmentPayload(
  overrides: Partial<{
    job_title: string;
    department: string;
    status: "open" | "closed" | "on-hold" | "filled";
    description: string;
    requirements: string;
    salary_range: string;
    deadline: string;
  }> = {},
) {
  return {
    job_title: "Mathematics Teacher",
    department: "Academics",
    status: "open" as const,
    description: "Teach middle-school mathematics.",
    requirements: "Teaching certificate",
    salary_range: "50000-70000",
    deadline: "2026-08-15",
    ...overrides,
  };
}

describe("admin recruitment APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/recruitment", router: recruitmentRouter });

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
      is_super_admin: 1,
      email: `provider@${EMAIL_DOMAIN}`,
    }).token;

    foreignPostingId = uuidv4();
    db.prepare(
      `INSERT INTO recruitment (
         id, job_title, department, description, requirements, salary_range,
         deadline, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignPostingId,
      "Foreign Posting",
      "Academics",
      "Other school posting",
      "Other requirements",
      null,
      null,
      "open",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("recruitment", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows school admins to manage recruitment postings with exact envelopes", async () => {
    const emptyListRes = await request(app)
      .get("/api/recruitment")
      .set(authHeader(adminToken));

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });
    expect(emptyListRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/recruitment")
      .set(authHeader(adminToken))
      .send(recruitmentPayload({ department: "", requirements: "" }));

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        job_title: "Mathematics Teacher",
        department: null,
        requirements: null,
        status: "open",
        school_id: SCHOOL,
      }),
    });
    const postingId = String(createRes.body.data.id);

    const updateRes = await request(app)
      .put(`/api/recruitment/${postingId}`)
      .set(authHeader(adminToken))
      .send({
        department: "STEM",
        status: "on-hold",
        deadline: "",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: postingId,
        job_title: "Mathematics Teacher",
        department: "STEM",
        status: "on-hold",
        deadline: null,
      }),
    });

    const filteredRes = await request(app)
      .get("/api/recruitment")
      .query({ status: "on-hold", search: "Math" })
      .set(authHeader(adminToken));

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id: postingId })],
    });

    const getRes = await request(app)
      .get(`/api/recruitment/${postingId}`)
      .set(authHeader(adminToken));
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.id).toBe(postingId);

    const deleteRes = await request(app)
      .delete(`/api/recruitment/${postingId}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: postingId },
    });
  });

  it("denies all recruitment routes to non-admin roles and schoolless admins", async () => {
    for (const token of [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ]) {
      const [listRes, createRes, deleteRes] = await Promise.all([
        request(app).get("/api/recruitment").set(authHeader(token)),
        request(app)
          .post("/api/recruitment")
          .set(authHeader(token))
          .send(recruitmentPayload()),
        request(app)
          .delete(`/api/recruitment/${uuidv4()}`)
          .set(authHeader(token)),
      ]);

      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
      expect(deleteRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/recruitment")
      .set(authHeader(schoollessAdminToken));

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid query, UUID, body, status, and empty update payloads", async () => {
    const [unknownQueryRes, invalidStatusRes, invalidIdRes, emptyUpdateRes] =
      await Promise.all([
        request(app)
          .get("/api/recruitment?unexpected=1")
          .set(authHeader(adminToken)),
        request(app)
          .get("/api/recruitment?status=draft")
          .set(authHeader(adminToken)),
        request(app)
          .get("/api/recruitment/not-a-uuid")
          .set(authHeader(adminToken)),
        request(app)
          .put(`/api/recruitment/${uuidv4()}`)
          .set(authHeader(adminToken))
          .send({}),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidStatusRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);

    const unknownBodyRes = await request(app)
      .post("/api/recruitment")
      .set(authHeader(adminToken))
      .send({
        ...recruitmentPayload(),
        unexpected: true,
      });

    expect(unknownBodyRes.status).toBe(400);

    const invalidCreateRes = await request(app)
      .post("/api/recruitment")
      .set(authHeader(adminToken))
      .send({
        ...recruitmentPayload(),
        status: "draft",
      });

    expect(invalidCreateRes.status).toBe(400);

    const impossibleCreateDeadlineRes = await request(app)
      .post("/api/recruitment")
      .set(authHeader(adminToken))
      .send({
        ...recruitmentPayload(),
        deadline: "2026-02-31",
      });

    expect(impossibleCreateDeadlineRes.status).toBe(400);
    expect(String(impossibleCreateDeadlineRes.body.message)).toContain(
      "Invalid recruitment deadline",
    );

    const impossibleUpdateDeadlineRes = await request(app)
      .put(`/api/recruitment/${uuidv4()}`)
      .set(authHeader(adminToken))
      .send({ deadline: "2026-06-31" });

    expect(impossibleUpdateDeadlineRes.status).toBe(400);
    expect(String(impossibleUpdateDeadlineRes.body.message)).toContain(
      "Invalid recruitment deadline",
    );
  });

  it("keeps recruitment reads, updates, and deletes school-scoped", async () => {
    const [readRes, updateRes, deleteRes] = await Promise.all([
      request(app)
        .get(`/api/recruitment/${foreignPostingId}`)
        .set(authHeader(adminToken)),
      request(app)
        .put(`/api/recruitment/${foreignPostingId}`)
        .set(authHeader(adminToken))
        .send({ status: "closed" }),
      request(app)
        .delete(`/api/recruitment/${foreignPostingId}`)
        .set(authHeader(adminToken)),
    ]);

    expect(readRes.status).toBe(404);
    expect(updateRes.status).toBe(404);
    expect(deleteRes.status).toBe(404);
  });
});
