import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { getOwnershipScope, isIndividualRole } from "../utils/ownership";
import {
  supportTicketCreateSchema,
  supportTicketUpdateSchema,
} from "../validations";
import {
  individualSupportCategories,
  supportTicketStatuses,
} from "../../shared/individual";

interface SupportTicketRow {
  id: string;
  user_id: string;
  subject: string;
  category: string;
  priority: string;
  message: string;
  status: "open" | "in-progress" | "resolved" | "closed";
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

const COLS =
  "id, user_id, subject, category, priority, message, status, school_id, individual_account_id, created_at, updated_at";

const allSupportCategories = new Set<string>([
  ...individualSupportCategories,
  "grades",
  "attendance",
  "technical",
  "assignments",
  "fees",
  "other",
  "Technical Issue",
  "Feature Request",
  "Grade/Data Error",
  "Access Problem",
  "Training Request",
  "Other",
]);

const normalizeSupportPriority = (priority?: string) => {
  const normalized = priority?.trim().toLowerCase();
  if (!normalized) return "normal";
  if (normalized === "medium") return "normal";
  if (normalized === "low") return "low";
  if (normalized === "normal") return "normal";
  if (normalized === "high") return "high";
  if (normalized === "urgent") return "urgent";
  return "normal";
};

const toStoredSupportPriority = (priority: string) => {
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

const fromStoredSupportPriority = (priority: string) =>
  normalizeSupportPriority(priority);

const validateSupportCategory = (
  role: string,
  category?: string,
): string => {
  const resolved = category?.trim() || "general";

  if (isIndividualRole(role) && !individualSupportCategories.includes(resolved as never)) {
    throw new AppError("Invalid category for individual support ticket", 400);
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

const serializeSupportTicket = <T extends SupportTicketRow>(ticket: T) => ({
  ...ticket,
  priority: fromStoredSupportPriority(ticket.priority),
});

// GET /api/support/tickets — list own tickets (or all tickets for admin)
router.get(
  "/tickets",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(Math.max(1, Number(req.query.limit) || 25), 100);
    const offset = (page - 1) * limit;
    const statusFilter =
      typeof req.query.status === "string" ? req.query.status : undefined;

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

    const countRow = db
      .prepare(`SELECT COUNT(*) as count FROM support_tickets t ${where}`)
      .get(...params) as CountRow;
    const total = Number(countRow?.count || 0);

    const data = db
      .prepare(
        `SELECT ${COLS.split(", ")
          .map((c) => `t.${c}`)
          .join(
            ", ",
          )}, u.name as user_name, u.email as user_email, u.role as user_role
         FROM support_tickets t
         LEFT JOIN users u ON t.user_id = u.id
         ${where}
         ORDER BY t.created_at DESC
         LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset) as TicketWithUser[];

    res.json({
      status: "success",
      data: data.map(serializeSupportTicket),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  }),
);

// GET /api/support/tickets/:id — single ticket
router.get(
  "/tickets/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn, isSchoolAdmin } = getSupportScope(req);
    let sql = `SELECT ${COLS} FROM support_tickets WHERE id = ? AND ${scopeColumn} = ?`;
    const params: Array<string | null> = [req.params.id, ownership.scopeId];

    if (!isSchoolAdmin) {
      sql += " AND user_id = ?";
      params.push(req.user.id);
    }

    const ticket = db.prepare(sql).get(...params) as
      | SupportTicketRow
      | undefined;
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
       )
       VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
    ).run(
      id,
      req.user.id,
      subject.trim(),
      cat,
      toStoredSupportPriority(prio),
      body.trim(),
      ownership.schoolId,
      ownership.individualAccountId,
    );

    const ticket = db
      .prepare(`SELECT ${COLS} FROM support_tickets WHERE id = ?`)
      .get(id) as SupportTicketRow;

    res.status(201).json({ status: "success", data: serializeSupportTicket(ticket) });
  }),
);

// PATCH /api/support/tickets/:id — update status (admin) or own ticket details
router.patch(
  "/tickets/:id",
  validate(supportTicketUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn, isSchoolAdmin } = getSupportScope(req);

    let findSql =
      `SELECT id, user_id FROM support_tickets WHERE id = ? AND ${scopeColumn} = ?`;
    const findParams: Array<string | null> = [req.params.id, ownership.scopeId];
    if (!isSchoolAdmin) {
      findSql += " AND user_id = ?";
      findParams.push(req.user.id);
    }

    const existing = db.prepare(findSql).get(...findParams) as
      | { id: string; user_id: string }
      | undefined;
    if (!existing) throw new AppError("Ticket not found", 404);

    const { status: newStatus } = req.body as { status?: string };

    if (newStatus && !supportTicketStatuses.includes(newStatus as never)) {
      throw new AppError("Invalid status value", 400);
    }

    if (newStatus) {
      db.prepare(
        "UPDATE support_tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      ).run(newStatus, req.params.id);
    }

    const updated = db
      .prepare(`SELECT ${COLS} FROM support_tickets WHERE id = ?`)
      .get(req.params.id) as SupportTicketRow;

    res.json({ status: "success", data: serializeSupportTicket(updated) });
  }),
);

// DELETE /api/support/tickets/:id — delete own ticket
router.delete(
  "/tickets/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn, isSchoolAdmin } = getSupportScope(req);
    let findSql =
      `SELECT id FROM support_tickets WHERE id = ? AND ${scopeColumn} = ?`;
    const findParams: Array<string | null> = [req.params.id, ownership.scopeId];
    if (!isSchoolAdmin) {
      findSql += " AND user_id = ?";
      findParams.push(req.user.id);
    }

    const existing = db.prepare(findSql).get(...findParams) as
      | { id: string }
      | undefined;
    if (!existing) throw new AppError("Ticket not found", 404);

    db.prepare("DELETE FROM support_tickets WHERE id = ?").run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
