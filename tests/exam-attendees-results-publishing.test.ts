import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import examsRouter from "../backend/routes/exams";
import parentExamsRouter from "../backend/routes/parent/exams";
import studentExamsRouter from "../backend/routes/student/exams";
import teacherExamsRouter from "../backend/routes/teacher/exams";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-exam-attendee-publish-school";

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let teacherId: string;
let parentId: string;
let parentEmail: string;
let studentId: string;
let unenrolledStudentId: string;
let courseId: string;

function formatIsoDate(offsetDays: number) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function cleanExamPublishingTables() {
  cleanTable("exam_results", SCHOOL);
  cleanTable("exam_attendees", SCHOOL);
  cleanTable("exam_sessions", SCHOOL);
  cleanTable("exams", SCHOOL);
  cleanTable("guardian_student_relationships", SCHOOL);
  cleanTable("enrollments", SCHOOL);
  cleanTable("courses", SCHOOL);
  cleanTable("students", SCHOOL);
  cleanTable("users", SCHOOL);
}

describe("Exam attendees and result publishing", () => {
  beforeAll(() => {
    cleanExamPublishingTables();

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "exam-publish-admin@test.edu",
      name: "Exam Publish Admin",
    }).token;

    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "exam-publish-teacher@test.edu",
      name: "Exam Publish Teacher",
    });
    teacherId = teacher.id;
    teacherToken = teacher.token;

    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: "exam-publish-parent@test.edu",
      name: "Exam Publish Parent",
    });
    parentId = parent.id;
    parentEmail = parent.email;
    parentToken = parent.token;

    studentId = uuidv4();
    unenrolledStudentId = uuidv4();
    courseId = uuidv4();

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, 'Grade 7', 'active', ?, ?, ?)`,
    ).run(
      studentId,
      "Exam Publish Student",
      "exam-publish-student@test.edu",
      "Exam Publish Parent",
      parentEmail,
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, 'Grade 7', 'active', ?, ?, ?)`,
    ).run(
      unenrolledStudentId,
      "Unenrolled Exam Student",
      "unenrolled-exam-student@test.edu",
      "Other Parent",
      "other-exam-parent@test.edu",
      SCHOOL,
    );

    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: "exam-publish-student@test.edu",
      name: "Exam Publish Student",
    }).token;

    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, 'Exam Publishing Algebra', ?, ?, 'Exam publishing course', 3, 'active', ?)`,
    ).run(courseId, `EPA-${courseId.slice(0, 8)}`, teacherId, SCHOOL);

    db.prepare(
      `INSERT INTO enrollments (
         id, student_id, course_id, enrollment_date, status, school_id
       ) VALUES (?, ?, ?, ?, 'active', ?)`,
    ).run(uuidv4(), studentId, courseId, formatIsoDate(-30), SCHOOL);

    db.prepare(
      `INSERT INTO guardian_student_relationships (
         id, school_id, student_id, guardian_user_id, guardian_email,
         guardian_name, relationship, can_view_exams, status
       ) VALUES (?, ?, ?, ?, ?, ?, 'parent', 1, 'active')`,
    ).run(
      uuidv4(),
      SCHOOL,
      studentId,
      parentId,
      parentEmail,
      "Exam Publish Parent",
    );

    app = buildApp(
      { path: "/api/exams", router: examsRouter },
      { path: "/api/teacher/exams", router: teacherExamsRouter },
      { path: "/api/student/exams", router: studentExamsRouter },
      { path: "/api/parent/exams", router: parentExamsRouter },
    );
  });

  afterAll(() => {
    cleanExamPublishingTables();
  });

  it("seeds attendees, hides draft results, publishes results, and supports withholding", async () => {
    const createExamRes = await request(app)
      .post("/api/teacher/exams")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        title: "Algebra Attendee Midterm",
        course_id: courseId,
        exam_type: "midterm",
        date: formatIsoDate(10),
        start_time: "10:00",
        end_time: "11:00",
        room: "Room 7",
        max_marks: 100,
        passing_marks: 50,
      });

    expect(createExamRes.status).toBe(201);
    expect(createExamRes.body.data).toEqual(
      expect.objectContaining({
        title: "Algebra Attendee Midterm",
        course_id: courseId,
      }),
    );
    const examId = createExamRes.body.data.id as string;

    const attendeesRes = await request(app)
      .get(`/api/teacher/exams/${examId}/attendees`)
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(attendeesRes.status).toBe(200);
    expect(attendeesRes.body.data).toHaveLength(1);
    expect(attendeesRes.body.data[0]).toEqual(
      expect.objectContaining({
        exam_id: examId,
        student_id: studentId,
        attendance_status: "registered",
      }),
    );

    const studentExamsRes = await request(app)
      .get("/api/student/exams")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(studentExamsRes.status).toBe(200);
    expect(studentExamsRes.body.data.map((exam: { id: string }) => exam.id)).toContain(
      examId,
    );

    const parentExamsRes = await request(app)
      .get("/api/parent/exams")
      .set("Authorization", `Bearer ${parentToken}`);
    expect(parentExamsRes.status).toBe(200);
    expect(parentExamsRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: examId,
          student_id: studentId,
          course_id: courseId,
        }),
      ]),
    );

    const createResultRes = await request(app)
      .post(`/api/teacher/exams/${examId}/results`)
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        student_id: studentId,
        marks_obtained: 88,
        grade: "A",
        remarks: "Strong exam result",
        status: "graded",
      });

    expect(createResultRes.status).toBe(201);
    expect(createResultRes.body.data).toEqual(
      expect.objectContaining({
        exam_id: examId,
        student_id: studentId,
        marks_obtained: 88,
        publish_status: "draft",
      }),
    );
    const resultId = createResultRes.body.data.id as string;

    const hiddenStudentResultsRes = await request(app)
      .get("/api/student/exams/results")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(hiddenStudentResultsRes.status).toBe(200);
    expect(hiddenStudentResultsRes.body.data).toEqual([]);

    const hiddenParentResultsRes = await request(app)
      .get("/api/parent/exams/results")
      .set("Authorization", `Bearer ${parentToken}`);
    expect(hiddenParentResultsRes.status).toBe(200);
    expect(hiddenParentResultsRes.body.data).toEqual([]);

    const publishRes = await request(app)
      .patch(`/api/teacher/exams/${examId}/results/${resultId}/publish`)
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.publish_status).toBe("published");

    const visibleStudentResultsRes = await request(app)
      .get("/api/student/exams/results")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(visibleStudentResultsRes.status).toBe(200);
    expect(visibleStudentResultsRes.body.data).toHaveLength(1);
    expect(visibleStudentResultsRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: resultId,
        publish_status: "published",
      }),
    );

    const visibleParentResultsRes = await request(app)
      .get("/api/parent/exams/results")
      .set("Authorization", `Bearer ${parentToken}`);
    expect(visibleParentResultsRes.status).toBe(200);
    expect(visibleParentResultsRes.body.data).toHaveLength(1);
    expect(visibleParentResultsRes.body.data[0]).toEqual(
      expect.objectContaining({
        id: resultId,
        publish_status: "published",
      }),
    );

    const adminResultsRes = await request(app)
      .get(`/api/exams/${examId}/results`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminResultsRes.status).toBe(200);
    expect(adminResultsRes.body.data).toHaveLength(1);
    expect(adminResultsRes.body.data[0].id).toBe(resultId);

    const withholdRes = await request(app)
      .patch(`/api/exams/results/${resultId}/withhold`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(withholdRes.status).toBe(200);
    expect(withholdRes.body.data.publish_status).toBe("withheld");

    const withheldStudentResultsRes = await request(app)
      .get("/api/student/exams/results")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(withheldStudentResultsRes.status).toBe(200);
    expect(withheldStudentResultsRes.body.data).toEqual([]);

    const republishRes = await request(app)
      .patch(`/api/exams/results/${resultId}/publish`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(republishRes.status).toBe(200);
    expect(republishRes.body.data.publish_status).toBe("published");
  });

  it("rejects attendees and results for students outside the exam course", async () => {
    const createExamRes = await request(app)
      .post("/api/teacher/exams")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        title: "Algebra Eligibility Quiz",
        course_id: courseId,
        exam_type: "quiz",
        date: formatIsoDate(12),
        start_time: "09:00",
        end_time: "09:30",
        max_marks: 20,
        passing_marks: 10,
      });
    expect(createExamRes.status).toBe(201);
    const examId = createExamRes.body.data.id as string;

    const attendeeRes = await request(app)
      .post(`/api/teacher/exams/${examId}/attendees`)
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({ student_ids: [unenrolledStudentId] });
    expect(attendeeRes.status).toBe(403);

    const resultRes = await request(app)
      .post(`/api/teacher/exams/${examId}/results`)
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        student_id: unenrolledStudentId,
        marks_obtained: 18,
        grade: "A",
        status: "graded",
      });
    expect(resultRes.status).toBe(403);
  });
});
