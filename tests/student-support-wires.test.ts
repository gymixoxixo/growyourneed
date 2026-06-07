import request from "supertest";
import { readFileSync } from "fs";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentSupportRouter from "../backend/routes/student/support";
import {
  studentSupportTicketMessageMaxLength,
  studentSupportTicketSubjectMaxLength,
} from "../shared/student-support";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-support-wires";
const OTHER_SCHOOL = "test-student-support-wires-other";

let app: ReturnType<typeof buildApp>;

interface SupportTicketSeed {
  userId: string;
  schoolId: string;
  subject?: string;
  category?: string;
  priority?: string;
  status?: "open" | "in-progress" | "resolved" | "closed";
}

function seedSchool(id: string) {
  db.prepare(
    `INSERT OR IGNORE INTO schools (
       id,
       name,
       slug,
       tenant_type,
       plan,
       status,
       admin_email
     ) VALUES (?, ?, ?, 'school', 'starter', 'active', ?)`,
  ).run(id, id, id, `${id}@example.com`);
}

function createStudentWorkspace(email: string, schoolId = SCHOOL) {
  seedSchool(schoolId);
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name: "Support Student",
  });
  const studentId = uuidv4();
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Grade 10', 'active', ?)`,
  ).run(studentId, user.name, email, schoolId);

  return { user, studentId };
}

function seedTicket({
  userId,
  schoolId,
  subject = "Seeded support ticket",
  category = "general",
  priority = "Medium",
  status = "open",
}: SupportTicketSeed) {
  seedSchool(schoolId);
  const id = uuidv4();
  db.prepare(
    `INSERT INTO support_tickets (
       id,
       user_id,
       subject,
       category,
       priority,
       message,
       status,
       school_id,
       individual_account_id
     ) VALUES (?, ?, ?, ?, ?, 'Seeded ticket body', ?, ?, NULL)`,
  ).run(id, userId, subject, category, priority, status, schoolId);
  return id;
}

describe("student support wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/support",
      router: studentSupportRouter,
    });
  });

  afterEach(() => {
    db.prepare(
      `DELETE FROM support_tickets
       WHERE school_id IN (?, ?)
          OR user_id IN (
            SELECT id FROM users WHERE school_id IN (?, ?)
          )`,
    ).run(SCHOOL, OTHER_SCHOOL, SCHOOL, OTHER_SCHOOL);

    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("lists only the signed-in active student's own school-scoped support tickets", async () => {
    const { user } = createStudentWorkspace(
      `support-list-${uuidv4()}@example.com`,
    );
    const otherStudent = createStudentWorkspace(
      `support-other-${uuidv4()}@example.com`,
    );
    const ownedOpenId = seedTicket({
      userId: user.id,
      schoolId: SCHOOL,
      subject: "Owned open ticket",
      status: "open",
    });
    seedTicket({
      userId: user.id,
      schoolId: SCHOOL,
      subject: "Owned closed ticket",
      status: "closed",
    });
    seedTicket({
      userId: otherStudent.user.id,
      schoolId: SCHOOL,
      subject: "Other student ticket",
    });
    seedTicket({
      userId: user.id,
      schoolId: OTHER_SCHOOL,
      subject: "Wrong school ticket",
    });

    const res = await request(app)
      .get("/api/student/support/tickets?status=open")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toEqual(
      expect.objectContaining({
        id: ownedOpenId,
        subject: "Owned open ticket",
        category: "general",
        priority: "normal",
        status: "open",
        school_id: SCHOOL,
        individual_account_id: null,
      }),
    );
    expect(res.body.pagination).toEqual({
      page: 1,
      limit: 25,
      total: 1,
      totalPages: 1,
    });

    const pagedRes = await request(app)
      .get("/api/student/support/tickets?limit=1&page=2")
      .set("Authorization", `Bearer ${user.token}`);

    expect(pagedRes.status).toBe(200);
    expect(pagedRes.body.data).toHaveLength(1);
    expect(pagedRes.body.pagination).toEqual({
      page: 2,
      limit: 1,
      total: 2,
      totalPages: 2,
    });

    const invalidStatus = await request(app)
      .get("/api/student/support/tickets?status=pending")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidStatus.status).toBe(400);

    const unsupportedFilter = await request(app)
      .get("/api/student/support/tickets?student_id=someone-else")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedFilter.status).toBe(400);

    const userWithoutStudent = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `support-missing-${uuidv4()}@example.com`,
    });
    seedTicket({
      userId: userWithoutStudent.id,
      schoolId: SCHOOL,
      subject: "User-only ticket",
    });

    const missingRes = await request(app)
      .get("/api/student/support/tickets")
      .set("Authorization", `Bearer ${userWithoutStudent.token}`);

    expect(missingRes.status).toBe(200);
    expect(missingRes.body.data).toEqual([]);
    expect(missingRes.body.pagination.total).toBe(0);
  });

  it("creates support tickets with strict validation and student-only access", async () => {
    const { user } = createStudentWorkspace(
      `support-create-${uuidv4()}@example.com`,
    );
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `support-admin-${uuidv4()}@example.com`,
    });

    const adminRes = await request(app)
      .get("/api/student/support/tickets")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const createRes = await request(app)
      .post("/api/student/support/tickets")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        subject: "  Grade access problem  ",
        category: "grades",
        priority: "high",
        message: "  I cannot see my latest grade.  ",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toEqual(
      expect.objectContaining({
        subject: "Grade access problem",
        category: "grades",
        priority: "high",
        message: "I cannot see my latest grade.",
        status: "open",
        school_id: SCHOOL,
        individual_account_id: null,
      }),
    );

    const stored = db
      .prepare(
        `SELECT priority
         FROM support_tickets
         WHERE id = ? AND school_id = ?`,
      )
      .get(createRes.body.data.id, SCHOOL) as { priority: string } | undefined;
    expect(stored?.priority).toBe("High");

    const invalidCategory = await request(app)
      .post("/api/student/support/tickets")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        subject: "Valid subject",
        category: "billing",
        priority: "normal",
        message: "Valid support message",
      });

    expect(invalidCategory.status).toBe(400);

    const unsupportedQuery = await request(app)
      .post("/api/student/support/tickets?status=closed")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        subject: "Valid subject",
        category: "general",
        priority: "normal",
        message: "Valid support message",
      });

    expect(unsupportedQuery.status).toBe(400);

    const invalidSubject = await request(app)
      .post("/api/student/support/tickets")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        subject: "x".repeat(studentSupportTicketSubjectMaxLength + 1),
        category: "general",
        priority: "normal",
        message: "Valid support message",
      });

    expect(invalidSubject.status).toBe(400);

    const invalidMessage = await request(app)
      .post("/api/student/support/tickets")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        subject: "Valid subject",
        category: "general",
        priority: "normal",
        message: "x".repeat(studentSupportTicketMessageMaxLength + 1),
      });

    expect(invalidMessage.status).toBe(400);

    const extraField = await request(app)
      .post("/api/student/support/tickets")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        subject: "Valid subject",
        category: "general",
        priority: "normal",
        message: "Valid support message",
        status: "closed",
      });

    expect(extraField.status).toBe(400);

    const userWithoutStudent = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `support-create-missing-${uuidv4()}@example.com`,
    });

    const missingStudent = await request(app)
      .post("/api/student/support/tickets")
      .set("Authorization", `Bearer ${userWithoutStudent.token}`)
      .send({
        subject: "Valid subject",
        category: "general",
        priority: "normal",
        message: "Valid support message",
      });

    expect(missingStudent.status).toBe(404);
  });

  it("gets and updates only owned student support tickets", async () => {
    const { user } = createStudentWorkspace(
      `support-update-${uuidv4()}@example.com`,
    );
    const otherStudent = createStudentWorkspace(
      `support-update-other-${uuidv4()}@example.com`,
    );
    const ownedId = seedTicket({
      userId: user.id,
      schoolId: SCHOOL,
      category: "technical",
      priority: "Low",
    });
    const foreignId = seedTicket({
      userId: otherStudent.user.id,
      schoolId: SCHOOL,
    });

    const invalidParam = await request(app)
      .get("/api/student/support/tickets/not-a-ticket-id")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidParam.status).toBe(400);

    const foreignGet = await request(app)
      .get(`/api/student/support/tickets/${foreignId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(foreignGet.status).toBe(404);

    const getRes = await request(app)
      .get(`/api/student/support/tickets/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.data).toEqual(
      expect.objectContaining({
        id: ownedId,
        category: "technical",
        priority: "low",
      }),
    );

    const unsupportedDetailQuery = await request(app)
      .get(`/api/student/support/tickets/${ownedId}?include=history`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedDetailQuery.status).toBe(400);

    const unsupportedDetailBody = await request(app)
      .get(`/api/student/support/tickets/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ include: "history" });

    expect(unsupportedDetailBody.status).toBe(400);

    const emptyPatch = await request(app)
      .patch(`/api/student/support/tickets/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({});

    expect(emptyPatch.status).toBe(400);

    const updateRes = await request(app)
      .patch(`/api/student/support/tickets/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        subject: "  Updated ticket  ",
        category: "assignments",
        priority: "urgent",
        message: "  Assignment upload is failing.  ",
        status: "resolved",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: ownedId,
        subject: "Updated ticket",
        category: "assignments",
        priority: "urgent",
        message: "Assignment upload is failing.",
        status: "resolved",
      }),
    );

    const unsupportedUpdateQuery = await request(app)
      .patch(`/api/student/support/tickets/${ownedId}?assignee=staff`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        subject: "Another valid update",
      });

    expect(unsupportedUpdateQuery.status).toBe(400);

    const stored = db
      .prepare(
        `SELECT priority, status
         FROM support_tickets
         WHERE id = ? AND school_id = ?`,
      )
      .get(ownedId, SCHOOL) as
      | { priority: string; status: string }
      | undefined;
    expect(stored).toEqual({ priority: "Urgent", status: "resolved" });
  });

  it("deletes only owned tickets", async () => {
    const { user } = createStudentWorkspace(
      `support-delete-${uuidv4()}@example.com`,
    );
    const otherStudent = createStudentWorkspace(
      `support-delete-other-${uuidv4()}@example.com`,
    );
    const ownedId = seedTicket({ userId: user.id, schoolId: SCHOOL });
    const foreignId = seedTicket({
      userId: otherStudent.user.id,
      schoolId: SCHOOL,
    });

    const foreignDelete = await request(app)
      .delete(`/api/student/support/tickets/${foreignId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(foreignDelete.status).toBe(404);

    const unsupportedDeleteQuery = await request(app)
      .delete(`/api/student/support/tickets/${ownedId}?force=true`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedDeleteQuery.status).toBe(400);

    const unsupportedDeleteBody = await request(app)
      .delete(`/api/student/support/tickets/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ force: true });

    expect(unsupportedDeleteBody.status).toBe(400);

    const ownedDelete = await request(app)
      .delete(`/api/student/support/tickets/${ownedId}`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(ownedDelete.status).toBe(200);
    expect(ownedDelete.body).toEqual({ status: "success", data: null });

    const deleted = db
      .prepare("SELECT id FROM support_tickets WHERE id = ?")
      .get(ownedId);
    const foreign = db
      .prepare("SELECT id FROM support_tickets WHERE id = ?")
      .get(foreignId);

    expect(deleted).toBeUndefined();
    expect(foreign).toEqual({ id: foreignId });
  });

  it("wires support ticket filters and pagination through the student page", () => {
    const page = readFileSync("src/pages/student/Support/index.tsx", "utf8");

    expect(page).toContain("const [ticketPage, setTicketPage]");
    expect(page).toContain("const [statusFilter, setStatusFilter]");
    expect(page).toContain("useStudentSupportTickets(ticketFilters)");
    expect(page).toContain("ticketData?.pagination");
    expect(page).toContain('data-testid="student-support-status-filter"');
    expect(page).toContain('data-testid="student-support-page-prev"');
    expect(page).toContain('data-testid="student-support-page-next"');
    expect(page).toContain("supportTicketStatuses.map");
  });
});
