import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import libraryRouter from "../backend/routes/library";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-library-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-library-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-library-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let schoollessAdminToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let studentBorrowerId: string;
let foreignStudentBorrowerId: string;
let foreignBookId: string;

function seedStudent(schoolId: string, name: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, school_id
     ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    name,
    `${id.slice(0, 8)}@${EMAIL_DOMAIN}`,
    "10",
    "active",
    schoolId,
  );
  return id;
}

describe("admin library APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/library", router: libraryRouter });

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

    studentBorrowerId = seedStudent(SCHOOL, "Library Student");
    foreignStudentBorrowerId = seedStudent(OTHER_SCHOOL, "Foreign Student");

    foreignBookId = uuidv4();
    db.prepare(
      `INSERT INTO library_books (
         id, title, author, category, total_copies, available_copies,
         status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignBookId,
      "Foreign Book",
      "Other Author",
      "general",
      1,
      1,
      "available",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("library_transactions", schoolId);
      cleanTable("library_books", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage books, issue loans, return books, and read stats", async () => {
    const emptyListRes = await request(app)
      .get("/api/library/books")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });
    expect(emptyListRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/library/books")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Calculus Guide",
        author: "Ada Teacher",
        category: "mathematics",
        total_copies: 2,
        available_copies: 1,
        location: "Shelf A",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        title: "Calculus Guide",
        category: "mathematics",
        total_copies: 2,
        available_copies: 1,
        status: "low-stock",
        school_id: SCHOOL,
      }),
    });

    const bookId = String(createRes.body.data.id);

    const updateRes = await request(app)
      .put(`/api/library/books/${bookId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        publisher: "",
        location: "",
        total_copies: 2,
        available_copies: 1,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: bookId,
        publisher: null,
        location: null,
        status: "low-stock",
      }),
    );

    const issueRes = await request(app)
      .post("/api/library/transactions/issue")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        book_id: bookId,
        borrower_id: studentBorrowerId,
        borrower_type: "student",
      });

    expect(issueRes.status).toBe(201);
    expect(issueRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        book_id: bookId,
        borrower_id: studentBorrowerId,
        borrower_type: "student",
        borrower_name: "Library Student",
        book_title: "Calculus Guide",
        status: "issued",
      }),
    });

    const transactionId = String(issueRes.body.data.id);

    const statsRes = await request(app)
      .get("/api/library/stats")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        total_books: 1,
        issued_books: 1,
        total_members: 1,
      }),
    });

    const returnRes = await request(app)
      .put(`/api/library/transactions/${transactionId}/return`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(returnRes.status).toBe(200);
    expect(returnRes.body.data).toEqual(
      expect.objectContaining({
        id: transactionId,
        status: "returned",
        return_date: expect.any(String),
      }),
    );

    const deleteWithHistoryRes = await request(app)
      .delete(`/api/library/books/${bookId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteWithHistoryRes.status).toBe(409);

    const disposableBookRes = await request(app)
      .post("/api/library/books")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Disposable Book",
        author: "Ada Teacher",
      });
    const disposableBookId = String(disposableBookRes.body.data.id);

    const deleteRes = await request(app)
      .delete(`/api/library/books/${disposableBookId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: disposableBookId },
    });
  });

  it("preserves teacher library access but denies protected admin lending data to other roles", async () => {
    const teacherStatsRes = await request(app)
      .get("/api/library/stats")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherStatsRes.status).toBe(200);

    for (const token of [studentToken, parentToken, providerToken]) {
      const transactionsRes = await request(app)
        .get("/api/library/transactions")
        .set("Authorization", `Bearer ${token}`);

      expect(transactionsRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/library/books")
      .set("Authorization", `Bearer ${schoollessAdminToken}`);

    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toContain(
      "School-scoped library access required",
    );
  });

  it("rejects invalid library params, queries, bodies, and empty updates", async () => {
    const [unknownBookQueryRes, invalidStatusRes, invalidIdRes, emptyUpdateRes] =
      await Promise.all([
        request(app)
          .get("/api/library/books?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/library/transactions?status=checked-out")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/library/books/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/library/books/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
      ]);

    expect(unknownBookQueryRes.status).toBe(400);
    expect(invalidStatusRes.status).toBe(400);
    expect(invalidIdRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);

    const invalidCreateRes = await request(app)
      .post("/api/library/books")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Bad",
        author: "Author",
        total_copies: 1,
        available_copies: 2,
      });

    expect(invalidCreateRes.status).toBe(400);

    const invalidStatsQueryRes = await request(app)
      .get("/api/library/stats?status=issued")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(invalidStatsQueryRes.status).toBe(400);
  });

  it("keeps books and borrowers school-scoped", async () => {
    const createRes = await request(app)
      .post("/api/library/books")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "School Book",
        author: "School Author",
      });
    const bookId = String(createRes.body.data.id);

    const [foreignReadRes, foreignBookIssueRes, foreignBorrowerIssueRes] =
      await Promise.all([
        request(app)
          .get(`/api/library/books/${foreignBookId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .post("/api/library/transactions/issue")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            book_id: foreignBookId,
            borrower_id: studentBorrowerId,
            borrower_type: "student",
          }),
        request(app)
          .post("/api/library/transactions/issue")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            book_id: bookId,
            borrower_id: foreignStudentBorrowerId,
            borrower_type: "student",
          }),
      ]);

    expect(foreignReadRes.status).toBe(404);
    expect(foreignBookIssueRes.status).toBe(404);
    expect(foreignBorrowerIssueRes.status).toBe(404);

    await request(app)
      .delete(`/api/library/books/${bookId}`)
      .set("Authorization", `Bearer ${adminToken}`);
  });
});
