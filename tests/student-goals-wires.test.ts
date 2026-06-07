import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentGoalsRouter from "../backend/routes/student/goals";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-goals-wires";
const OTHER_SCHOOL = "test-student-goals-wires-other";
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
    name: "Goals Student",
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

function seedGoal(
  studentId: string,
  schoolId: string,
  title: string,
  status: "active" | "completed" | "paused" = "active",
) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO student_goals (
       id,
       student_id,
       title,
       description,
       target_date,
       progress,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Seeded goal', '2026-05-01', 25, ?, ?)`,
  ).run(id, studentId, title, status, schoolId);
  return id;
}

describe("student goals wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/goals",
      router: studentGoalsRouter,
    });
  });

  afterEach(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM student_goals WHERE school_id = ?").run(
        schoolId,
      );
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("creates and lists only the signed-in student's goals", async () => {
    const { user, studentId } = createStudentWorkspace(
      `goals-${uuidv4()}@example.com`,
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
       ) VALUES (?, 'Other Student', ?, 'Grade 11', 'active', ?)`,
    ).run(otherStudentId, `other-goals-${uuidv4()}@example.com`, SCHOOL);
    seedGoal(otherStudentId, SCHOOL, "Other student goal");

    const otherSchool = createStudentWorkspace(
      `foreign-goals-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );
    seedGoal(otherSchool.studentId, OTHER_SCHOOL, "Other school goal");

    const createRes = await request(app)
      .post("/api/student/goals")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        title: "  Improve literature grade  ",
        description: "",
        target_date: "2026-06-01",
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
        title: "Improve literature grade",
        description: null,
        target_date: "2026-06-01",
        progress: 0,
        status: "active",
        school_id: SCHOOL,
        created_at: createdAt,
        updated_at: updatedAt,
      }),
    });

    const listRes = await request(app)
      .get("/api/student/goals")
      .set("Authorization", `Bearer ${user.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: createdGoalId,
        student_id: studentId,
        title: "Improve literature grade",
        description: null,
        target_date: "2026-06-01",
        progress: 0,
        status: "active",
        school_id: SCHOOL,
      }),
    );
  });

  it("validates create and update payloads strictly", async () => {
    const { user, studentId } = createStudentWorkspace(
      `goals-validate-${uuidv4()}@example.com`,
    );
    const goalId = seedGoal(studentId, SCHOOL, "Owned goal");

    const unsupportedListQuery = await request(app)
      .get("/api/student/goals?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedListQuery.status).toBe(400);

    const unsupportedCreateQuery = await request(app)
      .post("/api/student/goals?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Valid title" });

    expect(unsupportedCreateQuery.status).toBe(400);

    const emptyTitle = await request(app)
      .post("/api/student/goals")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "   " });

    expect(emptyTitle.status).toBe(400);

    const invalidDate = await request(app)
      .post("/api/student/goals")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Valid title", target_date: "not-a-date" });

    expect(invalidDate.status).toBe(400);

    const invalidProgress = await request(app)
      .put(`/api/student/goals/${goalId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ progress: 101 });

    expect(invalidProgress.status).toBe(400);

    const invalidStatus = await request(app)
      .put(`/api/student/goals/${goalId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ status: "archived" });

    expect(invalidStatus.status).toBe(400);

    const unsupportedUpdateQuery = await request(app)
      .put(`/api/student/goals/${goalId}?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ progress: 50 });

    expect(unsupportedUpdateQuery.status).toBe(400);

    const emptyUpdate = await request(app)
      .put(`/api/student/goals/${goalId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({});

    expect(emptyUpdate.status).toBe(400);
  });

  it("updates and deletes only owned goals", async () => {
    const { user, studentId } = createStudentWorkspace(
      `goals-update-${uuidv4()}@example.com`,
    );
    const ownedId = seedGoal(studentId, SCHOOL, "Owned goal");
    const otherStudentId = uuidv4();
    db.prepare(
      `INSERT INTO students (
         id,
         name,
         email,
         grade,
         status,
         school_id
       ) VALUES (?, 'Other Student', ?, 'Grade 11', 'active', ?)`,
    ).run(otherStudentId, `other-update-${uuidv4()}@example.com`, SCHOOL);
    const foreignId = seedGoal(otherStudentId, SCHOOL, "Foreign goal");

    const foreignUpdate = await request(app)
      .put(`/api/student/goals/${foreignId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ progress: 75 });

    expect(foreignUpdate.status).toBe(404);

    const ownedUpdate = await request(app)
      .put(`/api/student/goals/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ progress: 75, status: "completed" });

    expect(ownedUpdate.status).toBe(200);
    expect(ownedUpdate.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: ownedId,
        student_id: studentId,
        title: "Owned goal",
        description: "Seeded goal",
        target_date: "2026-05-01",
        progress: 75,
        status: "completed",
        school_id: SCHOOL,
      }),
    });

    const updated = db
      .prepare(
        `SELECT progress, status
         FROM student_goals
         WHERE id = ? AND school_id = ?`,
      )
      .get(ownedId, SCHOOL) as
      | { progress: number; status: string }
      | undefined;

    expect(updated).toEqual({ progress: 75, status: "completed" });

    const detailUpdate = await request(app)
      .put(`/api/student/goals/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        title: "  Polished owned goal  ",
        description: null,
        target_date: null,
      });

    expect(detailUpdate.status).toBe(200);
    expect(detailUpdate.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: ownedId,
        title: "Polished owned goal",
        description: null,
        target_date: null,
        progress: 75,
        status: "completed",
        school_id: SCHOOL,
      }),
    });

    const updatedDetails = db
      .prepare(
        `SELECT title, description, target_date, progress, status
         FROM student_goals
         WHERE id = ? AND school_id = ?`,
      )
      .get(ownedId, SCHOOL) as
      | {
          title: string;
          description: string | null;
          target_date: string | null;
          progress: number;
          status: string;
        }
      | undefined;

    expect(updatedDetails).toEqual({
      title: "Polished owned goal",
      description: null,
      target_date: null,
      progress: 75,
      status: "completed",
    });

    const foreignDelete = await request(app)
      .delete(`/api/student/goals/${foreignId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(foreignDelete.status).toBe(404);

    const unsupportedDeleteQuery = await request(app)
      .delete(`/api/student/goals/${ownedId}?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedDeleteQuery.status).toBe(400);

    const unsupportedDeleteBody = await request(app)
      .delete(`/api/student/goals/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ status: "completed" });

    expect(unsupportedDeleteBody.status).toBe(400);

    const ownedDelete = await request(app)
      .delete(`/api/student/goals/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(ownedDelete.status).toBe(200);
    expect(ownedDelete.body).toEqual({ status: "success", data: null });

    const remaining = db
      .prepare("SELECT id FROM student_goals WHERE id = ?")
      .get(ownedId);
    expect(remaining).toBeUndefined();
  });

  it("enforces student role and handles missing active student identity truthfully", async () => {
    seedSchool(SCHOOL);
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `goals-admin-${uuidv4()}@example.com`,
    });
    const studentUserOnly = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `goals-user-only-${uuidv4()}@example.com`,
    });

    const adminRes = await request(app)
      .get("/api/student/goals")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const missingList = await request(app)
      .get("/api/student/goals")
      .set("Authorization", `Bearer ${studentUserOnly.token}`);

    expect(missingList.status).toBe(200);
    expect(missingList.body.data).toEqual([]);

    const missingCreate = await request(app)
      .post("/api/student/goals")
      .set("Authorization", `Bearer ${studentUserOnly.token}`)
      .send({ title: "Valid goal" });

    expect(missingCreate.status).toBe(404);
  });

  it("wires goal detail edits through the existing update contract", () => {
    const page = read("src/pages/student/Goals/index.tsx");
    const route = read("backend/routes/student/goals.ts");
    const shared = read("shared/student-goals.ts");
    const hook = read("src/hooks/student/useStudentGoals.ts");

    expect(shared).toContain("description?: string | null");
    expect(shared).toContain("target_date?: string | null");
    expect(shared).toContain("StudentGoalResponse");
    expect(route).toContain("hasDescription");
    expect(route).toContain("hasTargetDate");
    expect(route).toContain("description = ?");
    expect(route).toContain("getOwnedGoal");
    expect(route).toContain("Response<StudentGoalResponse>");
    expect(route).toContain("data: updatedGoal");
    expect(route).toContain("data: createdGoal");
    expect(hook).toContain("StudentGoalResponse");
    expect(hook).toContain("useMutation<StudentGoal");
    expect(hook).toContain("setQueryData<StudentGoal[]>");
    expect(hook).toContain("upsertStudentGoal");
    expect(hook).toContain("removeStudentGoal");
    expect(route).not.toContain("description = COALESCE");
    expect(page).toContain("EditGoalModal");
    expect(page).toContain("toGoalUpdatePayload");
    expect(page).toContain("useUpdateStudentGoal");
    expect(page).toContain("onEdit={setEditTarget}");
    expect(page).not.toContain(["window", "confirm"].join("."));
    expect(page).not.toContain(["window", "prompt"].join("."));
  });
});
