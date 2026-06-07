import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import libraryRouter from "../backend/routes/library";
import studentHelpRouter from "../backend/routes/student/help";
import studentLibraryRouter from "../backend/routes/student/library";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-resource-wires";
const OTHER_SCHOOL = "test-student-resource-wires-other";

let app: ReturnType<typeof buildApp>;
const createdArticleIds = new Set<string>();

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
    name: "Resource Student",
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

function seedBook(
  schoolId: string,
  overrides: {
    title?: string;
    author?: string | null;
    isbn?: string | null;
    category?: string | null;
    status?: string;
  } = {},
) {
  seedSchool(schoolId);
  const id = uuidv4();
  db.prepare(
    `INSERT INTO library_books (
       id,
       title,
       author,
       isbn,
       category,
       publisher,
       year_published,
       total_copies,
       available_copies,
       location,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, ?, NULL, NULL, 3, 2, 'Main Library', ?, ?)`,
  ).run(
    id,
    overrides.title ?? "Calculus Basics",
    overrides.author ?? "Ada Byron",
    overrides.isbn ?? null,
    overrides.category ?? "math",
    overrides.status ?? "available",
    schoolId,
  );
  return id;
}

function seedTransaction(
  schoolId: string,
  bookId: string,
  borrowerId: string,
  status: "issued" | "returned" = "issued",
) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO library_transactions (
       id,
       book_id,
       borrower_id,
       borrower_type,
       issue_date,
       due_date,
       return_date,
       fine_amount,
       status,
       school_id
     ) VALUES (?, ?, ?, 'student', '2026-05-01', '2026-05-15', ?, 0, ?, ?)`,
  ).run(
    id,
    bookId,
    borrowerId,
    status === "returned" ? "2026-05-10" : null,
    status,
    schoolId,
  );
  return id;
}

function seedHelpArticle(
  overrides: {
    school_id: string | null;
    audience: "student" | "all" | "individual";
    title: string;
    category: string;
    is_published?: number;
  },
) {
  if (overrides.school_id) {
    seedSchool(overrides.school_id);
  }

  const id = uuidv4();
  const slug = `student-resource-${id.slice(0, 8)}`;
  db.prepare(
    `INSERT INTO help_articles (
       id,
       school_id,
       audience,
       slug,
       title,
       summary,
       body_markdown,
       category,
       icon,
       sort_order,
       is_published
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'book-open', 1, ?)`,
  ).run(
    id,
    overrides.school_id,
    overrides.audience,
    slug,
    overrides.title,
    `${overrides.title} summary`,
    `# ${overrides.title}\n\nStudent help body.`,
    overrides.category,
    overrides.is_published ?? 1,
  );
  createdArticleIds.add(id);
  return { id, slug };
}

describe("student resource wires", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/student/library", router: studentLibraryRouter },
      { path: "/api/student/help", router: studentHelpRouter },
      { path: "/api/library", router: libraryRouter },
    );
  });

  afterEach(() => {
    for (const articleId of createdArticleIds) {
      db.prepare("DELETE FROM help_articles WHERE id = ?").run(articleId);
    }
    createdArticleIds.clear();

    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM library_transactions WHERE school_id = ?").run(
        schoolId,
      );
      db.prepare("DELETE FROM library_books WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("returns a student-scoped searchable book catalog", async () => {
    const { user } = createStudentWorkspace(
      `catalog-${uuidv4()}@example.com`,
    );
    seedBook(SCHOOL, { title: "Calculus Basics", isbn: "MATH-101" });
    seedBook(SCHOOL, { title: "History Reader", category: "history" });
    seedBook(SCHOOL, {
      title: "Unavailable Lab Manual",
      category: "science",
      status: "unavailable",
    });
    seedBook(OTHER_SCHOOL, { title: "Calculus Foreign" });

    const res = await request(app)
      .get("/api/student/library/books?search=calculus")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toEqual(
      expect.objectContaining({
        title: "Calculus Basics",
        school_id: SCHOOL,
      }),
    );

    const categoryRes = await request(app)
      .get("/api/student/library/books?category=history")
      .set("Authorization", `Bearer ${user.token}`);

    expect(categoryRes.status).toBe(200);
    expect(categoryRes.body.data).toHaveLength(1);
    expect(categoryRes.body.data[0]).toEqual(
      expect.objectContaining({
        title: "History Reader",
        category: "history",
        school_id: SCHOOL,
      }),
    );

    const statusRes = await request(app)
      .get("/api/student/library/books?status=unavailable")
      .set("Authorization", `Bearer ${user.token}`);

    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data).toHaveLength(1);
    expect(statusRes.body.data[0]).toEqual(
      expect.objectContaining({
        title: "Unavailable Lab Manual",
        status: "unavailable",
        school_id: SCHOOL,
      }),
    );

    const invalidRes = await request(app)
      .get(`/api/student/library/books?search=${"x".repeat(121)}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidRes.status).toBe(400);

    const invalidStatusRes = await request(app)
      .get("/api/student/library/books?status=archived")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidStatusRes.status).toBe(400);

    const unknownFilterRes = await request(app)
      .get("/api/student/library/books?borrower_id=someone-else")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unknownFilterRes.status).toBe(400);
  });

  it("returns only the signed-in active student's lending transactions", async () => {
    const { user, studentId } = createStudentWorkspace(
      `borrower-${uuidv4()}@example.com`,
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

    const bookId = seedBook(SCHOOL, {
      title: "Physics Handbook",
      author: "Marie Curie",
      isbn: "PHY-1",
    });
    const foreignBookId = seedBook(OTHER_SCHOOL, { title: "Foreign Book" });
    seedTransaction(SCHOOL, bookId, studentId);
    seedTransaction(SCHOOL, bookId, otherStudentId);
    seedTransaction(OTHER_SCHOOL, foreignBookId, studentId);

    const res = await request(app)
      .get("/api/student/library/transactions")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toEqual(
      expect.objectContaining({
        borrower_id: studentId,
        book_title: "Physics Handbook",
        book_author: "Marie Curie",
        book_isbn: "PHY-1",
        school_id: SCHOOL,
      }),
    );

    const filteredRes = await request(app)
      .get("/api/student/library/transactions?borrower_id=someone-else")
      .set("Authorization", `Bearer ${user.token}`);

    expect(filteredRes.status).toBe(400);
  });

  it("enforces student-only resource routes and blocks students from shared lending operations", async () => {
    const { user } = createStudentWorkspace(`deny-${uuidv4()}@example.com`);
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin-${uuidv4()}@example.com`,
    });

    const adminOnStudentRoute = await request(app)
      .get("/api/student/library/books")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminOnStudentRoute.status).toBe(403);

    const studentOnSharedTransactions = await request(app)
      .get("/api/library/transactions")
      .set("Authorization", `Bearer ${user.token}`);

    expect(studentOnSharedTransactions.status).toBe(403);
  });

  it("returns only published student or all-audience help articles in scope", async () => {
    const { user } = createStudentWorkspace(`help-${uuidv4()}@example.com`);
    const globalArticle = seedHelpArticle({
      school_id: null,
      audience: "all",
      title: "Global student guide",
      category: "workflow",
    });
    const schoolArticle = seedHelpArticle({
      school_id: SCHOOL,
      audience: "student",
      title: "School assignment guide",
      category: "assignments",
    });
    seedHelpArticle({
      school_id: SCHOOL,
      audience: "student",
      title: "Hidden guide",
      category: "assignments",
      is_published: 0,
    });
    seedHelpArticle({
      school_id: OTHER_SCHOOL,
      audience: "student",
      title: "Other school guide",
      category: "workflow",
    });
    seedHelpArticle({
      school_id: null,
      audience: "individual",
      title: "Individual-only guide",
      category: "support",
    });

    const listRes = await request(app)
      .get("/api/student/help/articles")
      .set("Authorization", `Bearer ${user.token}`);

    expect(listRes.status).toBe(200);
    const titles = listRes.body.data.map((item: { title: string }) => item.title);
    expect(titles).toEqual(
      expect.arrayContaining([
        "Global student guide",
        "School assignment guide",
      ]),
    );
    expect(titles).not.toContain("Hidden guide");
    expect(titles).not.toContain("Other school guide");
    expect(titles).not.toContain("Individual-only guide");

    const categoriesRes = await request(app)
      .get("/api/student/help/categories")
      .set("Authorization", `Bearer ${user.token}`);

    expect(categoriesRes.status).toBe(200);
    expect(categoriesRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ category: "assignments" }),
        expect.objectContaining({ category: "workflow" }),
      ]),
    );

    const invalidCategoriesQueryRes = await request(app)
      .get("/api/student/help/categories?audience=teacher")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidCategoriesQueryRes.status).toBe(400);

    const invalidArticleQueryRes = await request(app)
      .get("/api/student/help/articles?audience=teacher")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidArticleQueryRes.status).toBe(400);

    const detailRes = await request(app)
      .get(`/api/student/help/articles/${schoolArticle.slug}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.title).toBe("School assignment guide");

    const globalDetailRes = await request(app)
      .get(`/api/student/help/articles/${globalArticle.slug}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(globalDetailRes.status).toBe(200);

    const invalidDetailQueryRes = await request(app)
      .get(`/api/student/help/articles/${globalArticle.slug}?preview=true`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidDetailQueryRes.status).toBe(400);

    const invalidSlugRes = await request(app)
      .get("/api/student/help/articles/Bad_Slug")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidSlugRes.status).toBe(400);
  });
});
