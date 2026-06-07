import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import complianceRouter from "../backend/routes/admin/compliance";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-compliance-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-compliance-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-compliance-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let foreignReportId: string;
let foreignAdminId: string;

describe("admin compliance APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/admin/compliance", router: complianceRouter });

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Compliance Admin",
    });
    adminToken = admin.token;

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

    foreignAdminId = createTestUser({
      role: "admin",
      school_id: OTHER_SCHOOL,
      email: `foreign-admin@${EMAIL_DOMAIN}`,
    }).id;
    foreignReportId = uuidv4();
    db.prepare(
      `INSERT INTO compliance_exports (
         id, report_type, report_year, status, file_url, generated_by, notes,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignReportId,
      "staff_roster",
      "2026",
      "generated",
      null,
      foreignAdminId,
      null,
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("compliance_exports", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to list types, generate reports, list filters, and submit", async () => {
    const typesRes = await request(app)
      .get("/api/admin/compliance/report-types")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(typesRes.status).toBe(200);
    expect(typesRes.body).toEqual({
      status: "success",
      data: expect.arrayContaining([
        "enrollment_census",
        "attendance_summary",
        "staff_roster",
      ]),
    });

    const emptyListRes = await request(app)
      .get("/api/admin/compliance")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });

    const generateRes = await request(app)
      .post("/api/admin/compliance/generate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        report_type: "enrollment_census",
        report_year: "2026",
        notes: "State census",
      });

    expect(generateRes.status).toBe(201);
    expect(generateRes.body).toEqual({
      status: "success",
      data: {
        report: expect.objectContaining({
          report_type: "enrollment_census",
          report_year: "2026",
          status: "generated",
          notes: "State census",
          school_id: SCHOOL,
          generated_by_name: "Compliance Admin",
        }),
        report_data: expect.any(Array),
      },
    });

    const reportId = String(generateRes.body.data.report.id);
    const filteredRes = await request(app)
      .get("/api/admin/compliance?status=generated&report_type=enrollment_census")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toEqual([
      expect.objectContaining({ id: reportId, status: "generated" }),
    ]);

    const submitRes = await request(app)
      .patch(`/api/admin/compliance/${reportId}/submit`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(submitRes.status).toBe(200);
    expect(submitRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: reportId,
        status: "submitted",
        submitted_at: expect.any(String),
        school_id: SCHOOL,
      }),
    });

    const submittedFilterRes = await request(app)
      .get("/api/admin/compliance?status=submitted")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(submittedFilterRes.status).toBe(200);
    expect(submittedFilterRes.body.data).toEqual([
      expect.objectContaining({
        id: reportId,
        report_type: "enrollment_census",
        status: "submitted",
      }),
    ]);
  });

  it("denies compliance endpoints to non-admin roles and schoolless admins", async () => {
    for (const token of [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ]) {
      const res = await request(app)
        .get("/api/admin/compliance")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(403);
    }

    const noSchoolRes = await request(app)
      .get("/api/admin/compliance/report-types")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);

    expect(noSchoolRes.status).toBe(403);
    expect(noSchoolRes.body.message).toContain(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid compliance queries, params, and generation bodies", async () => {
    const [
      invalidQueryRes,
      invalidStatusRes,
      invalidTypesQueryRes,
      invalidTypeRes,
      invalidYearRes,
      invalidGenerateBodyRes,
      invalidParamRes,
      invalidSubmitBodyRes,
    ] = await Promise.all([
        request(app)
          .get("/api/admin/compliance?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/admin/compliance?status=done")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/admin/compliance/report-types?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .post("/api/admin/compliance/generate")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ report_type: "general", report_year: "2026" }),
        request(app)
          .post("/api/admin/compliance/generate")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ report_type: "staff_roster", report_year: "26" }),
        request(app)
          .post("/api/admin/compliance/generate")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            report_type: "staff_roster",
            report_year: "2026",
            extra: "nope",
          }),
        request(app)
          .patch("/api/admin/compliance/not-a-uuid/submit")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
        request(app)
          .patch(`/api/admin/compliance/${uuidv4()}/submit`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ status: "submitted" }),
      ]);

    expect(invalidQueryRes.status).toBe(400);
    expect(invalidStatusRes.status).toBe(400);
    expect(invalidTypesQueryRes.status).toBe(400);
    expect(invalidTypeRes.status).toBe(400);
    expect(invalidYearRes.status).toBe(400);
    expect(invalidGenerateBodyRes.status).toBe(400);
    expect(invalidParamRes.status).toBe(400);
    expect(invalidSubmitBodyRes.status).toBe(400);
  });

  it("keeps compliance submit operations scoped to the admin school", async () => {
    const res = await request(app)
      .patch(`/api/admin/compliance/${foreignReportId}/submit`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(res.status).toBe(404);
  });
});
