import { readFileSync } from "fs";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import parentExamsRouter from "../backend/routes/parent/exams";
import {
  parentExamResultsListSchema,
  parentExamsListSchema,
} from "../backend/validations";
import type {
  ParentExamResult,
  ParentExamScheduleRow,
} from "../shared/parent-exams";
import {
  getParentExamDurationMinutes,
  PARENT_EXAM_RESULTS_QUERY_KEY,
  PARENT_EXAMS_QUERY_KEY,
  toParentExam,
  useParentExamResults,
  useParentExams,
  type ParentExamResultsListResponse,
  type ParentExamsListResponse,
} from "../src/hooks/parent";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-parent-exams-${RUN_ID}`;
const OTHER_SCHOOL = `test-parent-exams-other-${RUN_ID}`;

let app: ReturnType<typeof buildApp>;

function cleanParentExamTables() {
  db.prepare("DELETE FROM exam_results WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare("DELETE FROM exam_attendees WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare("DELETE FROM exams WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare(
    "DELETE FROM guardian_student_relationships WHERE school_id IN (?, ?)",
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare("DELETE FROM enrollments WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare("DELETE FROM courses WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare("DELETE FROM students WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare("DELETE FROM users WHERE school_id IN (?, ?) OR email LIKE ?").run(
    SCHOOL,
    OTHER_SCHOOL,
    `exams-%-${RUN_ID}@test.edu`,
  );
}

function seedStudent({
  schoolId,
  parentEmail,
  name,
}: {
  schoolId: string;
  parentEmail: string;
  name: string;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       parent_name,
       parent_email,
       school_id
     ) VALUES (?, ?, ?, 'Grade 7', 'active', 'Exam Parent', ?, ?)`,
  ).run(id, name, `${id}@student.test`, parentEmail, schoolId);

  return id;
}

function seedCourse({
  schoolId,
  name,
}: {
  schoolId: string;
  name: string;
}) {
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
     ) VALUES (?, ?, ?, NULL, 'Parent exam course', 3, 'active', ?)`,
  ).run(id, name, `PEX-${id.slice(0, 8)}`, schoolId);

  return id;
}

function enrollStudent({
  schoolId,
  studentId,
  courseId,
}: {
  schoolId: string;
  studentId: string;
  courseId: string;
}) {
  db.prepare(
    `INSERT INTO enrollments (
       id,
       student_id,
       course_id,
       enrollment_date,
       status,
       school_id
     ) VALUES (?, ?, ?, '2026-01-10', 'active', ?)`,
  ).run(uuidv4(), studentId, courseId, schoolId);
}

function seedExam({
  schoolId,
  courseId,
  title,
  date = "2026-07-01",
}: {
  schoolId: string;
  courseId: string | null;
  title: string;
  date?: string;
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
       school_id
     ) VALUES (?, ?, ?, 'midterm', ?, '10:00', '11:00', 'Room 12', 100, 50, 'scheduled', ?)`,
  ).run(id, title, courseId, date, schoolId);

  return id;
}

function seedResult({
  schoolId,
  examId,
  studentId,
  publishStatus,
}: {
  schoolId: string;
  examId: string;
  studentId: string;
  publishStatus: "draft" | "published";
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
       school_id
     ) VALUES (?, ?, ?, 91, 'A', 'Strong result', 'graded', ?, ?, ?)`,
  ).run(
    id,
    examId,
    studentId,
    publishStatus,
    publishStatus === "published" ? "2026-06-07T10:00:00.000Z" : null,
    schoolId,
  );

  return id;
}

function linkGuardian({
  schoolId,
  parentId,
  parentEmail,
  studentId,
}: {
  schoolId: string;
  parentId: string;
  parentEmail: string;
  studentId: string;
}) {
  db.prepare(
    `INSERT INTO guardian_student_relationships (
       id,
       school_id,
       student_id,
       guardian_user_id,
       guardian_email,
       guardian_name,
       relationship,
       can_view_exams,
       status
     ) VALUES (?, ?, ?, ?, ?, 'Exam Parent', 'parent', 1, 'active')`,
  ).run(uuidv4(), schoolId, studentId, parentId, parentEmail);
}

describe("parent exams wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/parent/exams",
      router: parentExamsRouter,
    });
  });

  afterEach(() => {
    cleanParentExamTables();
  });

  it("models parent exams and published results as shared success envelopes", () => {
    const scheduleRow: ParentExamScheduleRow = {
      id: "exam-1",
      title: "Algebra Midterm",
      student_id: "student-1",
      student_name: "Exam Student",
      course_id: "course-1",
      course_name: "Algebra",
      exam_type: "midterm",
      date: "2026-07-01",
      start_time: "10:00",
      end_time: "11:00",
      max_marks: 100,
      room: "Room 12",
      status: "scheduled",
      school_id: SCHOOL,
      created_at: "2026-06-07T10:00:00.000Z",
    };
    const result: ParentExamResult = {
      id: "result-1",
      exam_id: "exam-1",
      exam_title: "Algebra Midterm",
      student_id: "student-1",
      student_name: "Exam Student",
      marks_obtained: 91,
      grade: "A",
      status: "graded",
      publish_status: "published",
      published_at: "2026-06-07T10:00:00.000Z",
      school_id: SCHOOL,
      created_at: "2026-06-07T10:00:00.000Z",
    };
    const scheduleResponse: ParentExamsListResponse = {
      status: "success",
      data: [scheduleRow],
    };
    const resultsResponse: ParentExamResultsListResponse = {
      status: "success",
      data: [result],
    };
    const exam = toParentExam(scheduleRow);

    expect(scheduleResponse.data[0].status).toBe("scheduled");
    expect(resultsResponse.data[0].publish_status).toBe("published");
    expect(exam.exam_date).toBe(scheduleRow.date);
    expect(exam.duration_minutes).toBe(60);
    expect(getParentExamDurationMinutes("10:00", "09:00")).toBeNull();
    expect(PARENT_EXAMS_QUERY_KEY).toEqual(["parent-exams"]);
    expect(PARENT_EXAM_RESULTS_QUERY_KEY).toEqual(["parent-exam-results"]);
    expect(typeof useParentExams).toBe("function");
    expect(typeof useParentExamResults).toBe("function");
  });

  it("rejects unsupported parent exam request inputs", () => {
    expect(
      parentExamsListSchema.safeParse({
        params: {},
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      parentExamsListSchema.safeParse({
        params: {},
        query: { student_id: "not-allowed" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      parentExamResultsListSchema.safeParse({
        params: {},
        query: { include: "draft" },
        body: undefined,
      }).success,
    ).toBe(false);
  });

  it("lists only linked-child exams and published results in the current school", async () => {
    cleanParentExamTables();

    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `exams-parent-${RUN_ID}@test.edu`,
      name: "Exam Parent",
    });
    const otherParent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `exams-other-parent-${RUN_ID}@test.edu`,
      name: "Other Exam Parent",
    });
    const crossSchoolParent = createTestUser({
      role: "parent",
      school_id: OTHER_SCHOOL,
      email: `exams-cross-parent-${RUN_ID}@test.edu`,
      name: "Cross Exam Parent",
    });
    const childId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: parent.email,
      name: "Exam Student",
    });
    const otherChildId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: otherParent.email,
      name: "Other Exam Student",
    });
    const crossChildId = seedStudent({
      schoolId: OTHER_SCHOOL,
      parentEmail: crossSchoolParent.email,
      name: "Cross Exam Student",
    });
    linkGuardian({
      schoolId: SCHOOL,
      parentId: parent.id,
      parentEmail: parent.email,
      studentId: childId,
    });

    const courseId = seedCourse({ schoolId: SCHOOL, name: "Algebra" });
    const otherCourseId = seedCourse({ schoolId: SCHOOL, name: "History" });
    const crossCourseId = seedCourse({
      schoolId: OTHER_SCHOOL,
      name: "Cross School Algebra",
    });
    enrollStudent({ schoolId: SCHOOL, studentId: childId, courseId });
    enrollStudent({
      schoolId: SCHOOL,
      studentId: otherChildId,
      courseId: otherCourseId,
    });
    enrollStudent({
      schoolId: OTHER_SCHOOL,
      studentId: crossChildId,
      courseId: crossCourseId,
    });

    const examId = seedExam({
      schoolId: SCHOOL,
      courseId,
      title: "Algebra Midterm",
    });
    const otherExamId = seedExam({
      schoolId: SCHOOL,
      courseId: otherCourseId,
      title: "History Midterm",
    });
    const crossExamId = seedExam({
      schoolId: OTHER_SCHOOL,
      courseId: crossCourseId,
      title: "Cross School Midterm",
    });
    const publishedResultId = seedResult({
      schoolId: SCHOOL,
      examId,
      studentId: childId,
      publishStatus: "published",
    });
    const draftResultId = seedResult({
      schoolId: SCHOOL,
      examId,
      studentId: childId,
      publishStatus: "draft",
    });
    seedResult({
      schoolId: SCHOOL,
      examId: otherExamId,
      studentId: otherChildId,
      publishStatus: "published",
    });
    seedResult({
      schoolId: OTHER_SCHOOL,
      examId: crossExamId,
      studentId: crossChildId,
      publishStatus: "published",
    });

    const [examsRes, resultsRes] = await Promise.all([
      request(app)
        .get("/api/parent/exams")
        .set("Authorization", `Bearer ${parent.token}`),
      request(app)
        .get("/api/parent/exams/results")
        .set("Authorization", `Bearer ${parent.token}`),
    ]);

    expect(examsRes.status).toBe(200);
    const exams = examsRes.body.data as ParentExamScheduleRow[];
    expect(exams.map((exam) => exam.id)).toContain(examId);
    expect(exams.map((exam) => exam.id)).not.toContain(otherExamId);
    expect(exams.map((exam) => exam.id)).not.toContain(crossExamId);
    expect(exams[0]).toEqual(
      expect.objectContaining({
        id: examId,
        student_id: childId,
        student_name: "Exam Student",
        course_name: "Algebra",
      }),
    );

    expect(resultsRes.status).toBe(200);
    const results = resultsRes.body.data as ParentExamResult[];
    expect(results.map((result) => result.id)).toEqual([publishedResultId]);
    expect(results.map((result) => result.id)).not.toContain(draftResultId);
    expect(results[0]).toEqual(
      expect.objectContaining({
        exam_id: examId,
        student_id: childId,
        publish_status: "published",
      }),
    );
  });

  it("keeps parent exam routes parent-only and strictly validated", async () => {
    cleanParentExamTables();

    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `exams-guard-parent-${RUN_ID}@test.edu`,
      name: "Exam Guard Parent",
    });
    const schoollessParent = createTestUser({
      role: "parent",
      school_id: null,
      email: `exams-schoolless-parent-${RUN_ID}@test.edu`,
      name: "Schoolless Parent",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `exams-admin-${RUN_ID}@test.edu`,
      name: "Exam Admin",
    });

    const [adminRes, invalidExamsRes, invalidResultsRes, schoollessRes] =
      await Promise.all([
        request(app)
          .get("/api/parent/exams")
          .set("Authorization", `Bearer ${admin.token}`),
        request(app)
          .get("/api/parent/exams?student_id=not-allowed")
          .set("Authorization", `Bearer ${parent.token}`),
        request(app)
          .get("/api/parent/exams/results?include=draft")
          .set("Authorization", `Bearer ${parent.token}`),
        request(app)
          .get("/api/parent/exams")
          .set("Authorization", `Bearer ${schoollessParent.token}`),
      ]);

    expect(adminRes.status).toBe(403);
    expect(invalidExamsRes.status).toBe(400);
    expect(invalidResultsRes.status).toBe(400);
    expect(schoollessRes.status).toBe(403);
  });

  it("keeps route, hook, page, dashboard, and server wired to the shared contract", () => {
    const sharedContract = readFileSync("shared/parent-exams.ts", "utf8");
    const route = readFileSync("backend/routes/parent/exams.ts", "utf8");
    const hook = readFileSync("src/hooks/parent/useParentExams.ts", "utf8");
    const page = readFileSync("src/pages/parent/Exams/index.tsx", "utf8");
    const dashboard = readFileSync(
      "src/pages/parent/Dashboard/index.tsx",
      "utf8",
    );
    const server = readFileSync("backend/server.ts", "utf8");

    expect(sharedContract).toContain("interface ParentExamScheduleRow");
    expect(sharedContract).toContain("ParentExamResultsListResponse");
    expect(route).toContain("restrictTo(\"parent\")");
    expect(route).toContain("validate(parentExamsListSchema)");
    expect(route).toContain("validate(parentExamResultsListSchema)");
    expect(route).toContain("Response<ParentExamsListResponse>");
    expect(hook).toContain("ParentExamsListResponse");
    expect(hook).toContain("PARENT_EXAMS_QUERY_KEY");
    expect(hook).not.toContain("status: string");
    expect(page).toContain("ParentDataErrorState");
    expect(page).toContain("resultsErrorTitle");
    expect(dashboard).toContain("useParentExams");
    expect(server).toContain('app.use("/api/parent/exams", parentExamsRouter)');
  });
});
