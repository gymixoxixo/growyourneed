import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentAnnouncementsRouter from "../backend/routes/student/announcements";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-student-announcements-wires";
const OTHER_SCHOOL = "test-student-announcements-wires-other";

interface StudentAnnouncementResponse {
  id: string;
  title: string;
  content: string;
  author_id: string | null;
  author_name: string | null;
  target_audience: "all" | "students";
  priority: "low" | "normal" | "high" | "urgent";
  status: "published";
  expires_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const app = buildApp({
  path: "/api/student/announcements",
  router: studentAnnouncementsRouter,
});

function cleanStudentAnnouncementTables() {
  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    cleanTable("announcements", schoolId);
    cleanTable("students", schoolId);
    cleanTable("users", schoolId);
  }
}

function createStudentWorkspace(
  email: string,
  options: {
    schoolId?: string;
    studentStatus?: "active" | "inactive" | "graduated" | "transferred";
    seedStudent?: boolean;
  } = {},
) {
  const schoolId = options.schoolId ?? SCHOOL;
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name: "Announcement Student",
  });

  if (options.seedStudent ?? true) {
    db.prepare(
      `INSERT INTO students (
         id,
         name,
         email,
         grade,
         status,
         school_id
       ) VALUES (?, ?, ?, 'Grade 10', ?, ?)`,
    ).run(
      uuidv4(),
      user.name,
      email,
      options.studentStatus ?? "active",
      schoolId,
    );
  }

  return user;
}

function seedAnnouncement(
  overrides: {
    schoolId?: string;
    title: string;
    content?: string;
    authorId?: string | null;
    targetAudience?: "all" | "teachers" | "parents" | "students" | "staff";
    priority?: "low" | "normal" | "high" | "urgent";
    status?: "draft" | "published" | "archived";
    expiresAt?: string | null;
    createdAt?: string;
  },
) {
  const id = uuidv4();
  const schoolId = overrides.schoolId ?? SCHOOL;
  const createdAt = overrides.createdAt ?? "2026-06-01 09:00:00";

  db.prepare(
    `INSERT INTO announcements (
       id,
       title,
       content,
       author_id,
       target_audience,
       priority,
       status,
       expires_at,
       school_id,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    overrides.title,
    overrides.content ?? `${overrides.title} body`,
    overrides.authorId ?? null,
    overrides.targetAudience ?? "all",
    overrides.priority ?? "normal",
    overrides.status ?? "published",
    overrides.expiresAt ?? null,
    schoolId,
    createdAt,
    createdAt,
  );

  return id;
}

afterEach(() => {
  cleanStudentAnnouncementTables();
});

describe("student announcement wires", () => {
  it("lists only active student-visible published announcements for the signed-in school", async () => {
    cleanStudentAnnouncementTables();
    const student = createStudentWorkspace("announcements-student@test.edu");
    const author = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "announcements-author@test.edu",
      name: "Announcement Teacher",
    });
    createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: "announcements-other-author@test.edu",
      name: "Other Teacher",
    });

    const schoolwideId = seedAnnouncement({
      title: "Schoolwide Update",
      authorId: author.id,
      targetAudience: "all",
      priority: "high",
      expiresAt: "2999-01-01 00:00:00",
      createdAt: "2026-06-03 09:00:00",
    });
    const studentId = seedAnnouncement({
      title: "Student Assembly",
      authorId: author.id,
      targetAudience: "students",
      priority: "urgent",
      createdAt: "2026-06-04 09:00:00",
    });
    seedAnnouncement({
      title: "Parent Conference",
      targetAudience: "parents",
    });
    seedAnnouncement({
      title: "Teacher Planning",
      targetAudience: "teachers",
    });
    seedAnnouncement({
      title: "Draft Student Announcement",
      targetAudience: "students",
      status: "draft",
    });
    seedAnnouncement({
      title: "Archived Student Announcement",
      targetAudience: "students",
      status: "archived",
    });
    seedAnnouncement({
      title: "Expired Student Announcement",
      targetAudience: "students",
      expiresAt: "2000-01-01 00:00:00",
    });
    seedAnnouncement({
      schoolId: OTHER_SCHOOL,
      title: "Other School Student Announcement",
      targetAudience: "students",
    });

    const res = await request(app)
      .get("/api/student/announcements")
      .set("Authorization", `Bearer ${student.token}`);

    expect(res.status).toBe(200);
    const announcements = res.body.data as StudentAnnouncementResponse[];
    expect(announcements.map((announcement) => announcement.id)).toEqual([
      studentId,
      schoolwideId,
    ]);
    expect(announcements[0]).toEqual(
      expect.objectContaining({
        id: studentId,
        author_id: author.id,
        author_name: "Announcement Teacher",
        target_audience: "students",
        priority: "urgent",
        status: "published",
        school_id: SCHOOL,
      }),
    );
    expect(announcements[1].expires_at).toBe("2999-01-01 00:00:00");
  });

  it("applies strict search, audience, and priority validation", async () => {
    cleanStudentAnnouncementTables();
    const student = createStudentWorkspace(
      "announcements-filter-student@test.edu",
    );
    const author = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "announcements-filter-author@test.edu",
      name: "Filter Teacher",
    });

    const urgentId = seedAnnouncement({
      title: "Lab Safety",
      content: "Chemistry lab expectations are updated.",
      authorId: author.id,
      targetAudience: "students",
      priority: "urgent",
      createdAt: "2026-06-04 10:00:00",
    });
    seedAnnouncement({
      title: "General Assembly",
      authorId: author.id,
      targetAudience: "all",
      priority: "normal",
      createdAt: "2026-06-03 10:00:00",
    });

    const filteredRes = await request(app)
      .get(
        "/api/student/announcements?target_audience=students&priority=urgent&q=chemistry",
      )
      .set("Authorization", `Bearer ${student.token}`);

    expect(filteredRes.status).toBe(200);
    expect(
      (filteredRes.body.data as StudentAnnouncementResponse[]).map(
        (announcement) => announcement.id,
      ),
    ).toEqual([urgentId]);

    const invalidAudienceRes = await request(app)
      .get("/api/student/announcements?target_audience=parents")
      .set("Authorization", `Bearer ${student.token}`);
    expect(invalidAudienceRes.status).toBe(400);

    const unknownQueryRes = await request(app)
      .get("/api/student/announcements?status=published")
      .set("Authorization", `Bearer ${student.token}`);
    expect(unknownQueryRes.status).toBe(400);

    const unsupportedBodyRes = await request(app)
      .get("/api/student/announcements")
      .set("Authorization", `Bearer ${student.token}`)
      .send({ status: "published" });
    expect(unsupportedBodyRes.status).toBe(400);

    const longSearchRes = await request(app)
      .get(`/api/student/announcements?q=${"a".repeat(121)}`)
      .set("Authorization", `Bearer ${student.token}`);
    expect(longSearchRes.status).toBe(400);
  });

  it("enforces student-only access and empty arrays for missing active student identity", async () => {
    cleanStudentAnnouncementTables();
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "announcements-admin@test.edu",
      name: "Announcement Admin",
    });
    const missingProfile = createStudentWorkspace(
      "announcements-missing-profile@test.edu",
      {
        seedStudent: false,
      },
    );
    const inactiveProfile = createStudentWorkspace(
      "announcements-inactive-profile@test.edu",
      {
        studentStatus: "inactive",
      },
    );

    seedAnnouncement({
      title: "Published Student Update",
      targetAudience: "students",
    });

    const adminRes = await request(app)
      .get("/api/student/announcements")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);

    const missingProfileRes = await request(app)
      .get("/api/student/announcements")
      .set("Authorization", `Bearer ${missingProfile.token}`);
    expect(missingProfileRes.status).toBe(200);
    expect(missingProfileRes.body.data).toEqual([]);

    const inactiveProfileRes = await request(app)
      .get("/api/student/announcements")
      .set("Authorization", `Bearer ${inactiveProfile.token}`);
    expect(inactiveProfileRes.status).toBe(200);
    expect(inactiveProfileRes.body.data).toEqual([]);
  });
});
