import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import idCardsRouter from "../backend/routes/id-cards";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-id-cards-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-id-cards-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-id-cards-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let staffToken: string;
let providerToken: string;
let studentId: string;
let secondStudentId: string;
let otherStudentId: string;
let foreignCardId: string;

function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function seedStudent(id: string, schoolId: string, name: string, grade: string) {
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, 'active', ?)`,
  ).run(id, name, `${id}@${EMAIL_DOMAIN}`, grade, schoolId);
}

function seedCard({
  id = uuidv4(),
  student_id,
  student_name,
  school_id,
  status = "active",
  class_name = "Grade 6",
}: {
  id?: string;
  student_id: string;
  student_name: string;
  school_id: string;
  status?: string;
  class_name?: string | null;
}) {
  db.prepare(
    `INSERT INTO student_id_cards (
       id,
       student_id,
       student_name,
       class_name,
       photo_url,
       card_number,
       barcode_data,
       qr_data,
       issue_date,
       expiry_date,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, '2026-01-01', '2027-08-31', ?, ?)`,
  ).run(
    id,
    student_id,
    student_name,
    class_name,
    `SID-2026-${id.slice(0, 8).toUpperCase()}`,
    `BAR-SID-2026-${id.slice(0, 8).toUpperCase()}`,
    JSON.stringify({ student_id, school_id }),
    status,
    school_id,
  );
  return id;
}

describe("admin ID card APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/id-cards", router: idCardsRouter });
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
  });

  beforeEach(() => {
    cleanTable("student_id_cards", SCHOOL);
    cleanTable("student_id_cards", OTHER_SCHOOL);
    cleanTable("students", SCHOOL);
    cleanTable("students", OTHER_SCHOOL);
    studentId = uuidv4();
    secondStudentId = uuidv4();
    otherStudentId = uuidv4();
    seedStudent(studentId, SCHOOL, "Amina Student", "Class A");
    seedStudent(secondStudentId, SCHOOL, "Bashir Student", "Class B");
    seedStudent(otherStudentId, OTHER_SCHOOL, "Foreign Student", "Class Z");
    foreignCardId = seedCard({
      student_id: otherStudentId,
      student_name: "Foreign Student",
      school_id: OTHER_SCHOOL,
      class_name: "Class Z",
    });
  });

  afterAll(() => {
    cleanTable("student_id_cards", SCHOOL);
    cleanTable("student_id_cards", OTHER_SCHOOL);
    cleanTable("students", SCHOOL);
    cleanTable("students", OTHER_SCHOOL);
    cleanTable("users", SCHOOL);
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to create, list, filter, read, update, batch generate, and delete ID cards", async () => {
    const createRes = await request(app)
      .post("/api/id-cards")
      .set(authHeader(adminToken))
      .send({
        student_id: studentId,
        class_name: "Class A",
        photo_url: "/uploads/avatars/amina.png",
        issue_date: "2026-01-02",
        expiry_date: "2027-08-31",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        student_id: studentId,
        student_name: "Amina Student",
        class_name: "Class A",
        photo_url: "/uploads/avatars/amina.png",
        status: "active",
        school_id: SCHOOL,
      }),
    });
    const cardId = String(createRes.body.data.id);

    const filteredRes = await request(app)
      .get("/api/id-cards?status=active&search=Amina")
      .set(authHeader(adminToken));

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body).toEqual({
      status: "success",
      data: [expect.objectContaining({ id: cardId, student_name: "Amina Student" })],
    });
    expect(filteredRes.body).not.toHaveProperty("results");

    const readRes = await request(app)
      .get(`/api/id-cards/${cardId}`)
      .set(authHeader(adminToken));

    expect(readRes.status).toBe(200);
    expect(readRes.body.data).toEqual(
      expect.objectContaining({
        id: cardId,
        card_number: expect.stringMatching(/^SID-/),
        barcode_data: expect.stringMatching(/^BAR-SID-/),
        qr_data: expect.any(String),
      }),
    );

    const updateRes = await request(app)
      .put(`/api/id-cards/${cardId}`)
      .set(authHeader(adminToken))
      .send({ status: "lost", class_name: "Class A1", photo_url: "" });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: cardId,
        status: "lost",
        class_name: "Class A1",
        photo_url: null,
      }),
    );

    const batchRes = await request(app)
      .post("/api/id-cards/batch")
      .set(authHeader(adminToken))
      .send({});

    expect(batchRes.status).toBe(201);
    expect(batchRes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          student_id: studentId,
          student_name: "Amina Student",
          class_name: "Class A",
          status: "active",
        }),
        expect.objectContaining({
          student_id: secondStudentId,
          student_name: "Bashir Student",
          class_name: "Class B",
          status: "active",
        }),
      ]),
    );
    expect(batchRes.body.data).toHaveLength(2);

    const deleteRes = await request(app)
      .delete(`/api/id-cards/${cardId}`)
      .set(authHeader(adminToken));

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: cardId },
    });
  });

  it("denies ID card routes to non-admin roles, schoolless admins, and anonymous users", async () => {
    for (const token of [
      teacherToken,
      studentToken,
      parentToken,
      staffToken,
      providerToken,
    ]) {
      const [listRes, createRes] = await Promise.all([
        request(app).get("/api/id-cards").set(authHeader(token)),
        request(app)
          .post("/api/id-cards")
          .set(authHeader(token))
          .send({ student_id: studentId }),
      ]);
      expect(listRes.status).toBe(403);
      expect(createRes.status).toBe(403);
    }

    const schoollessRes = await request(app)
      .get("/api/id-cards")
      .set(authHeader(adminNoSchoolToken));
    expect(schoollessRes.status).toBe(403);
    expect(schoollessRes.body.message).toBe(
      "School-scoped ID card access required",
    );

    const anonymousRes = await request(app).get("/api/id-cards");
    expect(anonymousRes.status).toBe(401);
  });

  it("keeps reads, writes, deletes, and batch student IDs school-scoped", async () => {
    const createForeignStudentRes = await request(app)
      .post("/api/id-cards")
      .set(authHeader(adminToken))
      .send({ student_id: otherStudentId });

    expect(createForeignStudentRes.status).toBe(404);

    for (const reqBuilder of [
      request(app).get(`/api/id-cards/${foreignCardId}`),
      request(app).put(`/api/id-cards/${foreignCardId}`).send({ status: "lost" }),
      request(app).delete(`/api/id-cards/${foreignCardId}`),
    ]) {
      const res = await reqBuilder.set(authHeader(adminToken));
      expect(res.status).toBe(404);
    }

    const batchForeignRes = await request(app)
      .post("/api/id-cards/batch")
      .set(authHeader(adminToken))
      .send({ student_ids: [otherStudentId] });

    expect(batchForeignRes.status).toBe(404);
  });

  it("rejects invalid list filters, params, bodies, empty updates, and malformed batch payloads", async () => {
    const invalidRequests = [
      request(app).get("/api/id-cards?unexpected=1").set(authHeader(adminToken)),
      request(app).get("/api/id-cards?status=printed").set(authHeader(adminToken)),
      request(app).get("/api/id-cards/not-a-uuid").set(authHeader(adminToken)),
      request(app)
        .post("/api/id-cards")
        .set(authHeader(adminToken))
        .send({ student_id: "not-a-uuid" }),
      request(app)
        .post("/api/id-cards")
        .set(authHeader(adminToken))
        .send({ student_id: studentId, student_name: "Raw Name" }),
      request(app)
        .put(`/api/id-cards/${uuidv4()}`)
        .set(authHeader(adminToken))
        .send({}),
      request(app)
        .put(`/api/id-cards/${uuidv4()}`)
        .set(authHeader(adminToken))
        .send({ status: "printed" }),
      request(app)
        .post("/api/id-cards/batch")
        .set(authHeader(adminToken))
        .send({ student_ids: ["not-a-uuid"] }),
      request(app)
        .post("/api/id-cards/batch")
        .set(authHeader(adminToken))
        .send({ unexpected: true }),
    ];

    const responses = await Promise.all(invalidRequests);
    for (const res of responses) {
      expect(res.status).toBe(400);
    }
  });
});
