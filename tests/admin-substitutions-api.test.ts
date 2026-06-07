import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import substitutionsRouter from "../backend/routes/substitutions";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-substitutions-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-substitutions-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-substitutions-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let adminNoSchoolToken: string;
let originalTeacherId: string;
let substituteTeacherId: string;
let foreignOriginalTeacherId: string;
let foreignSubstituteTeacherId: string;
let courseId: string;
let foreignCourseId: string;
let foreignSubstitutionId: string;

function insertCourse(schoolId: string, teacherId: string, suffix: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO courses (
       id, name, code, teacher_id, description, credits, status, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    `Substitution Course ${suffix}`,
    `SUBST-${suffix}`,
    teacherId,
    null,
    1,
    "active",
    schoolId,
  );
  return id;
}

describe("admin substitution APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/substitutions", router: substitutionsRouter });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    staffToken = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
    }).token;
    const originalTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `original@${EMAIL_DOMAIN}`,
      name: "Original Teacher",
    });
    teacherToken = originalTeacher.token;
    originalTeacherId = originalTeacher.id;
    const substituteTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `substitute@${EMAIL_DOMAIN}`,
      name: "Substitute Teacher",
    });
    substituteTeacherId = substituteTeacher.id;
    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student@${EMAIL_DOMAIN}`,
    }).token;
    parentToken = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent@${EMAIL_DOMAIN}`,
    }).token;
    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      email: `provider@${EMAIL_DOMAIN}`,
      is_super_admin: 1,
    }).token;
    adminNoSchoolToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
    }).token;

    courseId = insertCourse(SCHOOL, originalTeacherId, RUN_ID);

    const foreignOriginalTeacher = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-original@${EMAIL_DOMAIN}`,
      name: "Foreign Original Teacher",
    });
    foreignOriginalTeacherId = foreignOriginalTeacher.id;
    const foreignSubstituteTeacher = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-substitute@${EMAIL_DOMAIN}`,
      name: "Foreign Substitute Teacher",
    });
    foreignSubstituteTeacherId = foreignSubstituteTeacher.id;
    foreignCourseId = insertCourse(
      OTHER_SCHOOL,
      foreignOriginalTeacherId,
      `${RUN_ID}-other`,
    );
    foreignSubstitutionId = uuidv4();
    db.prepare(
      `INSERT INTO substitutions (
         id,
         original_teacher_id,
         substitute_teacher_id,
         course_id,
         date,
         start_time,
         end_time,
         reason,
         status,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignSubstitutionId,
      foreignOriginalTeacherId,
      foreignSubstituteTeacherId,
      foreignCourseId,
      "2026-04-01",
      "09:00",
      "10:00",
      "Foreign coverage",
      "pending",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("substitutions", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows school admins to create, list, read, update, and delete substitutions", async () => {
    const createRes = await request(app)
      .post("/api/substitutions")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        original_teacher_id: originalTeacherId,
        substitute_teacher_id: substituteTeacherId,
        course_id: courseId,
        date: "2026-03-10",
        start_time: "08:00",
        end_time: "09:00",
        reason: "Teacher coverage",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        original_teacher_id: originalTeacherId,
        substitute_teacher_id: substituteTeacherId,
        course_id: courseId,
        original_teacher_name: "Original Teacher",
        substitute_teacher_name: "Substitute Teacher",
        course_name: `Substitution Course ${RUN_ID}`,
        course_code: `SUBST-${RUN_ID}`,
        reason: "Teacher coverage",
        status: "pending",
        school_id: SCHOOL,
      }),
    });
    const id = String(createRes.body.data.id);

    const listRes = await request(app)
      .get(
        `/api/substitutions?date=2026-03-10&status=pending&original_teacher_id=${originalTeacherId}&substitute_teacher_id=${substituteTeacherId}`,
      )
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body).not.toHaveProperty("results");
    expect(listRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id, status: "pending" })],
    });

    const [dateFilterRes, originalTeacherFilterRes, substituteTeacherFilterRes] =
      await Promise.all([
        request(app)
          .get("/api/substitutions?date=2026-03-10")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get(`/api/substitutions?original_teacher_id=${originalTeacherId}`)
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get(`/api/substitutions?substitute_teacher_id=${substituteTeacherId}`)
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(dateFilterRes.status).toBe(200);
    expect(dateFilterRes.body.data).toEqual([
      expect.objectContaining({ id, date: "2026-03-10" }),
    ]);
    expect(originalTeacherFilterRes.status).toBe(200);
    expect(originalTeacherFilterRes.body.data).toEqual([
      expect.objectContaining({ id, original_teacher_id: originalTeacherId }),
    ]);
    expect(substituteTeacherFilterRes.status).toBe(200);
    expect(substituteTeacherFilterRes.body.data).toEqual([
      expect.objectContaining({
        id,
        substitute_teacher_id: substituteTeacherId,
      }),
    ]);

    const getRes = await request(app)
      .get(`/api/substitutions/${id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.data).toEqual(expect.objectContaining({ id }));

    const updateRes = await request(app)
      .put(`/api/substitutions/${id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        course_id: null,
        reason: "",
        status: "completed",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id,
        course_id: null,
        reason: null,
        status: "completed",
      }),
    });

    const deleteRes = await request(app)
      .delete(`/api/substitutions/${id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id },
    });

    const afterDeleteRes = await request(app)
      .get(`/api/substitutions/${id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(afterDeleteRes.status).toBe(404);
  });

  it("allows only school admins and denies schoolless admins", async () => {
    for (const token of [
      staffToken,
      teacherToken,
      studentToken,
      parentToken,
      providerToken,
    ]) {
      const res = await request(app)
        .get("/api/substitutions")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(403);
    }

    const noSchoolRes = await request(app)
      .get("/api/substitutions")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);

    expect(noSchoolRes.status).toBe(403);
    expect(noSchoolRes.body.message).toContain(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid inputs and cross-school records", async () => {
    const [
      invalidQueryRes,
      invalidStatusRes,
      invalidDateQueryRes,
      invalidTeacherFilterRes,
      invalidParamRes,
      invalidBodyRes,
      emptyUpdateRes,
      foreignOriginalTeacherRes,
      foreignSubstituteTeacherRes,
      foreignCourseRes,
      crossSchoolUpdateRes,
      crossSchoolDeleteRes,
    ] = await Promise.all([
      request(app)
        .get("/api/substitutions?unexpected=1")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/substitutions?status=missing")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/substitutions?date=2026-13-40")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/substitutions?original_teacher_id=not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/substitutions/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .post("/api/substitutions")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          original_teacher_id: originalTeacherId,
          substitute_teacher_id: substituteTeacherId,
          date: "not-a-date",
          start_time: "8:00",
          end_time: "09:00",
        }),
      request(app)
        .put(`/api/substitutions/${uuidv4()}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({}),
      request(app)
        .post("/api/substitutions")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          original_teacher_id: foreignOriginalTeacherId,
          substitute_teacher_id: substituteTeacherId,
          date: "2026-03-11",
          start_time: "08:00",
          end_time: "09:00",
        }),
      request(app)
        .post("/api/substitutions")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          original_teacher_id: originalTeacherId,
          substitute_teacher_id: foreignSubstituteTeacherId,
          date: "2026-03-11",
          start_time: "08:00",
          end_time: "09:00",
        }),
      request(app)
        .post("/api/substitutions")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          original_teacher_id: originalTeacherId,
          substitute_teacher_id: substituteTeacherId,
          course_id: foreignCourseId,
          date: "2026-03-11",
          start_time: "08:00",
          end_time: "09:00",
        }),
      request(app)
        .put(`/api/substitutions/${foreignSubstitutionId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "cancelled" }),
      request(app)
        .delete(`/api/substitutions/${foreignSubstitutionId}`)
        .set("Authorization", `Bearer ${adminToken}`),
    ]);

    expect(invalidQueryRes.status).toBe(400);
    expect(invalidStatusRes.status).toBe(400);
    expect(invalidDateQueryRes.status).toBe(400);
    expect(invalidTeacherFilterRes.status).toBe(400);
    expect(invalidParamRes.status).toBe(400);
    expect(invalidBodyRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);
    expect(foreignOriginalTeacherRes.status).toBe(404);
    expect(foreignSubstituteTeacherRes.status).toBe(404);
    expect(foreignCourseRes.status).toBe(404);
    expect(crossSchoolUpdateRes.status).toBe(404);
    expect(crossSchoolDeleteRes.status).toBe(404);
  });
});
