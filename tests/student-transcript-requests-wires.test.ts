import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentTranscriptRequestsRouter from "../backend/routes/student/transcript-requests";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-transcript-requests";
const OTHER_SCHOOL = "test-student-transcript-requests-other";

let app: ReturnType<typeof buildApp>;

function seedSchool(id: string) {
  db.prepare(
    `INSERT OR IGNORE INTO schools (
       id,
       name,
       slug,
       tenant_type,
       plan,
       status,
       admin_email
     ) VALUES (?, ?, ?, 'school', 'starter', 'active', ?)`,
  ).run(id, id, id, `${id}@example.com`);
}

function createStudentWorkspace(email: string, schoolId = SCHOOL) {
  seedSchool(schoolId);
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name: "Transcript Student",
  });
  const studentId = uuidv4();
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Grade 12', 'active', ?)`,
  ).run(studentId, user.name, email, schoolId);

  return { user, studentId };
}

function seedTranscriptRequest(
  studentId: string,
  schoolId: string,
  purpose: string,
  status: "pending" | "processing" | "ready" | "delivered" = "pending",
) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO transcript_requests (
       id,
       student_id,
       purpose,
       status,
       notes,
       school_id
     ) VALUES (?, ?, ?, ?, 'Seeded note', ?)`,
  ).run(id, studentId, purpose, status, schoolId);
  return id;
}

describe("student transcript request wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/transcript-requests",
      router: studentTranscriptRequestsRouter,
    });
  });

  afterEach(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM transcript_requests WHERE school_id = ?").run(
        schoolId,
      );
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("creates and lists only the signed-in student's transcript requests", async () => {
    const { user, studentId } = createStudentWorkspace(
      `transcript-${uuidv4()}@example.com`,
    );
    const otherStudentId = uuidv4();
    db.prepare(
      `INSERT INTO students (
         id,
         name,
         email,
         grade,
         status,
         school_id
       ) VALUES (?, 'Other Student', ?, 'Grade 12', 'active', ?)`,
    ).run(otherStudentId, `other-${uuidv4()}@example.com`, SCHOOL);
    seedTranscriptRequest(otherStudentId, SCHOOL, "Other student request");

    const otherSchool = createStudentWorkspace(
      `foreign-transcript-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );
    seedTranscriptRequest(
      otherSchool.studentId,
      OTHER_SCHOOL,
      "Other school request",
    );

    const createRes = await request(app)
      .post("/api/student/transcript-requests")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        purpose: "  College application  ",
        notes: "",
      });

    expect(createRes.status).toBe(201);
    const createdRequestId = createRes.body.data.id as string;
    const createdAt = createRes.body.data.created_at as string;
    const updatedAt = createRes.body.data.updated_at as string;

    expect(createdRequestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(createdAt).toMatch(/^\d{4}-\d{2}-\d{2}/);
    expect(updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}/);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: createdRequestId,
        student_id: studentId,
        student_name: "Transcript Student",
        purpose: "College application",
        status: "pending",
        notes: null,
        school_id: SCHOOL,
        created_at: createdAt,
        updated_at: updatedAt,
      }),
    });

    const listRes = await request(app)
      .get("/api/student/transcript-requests")
      .set("Authorization", `Bearer ${user.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: createRes.body.data.id,
        student_id: studentId,
        student_name: "Transcript Student",
        purpose: "College application",
        status: "pending",
        notes: null,
        school_id: SCHOOL,
      }),
    );
  });

  it("validates create payloads strictly", async () => {
    const { user } = createStudentWorkspace(
      `transcript-validate-${uuidv4()}@example.com`,
    );

    const unsupportedListQuery = await request(app)
      .get("/api/student/transcript-requests?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedListQuery.status).toBe(400);

    const unsupportedCreateQuery = await request(app)
      .post("/api/student/transcript-requests?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ purpose: "Valid request" });

    expect(unsupportedCreateQuery.status).toBe(400);

    const emptyPurpose = await request(app)
      .post("/api/student/transcript-requests")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ purpose: "   " });

    expect(emptyPurpose.status).toBe(400);

    const longPurpose = await request(app)
      .post("/api/student/transcript-requests")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ purpose: "x".repeat(501) });

    expect(longPurpose.status).toBe(400);

    const extraField = await request(app)
      .post("/api/student/transcript-requests")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        purpose: "Valid request",
        status: "ready",
      });

    expect(extraField.status).toBe(400);
  });

  it("enforces student role and handles missing active student identity truthfully", async () => {
    seedSchool(SCHOOL);
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `transcript-admin-${uuidv4()}@example.com`,
    });
    const studentUserOnly = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `transcript-user-only-${uuidv4()}@example.com`,
    });

    const adminRes = await request(app)
      .get("/api/student/transcript-requests")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const missingList = await request(app)
      .get("/api/student/transcript-requests")
      .set("Authorization", `Bearer ${studentUserOnly.token}`);

    expect(missingList.status).toBe(200);
    expect(missingList.body.data).toEqual([]);

    const missingCreate = await request(app)
      .post("/api/student/transcript-requests")
      .set("Authorization", `Bearer ${studentUserOnly.token}`)
      .send({ purpose: "College application" });

    expect(missingCreate.status).toBe(404);
  });
});
