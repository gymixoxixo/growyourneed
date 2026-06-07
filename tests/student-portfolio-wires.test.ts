import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentPortfolioRouter from "../backend/routes/student/portfolio";
import type { StudentPortfolioItem } from "../shared/student-portfolio";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-portfolio-wires";
const OTHER_SCHOOL = "test-student-portfolio-wires-other";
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
    name: "Portfolio Student",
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
     ) VALUES (?, ?, ?, 'Grade 10', 'active', ?)`,
  ).run(studentId, user.name, email, schoolId);

  return { user, studentId };
}

function seedPortfolioItem(
  studentId: string,
  schoolId: string,
  title: string,
  fileUrl: string | null = null,
) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO portfolio_items (
       id,
       student_id,
       title,
       description,
       category,
       file_url,
       achievement_date,
       school_id
     ) VALUES (?, ?, ?, 'Seeded item', 'project', ?, '2026-04-01', ?)`,
  ).run(id, studentId, title, fileUrl, schoolId);
  return id;
}

describe("student portfolio wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/portfolio",
      router: studentPortfolioRouter,
    });
  });

  afterEach(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM portfolio_items WHERE school_id = ?").run(
        schoolId,
      );
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("creates and lists only the signed-in student's portfolio items", async () => {
    const { user, studentId } = createStudentWorkspace(
      `portfolio-${uuidv4()}@example.com`,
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
       ) VALUES (?, 'Other Student', ?, 'Grade 10', 'active', ?)`,
    ).run(otherStudentId, `other-${uuidv4()}@example.com`, SCHOOL);
    seedPortfolioItem(otherStudentId, SCHOOL, "Other student's project");

    const otherSchool = createStudentWorkspace(
      `foreign-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );
    seedPortfolioItem(
      otherSchool.studentId,
      OTHER_SCHOOL,
      "Other school project",
    );

    const createRes = await request(app)
      .post("/api/student/portfolio")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        title: "  Science Fair Project  ",
        description: "",
        category: "project",
        file_url: "https://example.com/science-fair",
        achievement_date: "2026-05-01",
      });

    expect(createRes.status).toBe(201);
    const createdItemId = createRes.body.data.id as string;
    const createdAt = createRes.body.data.created_at as string;
    const updatedAt = createRes.body.data.updated_at as string;

    expect(createdItemId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(createdAt).toMatch(/^\d{4}-\d{2}-\d{2}/);
    expect(updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}/);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: createdItemId,
        student_id: studentId,
        title: "Science Fair Project",
        description: null,
        category: "project",
        file_url: "https://example.com/science-fair",
        achievement_date: "2026-05-01",
        school_id: SCHOOL,
        created_at: createdAt,
        updated_at: updatedAt,
      }),
    });

    const listRes = await request(app)
      .get("/api/student/portfolio")
      .set("Authorization", `Bearer ${user.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: createdItemId,
        student_id: studentId,
        title: "Science Fair Project",
        description: null,
        category: "project",
        file_url: "https://example.com/science-fair",
        achievement_date: "2026-05-01",
        school_id: SCHOOL,
      }),
    );
  });

  it("validates create payloads and delete params", async () => {
    const { user } = createStudentWorkspace(
      `portfolio-validate-${uuidv4()}@example.com`,
    );

    const unsupportedListQuery = await request(app)
      .get("/api/student/portfolio?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedListQuery.status).toBe(400);

    const unsupportedCreateQuery = await request(app)
      .post("/api/student/portfolio?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Valid title", category: "project" });

    expect(unsupportedCreateQuery.status).toBe(400);

    const emptyTitle = await request(app)
      .post("/api/student/portfolio")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "   ", category: "project" });

    expect(emptyTitle.status).toBe(400);

    const invalidCategory = await request(app)
      .post("/api/student/portfolio")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Valid title", category: "invalid" });

    expect(invalidCategory.status).toBe(400);

    const invalidUrl = await request(app)
      .post("/api/student/portfolio")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        title: "Valid title",
        category: "project",
        file_url: "not-a-url",
      });

    expect(invalidUrl.status).toBe(400);

    const unsafeUrl = await request(app)
      .post("/api/student/portfolio")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        title: "Valid title",
        category: "project",
        file_url: "javascript:alert(1)",
      });

    expect(unsafeUrl.status).toBe(400);

    const protocolRelativeUrl = await request(app)
      .post("/api/student/portfolio")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        title: "Valid title",
        category: "project",
        file_url: "//evil.example.test/project",
      });

    expect(protocolRelativeUrl.status).toBe(400);

    const internalUrl = await request(app)
      .post("/api/student/portfolio")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        title: "Internal file",
        category: "project",
        file_url: "/uploads/portfolio/internal.pdf",
      });

    expect(internalUrl.status).toBe(201);

    const invalidParam = await request(app)
      .delete("/api/student/portfolio/not-a-uuid")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidParam.status).toBe(400);

    const unsupportedDeleteQuery = await request(app)
      .delete(`/api/student/portfolio/${uuidv4()}?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedDeleteQuery.status).toBe(400);

    const unsupportedDeleteBody = await request(app)
      .delete(`/api/student/portfolio/${uuidv4()}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ keep: true });

    expect(unsupportedDeleteBody.status).toBe(400);
  });

  it("sanitizes unsafe existing file URLs when listing portfolio items", async () => {
    const { user, studentId } = createStudentWorkspace(
      `portfolio-safe-url-${uuidv4()}@example.com`,
    );
    const unsafeId = seedPortfolioItem(
      studentId,
      SCHOOL,
      "Unsafe project",
      "javascript:alert(1)",
    );
    const safeId = seedPortfolioItem(
      studentId,
      SCHOOL,
      "Safe project",
      " https://example.com/safe-project ",
    );

    const listRes = await request(app)
      .get("/api/student/portfolio")
      .set("Authorization", `Bearer ${user.token}`);

    expect(listRes.status).toBe(200);
    const itemsById = new Map(
      ((listRes.body as { data: StudentPortfolioItem[] }).data).map((item) => [
        item.id,
        item,
      ]),
    );
    expect(itemsById.get(unsafeId)?.file_url).toBeNull();
    expect(itemsById.get(safeId)?.file_url).toBe(
      "https://example.com/safe-project",
    );
  });

  it("updates only owned portfolio items and clears nullable details", async () => {
    const { user, studentId } = createStudentWorkspace(
      `portfolio-update-${uuidv4()}@example.com`,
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
       ) VALUES (?, 'Other Student', ?, 'Grade 10', 'active', ?)`,
    ).run(otherStudentId, `other-update-${uuidv4()}@example.com`, SCHOOL);
    const ownedId = seedPortfolioItem(
      studentId,
      SCHOOL,
      "Owned portfolio project",
      "/uploads/portfolio/original.pdf",
    );
    const foreignId = seedPortfolioItem(
      otherStudentId,
      SCHOOL,
      "Foreign portfolio project",
    );

    const foreignUpdate = await request(app)
      .put(`/api/student/portfolio/${foreignId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Valid update" });

    expect(foreignUpdate.status).toBe(404);

    const emptyUpdate = await request(app)
      .put(`/api/student/portfolio/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({});

    expect(emptyUpdate.status).toBe(400);

    const invalidUrl = await request(app)
      .put(`/api/student/portfolio/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ file_url: "javascript:alert(1)" });

    expect(invalidUrl.status).toBe(400);

    const updateRes = await request(app)
      .put(`/api/student/portfolio/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        title: "  Updated project  ",
        description: null,
        category: "certificate",
        file_url: null,
        achievement_date: null,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: ownedId,
        student_id: studentId,
        title: "Updated project",
        description: null,
        category: "certificate",
        file_url: null,
        achievement_date: null,
        school_id: SCHOOL,
      }),
    });

    const stored = db
      .prepare(
        `SELECT title, description, category, file_url, achievement_date
         FROM portfolio_items
         WHERE id = ? AND school_id = ?`,
      )
      .get(ownedId, SCHOOL) as
      | {
          title: string;
          description: string | null;
          category: string;
          file_url: string | null;
          achievement_date: string | null;
        }
      | undefined;

    expect(stored).toEqual({
      title: "Updated project",
      description: null,
      category: "certificate",
      file_url: null,
      achievement_date: null,
    });

    const unsupportedUpdateQuery = await request(app)
      .put(`/api/student/portfolio/${ownedId}?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Another valid title" });

    expect(unsupportedUpdateQuery.status).toBe(400);

    const unsupportedUpdateBody = await request(app)
      .put(`/api/student/portfolio/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Another valid title", owner_id: user.id });

    expect(unsupportedUpdateBody.status).toBe(400);
  });

  it("deletes only owned portfolio items", async () => {
    const { user, studentId } = createStudentWorkspace(
      `portfolio-delete-${uuidv4()}@example.com`,
    );
    const ownedId = seedPortfolioItem(studentId, SCHOOL, "Owned project");
    const otherStudentId = uuidv4();
    db.prepare(
      `INSERT INTO students (
         id,
         name,
         email,
         grade,
         status,
         school_id
       ) VALUES (?, 'Other Student', ?, 'Grade 10', 'active', ?)`,
    ).run(otherStudentId, `other-delete-${uuidv4()}@example.com`, SCHOOL);
    const foreignId = seedPortfolioItem(
      otherStudentId,
      SCHOOL,
      "Foreign project",
    );

    const foreignDelete = await request(app)
      .delete(`/api/student/portfolio/${foreignId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(foreignDelete.status).toBe(404);

    const ownedDelete = await request(app)
      .delete(`/api/student/portfolio/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(ownedDelete.status).toBe(200);
    expect(ownedDelete.body).toEqual({ status: "success", data: null });

    const remaining = db
      .prepare("SELECT id FROM portfolio_items WHERE id = ?")
      .get(ownedId);
    expect(remaining).toBeUndefined();
  });

  it("enforces student role and handles missing active student identity truthfully", async () => {
    seedSchool(SCHOOL);
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `portfolio-admin-${uuidv4()}@example.com`,
    });
    const studentUserOnly = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `portfolio-user-only-${uuidv4()}@example.com`,
    });

    const adminRes = await request(app)
      .get("/api/student/portfolio")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const missingList = await request(app)
      .get("/api/student/portfolio")
      .set("Authorization", `Bearer ${studentUserOnly.token}`);

    expect(missingList.status).toBe(200);
    expect(missingList.body.data).toEqual([]);

    const missingCreate = await request(app)
      .post("/api/student/portfolio")
      .set("Authorization", `Bearer ${studentUserOnly.token}`)
      .send({ title: "Valid title", category: "project" });

    expect(missingCreate.status).toBe(404);
  });

  it("uses safe portfolio file URLs before rendering links", () => {
    const shared = read("shared/student-portfolio.ts");
    const validations = read("backend/validations/index.ts");
    const route = read("backend/routes/student/portfolio.ts");
    const page = read("src/pages/student/Portfolio/index.tsx");

    expect(shared).toContain("getSafeStudentPortfolioFileUrl");
    expect(validations).toContain("getSafeStudentPortfolioFileUrl");
    expect(route).toContain("getSafeStudentPortfolioFileUrl");
    expect(page).toContain("getSafeStudentPortfolioFileUrl");
    expect(page).toContain('data-testid="student-portfolio-file-link"');
    expect(page).not.toContain("href={item.file_url}");
  });

  it("wires portfolio item editing through the student update hook", () => {
    const route = read("backend/routes/student/portfolio.ts");
    const hook = read("src/hooks/student/useStudentPortfolio.ts");
    const page = read("src/pages/student/Portfolio/index.tsx");
    const validations = read("backend/validations/index.ts");

    expect(validations).toContain("studentPortfolioUpdateSchema");
    expect(route).toContain("studentPortfolioUpdateSchema");
    expect(route).toContain("router.put");
    expect(route).toContain("StudentPortfolioItemResponse");
    expect(hook).toContain("useUpdatePortfolioItem");
    expect(hook).toContain("StudentPortfolioUpdateMutationPayload");
    expect(page).toContain("EditItemModal");
    expect(page).toContain("toUpdatePayload");
    expect(page).toContain("onEdit={setEditTarget}");
  });

  it("keeps portfolio mutation responses wired into the list cache", () => {
    const route = read("backend/routes/student/portfolio.ts");
    const hook = read("src/hooks/student/useStudentPortfolio.ts");
    const shared = read("shared/student-portfolio.ts");

    expect(shared).not.toContain("StudentPortfolioCreateResult");
    expect(shared).toContain("data: StudentPortfolioItem");
    expect(route).toContain("StudentPortfolioCreateResponse");
    expect(route).toContain("getOwnedPortfolioItem(id, student.id, schoolId)");
    expect(route).toContain("serializePortfolioItem");
    expect(hook).toContain("upsertPortfolioItem");
    expect(hook).toContain("removePortfolioItem");
    expect(hook).toContain("setQueryData<StudentPortfolioItem[]>");
  });
});
