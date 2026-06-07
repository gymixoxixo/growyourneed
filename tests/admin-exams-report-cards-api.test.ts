import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import examsRouter from "../backend/routes/exams";
import reportCardsRouter from "../backend/routes/report-cards";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-exams-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-exams-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-exams-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let teacherToken: string;
let studentToken: string;
let adminNoSchoolToken: string;
let teacherId: string;
let foreignTeacherId: string;
let studentId: string;
let foreignStudentId: string;
let courseId: string;
let foreignCourseId: string;

function seedStudent(id: string, schoolId: string, name: string) {
  db.prepare(
    `INSERT INTO students (
       id, name, email, grade, status, parent_name, parent_email, school_id
     ) VALUES (?, ?, ?, 'Grade 9', 'active', 'Parent', ?, ?)`,
  ).run(id, name, `${id}@${EMAIL_DOMAIN}`, `parent-${id}@${EMAIL_DOMAIN}`, schoolId);
}

function seedCourse(
  id: string,
  schoolId: string,
  ownerTeacherId: string,
  name: string,
) {
  db.prepare(
    `INSERT INTO courses (
       id, name, code, teacher_id, description, credits, status, school_id
     ) VALUES (?, ?, ?, ?, NULL, 3, 'active', ?)`,
  ).run(id, name, `EX-${id.slice(0, 8)}`, ownerTeacherId, schoolId);
}

function seedEnrollment(student: string, course: string, schoolId: string) {
  db.prepare(
    `INSERT INTO enrollments (
       id, student_id, course_id, enrollment_date, status, school_id
     ) VALUES (?, ?, ?, '2026-01-01', 'active', ?)`,
  ).run(uuidv4(), student, course, schoolId);
}

function cleanAcademicTables() {
  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    cleanTable("report_cards", schoolId);
    cleanTable("exam_results", schoolId);
    cleanTable("exam_attendees", schoolId);
    cleanTable("exams", schoolId);
    cleanTable("enrollments", schoolId);
    cleanTable("courses", schoolId);
    cleanTable("students", schoolId);
    cleanTable("users", schoolId);
  }
  db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
}

describe("admin exams and report card APIs", () => {
  beforeAll(() => {
    cleanAcademicTables();
    app = buildApp(
      { path: "/api/exams", router: examsRouter },
      { path: "/api/report-cards", router: reportCardsRouter },
    );

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    adminNoSchoolToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
    }).token;
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    });
    teacherToken = teacher.token;
    teacherId = teacher.id;
    const foreignTeacher = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-teacher@${EMAIL_DOMAIN}`,
    });
    foreignTeacherId = foreignTeacher.id;
    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student-user@${EMAIL_DOMAIN}`,
    }).token;

    studentId = uuidv4();
    foreignStudentId = uuidv4();
    courseId = uuidv4();
    foreignCourseId = uuidv4();
    seedStudent(studentId, SCHOOL, "Admin Exam Student");
    seedStudent(foreignStudentId, OTHER_SCHOOL, "Foreign Exam Student");
    seedCourse(courseId, SCHOOL, teacherId, "Admin Exam Algebra");
    seedCourse(
      foreignCourseId,
      OTHER_SCHOOL,
      foreignTeacherId,
      "Foreign Exam Course",
    );
    seedEnrollment(studentId, courseId, SCHOOL);
    seedEnrollment(foreignStudentId, foreignCourseId, OTHER_SCHOOL);
  });

  afterAll(() => {
    cleanAcademicTables();
  });

  it("allows academic managers to create, list, update, result, and delete exams with exact envelopes", async () => {
    const createRes = await request(app)
      .post("/api/exams")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Admin Algebra Midterm",
        course_id: courseId,
        exam_type: "midterm",
        date: "2026-09-10",
        start_time: "09:00",
        end_time: "10:00",
        max_marks: 100,
        passing_marks: 0,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        title: "Admin Algebra Midterm",
        course_id: courseId,
        course_name: "Admin Exam Algebra",
        passing_marks: 0,
        school_id: SCHOOL,
      }),
    });
    const examId = String(createRes.body.data.id);

    const teacherListRes = await request(app)
      .get("/api/exams?exam_type=midterm")
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(teacherListRes.status).toBe(200);
    expect(teacherListRes.body.status).toBe("success");
    expect(teacherListRes.body.data.map((exam: { id: string }) => exam.id)).toContain(
      examId,
    );
    expect(teacherListRes.body).not.toHaveProperty("results");

    const updateRes = await request(app)
      .put(`/api/exams/${examId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ room: "Room 204", passing_marks: 0 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: examId,
        room: "Room 204",
        passing_marks: 0,
      }),
    );

    const attendeesRes = await request(app)
      .get(`/api/exams/${examId}/attendees`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(attendeesRes.status).toBe(200);
    expect(attendeesRes.body.data).toEqual([
      expect.objectContaining({ student_id: studentId }),
    ]);
    expect(attendeesRes.body).not.toHaveProperty("results");

    const resultRes = await request(app)
      .post(`/api/exams/${examId}/results`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        marks_obtained: 0,
        grade: "F",
        remarks: "Needs retake",
      });
    expect(resultRes.status).toBe(201);
    expect(resultRes.body.data).toEqual(
      expect.objectContaining({
        exam_id: examId,
        student_id: studentId,
        marks_obtained: 0,
        publish_status: "draft",
      }),
    );

    const resultUpdateRes = await request(app)
      .put(`/api/exams/results/${resultRes.body.data.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ remarks: "", publish_status: "withheld" });
    expect(resultUpdateRes.status).toBe(200);
    expect(resultUpdateRes.body.data).toEqual(
      expect.objectContaining({
        remarks: null,
        publish_status: "withheld",
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/exams/${examId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: examId },
    });
  });

  it("hardens report card CRUD, generation, school scoping, and zero values", async () => {
    const createRes = await request(app)
      .post("/api/report-cards")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        term: "Term 1",
        academic_year: "2026-2027",
        gpa: 0,
        total_marks: 0,
        percentage: 0,
        attendance_percentage: 0,
        remarks: "Initial card",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        student_id: studentId,
        student_name: "Admin Exam Student",
        gpa: 0,
        total_marks: 0,
        percentage: 0,
        attendance_percentage: 0,
        teacher_remarks: "Initial card",
      }),
    });
    const cardId = String(createRes.body.data.id);

    const listRes = await request(app)
      .get("/api/report-cards?term=Term%201")
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.status).toBe("success");
    expect(listRes.body.data.map((card: { id: string }) => card.id)).toContain(
      cardId,
    );
    expect(listRes.body).not.toHaveProperty("results");

    const updateRes = await request(app)
      .put(`/api/report-cards/${cardId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ remarks: "", status: "published", percentage: 0 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        teacher_remarks: null,
        status: "published",
        percentage: 0,
      }),
    );

    const generateRes = await request(app)
      .post("/api/report-cards/generate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        term: "Term 2",
        academic_year: "2026-2027",
        student_ids: [studentId],
      });
    expect(generateRes.status).toBe(201);
    expect(generateRes.body).toEqual({
      status: "success",
      data: {
        generated_count: 1,
        ids: [expect.any(String)],
      },
    });

    const deleteRes = await request(app)
      .delete(`/api/report-cards/${cardId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: cardId },
    });
  });

  it("denies non-manager and schoolless access, rejects invalid input, and blocks cross-school IDs", async () => {
    const [studentExamRes, studentCardRes, schoollessExamRes, schoollessCardRes] =
      await Promise.all([
        request(app)
          .get("/api/exams")
          .set("Authorization", `Bearer ${studentToken}`),
        request(app)
          .get("/api/report-cards")
          .set("Authorization", `Bearer ${studentToken}`),
        request(app)
          .get("/api/exams")
          .set("Authorization", `Bearer ${adminNoSchoolToken}`),
        request(app)
          .get("/api/report-cards")
          .set("Authorization", `Bearer ${adminNoSchoolToken}`),
      ]);

    expect(studentExamRes.status).toBe(403);
    expect(studentCardRes.status).toBe(403);
    expect(schoollessExamRes.status).toBe(403);
    expect(schoollessCardRes.status).toBe(403);

    const [invalidExamQuery, invalidExamBody, invalidCardQuery, emptyCardUpdate] =
      await Promise.all([
        request(app)
          .get("/api/exams?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .post("/api/exams")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            title: "Bad Exam",
            date: "2026-09-10",
            start_time: "09:00",
            end_time: "10:00",
            passing_marks: 101,
            max_marks: 100,
          }),
        request(app)
          .get("/api/report-cards?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/report-cards/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
      ]);

    expect(invalidExamQuery.status).toBe(400);
    expect(invalidExamBody.status).toBe(400);
    expect(invalidCardQuery.status).toBe(400);
    expect(emptyCardUpdate.status).toBe(400);

    const [foreignExamCourseRes, foreignCardStudentRes, foreignCardFilterRes] =
      await Promise.all([
        request(app)
          .post("/api/exams")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            title: "Foreign Course Exam",
            course_id: foreignCourseId,
            exam_type: "quiz",
            date: "2026-09-11",
            start_time: "09:00",
            end_time: "10:00",
          }),
        request(app)
          .post("/api/report-cards")
          .set("Authorization", `Bearer ${adminToken}`)
          .send({
            student_id: foreignStudentId,
            term: "Term 1",
            academic_year: "2026-2027",
          }),
        request(app)
          .get(`/api/report-cards?student_id=${foreignStudentId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(foreignExamCourseRes.status).toBe(404);
    expect(foreignCardStudentRes.status).toBe(404);
    expect(foreignCardFilterRes.status).toBe(404);
  });
});
