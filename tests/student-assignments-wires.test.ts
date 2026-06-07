import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentAssignmentsRouter from "../backend/routes/student/assignments";
import type { StudentAssignment } from "../shared/student-assignments";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-assignments-wires";
const OTHER_SCHOOL = "test-student-assignments-wires-other";

let app: ReturnType<typeof buildApp>;
const root = process.cwd();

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
    name: "Assignment Student",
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
     ) VALUES (?, ?, ?, NULL, 'Assignment course', 3, 'active', ?)`,
  ).run(id, name, `ASG-${id.slice(0, 8)}`, schoolId);
  return id;
}

function enrollStudent(
  studentId: string,
  courseId: string,
  schoolId = SCHOOL,
  status: "active" | "completed" | "dropped" | "suspended" = "active",
) {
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

function seedAssignment({
  courseId,
  schoolId = SCHOOL,
  title,
  status = "active",
  dueDate = "2026-06-30",
}: {
  courseId: string;
  schoolId?: string;
  title: string;
  status?: "active" | "closed" | "draft";
  dueDate?: string | null;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO assignments (
       id,
       course_id,
       title,
       description,
       due_date,
       max_score,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Seeded assignment', ?, 100, ?, ?)`,
  ).run(id, courseId, title, dueDate, status, schoolId);
  return id;
}

function seedSubmission({
  assignmentId,
  studentId,
  schoolId = SCHOOL,
  status = "submitted",
  submittedAt = "2026-01-01T10:00:00.000Z",
  textContent = "Seeded submission",
  fileUrl = null,
}: {
  assignmentId: string;
  studentId: string;
  schoolId?: string;
  status?: "submitted" | "graded" | "returned" | "late";
  submittedAt?: string;
  textContent?: string;
  fileUrl?: string | null;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO submissions (
       id,
       assignment_id,
       student_id,
       file_url,
       text_content,
       submitted_at,
       status,
       score,
       feedback,
       school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)`,
  ).run(
    id,
    assignmentId,
    studentId,
    fileUrl,
    textContent,
    submittedAt,
    status,
    schoolId,
  );
  return id;
}

function getSubmission(id: string, schoolId = SCHOOL) {
  return db
    .prepare(
      `SELECT id,
              assignment_id,
              student_id,
              file_url,
              text_content,
              submitted_at,
              status,
              school_id
       FROM submissions
       WHERE id = ?
         AND school_id = ?
       LIMIT 1`,
    )
    .get(id, schoolId) as
    | {
        id: string;
        assignment_id: string;
        student_id: string;
        file_url: string | null;
        text_content: string | null;
        submitted_at: string;
        status: string;
        school_id: string;
      }
    | undefined;
}

function cleanupUploadedFiles(schoolId: string) {
  const rows = db
    .prepare(
      `SELECT storage_key
       FROM uploaded_files
       WHERE school_id = ?`,
    )
    .all(schoolId) as Array<{ storage_key: string | null }>;
  const uploadsRoot = path.resolve(process.cwd(), "uploads");

  for (const row of rows) {
    if (!row.storage_key) continue;
    const filePath = path.resolve(uploadsRoot, row.storage_key);
    if (
      filePath.startsWith(uploadsRoot + path.sep) &&
      fs.existsSync(filePath)
    ) {
      fs.unlinkSync(filePath);
    }
  }

  db.prepare("DELETE FROM uploaded_files WHERE school_id = ?").run(schoolId);
}

describe("student assignment wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/assignments",
      router: studentAssignmentsRouter,
    });
  });

  afterEach(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanupUploadedFiles(schoolId);
      db.prepare("DELETE FROM submissions WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM assignments WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM enrollments WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM courses WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("lists non-draft assignments only for active enrolled courses with latest submission state", async () => {
    const learner = createStudentWorkspace(`asg-list-${uuidv4()}@example.com`);
    const otherLearner = createStudentWorkspace(
      `asg-foreign-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );
    const enrolledCourseId = seedCourse("Assignment Algebra");
    const droppedCourseId = seedCourse("Assignment History");
    const unEnrolledCourseId = seedCourse("Assignment Literature");
    const otherSchoolCourseId = seedCourse("Assignment Other", OTHER_SCHOOL);
    enrollStudent(learner.studentId, enrolledCourseId);
    enrollStudent(learner.studentId, droppedCourseId, SCHOOL, "dropped");
    enrollStudent(otherLearner.studentId, otherSchoolCourseId, OTHER_SCHOOL);

    const visibleAssignmentId = seedAssignment({
      courseId: enrolledCourseId,
      title: "Visible worksheet",
    });
    seedAssignment({
      courseId: enrolledCourseId,
      title: "Draft worksheet",
      status: "draft",
    });
    seedAssignment({
      courseId: droppedCourseId,
      title: "Dropped worksheet",
    });
    seedAssignment({
      courseId: unEnrolledCourseId,
      title: "Unenrolled worksheet",
    });
    seedAssignment({
      courseId: otherSchoolCourseId,
      schoolId: OTHER_SCHOOL,
      title: "Other school worksheet",
    });
    seedSubmission({
      assignmentId: visibleAssignmentId,
      studentId: learner.studentId,
      status: "submitted",
      submittedAt: "2026-01-01T10:00:00.000Z",
      textContent: "First version",
    });
    const latestSubmissionId = seedSubmission({
      assignmentId: visibleAssignmentId,
      studentId: learner.studentId,
      status: "graded",
      submittedAt: "2026-01-02T10:00:00.000Z",
      textContent: "Final version",
    });

    const res = await request(app)
      .get("/api/student/assignments")
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({
      id: visibleAssignmentId,
      course_id: enrolledCourseId,
      course_name: "Assignment Algebra",
      title: "Visible worksheet",
      status: "graded",
      assignment_status: "active",
      submission_id: latestSubmissionId,
      submission_status: "graded",
      submission_text_content: "Final version",
      school_id: SCHOOL,
    });

    const unsupportedQueryRes = await request(app)
      .get("/api/student/assignments?status=active")
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(unsupportedQueryRes.status).toBe(400);
  });

  it("submits trimmed text for open active assignments and marks overdue work late", async () => {
    const learner = createStudentWorkspace(`asg-submit-${uuidv4()}@example.com`);
    const courseId = seedCourse("Assignment Science");
    enrollStudent(learner.studentId, courseId);
    const assignmentId = seedAssignment({
      courseId,
      title: "Lab report",
      dueDate: "2020-01-01",
    });

    const res = await request(app)
      .post(`/api/student/assignments/${assignmentId}/submissions`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ text_content: "  Finished lab report.  " });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      assignment_id: assignmentId,
      student_id: learner.studentId,
      text_content: "Finished lab report.",
      status: "late",
      school_id: SCHOOL,
    });
    expect(getSubmission(res.body.data.id)).toMatchObject({
      text_content: "Finished lab report.",
      status: "late",
    });
  });

  it("supports file-only submissions and persists uploaded file metadata", async () => {
    const learner = createStudentWorkspace(`asg-file-${uuidv4()}@example.com`);
    const courseId = seedCourse("Assignment Art");
    enrollStudent(learner.studentId, courseId);
    const assignmentId = seedAssignment({
      courseId,
      title: "Portfolio artifact",
    });

    const res = await request(app)
      .post(`/api/student/assignments/${assignmentId}/submissions`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .attach("file", Buffer.from("student artifact"), {
        filename: "artifact.txt",
        contentType: "text/plain",
      });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      assignment_id: assignmentId,
      student_id: learner.studentId,
      text_content: null,
      status: "submitted",
      school_id: SCHOOL,
    });
    expect(typeof res.body.data.file_url).toBe("string");
    const listRes = await request(app)
      .get("/api/student/assignments")
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toEqual([
      expect.objectContaining({
        id: assignmentId,
        submission_file_url: res.body.data.file_url,
        submission_text_content: null,
      }),
    ]);

    const uploadRow = db
      .prepare(
        `SELECT original_name,
                mime_type,
                school_id,
                owner_type,
                owner_id,
                file_purpose
         FROM uploaded_files
         WHERE school_id = ?
           AND file_purpose = 'assignment-submission'
         LIMIT 1`,
      )
      .get(SCHOOL) as
      | {
          original_name: string;
          mime_type: string;
          school_id: string;
          owner_type: string;
          owner_id: string;
          file_purpose: string;
        }
      | undefined;

    expect(uploadRow).toMatchObject({
      original_name: "artifact.txt",
      mime_type: "text/plain",
      school_id: SCHOOL,
      owner_type: "school",
      owner_id: SCHOOL,
      file_purpose: "assignment-submission",
    });
  });

  it("sanitizes unsafe existing submission file URLs in assignment lists", async () => {
    const learner = createStudentWorkspace(
      `asg-safe-url-${uuidv4()}@example.com`,
    );
    const courseId = seedCourse("Assignment Safety");
    enrollStudent(learner.studentId, courseId);
    const unsafeAssignmentId = seedAssignment({
      courseId,
      title: "Unsafe attachment",
      dueDate: "2026-06-01",
    });
    const safeAssignmentId = seedAssignment({
      courseId,
      title: "Safe attachment",
      dueDate: "2026-06-02",
    });
    seedSubmission({
      assignmentId: unsafeAssignmentId,
      studentId: learner.studentId,
      fileUrl: "javascript:alert(1)",
    });
    seedSubmission({
      assignmentId: safeAssignmentId,
      studentId: learner.studentId,
      fileUrl: " https://submissions.example.test/safe.pdf ",
    });

    const res = await request(app)
      .get("/api/student/assignments")
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(res.status).toBe(200);
    const assignmentsById = new Map(
      ((res.body as { data: StudentAssignment[] }).data).map((assignment) => [
        assignment.id,
        assignment,
      ]),
    );
    expect(
      assignmentsById.get(unsafeAssignmentId)?.submission_file_url,
    ).toBeNull();
    expect(assignmentsById.get(safeAssignmentId)?.submission_file_url).toBe(
      "https://submissions.example.test/safe.pdf",
    );
  });

  it("wires submitted text and file evidence into the student assignment cards", () => {
    const page = read("src/pages/student/Assignments/index.tsx");
    const shared = read("shared/student-assignments.ts");
    const route = read("backend/routes/student/assignments.ts");
    const hook = read("src/hooks/student/useStudentAssignments.ts");

    expect(shared).toContain("getSafeStudentAssignmentSubmissionFileUrl");
    expect(route).toContain("getSafeStudentAssignmentSubmissionFileUrl");
    expect(hook).toContain("applyStudentSubmissionToAssignment");
    expect(hook).toContain("updateStudentAssignmentSubmissionCache");
    expect(hook).toContain("queryClient.setQueryData<StudentAssignment[]>");
    expect(hook).toContain("onSuccess: (submission)");
    expect(page).toContain("getSafeStudentAssignmentSubmissionFileUrl");
    expect(page).toContain("submission_text_content");
    expect(page).toContain("submission_file_url");
    expect(page).toContain("student.assignments.submitted_work");
    expect(page).toContain('data-testid="student-assignment-submission-text"');
    expect(page).toContain('data-testid="student-assignment-submission-file"');
    expect(page).toContain("Open attached file");
    expect(page).not.toContain("assignment.submission_file_url?.trim()");
  });

  it("rejects invalid submissions, closed assignments, inaccessible courses, and graded resubmits", async () => {
    const learner = createStudentWorkspace(`asg-reject-${uuidv4()}@example.com`);
    const peer = createStudentWorkspace(`asg-peer-${uuidv4()}@example.com`);
    const courseId = seedCourse("Assignment English");
    const otherCourseId = seedCourse("Assignment Music");
    enrollStudent(learner.studentId, courseId);
    enrollStudent(peer.studentId, otherCourseId);
    const openAssignmentId = seedAssignment({
      courseId,
      title: "Open essay",
    });
    const emptyOpenAssignmentId = seedAssignment({
      courseId,
      title: "Empty open essay",
    });
    const closedAssignmentId = seedAssignment({
      courseId,
      title: "Closed essay",
      status: "closed",
    });
    const inaccessibleAssignmentId = seedAssignment({
      courseId: otherCourseId,
      title: "Peer assignment",
    });
    seedSubmission({
      assignmentId: openAssignmentId,
      studentId: learner.studentId,
      status: "graded",
    });

    const noWorkRes = await request(app)
      .post(`/api/student/assignments/${emptyOpenAssignmentId}/submissions`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({});

    expect(noWorkRes.status).toBe(400);

    const closedRes = await request(app)
      .post(`/api/student/assignments/${closedAssignmentId}/submissions`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ text_content: "Valid text" });

    expect(closedRes.status).toBe(409);

    const unsupportedFieldRes = await request(app)
      .post(`/api/student/assignments/${closedAssignmentId}/submissions`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ text_content: "Valid text", status: "graded" });

    expect(unsupportedFieldRes.status).toBe(400);

    const unsupportedQueryRes = await request(app)
      .post(
        `/api/student/assignments/${openAssignmentId}/submissions?unexpected=true`,
      )
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ text_content: "Valid text" });

    expect(unsupportedQueryRes.status).toBe(400);

    const invalidParamRes = await request(app)
      .post("/api/student/assignments/not-a-uuid/submissions")
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ text_content: "Valid text" });

    expect(invalidParamRes.status).toBe(400);

    const inaccessibleRes = await request(app)
      .post(`/api/student/assignments/${inaccessibleAssignmentId}/submissions`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ text_content: "Valid text" });

    expect(inaccessibleRes.status).toBe(404);

    const gradedResubmitRes = await request(app)
      .post(`/api/student/assignments/${openAssignmentId}/submissions`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ text_content: "Valid text" });

    expect(gradedResubmitRes.status).toBe(409);
  });

  it("enforces the student role and handles missing active student identity truthfully", async () => {
    seedSchool(SCHOOL);
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `asg-admin-${uuidv4()}@example.com`,
    });
    const studentUserOnly = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `asg-user-only-${uuidv4()}@example.com`,
    });
    const courseId = seedCourse("Assignment Missing Profile");
    const assignmentId = seedAssignment({
      courseId,
      title: "Missing profile work",
    });

    const adminRes = await request(app)
      .get("/api/student/assignments")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const missingListRes = await request(app)
      .get("/api/student/assignments")
      .set("Authorization", `Bearer ${studentUserOnly.token}`);

    expect(missingListRes.status).toBe(200);
    expect(missingListRes.body.data).toEqual([]);

    const missingSubmitRes = await request(app)
      .post(`/api/student/assignments/${assignmentId}/submissions`)
      .set("Authorization", `Bearer ${studentUserOnly.token}`)
      .send({ text_content: "No active student row." });

    expect(missingSubmitRes.status).toBe(404);
  });
});
