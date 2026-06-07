import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentExamsRouter from "../backend/routes/student/exams";
import type { StudentExam, StudentExamResult } from "../shared/student-exams";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-exams-wires";
const OTHER_SCHOOL = "test-student-exams-wires-other";

let app: ReturnType<typeof buildApp>;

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
    name: "Exam Student",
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

function seedCourse(name: string, schoolId = SCHOOL) {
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
     ) VALUES (?, ?, ?, NULL, 'Exam course', 3, 'active', ?)`,
  ).run(id, name, `EXM-${id.slice(0, 8)}`, schoolId);
  return id;
}

function enrollStudent({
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
     ) VALUES (?, ?, ?, '2026-01-01', ?, ?)`,
  ).run(uuidv4(), studentId, courseId, status, schoolId);
}

function seedExam({
  courseId,
  schoolId = SCHOOL,
  title,
  date,
  startTime = "09:00",
  endTime = "10:00",
  room = "Room 10",
}: {
  courseId: string | null;
  schoolId?: string;
  title: string;
  date: string;
  startTime?: string;
  endTime?: string;
  room?: string | null;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO exams (
       id,
       title,
       course_id,
       exam_type,
       date,
       start_time,
       end_time,
       room,
       max_marks,
       passing_marks,
       status,
       instructions,
       school_id,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, 'midterm', ?, ?, ?, ?, 100, 50, 'scheduled', 'Read all questions.', ?, ?, ?)`,
  ).run(
    id,
    title,
    courseId,
    date,
    startTime,
    endTime,
    room,
    schoolId,
    "2026-01-01T10:00:00.000Z",
    "2026-01-02T10:00:00.000Z",
  );
  return id;
}

function seedAttendee({
  examId,
  studentId,
  schoolId = SCHOOL,
  attendanceStatus = "registered",
}: {
  examId: string;
  studentId: string;
  schoolId?: string;
  attendanceStatus?: "registered" | "checked_in" | "absent" | "excused";
}) {
  db.prepare(
    `INSERT INTO exam_attendees (
       id,
       exam_id,
       student_id,
       attendance_status,
       school_id
     ) VALUES (?, ?, ?, ?, ?)`,
  ).run(uuidv4(), examId, studentId, attendanceStatus, schoolId);
}

function seedResult({
  examId,
  studentId,
  schoolId = SCHOOL,
  publishStatus = "published",
  marks = 88,
}: {
  examId: string;
  studentId: string;
  schoolId?: string;
  publishStatus?: "draft" | "published" | "withheld" | null;
  marks?: number;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO exam_results (
       id,
       exam_id,
       student_id,
       marks_obtained,
       grade,
       remarks,
       status,
       publish_status,
       published_at,
       school_id,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, ?, 'A', 'Strong result', 'graded', ?, '2026-03-01T10:00:00.000Z', ?, ?, ?)`,
  ).run(
    id,
    examId,
    studentId,
    marks,
    publishStatus,
    schoolId,
    "2026-03-01T10:00:00.000Z",
    "2026-03-02T10:00:00.000Z",
  );
  return id;
}

describe("student exam wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/exams",
      router: studentExamsRouter,
    });
  });

  afterEach(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM exam_results WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM exam_attendees WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM exams WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM enrollments WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM courses WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("lists only exams visible to the signed-in active student", async () => {
    const { user, studentId } = createStudentWorkspace(
      `exam-list-${uuidv4()}@example.com`,
    );
    const { studentId: otherStudentId } = createStudentWorkspace(
      `exam-other-${uuidv4()}@example.com`,
    );
    const { studentId: otherSchoolStudentId } = createStudentWorkspace(
      `exam-other-school-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );

    const activeCourseId = seedCourse("Active Algebra");
    const droppedCourseId = seedCourse("Dropped History");
    const attendedCourseId = seedCourse("Explicit Biology");
    const otherStudentCourseId = seedCourse("Other Student Physics");
    const otherSchoolCourseId = seedCourse("Other School Literature", OTHER_SCHOOL);

    enrollStudent({ studentId, courseId: activeCourseId });
    enrollStudent({
      studentId,
      courseId: droppedCourseId,
      status: "dropped",
    });
    enrollStudent({ studentId, courseId: attendedCourseId });
    enrollStudent({ studentId: otherStudentId, courseId: otherStudentCourseId });
    enrollStudent({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      courseId: otherSchoolCourseId,
    });

    const legacyCourseExamId = seedExam({
      courseId: activeCourseId,
      title: "Algebra Legacy Exam",
      date: "2026-04-01",
      startTime: "08:00",
      endTime: "09:15",
    });
    const explicitCourseExamId = seedExam({
      courseId: attendedCourseId,
      title: "Biology Explicit Exam",
      date: "2026-04-02",
      startTime: "09:00",
      endTime: "10:00",
    });
    seedAttendee({ examId: explicitCourseExamId, studentId });

    const schoolwideExamId = seedExam({
      courseId: null,
      title: "Schoolwide Oral Exam",
      date: "2026-04-03",
      startTime: "11:00",
      endTime: "11:30",
      room: null,
    });
    seedAttendee({ examId: schoolwideExamId, studentId });

    const excusedExamId = seedExam({
      courseId: activeCourseId,
      title: "Excused Exam",
      date: "2026-04-04",
    });
    seedAttendee({
      examId: excusedExamId,
      studentId,
      attendanceStatus: "excused",
    });

    seedExam({
      courseId: droppedCourseId,
      title: "Dropped Course Exam",
      date: "2026-04-05",
    });
    const otherStudentExamId = seedExam({
      courseId: otherStudentCourseId,
      title: "Other Student Exam",
      date: "2026-04-06",
    });
    seedAttendee({ examId: otherStudentExamId, studentId: otherStudentId });
    seedExam({
      courseId: null,
      title: "Unassigned Schoolwide Exam",
      date: "2026-04-07",
    });
    seedExam({
      schoolId: OTHER_SCHOOL,
      courseId: otherSchoolCourseId,
      title: "Other School Exam",
      date: "2026-04-08",
    });

    const res = await request(app)
      .get("/api/student/exams")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    const exams = (res.body as { data: StudentExam[] }).data;
    expect(exams.map((exam) => exam.id)).toEqual([
      legacyCourseExamId,
      explicitCourseExamId,
      schoolwideExamId,
    ]);
    expect(exams[0]).toEqual(
      expect.objectContaining({
        id: legacyCourseExamId,
        course_id: activeCourseId,
        course_name: "Active Algebra",
        exam_type: "midterm",
        duration: 75,
        total_marks: 100,
        passing_marks: 50,
        instructions: "Read all questions.",
        updated_at: "2026-01-02T10:00:00.000Z",
      }),
    );
    expect(exams[2].course_id).toBeNull();
    expect(exams[2].room).toBeNull();

    const invalidQuery = await request(app)
      .get("/api/student/exams?status=scheduled")
      .set("Authorization", `Bearer ${user.token}`);
    expect(invalidQuery.status).toBe(400);

    const invalidBody = await request(app)
      .get("/api/student/exams")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ status: "scheduled" });
    expect(invalidBody.status).toBe(400);
  });

  it("returns only published results for the signed-in active student", async () => {
    const { user, studentId } = createStudentWorkspace(
      `exam-results-${uuidv4()}@example.com`,
    );
    const { studentId: otherStudentId } = createStudentWorkspace(
      `exam-results-other-${uuidv4()}@example.com`,
    );
    const { studentId: otherSchoolStudentId } = createStudentWorkspace(
      `exam-results-other-school-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );

    const courseId = seedCourse("Results Algebra");
    const otherSchoolCourseId = seedCourse("Other Results Course", OTHER_SCHOOL);
    enrollStudent({ studentId, courseId });
    enrollStudent({ studentId: otherStudentId, courseId });
    enrollStudent({
      schoolId: OTHER_SCHOOL,
      studentId: otherSchoolStudentId,
      courseId: otherSchoolCourseId,
    });

    const examId = seedExam({
      courseId,
      title: "Published Algebra Result",
      date: "2026-05-01",
    });
    const draftExamId = seedExam({
      courseId,
      title: "Draft Algebra Result",
      date: "2026-05-02",
    });
    const withheldExamId = seedExam({
      courseId,
      title: "Withheld Algebra Result",
      date: "2026-05-03",
    });
    const otherSchoolExamId = seedExam({
      schoolId: OTHER_SCHOOL,
      courseId: otherSchoolCourseId,
      title: "Other School Result",
      date: "2026-05-04",
    });

    const publishedResultId = seedResult({ examId, studentId, marks: 88 });
    seedResult({ examId, studentId: otherStudentId, marks: 99 });
    seedResult({
      examId: draftExamId,
      studentId,
      publishStatus: "draft",
      marks: 70,
    });
    seedResult({
      examId: withheldExamId,
      studentId,
      publishStatus: "withheld",
      marks: 72,
    });
    seedResult({
      schoolId: OTHER_SCHOOL,
      examId: otherSchoolExamId,
      studentId: otherSchoolStudentId,
      marks: 81,
    });

    const res = await request(app)
      .get("/api/student/exams/results")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    const results = (res.body as { data: StudentExamResult[] }).data;
    expect(results.map((result) => result.id)).toEqual([publishedResultId]);
    expect(results[0]).toEqual(
      expect.objectContaining({
        id: publishedResultId,
        exam_id: examId,
        exam_title: "Published Algebra Result",
        course_id: courseId,
        course_name: "Results Algebra",
        student_id: studentId,
        marks_obtained: 88,
        grade: "A",
        remarks: "Strong result",
        status: "graded",
        publish_status: "published",
        total_marks: 100,
        passing_marks: 50,
        updated_at: "2026-03-02T10:00:00.000Z",
      }),
    );

    const invalidQuery = await request(app)
      .get("/api/student/exams/results?limit=10")
      .set("Authorization", `Bearer ${user.token}`);
    expect(invalidQuery.status).toBe(400);

    const invalidBody = await request(app)
      .get("/api/student/exams/results")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ limit: 10 });
    expect(invalidBody.status).toBe(400);
  });

  it("enforces student-only access and returns empty arrays for missing active student identity", async () => {
    const admin = createSchoolUser("admin");
    const userWithoutStudent = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `exam-missing-${uuidv4()}@example.com`,
      name: "Missing Exam Student",
    });

    const adminRes = await request(app)
      .get("/api/student/exams")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(403);

    const missingList = await request(app)
      .get("/api/student/exams")
      .set("Authorization", `Bearer ${userWithoutStudent.token}`);
    expect(missingList.status).toBe(200);
    expect(missingList.body).toEqual({ status: "success", data: [] });

    const missingResults = await request(app)
      .get("/api/student/exams/results")
      .set("Authorization", `Bearer ${userWithoutStudent.token}`);
    expect(missingResults.status).toBe(200);
    expect(missingResults.body).toEqual({ status: "success", data: [] });
  });
});
