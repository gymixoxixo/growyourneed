import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import {
  type IndividualSupportPriority,
  type IndividualSupportTicketListResponse,
  individualSupportCategories,
  type SupportTicketStatus,
  supportTicketStatuses,
} from "../../shared/individual";
import { type ParentSupportCategory, parentSupportCategories } from "../../shared/parent-support";
import { studentSupportCategories } from "../../shared/student-support";
import { teacherSupportCategories } from "../../shared/teacher-support";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { getOwnershipScope, isIndividualRole } from "../utils/ownership";
import {
  supportTicketCreateSchema,
  supportTicketListQuerySchema,
  supportTicketParamSchema,
  supportTicketUpdateSchema,
} from "../validations";

interface SupportTicketRow {
  id: string;
  user_id: string;
  subject: string;
  category: string;
  priority: string;
  message: string;
  status: SupportTicketStatus;
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
  updated_at: string;
}

interface TicketWithUser extends SupportTicketRow {
  user_name: string;
  user_email: string;
  user_role: string;
}

interface SupportTicketUpdateBody {
  subject?: string;
  category?: string;
  priority?: string;
  message?: string;
  status?: SupportTicketStatus;
}

interface CountRow {
  count: number | string | null;
}

const COLS =
  "id, user_id, subject, category, priority, message, status, school_id, individual_account_id, created_at, updated_at";

const allSupportCategories = new Set<string>([
  ...individualSupportCategories,
  ...parentSupportCategories,
  ...studentSupportCategories,
  ...teacherSupportCategories,
]);

const normalizeSupportPriority = (priority?: string): IndividualSupportPriority => {
  const normalized = priority?.trim().toLowerCase();
  if (!normalized) return "normal";
  if (normalized === "medium") return "normal";
  if (normalized === "low") return "low";
  if (normalized === "normal") return "normal";
  if (normalized === "high") return "high";
  if (normalized === "urgent") return "urgent";
  return "normal";
};

const toStoredSupportPriority = (priority: IndividualSupportPriority) => {
  switch (priority) {
    case "low":
      return "Low";
    case "high":
      return "High";
    case "urgent":
      return "Urgent";
    default:
      return "Medium";
  }
};

const fromStoredSupportPriority = (priority: string) => normalizeSupportPriority(priority);

const validateSupportCategory = (role: string, category?: string): string => {
  const resolved = category?.trim() || "general";

  if (isIndividualRole(role) && !individualSupportCategories.includes(resolved as never)) {
    throw new AppError("Invalid category for individual support ticket", 400);
  }

  if (role === "parent" && !parentSupportCategories.includes(resolved as ParentSupportCategory)) {
    throw new AppError("Invalid category for parent support ticket", 400);
  }

  if (!allSupportCategories.has(resolved)) {
    throw new AppError("Invalid support ticket category", 400);
  }

  return resolved;
};

const router = Router();
router.use(protect);

const getSupportScope = (req: AuthRequest) => {
  const ownership = getOwnershipScope(req.user);
  const isIndividual = isIndividualRole(req.user.role);
  return {
    ownership,
    scopeColumn: isIndividual ? "individual_account_id" : "school_id",
    isSchoolAdmin: req.user.role === "admin" && !isIndividual,
  };
};

type SupportScope = ReturnType<typeof getSupportScope>;

const serializeSupportTicket = <T extends SupportTicketRow>(ticket: T) => ({
  ...ticket,
  priority: fromStoredSupportPriority(ticket.priority),
});

function countValue(row: CountRow | undefined): number {
  const value = Number(row?.count ?? 0);
  if (!Number.isFinite(value)) {
    throw new AppError("Support ticket count could not be calculated", 500);
  }
  return value;
}

function buildScopedTicketWhere(
  ticketId: string,
  scope: SupportScope,
  userId: string,
): { clause: string; params: Array<string | null> } {
  const clauses = ["id = ?", `${scope.scopeColumn} = ?`];
  const params: Array<string | null> = [ticketId, scope.ownership.scopeId];

  if (!scope.isSchoolAdmin) {
    clauses.push("user_id = ?");
    params.push(userId);
  }

  return {
    clause: clauses.join(" AND "),
    params,
  };
}

function buildTicketUpdates(
  body: SupportTicketUpdateBody,
  role: string,
): { updates: string[]; params: Array<string | null> } {
  const updates: string[] = [];
  const params: Array<string | null> = [];

  if (body.subject !== undefined) {
    updates.push("subject = ?");
    params.push(body.subject.trim());
  }

  if (body.category !== undefined) {
    updates.push("category = ?");
    params.push(validateSupportCategory(role, body.category));
  }

  if (body.priority !== undefined) {
    updates.push("priority = ?");
    params.push(toStoredSupportPriority(normalizeSupportPriority(body.priority)));
  }

  if (body.message !== undefined) {
    updates.push("message = ?");
    params.push(body.message.trim());
  }

  if (body.status !== undefined) {
    const requestedStatus = supportTicketStatuses.find((status) => status === body.status);
    if (requestedStatus) {
      updates.push("status = ?");
      params.push(requestedStatus);
    }
  }

  if (updates.length === 0) {
    throw new AppError("At least one support ticket field is required", 400);
  }

  updates.push("updated_at = CURRENT_TIMESTAMP");
  return { updates, params };
}

// GET /api/support/tickets — list own tickets (or all tickets for admin)
router.get(
  "/tickets",
  validate(supportTicketListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(Math.max(1, Number(req.query.limit) || 25), 100);
    const offset = (page - 1) * limit;
    const statusFilter =
      typeof req.query.status === "string"
        ? supportTicketStatuses.find((status) => status === req.query.status)
        : undefined;

    const { ownership, scopeColumn, isSchoolAdmin } = getSupportScope(req);
    const params: (string | number | null)[] = [ownership.scopeId];
    let where = `WHERE t.${scopeColumn} = ?`;

    if (!isSchoolAdmin) {
      where += " AND t.user_id = ?";
      params.push(req.user.id);
    }

    if (statusFilter) {
      where += " AND t.status = ?";
      params.push(statusFilter);
    }

    const countRow = await qGet<CountRow>(
      `SELECT COUNT(*) as count FROM support_tickets t ${where}`,
      params,
    );
    const total = countValue(countRow);

    const data = await qAll<TicketWithUser>(
      `SELECT ${COLS.split(", ")
        .map((c) => `t.${c}`)
        .join(", ")}, u.name as user_name, u.email as user_email, u.role as user_role
         FROM support_tickets t
         LEFT JOIN users u ON t.user_id = u.id
         ${where}
         ORDER BY t.created_at DESC
         LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    const response: IndividualSupportTicketListResponse = {
      status: "success",
      data: data.map(serializeSupportTicket),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };

    res.json(response);
  }),
);

// GET /api/support/tickets/:id — single ticket
router.get(
  "/tickets/:id",
  validate(supportTicketParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn, isSchoolAdmin } = getSupportScope(req);
    let sql = `SELECT ${COLS} FROM support_tickets WHERE id = ? AND ${scopeColumn} = ?`;
    const params: Array<string | null> = [req.params.id, ownership.scopeId];

    if (!isSchoolAdmin) {
      sql += " AND user_id = ?";
      params.push(req.user.id);
    }

    const ticket = await qGet<SupportTicketRow>(sql, params);
    if (!ticket) throw new AppError("Ticket not found", 404);
    res.json({ status: "success", data: serializeSupportTicket(ticket) });
  }),
);

// POST /api/support/tickets — create a ticket
router.post(
  "/tickets",
  validate(supportTicketCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership } = getSupportScope(req);
    const { subject, category, priority, message, description } = req.body as {
      subject: string;
      category?: string;
      priority?: string;
      message?: string;
      description?: string;
    };

    // Accept either "message" or "description" for body text
    const body = message || description;

    if (!subject?.trim()) throw new AppError("Subject is required", 400);
    if (!body?.trim()) throw new AppError("Message is required", 400);

    const cat = validateSupportCategory(req.user.role, category);
    const prio = normalizeSupportPriority(priority);

    const id = uuidv4();
    await qRun(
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
       )
       VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
      [
        id,
        req.user.id,
        subject.trim(),
        cat,
        toStoredSupportPriority(prio),
        body.trim(),
        ownership.schoolId,
        ownership.individualAccountId,
      ],
    );

    const ticket = await qGet<SupportTicketRow>(
      `SELECT ${COLS} FROM support_tickets WHERE id = ?`,
      [id],
    );
    if (!ticket) {
      throw new AppError("Support ticket was not saved", 500);
    }

    res.status(201).json({ status: "success", data: serializeSupportTicket(ticket) });
  }),
);

// PATCH /api/support/tickets/:id — update status (admin) or own ticket details
router.patch(
  "/tickets/:id",
  validate(supportTicketUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getSupportScope(req);
    const where = buildScopedTicketWhere(req.params.id, scope, req.user.id);

    const existing = await qGet<{ id: string; user_id: string }>(
      `SELECT id, user_id FROM support_tickets WHERE ${where.clause}`,
      where.params,
    );
    if (!existing) throw new AppError("Ticket not found", 404);

    const { updates, params } = buildTicketUpdates(
      req.body as SupportTicketUpdateBody,
      req.user.role,
    );
    await qRun(`UPDATE support_tickets SET ${updates.join(", ")} WHERE ${where.clause}`, [
      ...params,
      ...where.params,
    ]);

    const updated = await qGet<SupportTicketRow>(
      `SELECT ${COLS} FROM support_tickets WHERE ${where.clause}`,
      where.params,
    );
    if (!updated) {
      throw new AppError("Support ticket was not saved", 500);
    }

    res.json({ status: "success", data: serializeSupportTicket(updated) });
  }),
);

// DELETE /api/support/tickets/:id — delete own ticket
router.delete(
  "/tickets/:id",
  validate(supportTicketParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getSupportScope(req);
    const where = buildScopedTicketWhere(req.params.id, scope, req.user.id);

    const existing = await qGet<{ id: string }>(
      `SELECT id FROM support_tickets WHERE ${where.clause}`,
      where.params,
    );
    if (!existing) throw new AppError("Ticket not found", 404);

    await qRun(`DELETE FROM support_tickets WHERE ${where.clause}`, where.params);
    res.json({ status: "success", data: null });
  }),
);

export default router;
