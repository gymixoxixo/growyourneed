import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import reportCardsRouter from "../backend/routes/report-cards";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-reportcards-school";
let app: ReturnType<typeof buildApp>;
let token: string;
let studentId: string;
let cardId: string;

describe("Report Cards API", () => {
  beforeAll(() => {
    const user = createTestUser({ role: "admin", school_id: SCHOOL });
    token = user.token;

    studentId = uuidv4();
    db.prepare(
      `INSERT OR IGNORE INTO students (id, name, email, school_id, status) VALUES (?, 'Bob', 'bob@test.edu', ?, 'active')`,
    ).run(studentId, SCHOOL);

    app = buildApp({ path: "/api/report-cards", router: reportCardsRouter });
  });

  afterAll(() => {
    cleanTable("report_cards", SCHOOL);
    cleanTable("students", SCHOOL);
    cleanTable("users", SCHOOL);
  });

  it("creates a report card", async () => {
    const res = await request(app)
      .post("/api/report-cards")
      .set("Authorization", `Bearer ${token}`)
      .send({
        student_id: studentId,
        term: "Term 1",
        academic_year: "2025-2026",
        gpa: 3.8,
        percentage: 88.5,
      });
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
    cardId = res.body.data.id;
  });

  it("lists report cards", async () => {
    const res = await request(app)
      .get("/api/report-cards")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it("gets a single report card", async () => {
    const res = await request(app)
      .get(`/api/report-cards/${cardId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.student_id).toBe(studentId);
    expect(res.body.data.gpa).toBe(3.8);
  });

  it("generates report cards in bulk", async () => {
    const res = await request(app)
      .post("/api/report-cards/generate")
      .set("Authorization", `Bearer ${token}`)
      .send({ term: "Term 2", academic_year: "2025-2026" });
    expect(res.status).toBe(201);
    expect(res.body.data.generated_count).toBeGreaterThanOrEqual(0);
  });

  it("deletes a report card", async () => {
    const res = await request(app)
      .delete(`/api/report-cards/${cardId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it("returns 404 for deleted card", async () => {
    const res = await request(app)
      .get(`/api/report-cards/${cardId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});
