import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import eventsRouter from "../backend/routes/events";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-events-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-events-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-events-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminUserId: string;
let adminNoSchoolToken: string;
let staffToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let foreignOrganizerId: string;
let foreignEventId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

describe("admin school events APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/events", router: eventsRouter });

    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `admin@${EMAIL_DOMAIN}`,
      name: "Events Admin",
    });
    adminToken = admin.token;
    adminUserId = admin.id;
    adminNoSchoolToken = createTestUser({
      role: "admin",
      school_id: null,
      email: `admin-no-school@${EMAIL_DOMAIN}`,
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
    foreignOrganizerId = createTestUser({
      role: "admin",
      school_id: OTHER_SCHOOL,
      email: `foreign-admin@${EMAIL_DOMAIN}`,
    }).id;

    foreignEventId = uuidv4();
    db.prepare(
      `INSERT INTO school_events (
         id, title, description, event_type, start_date, end_date, start_time,
         end_time, location, organizer_id, target_audience, is_holiday, color,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      foreignEventId,
      "Foreign calendar event",
      "Other school event",
      "meeting",
      "2999-07-01",
      "2999-07-01",
      "10:00",
      null,
      "Other campus",
      foreignOrganizerId,
      "all",
      0,
      "#4F46E5",
      OTHER_SCHOOL,
    );
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("school_events", schoolId);
      cleanTable("users", schoolId);
    }
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows school admins to create, list, read, update, summarize upcoming, and delete events", async () => {
    const emptyRes = await request(app)
      .get("/api/events")
      .set(authHeader(adminToken));

    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body).toEqual({ status: "success", data: [] });
    expect(emptyRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/events")
      .set(authHeader(adminToken))
      .send({
        title: "Final Exams",
        description: "End of term exams",
        event_type: "exam",
        start_date: "2999-07-02",
        start_time: "09:30",
        end_date: "",
        end_time: "",
        location: "Main Hall",
        organizer_id: adminUserId,
        target_audience: "students",
        is_holiday: true,
        color: "#EF4444",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        title: "Final Exams",
        event_type: "exam",
        start_date: "2999-07-02",
        end_date: "2999-07-02",
        start_time: "09:30",
        end_time: null,
        organizer_id: adminUserId,
        target_audience: "students",
        is_holiday: 1,
        school_id: SCHOOL,
      }),
    });
    const eventId = String(createRes.body.data.id);

    const filteredRes = await request(app)
      .get("/api/events?event_type=exam&month=7&year=2999&is_holiday=true")
      .set(authHeader(adminToken));

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id: eventId, event_type: "exam" })],
    });

    const getRes = await request(app)
      .get(`/api/events/${eventId}`)
      .set(authHeader(adminToken));

    expect(getRes.status).toBe(200);
    expect(getRes.body.data).toEqual(expect.objectContaining({ id: eventId }));

    const updateRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set(authHeader(adminToken))
      .send({
        description: "",
        start_time: "",
        end_date: "",
        location: "",
        organizer_id: "",
        is_holiday: false,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: eventId,
        description: null,
        start_time: null,
        end_date: null,
        location: null,
        organizer_id: null,
        is_holiday: 0,
      }),
    );

    const upcomingRes = await request(app)
      .get("/api/events/upcoming/list")
      .set(authHeader(adminToken));

    expect(upcomingRes.status).toBe(200);
    expect(upcomingRes.body.data).toEqual([
      expect.objectContaining({ id: eventId }),
    ]);

    const deleteRes = await request(app)
      .delete(`/api/events/${eventId}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: eventId },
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
        .get("/api/events")
        .set(authHeader(token));
      expect(res.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/events")
      .set(authHeader(adminNoSchoolToken));

    expect(schoollessRes.status).toBe(403);
    expect(String(schoollessRes.body.message)).toContain(
      "School-scoped admin access required",
    );
  });

  it("rejects invalid inputs and cross-school event/organizer access", async () => {
    const badQueryRes = await request(app)
      .get("/api/events?unexpected=1")
      .set(authHeader(adminToken));
    expect(badQueryRes.status).toBe(400);

    const badMonthRes = await request(app)
      .get("/api/events?month=13&year=2999")
      .set(authHeader(adminToken));
    expect(badMonthRes.status).toBe(400);

    const monthWithoutYearRes = await request(app)
      .get("/api/events?month=7")
      .set(authHeader(adminToken));
    expect(monthWithoutYearRes.status).toBe(400);

    const badBooleanRes = await request(app)
      .get("/api/events?is_holiday=0")
      .set(authHeader(adminToken));
    expect(badBooleanRes.status).toBe(400);

    const badIdRes = await request(app)
      .get("/api/events/not-a-uuid")
      .set(authHeader(adminToken));
    expect(badIdRes.status).toBe(400);

    const invalidBodyRes = await request(app)
      .post("/api/events")
      .set(authHeader(adminToken))
      .send({
        title: "Bad Event",
        event_type: "fundraiser",
        start_date: "2999-07-02",
      });
    expect(invalidBodyRes.status).toBe(400);

    const emptyUpdateRes = await request(app)
      .put(`/api/events/${uuidv4()}`)
      .set(authHeader(adminToken))
      .send({});
    expect(emptyUpdateRes.status).toBe(400);

    const foreignOrganizerRes = await request(app)
      .post("/api/events")
      .set(authHeader(adminToken))
      .send({
        title: "Organizer mismatch",
        event_type: "meeting",
        start_date: "2999-07-03",
        organizer_id: foreignOrganizerId,
      });
    expect(foreignOrganizerRes.status).toBe(404);

    for (const method of ["get", "put", "delete"] as const) {
      const req = request(app)[method](`/api/events/${foreignEventId}`).set(
        authHeader(adminToken),
      );
      const res =
        method === "put"
          ? await req.send({ title: "Cross-school update" })
          : await req;
      expect(res.status).toBe(404);
    }
  });
});
