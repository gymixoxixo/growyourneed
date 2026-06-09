import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import saasAdminRouter from "../backend/routes/saas-admin";
import { buildApp, cleanupSchoolWorkspace, cleanupUser, createTestUser } from "./helpers";

describe("SaaS admin API", () => {
  const app = buildApp({ path: "/api/saas", router: saasAdminRouter });
  let superProvider: ReturnType<typeof createTestUser>;
  let provider: ReturnType<typeof createTestUser>;
  let schoolId: string | null = null;

  beforeAll(() => {
    superProvider = createTestUser({
      role: "provider",
      school_id: null,
      is_super_admin: 1,
      email: "saas-super-provider@test.edu",
      name: "SaaS Super Provider",
    });
    provider = createTestUser({
      role: "provider",
      school_id: null,
      is_super_admin: 0,
      email: "saas-regular-provider@test.edu",
      name: "SaaS Regular Provider",
    });
  });

  afterAll(() => {
    if (schoolId) {
      cleanupSchoolWorkspace(schoolId);
    }
    cleanupUser(superProvider.id);
    cleanupUser(provider.id);
  });

  it("rejects provider users that are not super admins", async () => {
    const res = await request(app)
      .get("/api/saas")
      .set("Authorization", `Bearer ${provider.token}`);

    expect(res.status).toBe(403);
    expect(res.body.status).toBe("fail");
  });

  it("manages a school tenant and its billing lifecycle for a super provider", async () => {
    const slug = `saas-audit-${Date.now()}`;
    const createRes = await request(app)
      .post("/api/saas")
      .set("Authorization", `Bearer ${superProvider.token}`)
      .send({
        name: "SaaS Audit Academy",
        slug,
        plan: "starter",
        admin_email: "owner@saas-audit-academy.test",
        max_students: 300,
        max_teachers: 30,
        timezone: "UTC",
        country: "US",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("success");
    const created = createRes.body.data as { id: string; slug: string; status: string };
    schoolId = created.id;
    expect(created.slug).toBe(slug);
    expect(created.status).toBe("trial");

    const listRes = await request(app)
      .get("/api/saas")
      .set("Authorization", `Bearer ${superProvider.token}`);
    expect(listRes.status).toBe(200);
    expect(
      (listRes.body.data as Array<{ id: string }>).some((school) => school.id === schoolId),
    ).toBe(true);

    const usageRes = await request(app)
      .get(`/api/saas/${schoolId}/usage`)
      .set("Authorization", `Bearer ${superProvider.token}`);
    expect(usageRes.status).toBe(200);
    expect(usageRes.body.data).toEqual(
      expect.objectContaining({
        max_students: 300,
        max_teachers: 30,
        student_count: 0,
        teacher_count: 0,
      }),
    );

    const planRes = await request(app)
      .post(`/api/saas/${schoolId}/plan`)
      .set("Authorization", `Bearer ${superProvider.token}`)
      .send({
        plan: "professional",
        max_students: 1200,
        max_teachers: 120,
        notes: "Move tenant to production plan.",
      });
    expect(planRes.status).toBe(200);
    expect(planRes.body.data).toEqual(
      expect.objectContaining({
        id: schoolId,
        plan: "professional",
        status: "active",
        max_students: 1200,
        max_teachers: 120,
      }),
    );

    const billingRes = await request(app)
      .post(`/api/saas/${schoolId}/billing`)
      .set("Authorization", `Bearer ${superProvider.token}`)
      .send({
        event_type: "payment",
        amount: 250,
        currency: "USD",
        notes: "Initial platform payment.",
      });
    expect(billingRes.status).toBe(201);
    expect(billingRes.body.data).toEqual(
      expect.objectContaining({
        school_id: schoolId,
        event_type: "payment",
        amount: 250,
        currency: "USD",
      }),
    );

    const billingListRes = await request(app)
      .get(`/api/saas/${schoolId}/billing`)
      .set("Authorization", `Bearer ${superProvider.token}`);
    expect(billingListRes.status).toBe(200);
    expect(billingListRes.body.status).toBe("success");
    expect(
      (billingListRes.body.data as Array<{ event_type: string }>).length,
    ).toBeGreaterThanOrEqual(2);
    expect(billingListRes.body.meta).toEqual(
      expect.objectContaining({
        page: 1,
        limit: 25,
      }),
    );

    const deleteRes = await request(app)
      .delete(`/api/saas/${schoolId}`)
      .set("Authorization", `Bearer ${superProvider.token}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data).toEqual(
      expect.objectContaining({
        id: schoolId,
        status: "cancelled",
      }),
    );
  });
});
