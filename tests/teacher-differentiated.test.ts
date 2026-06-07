import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import teacherAssignmentsRouter from "../backend/routes/teacher/assignments";
import teacherDifferentiatedRouter from "../backend/routes/teacher/differentiated";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-teacher-differentiated-school";

let app: ReturnType<typeof buildApp>;
let teacherToken: string;
let assignmentId: string;
let otherAssignmentId: string;
let studentId: string;
let otherCourseStudentId: string;

function cleanDifferentiatedTables() {
  cleanTable("differentiated_assignments", SCHOOL);
  cleanTable("assignments", SCHOOL);
  cleanTable("enrollments", SCHOOL);
  cleanTable("students", SCHOOL);
  cleanTable("courses", SCHOOL);
  cleanTable("users", SCHOOL);
}

describe("teacher differentiated assignments", () => {
  beforeAll(() => {
    cleanDifferentiatedTables();
    app = buildApp(
      { path: "/api/teacher/assignments", router: teacherAssignmentsRouter },
      { path: "/api/teacher/differentiated", router: teacherDifferentiatedRouter },
    );

    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "diff-teacher@test.edu",
      name: "Diff Teacher",
    });
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "diff-other-teacher@test.edu",
      name: "Other Diff Teacher",
    });
    teacherToken = teacher.token;

    const courseId = uuidv4();
    const otherCourseId = uuidv4();
    assignmentId = uuidv4();
    otherAssignmentId = uuidv4();
    studentId = uuidv4();
    otherCourseStudentId = uuidv4();

    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      courseId,
      "Differentiated Science",
      "DIFF-SCI",
      teacher.id,
      "Course for variants",
      3,
      "active",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO courses (
         id, name, code, teacher_id, description, credits, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      otherCourseId,
      "Other Differentiated Science",
      "DIFF-OTHER",
      otherTeacher.id,
      "Other teacher course",
      3,
      "active",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
    ).run(
      studentId,
      "Variant Student",
      "variant-student@test.edu",
      "Grade 7",
      "Variant Parent",
      "variant-parent@test.edu",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO students (
         id, name, email, grade, status, parent_name, parent_email, school_id
       ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
    ).run(
      otherCourseStudentId,
      "Other Course Student",
      "other-variant-student@test.edu",
      "Grade 7",
      "Other Parent",
      "other-parent@test.edu",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO enrollments (
         id, student_id, course_id, enrollment_date, status, school_id
       ) VALUES (?, ?, ?, ?, 'active', ?)`,
    ).run(uuidv4(), studentId, courseId, "2026-01-01", SCHOOL);

    db.prepare(
      `INSERT INTO enrollments (
         id, student_id, course_id, enrollment_date, status, school_id
       ) VALUES (?, ?, ?, ?, 'active', ?)`,
    ).run(uuidv4(), otherCourseStudentId, otherCourseId, "2026-01-01", SCHOOL);

    db.prepare(
      `INSERT INTO assignments (
         id, course_id, title, description, due_date, max_score, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      assignmentId,
      courseId,
      "Variant Essay",
      "Write the science essay",
      "2026-06-10",
      100,
      "active",
      SCHOOL,
    );

    db.prepare(
      `INSERT INTO assignments (
         id, course_id, title, description, due_date, max_score, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      otherAssignmentId,
      otherCourseId,
      "Other Variant Essay",
      "Other teacher assignment",
      "2026-06-10",
      100,
      "active",
      SCHOOL,
    );
  });

  afterAll(() => {
    cleanDifferentiatedTables();
  });

  it("lists the active students enrolled in the selected assignment course", async () => {
    const res = await request(app)
      .get(`/api/teacher/assignments/${assignmentId}/students`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toEqual(
      expect.objectContaining({
        id: studentId,
        name: "Variant Student",
      }),
    );
  });

  it("creates, lists, updates, and deletes assignment variants with enrolled students", async () => {
    const createRes = await request(app)
      .post("/api/teacher/differentiated")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        assignment_id: assignmentId,
        variant_label: "Focused reading version",
        description: "Use the shorter source packet.",
        student_ids: [studentId],
        file_url: "https://school.test/variants/focused-reading.pdf",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        assignment_id: assignmentId,
        assignment_title: "Variant Essay",
        variant_label: "Focused reading version",
        description: "Use the shorter source packet.",
        student_ids: [studentId],
        student_count: 1,
        file_url: "https://school.test/variants/focused-reading.pdf",
      }),
    );

    const variantId = createRes.body.data.id as string;

    const byAssignmentRes = await request(app)
      .get(`/api/teacher/differentiated/${assignmentId}`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(byAssignmentRes.status).toBe(200);
    expect(byAssignmentRes.body.data).toHaveLength(1);
    expect(byAssignmentRes.body.data[0].id).toBe(variantId);

    const rootListRes = await request(app)
      .get("/api/teacher/differentiated")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(rootListRes.status).toBe(200);
    expect(rootListRes.body.data.map((variant: { id: string }) => variant.id)).toContain(
      variantId,
    );

    const unsafeUpdateRes = await request(app)
      .put(`/api/teacher/differentiated/${variantId}`)
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        file_url: "javascript:alert(1)",
      });

    expect(unsafeUpdateRes.status).toBe(400);

    const updateRes = await request(app)
      .put(`/api/teacher/differentiated/${variantId}`)
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        variant_label: "Whole class version",
        description: null,
        student_ids: [],
        file_url: null,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: variantId,
        variant_label: "Whole class version",
        description: null,
        student_ids: [],
        student_count: 0,
        file_url: null,
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/teacher/differentiated/${variantId}`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(deleteRes.status).toBe(200);

    const emptyRes = await request(app)
      .get(`/api/teacher/differentiated/${assignmentId}`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.data).toEqual([]);
  });

  it("rejects variants for inaccessible assignments and students outside the assignment course", async () => {
    const inaccessibleRes = await request(app)
      .post("/api/teacher/differentiated")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        assignment_id: otherAssignmentId,
        variant_label: "Other teacher variant",
      });

    expect(inaccessibleRes.status).toBe(404);

    const invalidStudentRes = await request(app)
      .post("/api/teacher/differentiated")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        assignment_id: assignmentId,
        variant_label: "Wrong course student",
        student_ids: [otherCourseStudentId],
      });

    expect(invalidStudentRes.status).toBe(400);

    const unsafeFileRes = await request(app)
      .post("/api/teacher/differentiated")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        assignment_id: assignmentId,
        variant_label: "Unsafe file link",
        file_url: "javascript:alert(1)",
      });

    expect(unsafeFileRes.status).toBe(400);
  });

  it("sanitizes legacy unsafe stored variant file URLs in API responses", async () => {
    const variantId = uuidv4();
    db.prepare(
      `INSERT INTO differentiated_assignments (
         id,
         assignment_id,
         variant_label,
         description,
         student_ids_json,
         file_url,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      variantId,
      assignmentId,
      "Legacy unsafe link",
      null,
      "[]",
      "javascript:alert(1)",
      SCHOOL,
    );

    const listRes = await request(app)
      .get(`/api/teacher/differentiated/${assignmentId}`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(listRes.status).toBe(200);
    const legacyVariant = (
      listRes.body.data as Array<{ id: string; file_url: string | null }>
    ).find((variant) => variant.id === variantId);
    expect(legacyVariant?.file_url).toBeNull();
  });
});
