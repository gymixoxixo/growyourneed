import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import db from "../backend/db";
import reportCardsRouter from "../backend/routes/report-cards";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const puppeteerMocks = vi.hoisted(() => {
  const pdf = vi.fn(async () => Buffer.from("%PDF-1.4 mocked report card"));
  const setContent = vi.fn(async () => undefined);
  const close = vi.fn(async () => undefined);
  const newPage = vi.fn(async () => ({
    setContent,
    pdf,
  }));
  const launch = vi.fn(async () => ({
    newPage,
    close,
  }));

  return {
    close,
    launch,
    newPage,
    pdf,
    setContent,
  };
});

vi.mock("puppeteer", () => ({
  default: {
    launch: puppeteerMocks.launch,
  },
}));

const SCHOOL = `test-report-card-pdf-${uuidv4().slice(0, 8)}`;
const OTHER_SCHOOL = `${SCHOOL}-other`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let cardId: string;
let otherCardId: string;

function seedStudent(schoolId: string, name: string): string {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Grade 10', 'active', ?)`,
  ).run(id, name, `${id}@report-card-pdf.test`, schoolId);
  return id;
}

function seedReportCard(schoolId: string, studentId: string): string {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO report_cards (
       id,
       student_id,
       term,
       academic_year,
       gpa,
       percentage,
       teacher_remarks,
       status,
       school_id
     ) VALUES (?, ?, 'Term 1', '2026-2027', 3.75, 91.5, 'Strong progress', 'published', ?)`,
  ).run(id, studentId, schoolId);
  return id;
}

describe("admin report card PDF API", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/report-cards", router: reportCardsRouter });
    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin-${SCHOOL}@report-card-pdf.test`,
    }).token;

    const studentId = seedStudent(SCHOOL, "PDF Student");
    const otherStudentId = seedStudent(OTHER_SCHOOL, "Other PDF Student");
    cardId = seedReportCard(SCHOOL, studentId);
    otherCardId = seedReportCard(OTHER_SCHOOL, otherStudentId);
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("report_cards", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
  });

  it("returns a generated PDF for an in-school report card", async () => {
    puppeteerMocks.launch.mockClear();
    puppeteerMocks.setContent.mockClear();
    puppeteerMocks.pdf.mockClear();
    puppeteerMocks.close.mockClear();

    const res = await request(app)
      .get(`/api/report-cards/${cardId}/pdf`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/pdf");
    expect(res.headers["content-disposition"]).toContain("report-card-PDF_Student-Term_1.pdf");
    expect(puppeteerMocks.launch).toHaveBeenCalledTimes(1);
    expect(puppeteerMocks.setContent).toHaveBeenCalledWith(
      expect.stringContaining("PDF Student"),
      { waitUntil: "load" },
    );
    expect(puppeteerMocks.pdf).toHaveBeenCalledWith(
      expect.objectContaining({ format: "A4", printBackground: true }),
    );
    expect(puppeteerMocks.close).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid PDF requests before generation", async () => {
    puppeteerMocks.launch.mockClear();

    const invalidIdRes = await request(app)
      .get("/api/report-cards/not-a-uuid/pdf")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(invalidIdRes.status).toBe(400);

    const invalidQueryRes = await request(app)
      .get(`/api/report-cards/${cardId}/pdf?download=true`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(invalidQueryRes.status).toBe(400);

    const crossSchoolRes = await request(app)
      .get(`/api/report-cards/${otherCardId}/pdf`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(crossSchoolRes.status).toBe(404);

    expect(puppeteerMocks.launch).not.toHaveBeenCalled();
  });
});
