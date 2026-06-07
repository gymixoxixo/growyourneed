import request from "supertest";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import exportsRouter from "../backend/routes/exports";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-admin-exports-school";
const OTHER_SCHOOL = "test-admin-exports-other-school";

let app: ReturnType<typeof buildApp>;
let adminToken = "";
let adminId = "";
let teacherToken = "";

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function seedStudent(name: string, schoolId = SCHOOL): void {
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Grade 9', 'active', ?)`,
  ).run(uuidv4(), name, `${name.toLowerCase().replace(/\s+/g, "-")}@test.edu`, schoolId);
}

function seedAuditLog(action: string, schoolId = SCHOOL): void {
  db.prepare(
    `INSERT INTO audit_logs (
       id,
       user_id,
       action,
       entity_type,
       entity_id,
       details,
       school_id
     ) VALUES (?, ?, ?, 'SESSION', NULL, ?, ?)`,
  ).run(uuidv4(), adminId, action, `${action} details`, schoolId);
}

describe("admin exports API", () => {
  beforeAll(() => {
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "exports-admin@test.edu",
      name: "Exports Admin",
    });
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "exports-teacher@test.edu",
      name: "Exports Teacher",
    });
    adminToken = admin.token;
    adminId = admin.id;
    teacherToken = teacher.token;
    app = buildApp({ path: "/api/exports", router: exportsRouter });
  });

  afterAll(() => {
    cleanTable("audit_logs", SCHOOL);
    cleanTable("students", SCHOOL);
    cleanTable("users", SCHOOL);
    cleanTable("audit_logs", OTHER_SCHOOL);
    cleanTable("students", OTHER_SCHOOL);
  });

  it("exports selected school data as authenticated CSV and logs the export", async () => {
    seedStudent("Ada Lovelace");
    seedStudent("Other School Student", OTHER_SCHOOL);

    const res = await request(app)
      .get("/api/exports/students")
      .set(authHeader(adminToken));

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.headers["content-disposition"]).toContain("students-export.csv");
    expect(res.text).toContain("id,name,email,grade,status");
    expect(res.text).toContain("Ada Lovelace");
    expect(res.text).not.toContain("Other School Student");

    const audit = db
      .prepare(
        "SELECT details FROM audit_logs WHERE school_id = ? AND action = 'EXPORT' AND entity_type = 'STUDENTS' ORDER BY created_at DESC LIMIT 1",
      )
      .get(SCHOOL) as { details: string | null } | undefined;
    expect(audit?.details).toBe("Exported 1 students records");
  });

  it("supports the advertised full activity export type", async () => {
    seedAuditLog("LOGIN");
    seedAuditLog("OTHER_SCHOOL_LOGIN", OTHER_SCHOOL);

    const res = await request(app)
      .get("/api/exports/all")
      .set(authHeader(adminToken));

    expect(res.status).toBe(200);
    expect(res.headers["content-disposition"]).toContain(
      "activity-log-export.csv",
    );
    expect(res.text).toContain("id,user_id,user_name,action");
    expect(res.text).toContain("LOGIN");
    expect(res.text).not.toContain("OTHER_SCHOOL_LOGIN");
  });

  it("returns a header-only CSV for empty exports", async () => {
    const res = await request(app)
      .get("/api/exports/invoices")
      .set(authHeader(adminToken));

    expect(res.status).toBe(200);
    expect(res.text).toBe(
      "id,invoice_number,type,student_id,vendor_name,amount,status,due_date,description,school_id,created_at,updated_at",
    );
  });

  it("restricts exports to school admins and validates export types", async () => {
    const teacherRes = await request(app)
      .get("/api/exports/students")
      .set(authHeader(teacherToken));

    expect(teacherRes.status).toBe(403);

    const invalidTypeRes = await request(app)
      .get("/api/exports/secrets")
      .set(authHeader(adminToken));

    expect(invalidTypeRes.status).toBe(400);
  });

  it("imports users with policy-compliant one-time passwords instead of a shared default", async () => {
    const generatedEmail = `generated-import-${uuidv4()}@test.edu`;
    const suppliedEmail = `supplied-import-${uuidv4()}@test.edu`;
    const suppliedPassword = "SuppliedPass123!";
    const csv = [
      "name,email,role,password",
      `Generated Import,${generatedEmail},teacher,`,
      `Supplied Import,${suppliedEmail},student,${suppliedPassword}`,
    ].join("\n");

    const res = await request(app)
      .post("/api/exports/import/users")
      .set(authHeader(adminToken))
      .send({ csv });

    expect(res.status).toBe(201);
    expect(res.body.data.imported).toBe(2);
    expect(res.body.data.skipped).toBe(0);
    expect(res.body.data.errors).toEqual([]);
    expect(res.body.data.temporary_credentials).toHaveLength(1);
    expect(res.body.data.temporary_credentials[0].email).toBe(generatedEmail);
    expect(res.body.data.temporary_credentials[0].temporary_password).not.toBe(
      "changeme123",
    );

    const generatedUser = db
      .prepare("SELECT password FROM users WHERE email = ? AND school_id = ?")
      .get(generatedEmail, SCHOOL) as { password: string } | undefined;
    const suppliedUser = db
      .prepare("SELECT password FROM users WHERE email = ? AND school_id = ?")
      .get(suppliedEmail, SCHOOL) as { password: string } | undefined;

    expect(generatedUser).toBeDefined();
    expect(suppliedUser).toBeDefined();
    expect(
      bcrypt.compareSync(
        res.body.data.temporary_credentials[0].temporary_password,
        generatedUser?.password ?? "",
      ),
    ).toBe(true);
    expect(bcrypt.compareSync("changeme123", generatedUser?.password ?? "")).toBe(
      false,
    );
    expect(bcrypt.compareSync(suppliedPassword, suppliedUser?.password ?? "")).toBe(
      true,
    );
  });
});
