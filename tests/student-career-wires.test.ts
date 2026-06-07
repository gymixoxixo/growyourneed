import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentCareerRouter from "../backend/routes/student/career";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-career-wires";
const OTHER_SCHOOL = "test-student-career-wires-other";
const root = process.cwd();

let app: ReturnType<typeof buildApp>;

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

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
    name: "Career Student",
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
     ) VALUES (?, ?, ?, 'Grade 11', 'active', ?)`,
  ).run(studentId, user.name, email, schoolId);

  return { user, studentId };
}

function seedCareerGoal(
  studentId: string,
  schoolId: string,
  title: string,
  status: "exploring" | "planning" | "active" = "exploring",
) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO career_goals (
       id,
       student_id,
       career_title,
       description,
       steps_json,
       target_year,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Seeded career plan', ?, 2030, ?, ?)`,
  ).run(
    id,
    studentId,
    title,
    JSON.stringify(["Interview a mentor", "Review course options"]),
    status,
    schoolId,
  );
  return id;
}

describe("student career wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/career",
      router: studentCareerRouter,
    });
  });

  afterEach(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM career_goals WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("creates and lists only the signed-in student's career goals", async () => {
    const { user, studentId } = createStudentWorkspace(
      `career-${uuidv4()}@example.com`,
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
       ) VALUES (?, 'Other Career Student', ?, 'Grade 11', 'active', ?)`,
    ).run(otherStudentId, `other-career-${uuidv4()}@example.com`, SCHOOL);
    seedCareerGoal(otherStudentId, SCHOOL, "Other student path");

    const otherSchool = createStudentWorkspace(
      `foreign-career-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );
    seedCareerGoal(otherSchool.studentId, OTHER_SCHOOL, "Other school path");

    const createRes = await request(app)
      .post("/api/student/career")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        career_title: "  Biomedical engineer  ",
        description: "  Build a course and internship plan. ",
        steps: ["  Study biology  ", "Meet counselor"],
        target_year: 2031,
        status: "planning",
      });

    expect(createRes.status).toBe(201);
    const createdGoalId = createRes.body.data.id as string;
    const createdAt = createRes.body.data.created_at as string;
    const updatedAt = createRes.body.data.updated_at as string;

    expect(createdGoalId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(createdAt).toMatch(/^\d{4}-\d{2}-\d{2}/);
    expect(updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}/);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: createdGoalId,
        student_id: studentId,
        career_title: "Biomedical engineer",
        description: "Build a course and internship plan.",
        steps: ["Study biology", "Meet counselor"],
        target_year: 2031,
        status: "planning",
        school_id: SCHOOL,
        created_at: createdAt,
        updated_at: updatedAt,
      }),
    });

    const listRes = await request(app)
      .get("/api/student/career")
      .set("Authorization", `Bearer ${user.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0]).toMatchObject({
      id: createdGoalId,
      student_id: studentId,
      career_title: "Biomedical engineer",
      description: "Build a course and internship plan.",
      steps: ["Study biology", "Meet counselor"],
      target_year: 2031,
      status: "planning",
      school_id: SCHOOL,
    });
  });

  it("validates create and update payloads strictly", async () => {
    const { user, studentId } = createStudentWorkspace(
      `career-validate-${uuidv4()}@example.com`,
    );
    const goalId = seedCareerGoal(studentId, SCHOOL, "Owned career path");

    const unsupportedListQuery = await request(app)
      .get("/api/student/career?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedListQuery.status).toBe(400);

    const unsupportedCreateQuery = await request(app)
      .post("/api/student/career?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ career_title: "Valid path" });

    expect(unsupportedCreateQuery.status).toBe(400);

    const emptyTitle = await request(app)
      .post("/api/student/career")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ career_title: "   " });

    expect(emptyTitle.status).toBe(400);

    const invalidStatus = await request(app)
      .post("/api/student/career")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ career_title: "Valid path", status: "archived" });

    expect(invalidStatus.status).toBe(400);

    const invalidYearType = await request(app)
      .post("/api/student/career")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ career_title: "Valid path", target_year: "2030" });

    expect(invalidYearType.status).toBe(400);

    const unsupportedField = await request(app)
      .post("/api/student/career")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ career_title: "Valid path", unsupported: true });

    expect(unsupportedField.status).toBe(400);

    const emptyUpdate = await request(app)
      .put(`/api/student/career/${goalId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({});

    expect(emptyUpdate.status).toBe(400);

    const unsupportedUpdateQuery = await request(app)
      .put(`/api/student/career/${goalId}?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ status: "active" });

    expect(unsupportedUpdateQuery.status).toBe(400);

    const invalidStep = await request(app)
      .put(`/api/student/career/${goalId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ steps: [" "] });

    expect(invalidStep.status).toBe(400);

    const invalidParam = await request(app)
      .delete("/api/student/career/not-a-uuid")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidParam.status).toBe(400);
  });

  it("updates, clears nullable fields, and deletes only owned career goals", async () => {
    const { user, studentId } = createStudentWorkspace(
      `career-update-${uuidv4()}@example.com`,
    );
    const ownedId = seedCareerGoal(studentId, SCHOOL, "Owned career path");
    const otherStudentId = uuidv4();
    db.prepare(
      `INSERT INTO students (
         id,
         name,
         email,
         grade,
         status,
         school_id
       ) VALUES (?, 'Other Career Student', ?, 'Grade 11', 'active', ?)`,
    ).run(otherStudentId, `career-other-${uuidv4()}@example.com`, SCHOOL);
    const foreignId = seedCareerGoal(
      otherStudentId,
      SCHOOL,
      "Foreign career path",
    );

    const foreignUpdate = await request(app)
      .put(`/api/student/career/${foreignId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ status: "active" });

    expect(foreignUpdate.status).toBe(404);

    const ownedUpdate = await request(app)
      .put(`/api/student/career/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        career_title: "Updated career path",
        description: null,
        steps: null,
        target_year: null,
        status: "active",
      });

    expect(ownedUpdate.status).toBe(200);
    expect(ownedUpdate.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: ownedId,
        student_id: studentId,
        career_title: "Updated career path",
        description: null,
        steps: [],
        target_year: null,
        status: "active",
        school_id: SCHOOL,
      }),
    });

    const updated = db
      .prepare(
        `SELECT career_title,
                description,
                steps_json,
                target_year,
                status
         FROM career_goals
         WHERE id = ? AND school_id = ?`,
      )
      .get(ownedId, SCHOOL) as
      | {
          career_title: string;
          description: string | null;
          steps_json: string | null;
          target_year: number | null;
          status: string;
        }
      | undefined;

    expect(updated).toEqual({
      career_title: "Updated career path",
      description: null,
      steps_json: null,
      target_year: null,
      status: "active",
    });

    const listRes = await request(app)
      .get("/api/student/career")
      .set("Authorization", `Bearer ${user.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data[0]).toMatchObject({
      id: ownedId,
      steps: [],
      target_year: null,
      status: "active",
    });

    const foreignDelete = await request(app)
      .delete(`/api/student/career/${foreignId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(foreignDelete.status).toBe(404);

    const unsupportedDeleteQuery = await request(app)
      .delete(`/api/student/career/${ownedId}?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedDeleteQuery.status).toBe(400);

    const unsupportedDeleteBody = await request(app)
      .delete(`/api/student/career/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ status: "active" });

    expect(unsupportedDeleteBody.status).toBe(400);

    const ownedDelete = await request(app)
      .delete(`/api/student/career/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(ownedDelete.status).toBe(200);
    expect(ownedDelete.body).toEqual({ status: "success", data: null });

    const remaining = db
      .prepare("SELECT id FROM career_goals WHERE id = ?")
      .get(ownedId);
    expect(remaining).toBeUndefined();
  });

  it("wires career updates to returned goal DTOs and hook cache replacement", () => {
    const shared = read("shared/student-career.ts");
    const route = read("backend/routes/student/career.ts");
    const hook = read("src/hooks/student/useStudentCareer.ts");
    const page = read("src/pages/student/Career/index.tsx");

    expect(shared).toContain("StudentCareerGoalResponse");
    expect(shared).not.toContain("StudentCareerGoalMutationResult");
    expect(shared).toContain("data: StudentCareerGoal");
    expect(route).toContain("getOwnedCareerGoalRow");
    expect(route).toContain("Response<StudentCareerGoalResponse>");
    expect(route).toContain("data: mapCareerGoal(createdGoal)");
    expect(route).toContain("data: mapCareerGoal(updatedGoal)");
    expect(hook).toContain("StudentCareerGoalResponse");
    expect(hook).toContain("useMutation<");
    expect(hook).toContain("StudentCareerGoal,");
    expect(hook).toContain("setQueryData<StudentCareerGoal[]>");
    expect(hook).toContain("upsertStudentCareerGoal");
    expect(hook).toContain("removeStudentCareerGoal");
    expect(page).toContain("useUpdateStudentCareerGoal");
    expect(page).toContain("CareerGoalModal");
    expect(page).toContain("handleStatusChange");
    expect(page).not.toContain(["window", "confirm"].join("."));
    expect(page).not.toContain(["window", "prompt"].join("."));
  });

  it("surfaces malformed stored career steps instead of hiding them", async () => {
    const { user, studentId } = createStudentWorkspace(
      `career-malformed-${uuidv4()}@example.com`,
    );
    const malformedId = uuidv4();
    db.prepare(
      `INSERT INTO career_goals (
         id,
         student_id,
         career_title,
         description,
         steps_json,
         target_year,
         status,
         school_id
       ) VALUES (?, ?, 'Malformed stored path', NULL, ?, NULL, 'exploring', ?)`,
    ).run(malformedId, studentId, "{not-json", SCHOOL);

    const listRes = await request(app)
      .get("/api/student/career")
      .set("Authorization", `Bearer ${user.token}`);

    expect(listRes.status).toBe(500);
    expect(listRes.body).toMatchObject({
      status: "error",
      message: expect.stringContaining(
        "Stored career goal steps are malformed",
      ),
    });
  });

  it("enforces student role and handles missing active student identity truthfully", async () => {
    seedSchool(SCHOOL);
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `career-admin-${uuidv4()}@example.com`,
    });
    const studentUserOnly = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `career-user-only-${uuidv4()}@example.com`,
    });

    const adminRes = await request(app)
      .get("/api/student/career")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const missingList = await request(app)
      .get("/api/student/career")
      .set("Authorization", `Bearer ${studentUserOnly.token}`);

    expect(missingList.status).toBe(200);
    expect(missingList.body.data).toEqual([]);

    const missingCreate = await request(app)
      .post("/api/student/career")
      .set("Authorization", `Bearer ${studentUserOnly.token}`)
      .send({ career_title: "Valid path" });

    expect(missingCreate.status).toBe(404);
  });
});
