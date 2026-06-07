import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import customReportsRouter from "../backend/routes/custom-reports";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-custom-reports-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-custom-reports-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-custom-reports-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let foreignReportId: string;

function insertStudent(schoolId: string, name: string, status = "active") {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO students (
      id, name, email, grade, status, school_id
    ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    name,
    `${name.toLowerCase().replace(/\s+/g, "-")}@${schoolId}.${EMAIL_DOMAIN}`,
    "10",
    status,
    schoolId,
  );
  return id;
}

function insertReport(schoolId: string, name: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO custom_reports (
      id, name, description, query_type, config_json, author, school_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    name,
    null,
    "tabular",
    JSON.stringify({
      dataset: "students",
      columns: ["name", "status"],
      filters: { status: "active" },
      sort_by: "name",
      sort_dir: "asc",
      limit: 20,
    }),
    "Fixture",
    schoolId,
  );
  return id;
}

describe("admin custom reports APIs", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/custom-reports",
      router: customReportsRouter,
    });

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

    insertStudent(SCHOOL, "Ada Report");
    insertStudent(SCHOOL, "Inactive Report", "inactive");
    insertStudent(OTHER_SCHOOL, "Foreign Report");
    foreignReportId = insertReport(OTHER_SCHOOL, "Foreign Report");
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("custom_reports", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to create, read, run, export, update, and delete reports", async () => {
    const emptyListRes = await request(app)
      .get("/api/custom-reports")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });

    const createRes = await request(app)
      .post("/api/custom-reports")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Active Students",
        description: "Students by status",
        config_json: {
          dataset: "students",
          columns: ["name", "status"],
          filters: { status: "active" },
          sort_by: "name",
          sort_dir: "asc",
          limit: 10,
        },
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        name: "Active Students",
        description: "Students by status",
        query_type: "tabular",
        school_id: SCHOOL,
        config_json: {
          dataset: "students",
          columns: ["name", "status"],
          filters: { status: "active" },
          sort_by: "name",
          sort_dir: "asc",
          limit: 10,
        },
      }),
    });
    const reportId = String(createRes.body.data.id);

    const detailRes = await request(app)
      .get(`/api/custom-reports/${reportId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: reportId,
        name: "Active Students",
      }),
    });

    const runRes = await request(app)
      .post(`/api/custom-reports/${reportId}/run`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(runRes.status).toBe(200);
    expect(runRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        row_count: 1,
        from_cache: false,
        last_run_at: expect.any(String),
        rows: [{ name: "Ada Report", status: "active" }],
      }),
    });

    const cachedRunRes = await request(app)
      .post(`/api/custom-reports/${reportId}/run?use_cache=true`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(cachedRunRes.status).toBe(200);
    expect(cachedRunRes.body.data).toEqual(
      expect.objectContaining({
        row_count: 1,
        from_cache: true,
        rows: [{ name: "Ada Report", status: "active" }],
      }),
    );

    const exportRes = await request(app)
      .get(`/api/custom-reports/${reportId}/export`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(exportRes.status).toBe(200);
    expect(exportRes.headers["content-type"]).toContain("text/csv");
    expect(exportRes.text).toContain("name,status");
    expect(exportRes.text).toContain("Ada Report,active");
    expect(exportRes.text).not.toContain("Foreign Report");

    const updateRes = await request(app)
      .put(`/api/custom-reports/${reportId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Active Students Updated",
        description: "",
        query_type: "chart",
        config_json: {
          dataset: "students",
          columns: ["grade", "status"],
          filters: { status: "active" },
          group_by: "grade",
          sort_by: "grade",
          sort_dir: "desc",
          limit: 5,
        },
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: reportId,
        name: "Active Students Updated",
        description: null,
        query_type: "chart",
        config_json: expect.objectContaining({
          group_by: "grade",
          sort_dir: "desc",
        }),
      }),
    });

    const deleteRes = await request(app)
      .delete(`/api/custom-reports/${reportId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: reportId },
    });

    const deletedDetailRes = await request(app)
      .get(`/api/custom-reports/${reportId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deletedDetailRes.status).toBe(404);
  });

  it("denies custom reports to non-admin roles, schoolless admins, and anonymous users", async () => {
    for (const token of [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ]) {
      const [listRes, createRes] = await Promise.all([
        request(app)
          .get("/api/custom-reports")
          .set("Authorization", `Bearer ${token}`),
        request(app)
          .post("/api/custom-reports")
          .set("Authorization", `Bearer ${token}`)
          .send({
            name: "Denied",
            config_json: {
              dataset: "students",
              columns: ["name"],
            },
          }),
      ]);

      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/custom-reports")
      .set("Authorization", `Bearer ${schoollessAdminToken}`);

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped admin access required",
    );

    const anonymousRes = await request(app).get("/api/custom-reports");
    expect(anonymousRes.status).toBe(401);
  });

  it("rejects invalid params, queries, and report configs", async () => {
    const [unknownQueryRes, invalidIdRes, invalidRunQueryRes] =
      await Promise.all([
        request(app)
          .get("/api/custom-reports?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/custom-reports/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .post(`/api/custom-reports/${uuidv4()}/run?unexpected=1`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(unknownQueryRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(invalidRunQueryRes.status).toBe(400);

    for (const body of [
      {
        name: "Bad Dataset",
        config_json: { dataset: "unknown", columns: ["name"] },
      },
      {
        name: "Bad Student Column",
        config_json: { dataset: "students", columns: ["enrollment_date"] },
      },
      {
        name: "Bad Filter",
        config_json: {
          dataset: "students",
          columns: ["name"],
          filters: { email: "ada@example.com" },
        },
      },
      {
        name: "Bad Sort",
        config_json: {
          dataset: "students",
          columns: ["name"],
          sort_by: "enrollment_date",
        },
      },
      {
        name: "Bad Limit",
        config_json: {
          dataset: "students",
          columns: ["name"],
          limit: 5000,
        },
      },
      {
        name: "Unknown Field",
        config_json: { dataset: "students", columns: ["name"] },
        unexpected: true,
      },
    ]) {
      const res = await request(app)
        .post("/api/custom-reports")
        .set("Authorization", `Bearer ${adminToken}`)
        .send(body);

      expect(res.status).toBe(400);
    }
  });

  it("keeps custom reports school-scoped for reads, writes, runs, and exports", async () => {
    const [detailRes, updateRes, runRes, exportRes, deleteRes] =
      await Promise.all([
        request(app)
          .get(`/api/custom-reports/${foreignReportId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/custom-reports/${foreignReportId}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            name: "Cross School Update",
            config_json: {
              dataset: "students",
              columns: ["name"],
            },
          }),
        request(app)
          .post(`/api/custom-reports/${foreignReportId}/run`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get(`/api/custom-reports/${foreignReportId}/export`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .delete(`/api/custom-reports/${foreignReportId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(detailRes.status).toBe(404);
    expect(updateRes.status).toBe(404);
    expect(runRes.status).toBe(404);
    expect(exportRes.status).toBe(404);
    expect(deleteRes.status).toBe(404);
  });
});
