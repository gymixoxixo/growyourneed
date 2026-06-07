import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import documentsRouter from "../backend/routes/documents";
import {
  buildApp,
  cleanTable,
  cleanupIndividualWorkspace,
  createIndividualTestWorkspace,
  createTestUser,
} from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-admin-documents-${RUN_ID}`;
const OTHER_SCHOOL = `test-admin-documents-other-${RUN_ID}`;
const EMAIL_DOMAIN = `admin-documents-${RUN_ID}.test`;

let app: ReturnType<typeof buildApp>;
let adminToken: string;
let adminNoSchoolToken: string;
let teacherToken: string;
let studentToken: string;
let parentToken: string;
let providerToken: string;
let foreignDocumentId: string;
let individualAccountId: string;
let individualToken: string;

function seedDocument(id: string, schoolId: string, title: string) {
  db.prepare(
    `INSERT INTO documents (
      id,
      title,
      content,
      type,
      status,
      school_id,
      individual_account_id
    ) VALUES (?, ?, ?, ?, 'active', ?, NULL)`,
  ).run(id, title, "Seeded document content", "general", schoolId);
}

describe("admin documents APIs", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/documents", router: documentsRouter });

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

    foreignDocumentId = uuidv4();
    seedDocument(foreignDocumentId, OTHER_SCHOOL, "Foreign handbook");

    const individual = createIndividualTestWorkspace({
      email: `individual-documents@${EMAIL_DOMAIN}`,
    });
    individualAccountId = individual.individual_account_id;
    individualToken = individual.token;
  });

  afterAll(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      cleanTable("document_chunks", schoolId);
      cleanTable("document_summaries", schoolId);
      cleanTable("documents", schoolId);
      cleanTable("users", schoolId);
    }
    cleanupIndividualWorkspace(individualAccountId);
    db.prepare("DELETE FROM users WHERE email LIKE ?").run(`%@${EMAIL_DOMAIN}`);
  });

  it("allows a school admin to create, filter, read, update, and delete documents with exact envelopes", async () => {
    const emptyListRes = await request(app)
      .get("/api/documents")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(emptyListRes.status).toBe(200);
    expect(emptyListRes.body).toEqual({
      status: "success",
      data: [],
    });
    expect(emptyListRes.body).not.toHaveProperty("results");

    const createRes = await request(app)
      .post("/api/documents")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Admissions handbook",
        content: "Admission document content.",
        type: "handbook",
        file_url: "/uploads/documents/admissions-handbook.md",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: expect.any(String),
        title: "Admissions handbook",
        content: "Admission document content.",
        type: "handbook",
        status: "active",
        file_url: "/uploads/documents/admissions-handbook.md",
        school_id: SCHOOL,
        individual_account_id: null,
      }),
    });
    const documentId = String(createRes.body.data.id);

    const updateRes = await request(app)
      .put(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        title: "Admissions handbook archive",
        status: "archived",
        file_url: "/uploads/documents/archive.md",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: documentId,
        title: "Admissions handbook archive",
        content: "Admission document content.",
        type: "handbook",
        status: "archived",
        file_url: "/uploads/documents/archive.md",
      }),
    });

    const filteredListRes = await request(app)
      .get("/api/documents?status=archived&type=handbook&search=archive")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(filteredListRes.status).toBe(200);
    expect(filteredListRes.body).toEqual({
      status: "success",
      data: [
        expect.objectContaining({
          id: documentId,
          status: "archived",
          type: "handbook",
        }),
      ],
    });

    const readRes = await request(app)
      .get(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(readRes.status).toBe(200);
    expect(readRes.body).toEqual({
      status: "success",
      data: expect.objectContaining({ id: documentId }),
    });

    const deleteRes = await request(app)
      .delete(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({
      status: "success",
      data: { id: documentId },
    });
    expect(deleteRes.body).not.toHaveProperty("message");
  });

  it("preserves teacher and individual document access while denying unsupported roles", async () => {
    const teacherCreateRes = await request(app)
      .post("/api/documents")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({
        title: "Teacher resource",
        content: "Teacher-owned school document.",
        type: "resource",
      });

    expect(teacherCreateRes.status).toBe(201);
    const teacherDocumentId = String(teacherCreateRes.body.data.id);

    const teacherReadRes = await request(app)
      .get(`/api/documents/${teacherDocumentId}`)
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(teacherReadRes.status).toBe(200);

    const teacherDeleteRes = await request(app)
      .delete(`/api/documents/${teacherDocumentId}`)
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(teacherDeleteRes.status).toBe(403);

    const individualCreateRes = await request(app)
      .post("/api/documents")
      .set("Authorization", `Bearer ${individualToken}`)
      .send({
        title: "Individual note",
        content: "Personal document content.",
        type: "note",
      });

    expect(individualCreateRes.status).toBe(201);
    expect(individualCreateRes.body.data).toEqual(
      expect.objectContaining({
        school_id: null,
        individual_account_id: individualAccountId,
      }),
    );
    const individualDocumentId = String(individualCreateRes.body.data.id);

    const individualDeleteRes = await request(app)
      .delete(`/api/documents/${individualDocumentId}`)
      .set("Authorization", `Bearer ${individualToken}`);
    expect(individualDeleteRes.status).toBe(200);
    expect(individualDeleteRes.body).toEqual({
      status: "success",
      data: { id: individualDocumentId },
    });

    for (const token of [studentToken, parentToken, providerToken]) {
      const listRes = await request(app)
        .get("/api/documents")
        .set("Authorization", `Bearer ${token}`);
      expect(listRes.status).toBe(403);
    }

    const noSchoolRes = await request(app)
      .get("/api/documents")
      .set("Authorization", `Bearer ${adminNoSchoolToken}`);
    expect(noSchoolRes.status).toBe(403);
    expect(noSchoolRes.body.message).toContain("Document scope not found");
  });

  it("rejects cross-school documents and invalid params, queries, and bodies", async () => {
    const invalidQueryRes = await request(app)
      .get("/api/documents?unknown=value")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(invalidQueryRes.status).toBe(400);

    const invalidStatusRes = await request(app)
      .get("/api/documents?status=pending")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(invalidStatusRes.status).toBe(400);

    const invalidIdRes = await request(app)
      .get("/api/documents/not-a-uuid")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(invalidIdRes.status).toBe(400);

    const crossSchoolReadRes = await request(app)
      .get(`/api/documents/${foreignDocumentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(crossSchoolReadRes.status).toBe(404);

    const invalidCreateRes = await request(app)
      .post("/api/documents")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ title: "A", status: "pending", extra: "nope" });
    expect(invalidCreateRes.status).toBe(400);

    const validCreateRes = await request(app)
      .post("/api/documents")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ title: "Validation document" });
    expect(validCreateRes.status).toBe(201);
    const documentId = String(validCreateRes.body.data.id);

    const emptyUpdateRes = await request(app)
      .put(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});
    expect(emptyUpdateRes.status).toBe(400);

    const invalidUpdateRes = await request(app)
      .put(`/api/documents/${documentId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "verified" });
    expect(invalidUpdateRes.status).toBe(400);

    const crossSchoolDeleteRes = await request(app)
      .delete(`/api/documents/${foreignDocumentId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(crossSchoolDeleteRes.status).toBe(404);
  });
});
