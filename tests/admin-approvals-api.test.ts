import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import approvalsRouter from "../backend/routes/approvals";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-approvals-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-approvals-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-approvals-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminUserId: string;
let adminNoSchoolToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let employeeUserId: string;
let pendingLeaveId: string;
let approvedLeaveId: string;
let submittedApplicationId: string;
let acceptedApplicationId: string;
let foreignLeaveId: string;
let foreignApplicationId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function insertLeave(params: {
  id: string;
  userId: string;
  schoolId: string;
  status: "pending" | "approved" | "rejected";
  approvedBy?: string | null;
}) {
  db.prepare(
    `INSERT INTO leave_requests (
       id, user_id, type, start_date, end_date, status, reason, approved_by,
       school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    params.id,
    params.userId,
    "personal",
    "2026-09-01",
    "2026-09-02",
    params.status,
    "Family appointment",
    params.approvedBy ?? null,
    params.schoolId,
  );
}

function insertApplication(params: {
  id: string;
  schoolId: string;
  status: "submitted" | "accepted" | "rejected";
  email: string;
}) {
  db.prepare(
    `INSERT INTO applications (
       id, student_name, parent_name, email, phone, grade_applying_for,
       status, notes, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    params.id,
    "Alex Applicant",
    "Pat Applicant",
    params.email,
    "555-0303",
    "Grade 4",
    params.status,
    "Admissions approval note",
    params.schoolId,
  );
}

describe("admin approvals APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/approvals", router: approvalsRouter });

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Approvals Admin",
    });
    adminToken = admin.token;
    adminUserId = admin.id;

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

    employeeUserId = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `employee@${EMAIL_DOMAIN}`,
      name: "Employee Teacher",
    }).id;
    const foreignEmployeeId = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-employee@${EMAIL_DOMAIN}`,
    }).id;

    pendingLeaveId = uuidv4();
    approvedLeaveId = uuidv4();
    submittedApplicationId = uuidv4();
    acceptedApplicationId = uuidv4();
    foreignLeaveId = uuidv4();
    foreignApplicationId = uuidv4();

    insertLeave({
      id: pendingLeaveId,
      userId: employeeUserId,
      schoolId: SCHOOL,
      status: "pending",
    });
    insertLeave({
      id: approvedLeaveId,
      userId: employeeUserId,
      schoolId: SCHOOL,
      status: "approved",
      approvedBy: adminUserId,
    });
    insertApplication({
      id: submittedApplicationId,
      schoolId: SCHOOL,
      status: "submitted",
      email: `submitted-app@${EMAIL_DOMAIN}`,
    });
    insertApplication({
      id: acceptedApplicationId,
      schoolId: SCHOOL,
      status: "accepted",
      email: `accepted-app@${EMAIL_DOMAIN}`,
    });
    insertLeave({
      id: foreignLeaveId,
      userId: foreignEmployeeId,
      schoolId: OTHER_SCHOOL,
      status: "pending",
    });
    insertApplication({
      id: foreignApplicationId,
      schoolId: OTHER_SCHOOL,
      status: "submitted",
      email: `foreign-app@${EMAIL_DOMAIN}`,
    });
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("audit_logs", schoolId);
      cleanTable("leave_requests", schoolId);
      cleanTable("applications", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("lists normalized approval rows and supports server filters", async () => {
    const listRes = await request(app)
      .get("/api/approvals")
      .set(authHeader(adminToken));

    expect(listRes.status).toBe(200);
    expect(listRes.body).not.toHaveProperty("results");
    expect(listRes.body).toEqual({
      status: "success",
      data: expect.arrayContaining([
        expect.objectContaining({
          entity_id: pendingLeaveId,
          type: "leave",
          status: "pending",
          source_status: "pending",
          requested_by: employeeUserId,
          requested_by_name: "Employee Teacher",
        }),
        expect.objectContaining({
          entity_id: approvedLeaveId,
          type: "leave",
          status: "approved",
          source_status: "approved",
          decided_by: adminUserId,
        }),
        expect.objectContaining({
          entity_id: submittedApplicationId,
          type: "application",
          status: "pending",
          source_status: "submitted",
        }),
        expect.objectContaining({
          entity_id: acceptedApplicationId,
          type: "application",
          status: "approved",
          source_status: "accepted",
        }),
      ]),
    });

    const pendingApplicationsRes = await request(app)
      .get("/api/approvals?status=pending&type=application")
      .set(authHeader(adminToken));

    expect(pendingApplicationsRes.status).toBe(200);
    expect(pendingApplicationsRes.body).toEqual({
      status: "success",
      data: [
        expect.objectContaining({
          entity_id: submittedApplicationId,
          type: "application",
          status: "pending",
        }),
      ],
    });
  });

  it("processes leave and application approvals through the existing action route", async () => {
    const leaveRes = await request(app)
      .post(`/api/approvals/leave/${pendingLeaveId}`)
      .set(authHeader(adminToken))
      .send({ decision: "approved", reason: "Coverage arranged" });

    expect(leaveRes.status).toBe(200);
    expect(leaveRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        entity_id: pendingLeaveId,
        type: "leave",
        status: "approved",
        source_status: "approved",
        decided_by: adminUserId,
      }),
    });

    const leaveRow = db
      .prepare(
        "SELECT status, approved_by FROM leave_requests WHERE id = ? AND school_id = ?",
      )
      .get(pendingLeaveId, SCHOOL) as
      | { status: string; approved_by: string | null }
      | undefined;
    expect(leaveRow).toEqual({
      status: "approved",
      approved_by: adminUserId,
    });

    const applicationRes = await request(app)
      .post(`/api/approvals/application/${submittedApplicationId}`)
      .set(authHeader(adminToken))
      .send({ decision: "rejected", reason: "Capacity limit reached" });

    expect(applicationRes.status).toBe(200);
    expect(applicationRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        entity_id: submittedApplicationId,
        type: "application",
        status: "rejected",
        source_status: "rejected",
      }),
    });

    const applicationRow = db
      .prepare(
        "SELECT status FROM applications WHERE id = ? AND school_id = ?",
      )
      .get(submittedApplicationId, SCHOOL) as { status: string } | undefined;
    expect(applicationRow?.status).toBe("rejected");

    const auditCount = db
      .prepare(
        "SELECT COUNT(*) AS count FROM audit_logs WHERE school_id = ? AND action = 'APPROVAL'",
      )
      .get(SCHOOL) as { count: number };
    expect(auditCount.count).toBeGreaterThanOrEqual(2);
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
        .get("/api/approvals")
        .set(authHeader(token));
      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/approvals")
      .set(authHeader(adminNoSchoolToken));
    expect(schoollessRes.status).toBe(403);
    expect(String(schoollessRes.body.message)).toContain(
      "School-scoped access required",
    );
  });

  it("rejects invalid inputs and cross-school records", async () => {
    const badQueryRes = await request(app)
      .get("/api/approvals?unexpected=1")
      .set(authHeader(adminToken));
    expect(badQueryRes.status).toBe(400);

    const badStatusRes = await request(app)
      .get("/api/approvals?status=submitted")
      .set(authHeader(adminToken));
    expect(badStatusRes.status).toBe(400);

    const badTypeRes = await request(app)
      .post(`/api/approvals/budget/${uuidv4()}`)
      .set(authHeader(adminToken))
      .send({ decision: "approved" });
    expect(badTypeRes.status).toBe(400);

    const badIdRes = await request(app)
      .post("/api/approvals/leave/not-a-uuid")
      .set(authHeader(adminToken))
      .send({ decision: "approved" });
    expect(badIdRes.status).toBe(400);

    const badBodyRes = await request(app)
      .post(`/api/approvals/leave/${approvedLeaveId}`)
      .set(authHeader(adminToken))
      .send({ decision: "approve", unexpected: "field" });
    expect(badBodyRes.status).toBe(400);

    for (const [type, id] of [
      ["leave", foreignLeaveId],
      ["application", foreignApplicationId],
    ] as const) {
      const res = await request(app)
        .post(`/api/approvals/${type}/${id}`)
        .set(authHeader(adminToken))
        .send({ decision: "approved" });
      expect(res.status).toBe(404);
    }
  });
});
