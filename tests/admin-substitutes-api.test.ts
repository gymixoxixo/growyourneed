import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import substitutesRouter from "../backend/routes/admin/substitutes";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-subs-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-subs-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-subs-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let adminNoSchoolToken: string;
let teacherId: string;
let substituteId: string;
let classId: string;
let foreignTeacherId: string;
let foreignClassId: string;
let foreignRequestId: string;

function insertCourseAndClass(schoolId: string, teacher_id: string, suffix: string) {
  const courseId = uuidv4();
  const clsId = uuidv4();
  db.prepare(
    `INSERT INTO courses (
       id, name, code, teacher_id, description, credits, status, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    courseId,
    `Substitute Course ${suffix}`,
    `SUB-${suffix}`,
    teacher_id,
    null,
    1,
    "active",
    schoolId,
  );
  db.prepare(
    `INSERT INTO classes (
       id, course_id, room, schedule, capacity, school_id
     ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(clsId, courseId, `Room ${suffix}`, "Monday 08:00", 30, schoolId);
  return { courseId, classId: clsId };
}

describe("admin substitute request APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/admin/substitutes", router: substitutesRouter });

    adminToken = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    }).token;
    const staff = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
      name: "Available Staff",
    });
    staffToken = staff.token;
    substituteId = staff.id;
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
      name: "Request Teacher",
    });
    teacherToken = teacher.token;
    teacherId = teacher.id;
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

    classId = insertCourseAndClass(SCHOOL, teacherId, RUN_ID).classId;

    const foreignTeacher = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-teacher@${EMAIL_DOMAIN}`,
      name: "Foreign Teacher",
    });
    foreignTeacherId = foreignTeacher.id;
    foreignClassId = insertCourseAndClass(
      OTHER_SCHOOL,
      foreignTeacherId,
      `${RUN_ID}-other`,
    ).classId;

    foreignRequestId = uuidv4();
    db.prepare(
      `INSERT INTO substitute_requests (
         id, teacher_id, request_date, class_ids_json, reason, notes,
         substitute_id, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignRequestId,
      foreignTeacherId,
      "2026-03-01",
      JSON.stringify([foreignClassId]),
      "Foreign",
      null,
      null,
      "open",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("substitute_requests", schoolId);
      cleanTable("classes", schoolId);
      cleanTable("courses", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows school admins to create, list, assign, cancel, and query available substitutes", async () => {
    const availableRes = await request(app)
      .get("/api/admin/substitutes/available?date=2026-02-10")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(availableRes.status).toBe(200);
    expect(availableRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: substituteId,
          name: "Available Staff",
          role: "staff",
        }),
      ]),
    );

    const createRes = await request(app)
      .post("/api/admin/substitutes")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        teacher_id: teacherId,
        request_date: "2026-02-10",
        class_ids: [classId],
        reason: "Teacher coverage",
        notes: "",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        teacher_id: teacherId,
        teacher_name: "Request Teacher",
        class_ids_json: JSON.stringify([classId]),
        class_ids: [classId],
        reason: "Teacher coverage",
        notes: null,
        status: "open",
        school_id: SCHOOL,
      }),
    });

    const requestId = String(createRes.body.data.id);
    const filteredRes = await request(app)
      .get("/api/admin/substitutes?status=open&date=2026-02-10")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toEqual([
      expect.objectContaining({ id: requestId, status: "open" }),
    ]);

    const assignRes = await request(app)
      .patch(`/api/admin/substitutes/${requestId}/assign`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ substitute_id: substituteId });

    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data).toEqual(
      expect.objectContaining({
        id: requestId,
        substitute_id: substituteId,
        substitute_name: "Available Staff",
        status: "filled",
      }),
    );

    const afterAssignAvailableRes = await request(app)
      .get("/api/admin/substitutes/available?date=2026-02-10")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(afterAssignAvailableRes.status).toBe(200);
    expect(
      afterAssignAvailableRes.body.data.some(
        (substitute: { id: string }) => substitute.id === substituteId,
      ),
    ).toBe(false);

    const cancelRes = await request(app)
      .patch(`/api/admin/substitutes/${requestId}/cancel`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data).toEqual(
      expect.objectContaining({ id: requestId, status: "cancelled" }),
    );
  });

  it("preserves existing staff access while denying other roles and schoolless admins", async () => {
    const staffRes = await request(app)
      .get("/api/admin/substitutes")
      .set("Authorization", `Bearer ${staffToken}`);

    expect(staffRes.status).toBe(200);

    for (const token of [teacherToken, studentToken, parentToken, providerToken]) {
      const res = await request(app)
        .get("/api/admin/substitutes")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(403);
    }

    const noSchoolRes = await request(app)
      .get("/api/admin/substitutes")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);

    expect(noSchoolRes.status).toBe(403);
    expect(noSchoolRes.body.message).toContain(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid queries, params, create bodies, cross-school teachers/classes, and bad substitutes", async () => {
    const [
      invalidQueryRes,
      invalidListDateRes,
      invalidDateRes,
      invalidParamRes,
      invalidBodyRes,
      invalidCalendarBodyRes,
      foreignTeacherRes,
      foreignClassRes,
    ] = await Promise.all([
      request(app)
        .get("/api/admin/substitutes?unexpected=1")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/admin/substitutes?date=2026-02-30")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/admin/substitutes/available?date=not-a-date")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .patch("/api/admin/substitutes/not-a-uuid/cancel")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({}),
      request(app)
        .post("/api/admin/substitutes")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          teacher_id: teacherId,
          request_date: "not-a-date",
          class_ids: [],
        }),
      request(app)
        .post("/api/admin/substitutes")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          teacher_id: teacherId,
          request_date: "2026-02-30",
          class_ids: [classId],
        }),
      request(app)
        .post("/api/admin/substitutes")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          teacher_id: foreignTeacherId,
          request_date: "2026-02-11",
          class_ids: [classId],
        }),
      request(app)
        .post("/api/admin/substitutes")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          teacher_id: teacherId,
          request_date: "2026-02-11",
          class_ids: [foreignClassId],
        }),
    ]);

    expect(invalidQueryRes.status).toBe(400);
    expect(invalidListDateRes.status).toBe(400);
    expect(invalidDateRes.status).toBe(400);
    expect(invalidParamRes.status).toBe(400);
    expect(invalidBodyRes.status).toBe(400);
    expect(invalidCalendarBodyRes.status).toBe(400);
    expect(foreignTeacherRes.status).toBe(404);
    expect(foreignClassRes.status).toBe(404);

    const createForAssignRes = await request(app)
      .post("/api/admin/substitutes")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        teacher_id: teacherId,
        request_date: "2026-02-12",
        class_ids: [classId],
      });

    expect(createForAssignRes.status).toBe(201);
    const badSubstituteRes = await request(app)
      .patch(`/api/admin/substitutes/${createForAssignRes.body.data.id}/assign`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ substitute_id: uuidv4() });

    expect(badSubstituteRes.status).toBe(404);
  });

  it("keeps substitute request mutations school-scoped", async () => {
    const [assignRes, cancelRes] = await Promise.all([
      request(app)
        .patch(`/api/admin/substitutes/${foreignRequestId}/assign`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ substitute_id: substituteId }),
      request(app)
        .patch(`/api/admin/substitutes/${foreignRequestId}/cancel`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({}),
    ]);

    expect(assignRes.status).toBe(404);
    expect(cancelRes.status).toBe(404);
  });
});
