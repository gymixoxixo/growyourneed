import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentContentRouter from "../backend/routes/student/content";
import type {
  StudentContentType,
  StudentCourseContent,
} from "../shared/student-content";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-content-wires";
const OTHER_SCHOOL = "test-student-content-wires-other";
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
    name: "Content Student",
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
  name = "Content Biology",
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
     ) VALUES (?, ?, ?, ?, 'Content course', 3, 'active', ?)`,
  ).run(id, name, `CNT-${id.slice(0, 8)}`, teacherId, schoolId);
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

function seedContent({
  schoolId = SCHOOL,
  courseId,
  teacherId,
  title,
  contentType,
  createdAt,
  orderIndex = 0,
  fileUrl = "https://content.example.test/material",
}: {
  schoolId?: string;
  courseId: string;
  teacherId: string;
  title: string;
  contentType: StudentContentType;
  createdAt: string;
  orderIndex?: number;
  fileUrl?: string | null;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO course_content (
       id,
       course_id,
       teacher_id,
       title,
       content_type,
       file_url,
       description,
       order_index,
       school_id,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, 'Seeded course material', ?, ?, ?, ?)`,
  ).run(
    id,
    courseId,
    teacherId,
    title,
    contentType,
    fileUrl,
    orderIndex,
    schoolId,
    createdAt,
    createdAt,
  );
  return id;
}

describe("student content wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/content",
      router: studentContentRouter,
    });
  });

  afterEach(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM course_content WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM enrollments WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM courses WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("lists only content from the signed-in student's active enrolled courses", async () => {
    const { user, studentId } = createStudentWorkspace(
      `content-list-${uuidv4()}@example.com`,
    );
    const teacher = createSchoolUser("teacher");
    const otherTeacher = createSchoolUser("teacher", OTHER_SCHOOL);
    const activeCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Active Biology",
    });
    const droppedCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Dropped History",
    });
    const unenrolledCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Unenrolled Math",
    });
    const otherSchoolCourseId = seedCourse({
      schoolId: OTHER_SCHOOL,
      teacherId: otherTeacher.id,
      name: "Other School Literature",
    });

    seedEnrollment({ studentId, courseId: activeCourseId });
    seedEnrollment({
      studentId,
      courseId: droppedCourseId,
      status: "dropped",
    });

    const videoId = seedContent({
      courseId: activeCourseId,
      teacherId: teacher.id,
      title: "Lab introduction",
      contentType: "video",
      createdAt: "2026-06-01T10:00:00.000Z",
      orderIndex: 2,
    });
    const pdfId = seedContent({
      courseId: activeCourseId,
      teacherId: teacher.id,
      title: "Reading pack",
      contentType: "pdf",
      createdAt: "2026-06-02T10:00:00.000Z",
      orderIndex: 1,
      fileUrl: null,
    });
    seedContent({
      courseId: droppedCourseId,
      teacherId: teacher.id,
      title: "Dropped course content",
      contentType: "document",
      createdAt: "2026-06-03T10:00:00.000Z",
    });
    seedContent({
      courseId: unenrolledCourseId,
      teacherId: teacher.id,
      title: "Unenrolled content",
      contentType: "slides",
      createdAt: "2026-06-04T10:00:00.000Z",
    });
    seedContent({
      schoolId: OTHER_SCHOOL,
      courseId: otherSchoolCourseId,
      teacherId: otherTeacher.id,
      title: "Other school content",
      contentType: "link",
      createdAt: "2026-06-05T10:00:00.000Z",
    });

    const res = await request(app)
      .get("/api/student/content")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    const items = (res.body as { data: StudentCourseContent[] }).data;
    expect(items.map((item) => item.id)).toEqual([pdfId, videoId]);
    expect(items[0]).toEqual(
      expect.objectContaining({
        id: pdfId,
        course_name: "Active Biology",
        teacher_name: "teacher user",
        file_url: null,
        school_id: SCHOOL,
        updated_at: "2026-06-02T10:00:00.000Z",
      }),
    );

    const courseFilter = await request(app)
      .get(`/api/student/content?course_id=${activeCourseId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(courseFilter.status).toBe(200);
    expect(
      ((courseFilter.body as { data: StudentCourseContent[] }).data).map(
        (item) => item.id,
      ),
    ).toEqual([pdfId, videoId]);

    const typeFilter = await request(app)
      .get("/api/student/content?content_type=video")
      .set("Authorization", `Bearer ${user.token}`);

    expect(typeFilter.status).toBe(200);
    expect(
      ((typeFilter.body as { data: StudentCourseContent[] }).data).map(
        (item) => item.id,
      ),
    ).toEqual([videoId]);

    const invalidType = await request(app)
      .get("/api/student/content?content_type=audio")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidType.status).toBe(400);

    const invalidCourse = await request(app)
      .get("/api/student/content?course_id=not-a-course")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidCourse.status).toBe(400);

    const unsupportedQuery = await request(app)
      .get("/api/student/content?status=published")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedQuery.status).toBe(400);
  });

  it("returns recent and detail content only from accessible enrolled courses", async () => {
    const { user, studentId } = createStudentWorkspace(
      `content-detail-${uuidv4()}@example.com`,
    );
    const teacher = createSchoolUser("teacher");
    const activeCourseId = seedCourse({ teacherId: teacher.id });
    const privateCourseId = seedCourse({
      teacherId: teacher.id,
      name: "Private Course",
    });
    seedEnrollment({ studentId, courseId: activeCourseId });

    const olderId = seedContent({
      courseId: activeCourseId,
      teacherId: teacher.id,
      title: "Older resource",
      contentType: "document",
      createdAt: "2026-05-01T10:00:00.000Z",
    });
    const newerId = seedContent({
      courseId: activeCourseId,
      teacherId: teacher.id,
      title: "Newer resource",
      contentType: "slides",
      createdAt: "2026-05-03T10:00:00.000Z",
    });
    const inaccessibleId = seedContent({
      courseId: privateCourseId,
      teacherId: teacher.id,
      title: "Private resource",
      contentType: "pdf",
      createdAt: "2026-05-04T10:00:00.000Z",
    });

    const recent = await request(app)
      .get("/api/student/content/recent")
      .set("Authorization", `Bearer ${user.token}`);

    expect(recent.status).toBe(200);
    expect(
      ((recent.body as { data: StudentCourseContent[] }).data).map(
        (item) => item.id,
      ),
    ).toEqual([newerId, olderId]);

    const recentWithQuery = await request(app)
      .get("/api/student/content/recent?limit=10")
      .set("Authorization", `Bearer ${user.token}`);

    expect(recentWithQuery.status).toBe(400);

    const detail = await request(app)
      .get(`/api/student/content/${newerId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(detail.status).toBe(200);
    expect(detail.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: newerId,
        title: "Newer resource",
        content_type: "slides",
      }),
    });

    const detailWithQuery = await request(app)
      .get(`/api/student/content/${newerId}?include=teacher`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(detailWithQuery.status).toBe(400);

    const detailWithBody = await request(app)
      .get(`/api/student/content/${newerId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ include: "teacher" });

    expect(detailWithBody.status).toBe(400);

    const inaccessible = await request(app)
      .get(`/api/student/content/${inaccessibleId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(inaccessible.status).toBe(404);

    const invalidId = await request(app)
      .get("/api/student/content/not-a-content-id")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidId.status).toBe(400);
  });

  it("sanitizes unsafe material URLs from the student content API", async () => {
    const { user, studentId } = createStudentWorkspace(
      `content-safe-url-${uuidv4()}@example.com`,
    );
    const teacher = createSchoolUser("teacher");
    const activeCourseId = seedCourse({ teacherId: teacher.id });
    seedEnrollment({ studentId, courseId: activeCourseId });

    const unsafeId = seedContent({
      courseId: activeCourseId,
      teacherId: teacher.id,
      title: "Unsafe material",
      contentType: "link",
      createdAt: "2026-06-05T10:00:00.000Z",
      fileUrl: "javascript:alert(1)",
    });
    const protocolRelativeId = seedContent({
      courseId: activeCourseId,
      teacherId: teacher.id,
      title: "Protocol relative material",
      contentType: "link",
      createdAt: "2026-06-04T10:00:00.000Z",
      fileUrl: "//evil.example.test/file.pdf",
    });
    const internalId = seedContent({
      courseId: activeCourseId,
      teacherId: teacher.id,
      title: "Internal material",
      contentType: "pdf",
      createdAt: "2026-06-03T10:00:00.000Z",
      fileUrl: "/uploads/content/internal.pdf",
    });
    const externalId = seedContent({
      courseId: activeCourseId,
      teacherId: teacher.id,
      title: "External material",
      contentType: "document",
      createdAt: "2026-06-02T10:00:00.000Z",
      fileUrl: " https://content.example.test/external.pdf ",
    });

    const list = await request(app)
      .get("/api/student/content")
      .set("Authorization", `Bearer ${user.token}`);

    expect(list.status).toBe(200);
    const itemsById = new Map(
      ((list.body as { data: StudentCourseContent[] }).data).map((item) => [
        item.id,
        item,
      ]),
    );
    expect(itemsById.get(unsafeId)?.file_url).toBeNull();
    expect(itemsById.get(protocolRelativeId)?.file_url).toBeNull();
    expect(itemsById.get(internalId)?.file_url).toBe(
      "/uploads/content/internal.pdf",
    );
    expect(itemsById.get(externalId)?.file_url).toBe(
      "https://content.example.test/external.pdf",
    );

    const detail = await request(app)
      .get(`/api/student/content/${unsafeId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(detail.status).toBe(200);
    expect(
      (detail.body as { data: StudentCourseContent }).data.file_url,
    ).toBeNull();
  });

  it("enforces student-only access and handles missing active student identity truthfully", async () => {
    const admin = createSchoolUser("admin");
    const userWithoutStudent = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `content-missing-${uuidv4()}@example.com`,
      name: "Missing Content Student",
    });
    const contentId = uuidv4();

    const adminRes = await request(app)
      .get("/api/student/content")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const missingList = await request(app)
      .get("/api/student/content")
      .set("Authorization", `Bearer ${userWithoutStudent.token}`);

    expect(missingList.status).toBe(200);
    expect(missingList.body).toEqual({ status: "success", data: [] });

    const missingRecent = await request(app)
      .get("/api/student/content/recent")
      .set("Authorization", `Bearer ${userWithoutStudent.token}`);

    expect(missingRecent.status).toBe(200);
    expect(missingRecent.body).toEqual({ status: "success", data: [] });

    const missingDetail = await request(app)
      .get(`/api/student/content/${contentId}`)
      .set("Authorization", `Bearer ${userWithoutStudent.token}`);

    expect(missingDetail.status).toBe(404);
  });

  it("uses safe content URLs before rendering material links", () => {
    const shared = read("shared/student-content.ts");
    const route = read("backend/routes/student/content.ts");
    const page = read("src/pages/student/Content/index.tsx");
    const myCoursesPage = read("src/pages/student/MyCourses/index.tsx");

    expect(shared).toContain("getSafeStudentContentUrl");
    expect(route).toContain("getSafeStudentContentUrl");
    expect(page).toContain("getSafeStudentContentUrl");
    expect(myCoursesPage).toContain("getSafeStudentContentUrl");
    expect(page).toContain('data-testid="student-content-card-material-link"');
    expect(page).toContain('data-testid="student-content-detail-material-link"');
    expect(myCoursesPage).toContain(
      'data-testid="student-course-resource-material-link"',
    );
    expect(page).not.toContain("href={item.file_url}");
    expect(myCoursesPage).not.toContain("href={item.file_url}");
  });
});
