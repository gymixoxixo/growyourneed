import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import professionalDevRouter from "../backend/routes/admin/professional-dev";
import reviewsRouter from "../backend/routes/admin/reviews";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-hr-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-hr-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-hr-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let staffToken: string;
let teacherToken: string;
let parentToken: string;
let providerToken: string;
let adminNoSchoolToken: string;
let teacherId: string;
let otherTeacherId: string;
let foreignPdId: string;
let foreignReviewId: string;

describe("admin HR performance APIs", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/admin/professional-dev", router: professionalDevRouter },
      { path: "/api/admin/reviews", router: reviewsRouter },
    );

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
    });
    adminToken = admin.token;
    staffToken = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
    }).token;
    teacherToken = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-token@${EMAIL_DOMAIN}`,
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

    teacherId = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
      name: "HR Teacher",
    }).id;
    otherTeacherId = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `foreign-teacher@${EMAIL_DOMAIN}`,
      name: "Foreign Teacher",
    }).id;

    foreignPdId = uuidv4();
    foreignReviewId = uuidv4();
    db.prepare(
      `INSERT INTO professional_development (
         id, teacher_id, title, pd_type, provider, hours, completed_date,
         certificate_url, status, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignPdId,
      otherTeacherId,
      "Foreign Workshop",
      "workshop",
      "Other Provider",
      2,
      "2026-01-01",
      null,
      "completed",
      null,
      OTHER_SCHOOL,
    );
    db.prepare(
      `INSERT INTO teacher_reviews (
         id, teacher_id, reviewer_id, review_period, categories_json,
         overall_score, strengths, areas_for_growth, goals_json, status,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignReviewId,
      otherTeacherId,
      otherTeacherId,
      "Q1 2026",
      "{}",
      4,
      "Foreign",
      null,
      "[]",
      "draft",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("professional_development", schoolId);
      cleanTable("teacher_reviews", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage professional development records", async () => {
    const createRes = await request(app)
      .post("/api/admin/professional-dev")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        teacher_id: teacherId,
        title: "Instructional Coaching",
        pd_type: "coaching",
        provider: "District Team",
        hours: 0,
        completed_date: "2026-02-10",
        status: "completed",
        notes: "Initial coaching cycle",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        teacher_id: teacherId,
        teacher_name: "HR Teacher",
        title: "Instructional Coaching",
        pd_type: "coaching",
        hours: 0,
        status: "completed",
        school_id: SCHOOL,
      }),
    });

    const recordId = String(createRes.body.data.id);
    const updateRes = await request(app)
      .put(`/api/admin/professional-dev/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        provider: "",
        hours: 0,
        status: "in-progress",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: recordId,
        provider: null,
        hours: 0,
        status: "in-progress",
      }),
    );

    const summaryRes = await request(app)
      .get("/api/admin/professional-dev/summary")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          teacher_id: teacherId,
          teacher_name: "HR Teacher",
          total_activities: 1,
        }),
      ]),
    );

    const deleteRes = await request(app)
      .delete(`/api/admin/professional-dev/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: recordId },
    });
  });

  it("allows a school admin to manage teacher reviews", async () => {
    const createRes = await request(app)
      .post("/api/admin/reviews")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        teacher_id: teacherId,
        review_period: "Spring 2026",
        categories: { instruction: 4, planning: 5 },
        overall_score: 4,
        strengths: "Strong classroom routines",
        goals: [{ label: "Peer observation" }],
        status: "submitted",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        teacher_id: teacherId,
        teacher_name: "HR Teacher",
        review_period: "Spring 2026",
        categories_json: JSON.stringify({ instruction: 4, planning: 5 }),
        goals_json: JSON.stringify([{ label: "Peer observation" }]),
        status: "submitted",
        school_id: SCHOOL,
      }),
    );

    const reviewId = String(createRes.body.data.id);
    const updateRes = await request(app)
      .put(`/api/admin/reviews/${reviewId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        strengths: "",
        areas_for_growth: "Use more formative checks",
        overall_score: 5,
        status: "final",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: reviewId,
        strengths: null,
        areas_for_growth: "Use more formative checks",
        overall_score: 5,
        status: "final",
      }),
    );

    const filteredRes = await request(app)
      .get("/api/admin/reviews?status=final")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data).toEqual([
      expect.objectContaining({
        id: reviewId,
        status: "final",
      }),
    ]);

    const deleteRes = await request(app)
      .delete(`/api/admin/reviews/${reviewId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: reviewId },
    });
  });

  it("denies HR performance routes to non-admin roles and schoolless admins", async () => {
    for (const token of [staffToken, teacherToken, parentToken, providerToken]) {
      const [pdRes, reviewsRes] = await Promise.all([
        request(app)
          .get("/api/admin/professional-dev")
          .set("Authorization", `Bearer ${token}`),
        request(app)
          .get("/api/admin/reviews")
          .set("Authorization", `Bearer ${token}`),
      ]);

      expect(pdRes.status).toBe(403);
      expect(reviewsRes.status).toBe(403);
    }

    const noSchoolRes = await request(app)
      .get("/api/admin/reviews")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);

    expect(noSchoolRes.status).toBe(403);
    expect(noSchoolRes.body.message).toContain(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid query, params, bodies, empty updates, and cross-school teachers", async () => {
    const [invalidQueryRes, invalidParamRes, emptyPdUpdateRes, emptyReviewUpdateRes] =
      await Promise.all([
        request(app)
          .get("/api/admin/professional-dev?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .delete("/api/admin/reviews/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/admin/professional-dev/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
        request(app)
          .put(`/api/admin/reviews/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
      ]);

    expect(invalidQueryRes.status).toBe(400);
    expect(invalidParamRes.status).toBe(400);
    expect(emptyPdUpdateRes.status).toBe(400);
    expect(emptyReviewUpdateRes.status).toBe(400);

    const foreignTeacherPdRes = await request(app)
      .post("/api/admin/professional-dev")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        teacher_id: otherTeacherId,
        title: "Wrong School",
        pd_type: "workshop",
      });

    expect(foreignTeacherPdRes.status).toBe(404);

    const invalidReviewBodyRes = await request(app)
      .post("/api/admin/reviews")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        teacher_id: teacherId,
        review_period: "Bad Score",
        overall_score: 6,
      });

    expect(invalidReviewBodyRes.status).toBe(400);
  });

  it("keeps HR performance updates and deletes school-scoped", async () => {
    const [pdUpdateRes, reviewDeleteRes] = await Promise.all([
      request(app)
        .put(`/api/admin/professional-dev/${foreignPdId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ title: "Should not update" }),
      request(app)
        .delete(`/api/admin/reviews/${foreignReviewId}`)
        .set("Authorization", `Bearer ${adminToken}`),
    ]);

    expect(pdUpdateRes.status).toBe(404);
    expect(reviewDeleteRes.status).toBe(404);
  });
});
