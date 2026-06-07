import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import badgesRouter from "../backend/routes/badges";
import certificatesRouter from "../backend/routes/certificates";
import verificationRouter from "../backend/routes/verification";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-credentials-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-credentials-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-credentials-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let studentId: string;
let otherStudentId: string;
let foreignCertificateId: string;
let foreignBadgeId: string;

function seedStudent(id: string, schoolId: string, name: string, email: string) {
  db.prepare(
    `INSERT INTO students (
      id, name, email, grade, status, parent_name, parent_email, school_id
    ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
  ).run(
    id,
    name,
    email,
    "Grade 8",
    `${name} Parent`,
    `parent-${email}`,
    schoolId,
  );
}

describe("admin credential APIs", () => {
  beforeAll(() => {
    app = buildApp(
      { path: "/api/badges", router: badgesRouter },
      { path: "/api/certificates", router: certificatesRouter },
      { path: "/api/verification", router: verificationRouter },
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
    teacherToken = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    }).token;
    studentToken = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `student-user@${EMAIL_DOMAIN}`,
    }).token;
    parentToken = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent@${EMAIL_DOMAIN}`,
    }).token;
    staffToken = createTestUser({
      role: "staff",
      school_id: SCHOOL,
      email: `staff@${EMAIL_DOMAIN}`,
    }).token;
    providerToken = createTestUser({
      role: "provider",
      school_id: null,
      email: `provider@${EMAIL_DOMAIN}`,
      is_super_admin: 1,
    }).token;

    studentId = uuidv4();
    otherStudentId = uuidv4();
    seedStudent(
      studentId,
      SCHOOL,
      "Credential Student",
      `credential-student@${EMAIL_DOMAIN}`,
    );
    seedStudent(
      otherStudentId,
      OTHER_SCHOOL,
      "Foreign Student",
      `foreign-student@${EMAIL_DOMAIN}`,
    );

    foreignCertificateId = uuidv4();
    db.prepare(
      `INSERT INTO certificates (
        id, student_id, title, type, issue_date, status, school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignCertificateId,
      otherStudentId,
      "Foreign Certificate",
      "completion",
      "2026-01-01",
      "active",
      OTHER_SCHOOL,
    );

    foreignBadgeId = uuidv4();
    db.prepare(
      `INSERT INTO badges (
        id, name, description, icon, criteria, school_id
      ) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignBadgeId,
      "Foreign Badge",
      null,
      null,
      null,
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("badge_awards", schoolId);
      cleanTable("badges", schoolId);
      cleanTable("certificates", schoolId);
      cleanTable("certificate_templates", schoolId);
      cleanTable("students", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to manage certificates, templates, and verification with exact envelopes", async () => {
    const emptyListRes = await request(app)
      .get("/api/certificates")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({ status: "success", data: [] });
    expect(emptyListRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/certificates")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        title: "Honor Roll",
        type: "academic",
        issue_date: "2026-01-05",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        student_id: studentId,
        student_name: "Credential Student",
        title: "Honor Roll",
        type: "academic",
        status: "active",
        school_id: SCHOOL,
      }),
    });
    const certificateId = String(createRes.body.data.id);

    const verifyRes = await request(app)
      .get(`/api/verification/${certificateId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body).toEqual({
      status: "success",
      data: {
        certificate_id: certificateId,
        student_name: "Credential Student",
        type: "academic",
        issue_date: "2026-01-05",
        expiry_date: null,
        verified: true,
        verification_status: "valid",
      },
    });

    const verificationListRes = await request(app)
      .get("/api/verification")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(verificationListRes.status).toBe(200);
    expect(verificationListRes.body.data).toEqual([
      expect.objectContaining({
        id: certificateId,
        verified: true,
      }),
    ]);
    expect(verificationListRes.body).not.toHaveProperty("results");

    const updateRes = await request(app)
      .put(`/api/certificates/${certificateId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        status: "revoked",
        expiry_date: "",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: certificateId,
        status: "revoked",
        expiry_date: null,
      }),
    );

    const templateCreateRes = await request(app)
      .post("/api/certificates/templates")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Honor Template",
        type: "achievement",
        description: "For academic achievement",
      });

    expect(templateCreateRes.status).toBe(201);
    expect(templateCreateRes.body.data).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        name: "Honor Template",
        type: "achievement",
        school_id: SCHOOL,
      }),
    );
    const templateId = String(templateCreateRes.body.data.id);

    const templateUpdateRes = await request(app)
      .put(`/api/certificates/templates/${templateId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        content: "Certificate body",
      });

    expect(templateUpdateRes.status).toBe(200);
    expect(templateUpdateRes.body.data).toEqual(
      expect.objectContaining({
        id: templateId,
        content: "Certificate body",
      }),
    );

    const templateDeleteRes = await request(app)
      .delete(`/api/certificates/templates/${templateId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(templateDeleteRes.status).toBe(200);
    expect(templateDeleteRes.body).toEqual({
      status: "success",
      data: { id: templateId },
    });

    const deleteRes = await request(app)
      .delete(`/api/certificates/${certificateId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: certificateId },
    });
  });

  it("allows admin badge management and preserves teacher badge awards", async () => {
    const createRes = await request(app)
      .post("/api/badges")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Kindness",
        description: "Recognizes kindness",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        name: "Kindness",
        description: "Recognizes kindness",
        school_id: SCHOOL,
      }),
    });
    const badgeId = String(createRes.body.data.id);

    const teacherAwardRes = await request(app)
      .post(`/api/badges/${badgeId}/award`)
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        student_id: studentId,
        note: "Teacher recognition",
      });

    expect(teacherAwardRes.status).toBe(201);
    expect(teacherAwardRes.body).toEqual({
      status: "success",
      data: { id: expect.any(String) },
    });
    const awardId = String(teacherAwardRes.body.data.id);

    const leaderboardRes = await request(app)
      .get("/api/badges/leaderboard")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(leaderboardRes.status).toBe(200);
    expect(leaderboardRes.body.data).toEqual([
      {
        student_id: studentId,
        student_name: "Credential Student",
        badge_count: 1,
      },
    ]);

    const awardsRes = await request(app)
      .get(`/api/badges/${badgeId}/awards`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(awardsRes.status).toBe(200);
    expect(awardsRes.body.data).toEqual([
      expect.objectContaining({
        id: awardId,
        badge_id: badgeId,
        student_id: studentId,
        badge_name: "Kindness",
        student_name: "Credential Student",
      }),
    ]);

    const deleteWithAwardRes = await request(app)
      .delete(`/api/badges/${badgeId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteWithAwardRes.status).toBe(409);

    const revokeRes = await request(app)
      .delete(`/api/badges/awards/${awardId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body).toEqual({
      status: "success",
      data: { id: awardId },
    });

    const deleteBadgeRes = await request(app)
      .delete(`/api/badges/${badgeId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteBadgeRes.status).toBe(200);
    expect(deleteBadgeRes.body).toEqual({
      status: "success",
      data: { id: badgeId },
    });
  });

  it("denies credential management to non-admin roles and schoolless admins", async () => {
    for (const token of [teacherToken, studentToken, parentToken, staffToken, providerToken]) {
      const [certificateListRes, badgeListRes, verificationRes] =
        await Promise.all([
          request(app)
            .get("/api/certificates")
            .set("Authorization", `Bearer ${token}`),
          request(app)
            .get("/api/badges")
            .set("Authorization", `Bearer ${token}`),
          request(app)
            .get("/api/verification")
            .set("Authorization", `Bearer ${token}`),
        ]);

      expect(certificateListRes.status).toBe(403);
      expect(badgeListRes.status).toBe(403);
      expect(verificationRes.status).toBe(403);
    }

    const [schoollessCertificateRes, schoollessBadgeRes] = await Promise.all([
      request(app)
        .get("/api/certificates")
        .set("Authorization", `Bearer ${adminNoSchoolToken}`),
      request(app)
        .get("/api/badges")
        .set("Authorization", `Bearer ${adminNoSchoolToken}`),
    ]);

    expect(schoollessCertificateRes.status).toBe(403);
    expect(schoollessCertificateRes.body.message).toContain(
      "School-scoped credential access required",
    );
    expect(schoollessBadgeRes.status).toBe(403);
    expect(schoollessBadgeRes.body.message).toContain(
      "School-scoped credential access required",
    );
  });

  it("rejects invalid credential params, queries, bodies, and cross-school records", async () => {
    const [badCertificateQueryRes, badCertificateStatusRes, badCertificateIdRes] =
      await Promise.all([
        request(app)
          .get("/api/certificates?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/certificates?status=issued")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/certificates/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
      ]);

    expect(badCertificateQueryRes.status).toBe(400);
    expect(badCertificateStatusRes.status).toBe(400);
    expect(badCertificateIdRes.status).toBe(400);

    const emptyCertificateUpdateRes = await request(app)
      .put(`/api/certificates/${uuidv4()}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(emptyCertificateUpdateRes.status).toBe(400);

    const impossibleIssueDateRes = await request(app)
      .post("/api/certificates")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: studentId,
        title: "Impossible Date",
        issue_date: "2026-02-31",
      });

    expect(impossibleIssueDateRes.status).toBe(400);

    const impossibleExpiryDateRes = await request(app)
      .put(`/api/certificates/${uuidv4()}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        expiry_date: "2026-06-31",
      });

    expect(impossibleExpiryDateRes.status).toBe(400);

    const crossSchoolCertificateCreateRes = await request(app)
      .post("/api/certificates")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        student_id: otherStudentId,
        title: "Cross School",
        issue_date: "2026-02-01",
      });

    expect(crossSchoolCertificateCreateRes.status).toBe(404);

    const foreignCertificateReadRes = await request(app)
      .get(`/api/certificates/${foreignCertificateId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(foreignCertificateReadRes.status).toBe(404);

    const [badBadgeQueryRes, badBadgeIdRes, emptyBadgeUpdateRes] =
      await Promise.all([
        request(app)
          .get("/api/badges?unexpected=1")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .get("/api/badges/not-a-uuid")
          .set("Authorization", `Bearer ${adminToken}`),
        request(app)
          .put(`/api/badges/${uuidv4()}`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({}),
      ]);

    expect(badBadgeQueryRes.status).toBe(400);
    expect(badBadgeIdRes.status).toBe(400);
    expect(emptyBadgeUpdateRes.status).toBe(400);

    const crossSchoolAwardRes = await request(app)
      .post(`/api/badges/${foreignBadgeId}/award`)
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        student_id: studentId,
      });

    expect(crossSchoolAwardRes.status).toBe(404);

    const invalidVerificationRes = await request(app)
      .get("/api/verification/not-a-uuid")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(invalidVerificationRes.status).toBe(400);
  });
});
