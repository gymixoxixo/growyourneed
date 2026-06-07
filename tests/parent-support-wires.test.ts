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
  supportTicketUpdateSchema,
} from "../backend/validations";
import {
  parentSupportCategories,
  parentSupportPriorities,
  parentSupportTicketMessageMaxLength,
  parentSupportTicketSubjectMaxLength,
  type ParentSupportTicket,
  type ParentSupportTicketEmptyResponse,
  type ParentSupportTicketListResponse,
  type ParentSupportTicketResponse,
  type SupportTicketStatus,
} from "../shared/parent-support";
import { PARENT_SUPPORT_QUERY_KEY } from "../src/hooks/parent/useParentSupport";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-parent-support-${RUN_ID}`;
const OTHER_SCHOOL = `test-parent-support-other-${RUN_ID}`;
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
  subject = "Seeded parent support ticket",
  category = "general",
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
     ) VALUES (?, ?, ?, ?, ?, 'Seeded parent ticket body', ?, ?, NULL)`,
  ).run(id, userId, subject, category, priority, status, schoolId);
  return id;
}

function buildTicket(): ParentSupportTicket {
  return {
    id: ticketId,
    user_id: "parent-user-1",
    subject: "Fee question",
    category: "fees",
    priority: "normal",
    message: "I need help with a fee statement.",
    status: "open",
    school_id: SCHOOL,
    individual_account_id: null,
    created_at: "2026-06-06T10:00:00.000Z",
    updated_at: "2026-06-06T10:00:00.000Z",
    user_name: "Parent User",
    user_email: "parent@example.com",
    user_role: "parent",
  };
}

function cleanParentSupportTables() {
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

describe("parent support ticket wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/support",
      router: supportRouter,
    });
  });

  afterEach(() => {
    cleanParentSupportTables();
  });

  it("keeps parent support contracts typed and aligned with shared limits", () => {
    expect(PARENT_SUPPORT_QUERY_KEY).toEqual(["parent-support"]);
    expect(Array.from(parentSupportCategories)).toEqual([
      "general",
      "fees",
      "grades",
      "attendance",
      "technical",
    ]);
    expect(Array.from(parentSupportPriorities)).toEqual([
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
    } satisfies ParentSupportTicketListResponse;
    const ticketResponse = {
      status: "success",
      data: ticket,
    } satisfies ParentSupportTicketResponse;
    const emptyResponse = {
      status: "success",
      data: null,
    } satisfies ParentSupportTicketEmptyResponse;

    expect(listResponse.data[0].category).toBe("fees");
    expect(ticketResponse.data.priority).toBe("normal");
    expect(emptyResponse.data).toBeNull();

    expect(
      supportTicketListQuerySchema.safeParse({
        query: { status: "open", page: "1", limit: "25" },
        body: {},
      }).success,
    ).toBe(true);
    expect(
      supportTicketListQuerySchema.safeParse({
        query: { parent_id: "someone-else" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      supportTicketCreateSchema.safeParse({
        query: {},
        body: {
          subject: "x".repeat(parentSupportTicketSubjectMaxLength),
          category: "fees",
          priority: "urgent",
          message: "x".repeat(parentSupportTicketMessageMaxLength),
        },
      }).success,
    ).toBe(true);
    expect(
      supportTicketCreateSchema.safeParse({
        query: {},
        body: {
          subject: "Valid parent support subject",
          category: "fees",
          priority: "normal",
        },
      }).success,
    ).toBe(false);
    expect(
      supportTicketCreateSchema.safeParse({
        query: { status: "open" },
        body: {
          subject: "Valid parent support subject",
          category: "fees",
          priority: "normal",
          message: "Valid parent support message",
        },
      }).success,
    ).toBe(false);
    expect(
      supportTicketUpdateSchema.safeParse({
        params: { id: ticketId },
        query: {},
        body: {
          category: "attendance",
          priority: "high",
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
  });

  it("creates, lists, updates, and deletes only parent-owned school tickets", async () => {
    cleanParentSupportTables();
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent-support-primary-${RUN_ID}@test.edu`,
      name: "Primary Support Parent",
    });
    const otherParent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `parent-support-other-${RUN_ID}@test.edu`,
      name: "Other Support Parent",
    });
    const crossSchoolParent = createTestUser({
      role: "parent",
      school_id: OTHER_SCHOOL,
      email: `parent-support-cross-${RUN_ID}@test.edu`,
      name: "Cross School Parent",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `parent-support-admin-${RUN_ID}@test.edu`,
      name: "Support Admin",
    });

    const createRes = await request(app)
      .post("/api/support/tickets")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        subject: "  Fee statement question  ",
        category: "fees",
        priority: "high",
        message: "  I need help understanding this month's fee statement.  ",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("success");
    const created = createRes.body.data as ParentSupportTicket;
    expect(created).toEqual(
      expect.objectContaining({
        subject: "Fee statement question",
        category: "fees",
        priority: "high",
        message: "I need help understanding this month's fee statement.",
        status: "open",
        school_id: SCHOOL,
        individual_account_id: null,
      }),
    );

    const otherTicketId = seedTicket({
      userId: otherParent.id,
      schoolId: SCHOOL,
      subject: "Other parent ticket",
    });
    const crossSchoolTicketId = seedTicket({
      userId: crossSchoolParent.id,
      schoolId: OTHER_SCHOOL,
      subject: "Cross school ticket",
    });

    const invalidParentCategory = await request(app)
      .post("/api/support/tickets")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        subject: "Valid parent support subject",
        category: "Training Request",
        priority: "normal",
        message: "Valid parent support message",
      });
    expect(invalidParentCategory.status).toBe(400);

    const storedCreate = db
      .prepare(
        `SELECT priority
         FROM support_tickets
         WHERE id = ? AND school_id = ?`,
      )
      .get(created.id, SCHOOL) as { priority: string } | undefined;
    expect(storedCreate?.priority).toBe("High");

    const listRes = await request(app)
      .get("/api/support/tickets?status=open")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.map((ticket: ParentSupportTicket) => ticket.id))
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
      adminListRes.body.data as ParentSupportTicket[]
    ).map((ticket) => ticket.id);
    expect(adminTicketIds).toContain(created.id);
    expect(adminTicketIds).toContain(otherTicketId);
    expect(adminTicketIds).not.toContain(crossSchoolTicketId);

    const foreignDetailRes = await request(app)
      .get(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${otherParent.token}`);
    expect(foreignDetailRes.status).toBe(404);

    const crossSchoolDetailRes = await request(app)
      .get(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${crossSchoolParent.token}`);
    expect(crossSchoolDetailRes.status).toBe(404);

    const emptyPatchRes = await request(app)
      .patch(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${parent.token}`)
      .send({});
    expect(emptyPatchRes.status).toBe(400);

    const updateRes = await request(app)
      .patch(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        subject: "  Attendance note  ",
        category: "attendance",
        priority: "urgent",
        message: "  Please review the attendance note on my account.  ",
        status: "in-progress",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: created.id,
        subject: "Attendance note",
        category: "attendance",
        priority: "urgent",
        message: "Please review the attendance note on my account.",
        status: "in-progress",
      }),
    );

    const invalidUpdateCategory = await request(app)
      .patch(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        category: "Training Request",
      });
    expect(invalidUpdateCategory.status).toBe(400);

    const unsupportedUpdateQueryRes = await request(app)
      .patch(`/api/support/tickets/${created.id}?assignee=support`)
      .set("Authorization", `Bearer ${parent.token}`)
      .send({ status: "open" });
    expect(unsupportedUpdateQueryRes.status).toBe(400);

    const foreignDeleteRes = await request(app)
      .delete(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${otherParent.token}`);
    expect(foreignDeleteRes.status).toBe(404);

    const deleteRes = await request(app)
      .delete(`/api/support/tickets/${created.id}`)
      .set("Authorization", `Bearer ${parent.token}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ status: "success", data: null });

    const deleted = db
      .prepare("SELECT id FROM support_tickets WHERE id = ?")
      .get(created.id);
    expect(deleted).toBeUndefined();
  });

  it("keeps the parent support page on typed hooks and real modal deletes", () => {
    const page = fs.readFileSync(
      path.join(process.cwd(), "src/pages/parent/Support/index.tsx"),
      "utf8",
    );
    const hook = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/parent/useParentSupport.ts"),
      "utf8",
    );
    const barrel = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/parent/index.ts"),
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

    expect(page).toContain("useParentSupportTickets");
    expect(page).toContain("useCreateParentSupportTicket");
    expect(page).toContain("useDeleteParentSupportTicket");
    expect(page).toContain("ConfirmModal");
    expect(page).toContain("parentSupportCategories");
    expect(page).toContain("parentSupportPriorities");
    expect(page).toContain("ticketsQuery.isError");
    expect(page).not.toContain("useSupportTickets");
    expect(page).not.toContain(nativeConfirmCall);
    expect(page).not.toContain(nativePromptCall);
    expect(hook).toContain("/support/tickets");
    expect(hook).toContain("PARENT_SUPPORT_QUERY_KEY");
    expect(hook).toContain("ParentSupportTicketListResponse");
    expect(hook).toContain("ParentSupportTicketCreatePayload");
    expect(barrel).toContain('export * from "./useParentSupport"');
    expect(route).toContain("parentSupportCategories");
    expect(route).toContain("Invalid category for parent support ticket");
    expect(validation).toContain("parentSupportTicketSubjectMaxLength");
  });
});
