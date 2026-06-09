import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import studentsRouter from "../backend/routes/students";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-students-school-${RUN_ID}`;
const EMAIL_DOMAIN = `students-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let studentToken: string;
let createdId: string;

function authorizationHeader(token: string) {
  return `Bearer ${token}`;
}

function setupStudentsApiFixture() {
  adminToken = createTestUser({
    role: "admin",
    school_id: SCHOOL,
    email: `admin@${EMAIL_DOMAIN}`,
  }).token;
  studentToken = createTestUser({
    role: "student",
    school_id: SCHOOL,
    email: `student-user@${EMAIL_DOMAIN}`,
  }).token;
  app = buildApp({ path: "/api/students", router: studentsRouter });
}

function cleanStudentsApiFixture() {
  cleanTable("audit_logs", SCHOOL);
  cleanTable("students", SCHOOL);
  cleanTable("users", SCHOOL);
}

async function createStudentRecord() {
  const createRes = await request(app)
    .post("/api/students")
    .set("Authorization", authorizationHeader(adminToken))
    .send({
      name: "Jane Doe",
      email: `jane@${EMAIL_DOMAIN}`,
      grade: "10",
      status: "inactive",
    });

  expect(createRes.status).toBe(201);
  expect(createRes.body).toEqual({
    status: "success",
    data: expect.objectContaining({
      id: expect.any(String),
      name: "Jane Doe",
      grade: "10",
      status: "inactive",
      school_id: SCHOOL,
    }),
  });
  createdId = String(createRes.body.data.id);
}

async function expectStudentRecordListed() {
  const listRes = await request(app)
    .get("/api/students?grade=10&status=inactive")
    .set("Authorization", authorizationHeader(adminToken));

  expect(listRes.status).toBe(200);
  expect(listRes.body.data).toEqual([expect.objectContaining({ id: createdId })]);
  expect(listRes.body.pagination.total).toBe(1);
}

async function expectStudentRecordUpdated() {
  const updateRes = await request(app)
    .put(`/api/students/${createdId}`)
    .set("Authorization", authorizationHeader(adminToken))
    .send({ grade: "11" });

  expect(updateRes.status).toBe(200);
  expect(updateRes.body.data).toEqual(
    expect.objectContaining({
      id: createdId,
      name: "Jane Doe",
      grade: "11",
      status: "inactive",
    }),
  );
}

async function expectStudentRecordDeleted() {
  const deleteRes = await request(app)
    .delete(`/api/students/${createdId}`)
    .set("Authorization", authorizationHeader(adminToken));

  expect(deleteRes.status).toBe(200);
  expect(deleteRes.body).toEqual({
    status: "success",
    data: { id: createdId },
  });
}

async function requireAuthAndAdminRole() {
  const unauthenticatedRes = await request(app).get("/api/students");
  expect(unauthenticatedRes.status).toBe(401);

  const studentRes = await request(app)
    .get("/api/students")
    .set("Authorization", authorizationHeader(studentToken));
  expect(studentRes.status).toBe(403);
}

async function runStudentCrudEnvelopeFlow() {
  await createStudentRecord();
  await expectStudentRecordListed();
  await expectStudentRecordUpdated();
  await expectStudentRecordDeleted();
}

async function rejectInvalidStudentIdsBeforeLookup() {
  const res = await request(app)
    .get("/api/students/not-a-uuid")
    .set("Authorization", authorizationHeader(adminToken));

  expect(res.status).toBe(400);
}

beforeAll(setupStudentsApiFixture);
afterAll(cleanStudentsApiFixture);

describe("Students API", () => {
  it("requires auth and admin role for the admin student directory", requireAuthAndAdminRole);
  it(
    "creates, lists, partially updates, and deletes through the hardened envelope",
    runStudentCrudEnvelopeFlow,
  );
  it("rejects invalid student ids before lookup", rejectInvalidStudentIdsBeforeLookup);
});
