import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import gradesRouter from "../backend/routes/grades";
import parentGradesRouter from "../backend/routes/parent/grades";
import reportCardsRouter from "../backend/routes/report-cards";
import studentGradesRouter from "../backend/routes/student/grades";
import teacherGradesRouter from "../backend/routes/teacher/grades";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-grade-publish-weight-school";
const TERM = "Term 1";
const ACADEMIC_YEAR = "2026-2027";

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

function cleanGradePublishingTables() {
  cleanTable("report_cards", SCHOOL);
  cleanTable("grades", SCHOOL);
  cleanTable("grade_categories", SCHOOL);
  cleanTable("guardian_student_relationships", SCHOOL);
  cleanTable("enrollments", SCHOOL);
  cleanTable("courses", SCHOOL);
  cleanTable("students", SCHOOL);
  cleanTable("users", SCHOOL);
}

describe("Grade publishing and weighting", () => {
  beforeAll(() => {
    cleanGradePublishingTables();

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "grade-publish-admin@test.edu",
      name: "Grade Publish Admin",
    }).token;

    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "grade-publish-teacher@test.edu",
      name: "Grade Publish Teacher",
    });
    teacherId = teacher.id;
    teacherToken = teacher.token;

    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: "grade-publish-parent@test.edu",
      name: "Grade Publish Parent",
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
       ) VALUES (?, ?, ?, 'Grade 8', 'active', ?, ?, ?)`,
    ).run(
      studentId,
      "Weighted Grade Student",
      "weighted-grade-student@test.edu",
      "Grade Publish Parent",
      parentEmail,
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, 'Grade 8', 'active', ?, ?, ?)`,
    ).run(
      unenrolledStudentId,
      "Unenrolled Grade Student",
      "unenrolled-grade-student@test.edu",
      "Other Parent",
      "other-grade-parent@test.edu",
      SCHOOL,
    );

    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: "weighted-grade-student@test.edu",
      name: "Weighted Grade Student",
    }).token;

    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, 'Weighted Algebra', ?, ?, 'Weighted grading course', 3, 'active', ?)`,
    ).run(courseId, `WGA-${courseId.slice(0, 8)}`, teacherId, SCHOOL);

    db.prepare(
      `INSERT INTO enrollments (
         id, student_id, course_id, enrollment_date, status, school_id
       ) VALUES (?, ?, ?, '2026-01-01', 'active', ?)`,
    ).run(uuidv4(), studentId, courseId, SCHOOL);

    db.prepare(
      `INSERT INTO guardian_student_relationships (
         id, school_id, student_id, guardian_user_id, guardian_email,
         guardian_name, relationship, can_view_grades, status
       ) VALUES (?, ?, ?, ?, ?, ?, 'parent', 1, 'active')`,
    ).run(
      uuidv4(),
      SCHOOL,
      studentId,
      parentId,
      parentEmail,
      "Grade Publish Parent",
    );

    app = buildApp(
      { path: "/api/grades", router: gradesRouter },
      { path: "/api/teacher/grades", router: teacherGradesRouter },
      { path: "/api/student/grades", router: studentGradesRouter },
      { path: "/api/parent/grades", router: parentGradesRouter },
      { path: "/api/report-cards", router: reportCardsRouter },
    );
  });

  afterAll(() => {
    cleanGradePublishingTables();
  });

  it("publishes grades before student and parent visibility", async () => {
    const homeworkCategoryRes = await request(app)
      .post("/api/teacher/grades/categories")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({ course_id: courseId, name: "Homework", weight: 40 });
    expect(homeworkCategoryRes.status).toBe(201);

    const draftGradeRes = await request(app)
      .post("/api/teacher/grades")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        student_id: studentId,
        course_id: courseId,
        grade_category_id: homeworkCategoryRes.body.data.id,
        grade: "B",
        score: 80,
        semester: TERM,
        comments: "Draft homework grade",
      });
    expect(draftGradeRes.status).toBe(201);
    expect(draftGradeRes.body.data.publish_status).toBe("draft");

    const hiddenStudentRes = await request(app)
      .get("/api/student/grades")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(hiddenStudentRes.status).toBe(200);
    expect(hiddenStudentRes.body.data).toEqual([]);

    const hiddenParentRes = await request(app)
      .get("/api/parent/grades")
      .set("Authorization", `Bearer ${parentToken}`);
    expect(hiddenParentRes.status).toBe(200);
    expect(hiddenParentRes.body.data).toEqual([]);

    const publishRes = await request(app)
      .patch(`/api/teacher/grades/${draftGradeRes.body.data.id}/publish`)
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.publish_status).toBe("published");

    const visibleStudentRes = await request(app)
      .get("/api/student/grades")
      .set("Authorization", `Bearer ${studentToken}`);
    expect(visibleStudentRes.status).toBe(200);
    expect(visibleStudentRes.body.data).toHaveLength(1);
    expect(visibleStudentRes.body.data[0].id).toBe(draftGradeRes.body.data.id);

    const visibleParentRes = await request(app)
      .get("/api/parent/grades")
      .set("Authorization", `Bearer ${parentToken}`);
    expect(visibleParentRes.status).toBe(200);
    expect(visibleParentRes.body.data).toHaveLength(1);
    expect(visibleParentRes.body.data[0].id).toBe(draftGradeRes.body.data.id);

    const teacherAsParentRes = await request(app)
      .get("/api/parent/grades")
      .set("Authorization", `Bearer ${teacherToken}`);
    const invalidParentQueryRes = await request(app)
      .get("/api/parent/grades?student_id=not-allowed")
      .set("Authorization", `Bearer ${parentToken}`);

    expect(teacherAsParentRes.status).toBe(403);
    expect(invalidParentQueryRes.status).toBe(400);
  });

  it("calculates weighted summaries and report cards from published grades", async () => {
    const homeworkCategory = db
      .prepare(
        "SELECT id FROM grade_categories WHERE school_id = ? AND course_id = ? AND name = 'Homework'",
      )
      .get(SCHOOL, courseId) as { id: string };

    const examCategoryRes = await request(app)
      .post("/api/teacher/grades/categories")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({ course_id: courseId, name: "Exam", weight: 60 });
    expect(examCategoryRes.status).toBe(201);

    const examGradeRes = await request(app)
      .post("/api/teacher/grades")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        student_id: studentId,
        course_id: courseId,
        grade_category_id: examCategoryRes.body.data.id,
        grade: "A",
        score: 90,
        semester: TERM,
        publish_status: "published",
      });
    expect(examGradeRes.status).toBe(201);
    expect(examGradeRes.body.data.publish_status).toBe("published");

    const summaryRes = await request(app)
      .get(
        `/api/teacher/grades/summary?course_id=${courseId}&semester=${encodeURIComponent(TERM)}`,
      )
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data).toHaveLength(1);
    expect(summaryRes.body.data[0].percentage).toBe(86);
    expect(summaryRes.body.data[0].gpa).toBe(3.44);

    const homeworkGrade = db
      .prepare(
        "SELECT id FROM grades WHERE school_id = ? AND grade_category_id = ?",
      )
      .get(SCHOOL, homeworkCategory.id) as { id: string };

    const finalizeRes = await request(app)
      .patch(`/api/teacher/grades/${homeworkGrade.id}/finalize`)
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(finalizeRes.status).toBe(200);
    expect(finalizeRes.body.data.publish_status).toBe("finalized");

    const teacherUpdateFinalizedRes = await request(app)
      .put(`/api/teacher/grades/${homeworkGrade.id}`)
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({ score: 82, grade: "B" });
    expect(teacherUpdateFinalizedRes.status).toBe(403);

    const generateRes = await request(app)
      .post("/api/report-cards/generate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        term: TERM,
        academic_year: ACADEMIC_YEAR,
        student_ids: [studentId],
      });
    expect(generateRes.status).toBe(201);
    expect(generateRes.body.data.generated_count).toBe(1);

    const reportCardRes = await request(app)
      .get(`/api/report-cards/${generateRes.body.data.ids[0]}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(reportCardRes.status).toBe(200);
    expect(reportCardRes.body.data.percentage).toBe(86);
    expect(reportCardRes.body.data.gpa).toBe(3.44);
    expect(reportCardRes.body.data.total_marks).toBe(170);
  });

  it("keeps the school admin grades route aligned with weighted summaries", async () => {
    const listRes = await request(app)
      .get("/api/grades?publish_status=finalized")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].publish_status).toBe("finalized");

    const summaryRes = await request(app)
      .get(
        `/api/grades/summary?course_id=${courseId}&semester=${encodeURIComponent(TERM)}`,
      )
      .set("Authorization", `Bearer ${adminToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data).toHaveLength(1);
    expect(summaryRes.body.data[0].percentage).toBe(86);
  });

  it("rejects grades for students who are not actively enrolled", async () => {
    const res = await request(app)
      .post("/api/teacher/grades")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        student_id: unenrolledStudentId,
        course_id: courseId,
        grade: "A",
        score: 95,
        semester: TERM,
      });

    expect(res.status).toBe(403);
  });
});
