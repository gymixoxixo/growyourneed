import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { v4 as uuidv4 } from "uuid";

import db from "../backend/db";
import searchRouter from "../backend/routes/search";
import { buildApp, cleanupSchoolWorkspace, createTestUser } from "./helpers";

let app: ReturnType<typeof buildApp>;
const createdSchoolIds = new Set<string>();

interface SchoolSearchResult {
  id: string;
  type: "student" | "user" | "course" | "document" | "event";
  name: string;
  email: string | null;
  path: string;
}

const authHeader = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

const expectSearchResult = (
  results: SchoolSearchResult[],
  expected: Pick<SchoolSearchResult, "id" | "type" | "path">,
) => {
  expect(results).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: expected.id,
        type: expected.type,
        path: expected.path,
      }),
    ]),
  );
};

describe("Search API", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/search", router: searchRouter });
  });

  afterEach(() => {
    for (const schoolId of createdSchoolIds) {
      db.prepare("DELETE FROM school_events WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM documents WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM courses WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      cleanupSchoolWorkspace(schoolId);
    }
    createdSchoolIds.clear();
  });

  it("returns school-admin search results with concrete admin shell routes", async () => {
    const schoolId = `search-school-${uuidv4()}`;
    createdSchoolIds.add(schoolId);
    const admin = createTestUser({
      role: "admin",
      school_id: schoolId,
      email: `search-admin-${uuidv4()}@example.com`,
      name: "Search Admin",
    });
    const teacher = createTestUser({
      role: "teacher",
      school_id: schoolId,
      email: `search-teacher-${uuidv4()}@example.com`,
      name: "Search Route Teacher",
    });

    const studentId = uuidv4();
    const studentEmail = `student-search-${uuidv4()}@example.com`;
    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, 'Grade 8', 'active', ?, ?, ?)`,
    ).run(
      studentId,
      "Search Route Student",
      studentEmail,
      "Search Parent",
      `search-parent-${uuidv4()}@example.com`,
      schoolId,
    );

    const courseId = uuidv4();
    const courseName = `Search Route Algebra ${uuidv4()}`;
    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, ?, ?, ?, 'Searchable course', 3, 'active', ?)`,
    ).run(courseId, courseName, `SRC-${courseId.slice(0, 8)}`, teacher.id, schoolId);

    const documentId = uuidv4();
    const documentTitle = `Search Route Handbook ${uuidv4()}`;
    db.prepare(
      `INSERT INTO documents (
         id, title, content, type, school_id, individual_account_id
       ) VALUES (?, ?, 'Searchable admissions document', 'policy', ?, NULL)`,
    ).run(documentId, documentTitle, schoolId);

    const eventId = uuidv4();
    const eventTitle = `Search Route Calendar Event ${uuidv4()}`;
    db.prepare(
      `INSERT INTO school_events (
         id, title, description, event_type, start_date, end_date, location,
         target_audience, is_holiday, color, school_id
       ) VALUES (?, ?, 'Searchable calendar event', 'academic', ?, ?, ?, 'all', 0, '#4F46E5', ?)`,
    ).run(
      eventId,
      eventTitle,
      "2026-09-01",
      "2026-09-01",
      "Main Hall",
      schoolId,
    );

    const studentSearchRes = await request(app)
      .get("/api/search")
      .set(authHeader(admin.token))
      .query({ q: studentEmail });
    expect(studentSearchRes.status).toBe(200);
    expectSearchResult(studentSearchRes.body.data as SchoolSearchResult[], {
      id: studentId,
      type: "student",
      path: "/student/academics",
    });

    const userSearchRes = await request(app)
      .get("/api/search")
      .set(authHeader(admin.token))
      .query({ q: teacher.email });
    expect(userSearchRes.status).toBe(200);
    expectSearchResult(userSearchRes.body.data as SchoolSearchResult[], {
      id: teacher.id,
      type: "user",
      path: "/platform/profiles",
    });

    const courseSearchRes = await request(app)
      .get("/api/search")
      .set(authHeader(admin.token))
      .query({ q: courseName });
    expect(courseSearchRes.status).toBe(200);
    expectSearchResult(courseSearchRes.body.data as SchoolSearchResult[], {
      id: courseId,
      type: "course",
      path: "/student/courses",
    });

    const documentSearchRes = await request(app)
      .get("/api/search")
      .set(authHeader(admin.token))
      .query({ q: documentTitle });
    expect(documentSearchRes.status).toBe(200);
    expectSearchResult(documentSearchRes.body.data as SchoolSearchResult[], {
      id: documentId,
      type: "document",
      path: "/admissions/documents",
    });

    const eventSearchRes = await request(app)
      .get("/api/search")
      .set(authHeader(admin.token))
      .query({ q: eventTitle });
    expect(eventSearchRes.status).toBe(200);
    expectSearchResult(eventSearchRes.body.data as SchoolSearchResult[], {
      id: eventId,
      type: "event",
      path: "/school-life/calendar",
    });
  });
});
