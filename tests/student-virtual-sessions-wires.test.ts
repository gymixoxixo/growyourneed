import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, expect, it } from "vitest";
import db from "../backend/db";
import studentVirtualSessionsRouter from "../backend/routes/student/virtual-sessions";
import type { StudentVirtualSession } from "../shared/student-virtual-sessions";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-virtual-sessions";
const OTHER_SCHOOL = "test-student-virtual-sessions-other";
const root = process.cwd();

let app: ReturnType<typeof buildApp>;
type TestUser = ReturnType<typeof createTestUser>;

interface StudentWorkspace {
  user: TestUser;
  studentId: string;
}

interface ActiveEnrollmentFixture extends StudentWorkspace {
  teacher: TestUser;
  otherTeacher: TestUser;
  activeCourseId: string;
  inactiveCourseId: string;
  otherSchoolCourseId: string;
}

interface ActiveSessionIds {
  liveId: string;
  upcomingId: string;
}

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
    name: "Virtual Student",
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

function createSchoolUser(role: "admin" | "teacher", schoolId = SCHOOL) {
  seedSchool(schoolId);
  return createTestUser({
    role,
    school_id: schoolId,
    email: `${role}-${uuidv4()}@example.com`,
    name: `${role} user`,
  });
}

function seedCourse({
  schoolId = SCHOOL,
  teacherId,
  name = "Virtual Biology",
}: {
  schoolId?: string;
  teacherId: string;
  name?: string;
}) {
  seedSchool(schoolId);
  const id = uuidv4();
  db.prepare(
    `INSERT INTO courses (
       id,
       name,
       code,
       teacher_id,
       description,
       credits,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, 'Virtual course', 3, 'active', ?)`,
  ).run(id, name, `VIRT-${id.slice(0, 8)}`, teacherId, schoolId);
  return id;
}

function seedEnrollment({
  studentId,
  courseId,
  schoolId = SCHOOL,
  status = "active",
}: {
  studentId: string;
  courseId: string;
  schoolId?: string;
  status?: "active" | "completed" | "dropped" | "suspended";
}) {
  db.prepare(
    `INSERT INTO enrollments (
       id,
       student_id,
       course_id,
       enrollment_date,
       status,
       school_id
     ) VALUES (?, ?, ?, '2026-01-10', ?, ?)`,
  ).run(uuidv4(), studentId, courseId, status, schoolId);
}

function seedSession({
  schoolId = SCHOOL,
  courseId,
  teacherId,
  title,
  status,
  scheduledAt,
  sessionUrl = "https://class.example.test/session",
}: {
  schoolId?: string;
  courseId: string;
  teacherId: string;
  title: string;
  status: "upcoming" | "live" | "ended" | "cancelled";
  scheduledAt: string;
  sessionUrl?: string | null;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO virtual_sessions (
       id,
       course_id,
       teacher_id,
       title,
       session_url,
       scheduled_at,
       duration_minutes,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, ?, ?, 45, ?, ?)`,
  ).run(id, courseId, teacherId, title, sessionUrl, scheduledAt, status, schoolId);
  return id;
}

function createActiveEnrollmentFixture(email: string): ActiveEnrollmentFixture {
  const { user, studentId } = createStudentWorkspace(email);
  const teacher = createSchoolUser("teacher");
  const otherTeacher = createSchoolUser("teacher", OTHER_SCHOOL);
  const activeCourseId = seedCourse({
    teacherId: teacher.id,
    name: "Virtual Biology",
  });
  const inactiveCourseId = seedCourse({
    teacherId: teacher.id,
    name: "Inactive History",
  });
  const otherSchoolCourseId = seedCourse({
    schoolId: OTHER_SCHOOL,
    teacherId: otherTeacher.id,
    name: "Foreign Class",
  });

  return {
    user,
    studentId,
    teacher,
    otherTeacher,
    activeCourseId,
    inactiveCourseId,
    otherSchoolCourseId,
  };
}

function seedScopedEnrollments(fixture: ActiveEnrollmentFixture) {
  seedEnrollment({ studentId: fixture.studentId, courseId: fixture.activeCourseId });
  seedEnrollment({
    studentId: fixture.studentId,
    courseId: fixture.inactiveCourseId,
    status: "dropped",
  });
  seedEnrollment({
    schoolId: OTHER_SCHOOL,
    studentId: fixture.studentId,
    courseId: fixture.otherSchoolCourseId,
  });
}

function seedActiveSessionScope(fixture: ActiveEnrollmentFixture): ActiveSessionIds {
  const upcomingId = seedSession({
    courseId: fixture.activeCourseId,
    teacherId: fixture.teacher.id,
    title: "Upcoming lab",
    status: "upcoming",
    scheduledAt: "2026-06-10T10:00:00.000Z",
  });
  const liveId = seedSession({
    courseId: fixture.activeCourseId,
    teacherId: fixture.teacher.id,
    title: "Live lab",
    status: "live",
    scheduledAt: "2026-06-04T10:00:00.000Z",
  });
  seedSession({
    courseId: fixture.activeCourseId,
    teacherId: fixture.teacher.id,
    title: "Ended lab",
    status: "ended",
    scheduledAt: "2026-05-01T10:00:00.000Z",
  });
  seedSession({
    courseId: fixture.inactiveCourseId,
    teacherId: fixture.teacher.id,
    title: "Inactive enrollment session",
    status: "upcoming",
    scheduledAt: "2026-06-12T10:00:00.000Z",
  });
  seedSession({
    schoolId: OTHER_SCHOOL,
    courseId: fixture.otherSchoolCourseId,
    teacherId: fixture.otherTeacher.id,
    title: "Other school session",
    status: "upcoming",
    scheduledAt: "2026-06-15T10:00:00.000Z",
  });

  return { liveId, upcomingId };
}

function expectActiveSessionList(
  sessions: StudentVirtualSession[],
  { liveId, upcomingId }: ActiveSessionIds,
) {
  expect(sessions.map((session) => session.id)).toEqual([liveId, upcomingId]);
  expect(sessions[0]).toEqual(
    expect.objectContaining({
      id: liveId,
      course_name: "Virtual Biology",
      teacher_name: "teacher user",
      duration_minutes: 45,
      school_id: SCHOOL,
    }),
  );
}

function parseStudentVirtualSessionResponse(body: unknown): StudentVirtualSession[] {
  return (body as { data: StudentVirtualSession[] }).data;
}

async function getStudentVirtualSessions(token: string, route = "/api/student/virtual-sessions") {
  return request(app).get(route).set("Authorization", `Bearer ${token}`);
}

async function expectVirtualSessionRouteRejected(token: string, route: string) {
  expect((await getStudentVirtualSessions(token, route)).status).toBe(400);
}

function cleanupStudentVirtualSessionData() {
  db.prepare(
    `DELETE FROM virtual_sessions
     WHERE school_id IN (?, ?)`,
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare(
    `DELETE FROM enrollments
     WHERE school_id IN (?, ?)`,
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare(
    `DELETE FROM courses
     WHERE school_id IN (?, ?)`,
  ).run(SCHOOL, OTHER_SCHOOL);

  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
  }
}

beforeAll(() => {
  app = buildApp({
    path: "/api/student/virtual-sessions",
    router: studentVirtualSessionsRouter,
  });
});

afterEach(() => {
  cleanupStudentVirtualSessionData();
});

it("returns only upcoming and live sessions for the signed-in active student's active enrollments", async () => {
  const fixture = createActiveEnrollmentFixture(`virtual-list-${uuidv4()}@example.com`);
  seedScopedEnrollments(fixture);
  const expectedIds = seedActiveSessionScope(fixture);

  const res = await getStudentVirtualSessions(fixture.user.token);

  expect(res.status).toBe(200);
  expectActiveSessionList(parseStudentVirtualSessionResponse(res.body), expectedIds);
  await expectVirtualSessionRouteRejected(
    fixture.user.token,
    "/api/student/virtual-sessions?status=live",
  );
});

it("returns all statuses on the history endpoint while preserving school and enrollment scoping", async () => {
  const { user, studentId } = createStudentWorkspace(`virtual-all-${uuidv4()}@example.com`);
  const teacher = createSchoolUser("teacher");
  const courseId = seedCourse({ teacherId: teacher.id });
  seedEnrollment({ studentId, courseId });

  const endedId = seedSession({
    courseId,
    teacherId: teacher.id,
    title: "Ended review",
    status: "ended",
    scheduledAt: "2026-05-01T10:00:00.000Z",
    sessionUrl: null,
  });
  const cancelledId = seedSession({
    courseId,
    teacherId: teacher.id,
    title: "Cancelled review",
    status: "cancelled",
    scheduledAt: "2026-05-02T10:00:00.000Z",
    sessionUrl: null,
  });
  const upcomingId = seedSession({
    courseId,
    teacherId: teacher.id,
    title: "Upcoming review",
    status: "upcoming",
    scheduledAt: "2026-06-01T10:00:00.000Z",
  });

  const res = await getStudentVirtualSessions(user.token, "/api/student/virtual-sessions/all");

  expect(res.status).toBe(200);
  const sessions = parseStudentVirtualSessionResponse(res.body);
  expect(sessions.map((session) => session.id)).toEqual([upcomingId, cancelledId, endedId]);
  expect(sessions.map((session) => session.status)).toEqual(["upcoming", "cancelled", "ended"]);
  await expectVirtualSessionRouteRejected(user.token, "/api/student/virtual-sessions/all?limit=10");
});

it("sanitizes unsafe virtual session URLs from the student API", async () => {
  const { user, studentId } = createStudentWorkspace(`virtual-safe-url-${uuidv4()}@example.com`);
  const teacher = createSchoolUser("teacher");
  const courseId = seedCourse({ teacherId: teacher.id });
  seedEnrollment({ studentId, courseId });

  const unsafeId = seedSession({
    courseId,
    teacherId: teacher.id,
    title: "Unsafe session",
    status: "upcoming",
    scheduledAt: "2026-06-01T10:00:00.000Z",
    sessionUrl: "javascript:alert(1)",
  });
  const protocolRelativeId = seedSession({
    courseId,
    teacherId: teacher.id,
    title: "Protocol relative session",
    status: "upcoming",
    scheduledAt: "2026-06-02T10:00:00.000Z",
    sessionUrl: "//evil.example.test/class",
  });
  const internalId = seedSession({
    courseId,
    teacherId: teacher.id,
    title: "Internal session",
    status: "upcoming",
    scheduledAt: "2026-06-03T10:00:00.000Z",
    sessionUrl: "/live/virtual/internal",
  });
  const externalId = seedSession({
    courseId,
    teacherId: teacher.id,
    title: "External session",
    status: "live",
    scheduledAt: "2026-06-04T10:00:00.000Z",
    sessionUrl: " https://class.example.test/session ",
  });

  const res = await getStudentVirtualSessions(user.token);

  expect(res.status).toBe(200);
  const sessionsById = new Map(
    parseStudentVirtualSessionResponse(res.body).map((session) => [session.id, session]),
  );
  expect(sessionsById.get(unsafeId)?.session_url).toBeNull();
  expect(sessionsById.get(unsafeId)?.has_join_url).toBe(false);
  expect(sessionsById.get(protocolRelativeId)?.session_url).toBeNull();
  expect(sessionsById.get(protocolRelativeId)?.has_join_url).toBe(false);
  expect(sessionsById.get(internalId)?.session_url).toBe("/live/virtual/internal");
  expect(sessionsById.get(internalId)?.has_join_url).toBe(true);
  expect(sessionsById.get(externalId)?.session_url).toBe("https://class.example.test/session");
  expect(sessionsById.get(externalId)?.has_join_url).toBe(true);
});

it("enforces student-only access and returns empty arrays for missing active student identity", async () => {
  const admin = createSchoolUser("admin");
  const userWithoutStudent = createTestUser({
    role: "student",
    school_id: SCHOOL,
    email: `virtual-missing-${uuidv4()}@example.com`,
    name: "Missing Student",
  });

  const adminRes = await getStudentVirtualSessions(admin.token);

  expect(adminRes.status).toBe(403);

  const missingActiveRes = await getStudentVirtualSessions(userWithoutStudent.token);

  expect(missingActiveRes.status).toBe(200);
  expect(missingActiveRes.body).toEqual({ status: "success", data: [] });

  const missingAllRes = await getStudentVirtualSessions(
    userWithoutStudent.token,
    "/api/student/virtual-sessions/all",
  );

  expect(missingAllRes.status).toBe(200);
  expect(missingAllRes.body).toEqual({ status: "success", data: [] });
});

it("uses safe virtual session URLs before rendering join links", () => {
  const shared = read("shared/student-virtual-sessions.ts");
  const route = read("backend/routes/student/virtual-sessions.ts");
  const page = read("apps/web/src/pages/student/VirtualClass/index.tsx");

  expect(shared).toContain("getSafeStudentVirtualSessionUrl");
  expect(route).toContain("getSafeStudentVirtualSessionUrl");
  expect(page).toContain("getSafeStudentVirtualSessionUrl");
  expect(page).toContain("session.has_join_url");
  expect(page).toContain('data-testid="student-virtual-session-link"');
  expect(page).toContain('data-testid="student-virtual-session-link-unavailable"');
  expect(page).not.toContain("href={session.session_url");
});

it("uses the shared grouping contract so live sessions are not duplicated as upcoming", () => {
  const page = read("apps/web/src/pages/student/VirtualClass/index.tsx");

  expect(page).toContain("groupStudentVirtualSessionsForView");
  expect(page).toContain("upcoming: upcomingSessions");
  expect(page).toContain("upcomingSessions.map");
  expect(page).not.toContain("upcoming.map((session)");
});
