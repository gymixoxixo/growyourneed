import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import supportRouter from "../backend/routes/support";
import {
  supportTicketCreateSchema,
  supportTicketListQuerySchema,
  supportTicketParamSchema,
  supportTicketUpdateSchema,
} from "../backend/validations";
import {
  teacherSupportCategories,
  teacherSupportPriorities,
  teacherSupportTicketMessageMaxLength,
  teacherSupportTicketSubjectMaxLength,
  type SupportTicketStatus,
  type TeacherSupportTicket,
  type TeacherSupportTicketEmptyResponse,
  type TeacherSupportTicketListResponse,
  type TeacherSupportTicketResponse,
} from "../shared/teacher-support";
import { TEACHER_SUPPORT_QUERY_KEY } from "../src/hooks/teacher/useTeacherSupport";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-support-${RUN_ID}`;
const OTHER_SCHOOL = `test-teacher-support-other-${RUN_ID}`;
const ticketId = "11111111-1111-4111-8111-111111111111";

let app: ReturnType<typeof buildApp>;

interface SupportTicketSeed {
  userId: string;
  schoolId: string;
  subject?: string;
  category?: string;
  priority?: string;
  status?: SupportTicketStatus;
}

function seedTicket({
  userId,
  schoolId,
  subject = "Seeded teacher support ticket",
  category = "Technical Issue",
  priority = "Medium",
  status = "open",
}: SupportTicketSeed) {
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
     ) VALUES (?, ?, ?, ?, ?, 'Seeded teacher ticket body', ?, ?, NULL)`,
  ).run(id, userId, subject, category, priority, status, schoolId);
  return id;
}

function buildTicket(): TeacherSupportTicket {
  return {
    id: ticketId,
    user_id: "teacher-user-1",
    subject: "Grade sync failed",
    category: "Grade/Data Error",
    priority: "urgent",
    message: "Scores are not syncing from the gradebook.",
    status: "open",
    school_id: SCHOOL,
    individual_account_id: null,
    created_at: "2026-06-06T10:00:00.000Z",
    updated_at: "2026-06-06T10:00:00.000Z",
    user_name: "Teacher User",
    user_email: "teacher@example.com",
    user_role: "teacher",
  };
}

function cleanTeacherSupportTables() {
  db.prepare(
    `DELETE FROM support_tickets
     WHERE school_id IN (?, ?)
        OR user_id IN (
          SELECT id FROM users WHERE school_id IN (?, ?)
        )`,
  ).run(SCHOOL, OTHER_SCHOOL, SCHOOL, OTHER_SCHOOL);

  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
  }
}

describe("teacher support ticket wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/support",
      router: supportRouter,
    });
  });

  afterEach(() => {
    cleanTeacherSupportTables();
  });

  it("keeps teacher support contracts and validation strict", () => {
    expect(TEACHER_SUPPORT_QUERY_KEY).toEqual(["teacher-support"]);
    expect(Array.from(teacherSupportCategories)).toEqual([
      "Technical Issue",
      "Feature Request",
      "Grade/Data Error",
      "Access Problem",
      "Training Request",
      "Other",
    ]);
    expect(Array.from(teacherSupportPriorities)).toEqual([
      "low",
      "normal",
      "high",
      "urgent",
    ]);

    const ticket = buildTicket();
    const listResponse = {
      status: "success",
      data: [ticket],
      pagination: {
        page: 1,
        limit: 25,
        total: 1,
        totalPages: 1,
      },
    } satisfies TeacherSupportTicketListResponse;
    const ticketResponse = {
      status: "success",
      data: ticket,
    } satisfies TeacherSupportTicketResponse;
    const emptyResponse = {
      status: "success",
      data: null,
    } satisfies TeacherSupportTicketEmptyResponse;

    expect(listResponse.data[0].category).toBe("Grade/Data Error");
    expect(ticketResponse.data.priority).toBe("urgent");
    expect(emptyResponse.data).toBeNull();

    expect(
      supportTicketListQuerySchema.safeParse({
        query: { status: "open", page: "1", limit: "25" },
        body: {},
      }).success,
    ).toBe(true);
    expect(
      supportTicketListQuerySchema.safeParse({
        query: { status: "waiting" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      supportTicketListQuerySchema.safeParse({
        query: { teacher_id: "someone-else" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      supportTicketParamSchema.safeParse({
        params: { id: ticketId },
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      supportTicketCreateSchema.safeParse({
        query: {},
        body: {
          subject: "x".repeat(teacherSupportTicketSubjectMaxLength),
          category: "Grade/Data Error",
          priority: "urgent",
          message: "x".repeat(teacherSupportTicketMessageMaxLength),
        },
      }).success,
    ).toBe(true);
    expect(
      supportTicketCreateSchema.safeParse({
        query: {},
        body: {
          subject: "Valid teacher support subject",
          category: "Grade/Data Error",
          priority: "urgent",
        },
      }).success,
    ).toBe(false);
    expect(
      supportTicketCreateSchema.safeParse({
        query: { status: "open" },
        body: {
          subject: "Valid teacher support subject",
          category: "Grade/Data Error",
          priority: "urgent",
          message: "Valid teacher support message",
        },
      }).success,
    ).toBe(false);
    expect(
      supportTicketCreateSchema.safeParse({
        query: {},
        body: {
          subject: "Valid teacher support subject",
          category: "Unmapped",
          priority: "urgent",
          message: "Valid teacher support message",
        },
      }).success,
    ).toBe(false);
    expect(
      supportTicketUpdateSchema.safeParse({
        params: { id: ticketId },
        query: {},
        body: {
          category: "Training Request",
          priority: "low",
          status: "in-progress",
        },
      }).success,
    ).toBe(true);
    expect(
      supportTicketUpdateSchema.safeParse({
        params: { id: ticketId },
        query: {},
        body: {},
      }).success,
    ).toBe(false);
    expect(
      supportTicketUpdateSchema.safeParse({
        params: { id: ticketId },
        query: { assignee: "support" },
        body: { status: "open" },
      }).success,
    ).toBe(false);
  });

  it("creates, lists, updates, and deletes only teacher-owned school tickets", async () => {
    cleanTeacherSupportTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-support-primary-${RUN_ID}@test.edu`,
      name: "Primary Support Teacher",
    });
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-support-other-${RUN_ID}@test.edu`,
      name: "Other Support Teacher",
    });
    const crossSchoolTeacher = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: `teacher-support-cross-${RUN_ID}@test.edu`,
      name: "Cross School Teacher",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `teacher-support-admin-${RUN_ID}@test.edu`,
      name: "Support Admin",
    });

    const createRes = await request(app)
      .post("/api/support/tickets")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        subject: "  Grade sync failed  ",
        category: "Grade/Data Error",
        priority: "urgent",
        message: "  Scores are not syncing from gradebook.  ",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("success");
    const created = createRes.body.data as TeacherSupportTicket;
    expect(created).toEqual(
      expect.objectContaining({
        subject: "Grade sync failed",
        category: "Grade/Data Error",
        priority: "urgent",
        message: "Scores are not syncing from gradebook.",
        status: "open",
        school_id: SCHOOL,
        individual_account_id: null,
      }),
    );

    const otherTicketId = seedTicket({
      userId: otherTeacher.id,
      schoolId: SCHOOL,
      subject: "Other teacher ticket",
    });
    const crossSchoolTicketId = seedTicket({
      userId: crossSchoolTeacher.id,
      schoolId: OTHER_SCHOOL,
      subject: "Cross school ticket",
    });

    const storedCreate = db
      .prepare(
        `SELECT priority
         FROM support_tickets
         WHERE id = ? AND school_id = ?`,
      )
      .get(created.id, SCHOOL) as { priority: string } | undefined;
    expect(storedCreate?.priority).toBe("Urgent");

    const listRes = await request(app)
      .get("/api/support/tickets?status=open")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.map((ticket: TeacherSupportTicket) => ticket.id))
      .toEqual([created.id]);
    expect(listRes.body.pagination).toEqual({
      page: 1,
      limit: 25,
      total: 1,
      totalPages: 1,
    });

    const adminListRes = await request(app)
      .get("/api/support/tickets")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminListRes.status).toBe(200);
    const adminTicketIds = (
      adminListRes.body.data as TeacherSupportTicket[]
    ).map((ticket) => ticket.id);
    expect(adminTicketIds).toContain(created.id);
    expect(adminTicketIds).toContain(otherTicketId);
    expect(adminTicketIds).not.toContain(crossSchoolTicketId);

    const foreignDetailRes = await request(app)
      .get(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(foreignDetailRes.status).toBe(404);

    const crossSchoolDetailRes = await request(app)
      .get(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${crossSchoolTeacher.token}`);
    expect(crossSchoolDetailRes.status).toBe(404);

    const emptyPatchRes = await request(app)
      .patch(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    expect(emptyPatchRes.status).toBe(400);

    const updateRes = await request(app)
      .patch(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        subject: "  Training request  ",
        category: "Training Request",
        priority: "low",
        message: "  Please help me configure gradebook exports.  ",
        status: "in-progress",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: created.id,
        subject: "Training request",
        category: "Training Request",
        priority: "low",
        message: "Please help me configure gradebook exports.",
        status: "in-progress",
      }),
    );

    const unsupportedUpdateQueryRes = await request(app)
      .patch(`/api/support/tickets/${created.id}?assignee=support`)
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ status: "open" });
    expect(unsupportedUpdateQueryRes.status).toBe(400);

    const foreignDeleteRes = await request(app)
      .delete(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(foreignDeleteRes.status).toBe(404);

    const deleteRes = await request(app)
      .delete(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ status: "success", data: null });

    const deleted = db
      .prepare("SELECT id FROM support_tickets WHERE id = ?")
      .get(created.id);
    expect(deleted).toBeUndefined();
  });

  it("keeps the teacher support page on typed hooks and shared constants", () => {
    const page = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/pages/teacher/Support/SubmitTicket/index.tsx",
      ),
      "utf8",
    );
    const hook = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/teacher/useTeacherSupport.ts"),
      "utf8",
    );
    const barrel = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/teacher/index.ts"),
      "utf8",
    );
    const route = fs.readFileSync(
      path.join(process.cwd(), "backend/routes/support.ts"),
      "utf8",
    );
    const validation = fs.readFileSync(
      path.join(process.cwd(), "backend/validations/index.ts"),
      "utf8",
    );
    const nativeConfirmCall = ["window", "confirm"].join(".");
    const nativePromptCall = ["window", "prompt"].join(".");

    expect(page).toContain("useCreateTeacherSupportTicket");
    expect(page).toContain("teacherSupportCategories");
    expect(page).toContain("teacherSupportTicketMessageMaxLength");
    expect(page).not.toContain("apiClient");
    expect(page).not.toContain(nativeConfirmCall);
    expect(page).not.toContain(nativePromptCall);
    expect(hook).toContain("/support/tickets");
    expect(hook).toContain("TEACHER_SUPPORT_QUERY_KEY");
    expect(hook).toContain("TeacherSupportTicketListResponse");
    expect(hook).toContain("TeacherSupportTicketCreatePayload");
    expect(barrel).toContain('export * from "./useTeacherSupport"');
    expect(route).toContain("teacherSupportCategories");
    expect(validation).toContain("teacherSupportTicketSubjectMaxLength");
  });
});
