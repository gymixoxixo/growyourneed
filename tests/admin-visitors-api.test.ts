import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import visitorsRouter from "../backend/routes/visitors";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-visitors-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-visitors-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-visitors-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let adminNoSchoolToken: string;
let foreignVisitorId: string;

describe("admin visitor APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/visitors", router: visitorsRouter });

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
    teacherToken = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher@${EMAIL_DOMAIN}`,
    }).token;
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

    foreignVisitorId = uuidv4();
    db.prepare(
      `INSERT INTO visitors (
         id,
         name,
         phone,
         email,
         purpose,
         visiting_whom,
         id_type,
         id_number,
         check_in,
         check_out,
         badge_number,
         vehicle_number,
         status,
         notes,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignVisitorId,
      "Foreign Visitor",
      null,
      null,
      "visit",
      null,
      null,
      null,
      new Date().toISOString(),
      null,
      null,
      null,
      "checked-in",
      null,
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("visitors", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows school admins to check in, update, list, check out, get stats, and delete visitors", async () => {
    const createRes = await request(app)
      .post("/api/visitors")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Campus Guest",
        email: "campus-guest@example.com",
        purpose: "meeting",
        visiting_whom: "Front Office",
        id_type: "passport",
        id_number: "P-123",
        badge_number: "B-7",
        notes: "Arrived early",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        name: "Campus Guest",
        email: "campus-guest@example.com",
        purpose: "meeting",
        visiting_whom: "Front Office",
        id_type: "passport",
        id_number: "P-123",
        badge_number: "B-7",
        status: "checked-in",
        school_id: SCHOOL,
      }),
    });
    const id = String(createRes.body.data.id);
    const checkInDate = new Date(String(createRes.body.data.check_in))
      .toISOString()
      .split("T")[0];

    const updateRes = await request(app)
      .put(`/api/visitors/${id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        email: null,
        id_type: null,
        phone: "555-0100",
        badge_number: "",
        vehicle_number: "CAR-9",
        notes: "",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id,
        email: null,
        id_type: null,
        phone: "555-0100",
        badge_number: null,
        vehicle_number: "CAR-9",
        notes: null,
        status: "checked-in",
      }),
    );

    const listRes = await request(app)
      .get(
        `/api/visitors?status=checked-in&purpose=meeting&date=${checkInDate}`,
      )
      .set("Authorization", `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body).not.toHaveProperty("results");
    expect(listRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id, status: "checked-in" })],
    });

    const checkoutRes = await request(app)
      .put(`/api/visitors/${id}/checkout`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(checkoutRes.status).toBe(200);
    expect(checkoutRes.body.data).toEqual(
      expect.objectContaining({
        id,
        status: "checked-out",
        check_out: expect.any(String),
      }),
    );

    const repeatedCheckoutRes = await request(app)
      .put(`/api/visitors/${id}/checkout`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(repeatedCheckoutRes.status).toBe(400);
    expect(repeatedCheckoutRes.body.message).toContain(
      "Only checked-in visitors can be checked out",
    );

    const statsRes = await request(app)
      .get("/api/visitors/stats/today")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(statsRes.status).toBe(200);
    expect(statsRes.body).toEqual({
      status: "success",
      data: {
        total_today: 1,
        currently_in: 0,
        checked_out: 1,
      },
    });

    const deleteRes = await request(app)
      .delete(`/api/visitors/${id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id },
    });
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
        .get("/api/visitors")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(403);
    }

    const noSchoolRes = await request(app)
      .get("/api/visitors")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);

    expect(noSchoolRes.status).toBe(403);
    expect(noSchoolRes.body.message).toContain(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid filters, params, bodies, empty updates, and cross-school records", async () => {
    const [
      underscoreStatusRes,
      invalidQueryRes,
      invalidDateRes,
      invalidCalendarDateRes,
      invalidParamRes,
      invalidBodyRes,
      emptyUpdateRes,
      crossSchoolGetRes,
      crossSchoolUpdateRes,
      crossSchoolDeleteRes,
    ] = await Promise.all([
      request(app)
        .get("/api/visitors?status=checked_in")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/visitors?unexpected=1")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/visitors?date=06-05-2026")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/visitors?date=2026-02-30")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .get("/api/visitors/not-a-uuid")
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .post("/api/visitors")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "A",
          email: "not-an-email",
          purpose: "unknown",
        }),
      request(app)
        .put(`/api/visitors/${uuidv4()}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({}),
      request(app)
        .get(`/api/visitors/${foreignVisitorId}`)
        .set("Authorization", `Bearer ${adminToken}`),
      request(app)
        .put(`/api/visitors/${foreignVisitorId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ notes: "Cross school" }),
      request(app)
        .delete(`/api/visitors/${foreignVisitorId}`)
        .set("Authorization", `Bearer ${adminToken}`),
    ]);

    expect(underscoreStatusRes.status).toBe(400);
    expect(invalidQueryRes.status).toBe(400);
    expect(invalidDateRes.status).toBe(400);
    expect(invalidCalendarDateRes.status).toBe(400);
    expect(invalidParamRes.status).toBe(400);
    expect(invalidBodyRes.status).toBe(400);
    expect(emptyUpdateRes.status).toBe(400);
    expect(crossSchoolGetRes.status).toBe(404);
    expect(crossSchoolUpdateRes.status).toBe(404);
    expect(crossSchoolDeleteRes.status).toBe(404);
  });
});
