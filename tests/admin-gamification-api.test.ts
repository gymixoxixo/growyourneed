import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import gamificationRouter from "../backend/routes/gamification";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-gamification-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-gamification-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-gamification-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let individualToken: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function isoDateForOffset(dayOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() - dayOffset);
  return date.toISOString().split("T")[0];
}

function seedGamificationRows(): void {
  const studentId = uuidv4();
  const otherStudentId = uuidv4();

  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, school_id
     ) VALUES (?, ?, ?, ?, 'active', ?)`,
  ).run(
    studentId,
    "Gamification Student",
    `student-record@${EMAIL_DOMAIN}`,
    "10",
    SCHOOL,
  );
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, school_id
     ) VALUES (?, ?, ?, ?, 'active', ?)`,
  ).run(
    otherStudentId,
    "Foreign Gamification Student",
    `foreign-student-record@${EMAIL_DOMAIN}`,
    "10",
    OTHER_SCHOOL,
  );

  db.prepare(
    `INSERT INTO badges (
       id, name, description, icon, criteria, school_id, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    uuidv4(),
    "Attendance Starter",
    "First attendance milestone",
    "calendar",
    "Attend one class",
    SCHOOL,
    "2026-01-01 09:00:00",
  );
  db.prepare(
    `INSERT INTO badges (
       id, name, description, icon, criteria, school_id, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    uuidv4(),
    "Project Lead",
    "Led a project",
    "star",
    "Lead one project",
    SCHOOL,
    "2026-01-02 09:00:00",
  );
  db.prepare(
    `INSERT INTO badges (
       id, name, description, icon, criteria, school_id, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    uuidv4(),
    "Foreign Badge",
    "Other school",
    "lock",
    "Other criteria",
    OTHER_SCHOOL,
    "2026-01-03 09:00:00",
  );

  db.prepare(
    `INSERT INTO skills (
       id, student_id, name, category, level, progress, verified, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(uuidv4(), studentId, "Research", "academic", "advanced", 80, SCHOOL);
  db.prepare(
    `INSERT INTO skills (
       id, student_id, name, category, level, progress, verified, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(uuidv4(), studentId, "Leadership", "leadership", "intermediate", 40, SCHOOL);
  db.prepare(
    `INSERT INTO skills (
       id, student_id, name, category, level, progress, verified, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(
    uuidv4(),
    otherStudentId,
    "Foreign Skill",
    "technical",
    "expert",
    100,
    OTHER_SCHOOL,
  );

  db.prepare(
    `INSERT INTO objectives (
       id, title, description, status, progress, school_id
     ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(uuidv4(), "Complete capstone", null, "completed", 100, SCHOOL);
  db.prepare(
    `INSERT INTO objectives (
       id, title, description, status, progress, school_id
     ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(uuidv4(), "Start portfolio", null, "active", 20, SCHOOL);
  db.prepare(
    `INSERT INTO objectives (
       id, title, description, status, progress, school_id
     ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(uuidv4(), "Foreign objective", null, "completed", 100, OTHER_SCHOOL);

  for (const dayOffset of [0, 1]) {
    db.prepare(
      `INSERT INTO attendance (
         id, student_id, date, status, school_id
       ) VALUES (?, ?, ?, 'present', ?)`,
    ).run(uuidv4(), studentId, isoDateForOffset(dayOffset), SCHOOL);
  }

  db.prepare(
    `INSERT INTO attendance (
       id, student_id, date, status, school_id
     ) VALUES (?, ?, ?, 'present', ?)`,
  ).run(uuidv4(), otherStudentId, isoDateForOffset(0), OTHER_SCHOOL);
}

describe("admin gamification summary API", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/gamification", router: gamificationRouter });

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
      email: `student-user@${EMAIL_DOMAIN}`,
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
    individualToken = createTestUser({
      role: "individual",
      school_id: null,
      individual_account_id: `test-individual-gamification-${RUN_ID}`,
      email: `individual@${EMAIL_DOMAIN}`,
    }).token;

    seedGamificationRows();
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("attendance", schoolId);
      cleanTable("skills", schoolId);
      cleanTable("objectives", schoolId);
      cleanTable("badges", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("returns school-scoped summary counts and lists through the success envelope", async () => {
    const res = await request(app)
      .get("/api/gamification")
      .set(authHeader(adminToken));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        totalBadges: 2,
        totalSkills: 2,
        completedObjectives: 1,
        overallProgress: 50,
        streakDays: 2,
      }),
    });
    expect(res.body).not.toHaveProperty("results");
    expect(res.body.data.recentBadges).toHaveLength(2);
    expect(res.body.data.recentBadges).not.toContainEqual(
      expect.objectContaining({ name: "Foreign Badge" }),
    );
    expect(res.body.data.topSkills).toEqual([
      expect.objectContaining({
        name: "Research",
        progress: 80,
        school_id: SCHOOL,
      }),
      expect.objectContaining({
        name: "Leadership",
        progress: 40,
        school_id: SCHOOL,
      }),
    ]);
  });

  it("denies non-admin roles and schoolless admins", async () => {
    for (const token of [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
      individualToken,
    ]) {
      const res = await request(app)
        .get("/api/gamification")
        .set(authHeader(token));

      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/gamification")
      .set(authHeader(schoollessAdminToken));

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toBe(
      "School-scoped admin access required",
    );
  });

  it("rejects unsupported query params and request bodies", async () => {
    const queryRes = await request(app)
      .get("/api/gamification?period=month")
      .set(authHeader(adminToken));

    expect(queryRes.status).toBe(400);

    const bodyRes = await request(app)
      .get("/api/gamification")
      .set(authHeader(adminToken))
      .send({ period: "month" });

    expect(bodyRes.status).toBe(400);
  });
});
