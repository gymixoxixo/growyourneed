import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import {
  studentSupportTicketCreateSchema,
  studentSupportTicketListQuerySchema,
  studentSupportTicketParamSchema,
  studentSupportTicketUpdateSchema,
} from "../../validations";
import {
  studentSupportCategories,
  studentSupportPriorities,
  type StudentSupportCategory,
  type StudentSupportPriority,
  type StudentSupportTicket,
  type StudentSupportTicketCreatePayload,
  type StudentSupportTicketEmptyResponse,
  type StudentSupportTicketListResponse,
  type StudentSupportTicketResponse,
  type StudentSupportTicketUpdatePayload,
  type SupportTicketStatus,
} from "../../../shared/student-support";

interface CountRow {
  count: number;
}

interface StudentSupportTicketRow {
  id: string;
  user_id: string;
  subject: string;
  category: string;
  priority: string;
  message: string;
  status: SupportTicketStatus;
  school_id: string;
  individual_account_id: string | null;
  created_at: string;
  updated_at: string;
}

const STUDENT_SUPPORT_TICKET_COLUMNS =
  "id, user_id, subject, category, priority, message, status, school_id, individual_account_id, created_at, updated_at";

function normalizeStudentSupportPriority(
  priority: string,
): StudentSupportPriority {
  const normalized = priority.trim().toLowerCase();
  switch (normalized) {
    case "low":
    case "normal":
    case "high":
    case "urgent":
      return normalized;
    case "medium":
      return "normal";
    default:
      throw new AppError("Invalid support ticket priority", 400);
  }
}

function toStoredSupportPriority(priority: StudentSupportPriority): string {
  switch (priority) {
    case "low":
      return "Low";
    case "high":
      return "High";
    case "urgent":
      return "Urgent";
    case "normal":
      return "Medium";
  }
}

function normalizeStudentSupportCategory(
  category: string,
): StudentSupportCategory {
  const normalized = category.trim().toLowerCase();
  switch (normalized) {
    case "general":
    case "grades":
    case "attendance":
    case "technical":
    case "assignments":
    case "fees":
    case "other":
      return normalized;
    default:
      throw new AppError("Invalid support ticket category", 400);
  }
}

function serializeStudentSupportTicket(
  ticket: StudentSupportTicketRow,
): StudentSupportTicket {
  return {
    id: ticket.id,
    user_id: ticket.user_id,
    subject: ticket.subject,
    category: normalizeStudentSupportCategory(ticket.category),
    priority: normalizeStudentSupportPriority(ticket.priority),
    message: ticket.message,
    status: ticket.status,
    school_id: ticket.school_id,
    individual_account_id: null,
    created_at: ticket.created_at,
    updated_at: ticket.updated_at,
  };
}

function getOwnedTicket(
  ticketId: string,
  userId: string,
  schoolId: string,
): StudentSupportTicketRow {
  const ticket = db
    .prepare(
      `SELECT ${STUDENT_SUPPORT_TICKET_COLUMNS}
       FROM support_tickets
       WHERE id = ?
         AND user_id = ?
         AND school_id = ?
       LIMIT 1`,
    )
    .get(ticketId, userId, schoolId) as StudentSupportTicketRow | undefined;

  if (!ticket) {
    throw new AppError("Support ticket not found", 404);
  }

  return ticket;
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

router.get(
  "/tickets",
  validate(studentSupportTicketListQuerySchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentSupportTicketListResponse>,
    ) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(Math.max(1, Number(req.query.limit) || 25), 100);

      if (!student) {
        const response: StudentSupportTicketListResponse = {
          status: "success",
          data: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
        };
        res.json(response);
        return;
      }

      const status =
        typeof req.query.status === "string" && req.query.status.trim()
          ? req.query.status
          : null;

      const totalRow = status
        ? (db
            .prepare(
              `SELECT COUNT(*) AS count
               FROM support_tickets
               WHERE user_id = ?
                 AND school_id = ?
                 AND status = ?`,
            )
            .get(req.user.id, schoolId, status) as CountRow)
        : (db
            .prepare(
              `SELECT COUNT(*) AS count
               FROM support_tickets
               WHERE user_id = ?
                 AND school_id = ?`,
            )
            .get(req.user.id, schoolId) as CountRow);
      const total = Number(totalRow.count || 0);
      const offset = (page - 1) * limit;

      const tickets = status
        ? (db
            .prepare(
              `SELECT ${STUDENT_SUPPORT_TICKET_COLUMNS}
               FROM support_tickets
               WHERE user_id = ?
                 AND school_id = ?
                 AND status = ?
               ORDER BY created_at DESC, id DESC
               LIMIT ? OFFSET ?`,
            )
            .all(
              req.user.id,
              schoolId,
              status,
              limit,
              offset,
            ) as StudentSupportTicketRow[])
        : (db
            .prepare(
              `SELECT ${STUDENT_SUPPORT_TICKET_COLUMNS}
               FROM support_tickets
               WHERE user_id = ?
                 AND school_id = ?
               ORDER BY created_at DESC, id DESC
               LIMIT ? OFFSET ?`,
            )
            .all(
              req.user.id,
              schoolId,
              limit,
              offset,
            ) as StudentSupportTicketRow[]);

      const response: StudentSupportTicketListResponse = {
        status: "success",
        data: tickets.map(serializeStudentSupportTicket),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };

      res.json(response);
    },
  ),
);

router.get(
  "/tickets/:id",
  validate(studentSupportTicketParamSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentSupportTicketResponse>,
    ) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        throw new AppError("Student profile not found", 404);
      }

      const ticket = getOwnedTicket(req.params.id, req.user.id, schoolId);
      const response: StudentSupportTicketResponse = {
        status: "success",
        data: serializeStudentSupportTicket(ticket),
      };
      res.json(response);
    },
  ),
);

router.post(
  "/tickets",
  validate(studentSupportTicketCreateSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentSupportTicketResponse>,
    ) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        throw new AppError("Student profile not found", 404);
      }

      const payload = req.body as StudentSupportTicketCreatePayload;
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
         ) VALUES (?, ?, ?, ?, ?, ?, 'open', ?, NULL)`,
      ).run(
        id,
        req.user.id,
        payload.subject.trim(),
        payload.category,
        toStoredSupportPriority(payload.priority),
        payload.message.trim(),
        schoolId,
      );

      const ticket = getOwnedTicket(id, req.user.id, schoolId);
      const response: StudentSupportTicketResponse = {
        status: "success",
        data: serializeStudentSupportTicket(ticket),
      };
      res.status(201).json(response);
    },
  ),
);

router.patch(
  "/tickets/:id",
  validate(studentSupportTicketUpdateSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentSupportTicketResponse>,
    ) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        throw new AppError("Student profile not found", 404);
      }

      getOwnedTicket(req.params.id, req.user.id, schoolId);
      const payload = req.body as Omit<StudentSupportTicketUpdatePayload, "id">;
      const subject =
        payload.subject !== undefined ? payload.subject.trim() : null;
      const category = payload.category ?? null;
      const priority =
        payload.priority !== undefined
          ? toStoredSupportPriority(payload.priority)
          : null;
      const message =
        payload.message !== undefined ? payload.message.trim() : null;
      const status = payload.status ?? null;

      db.prepare(
        `UPDATE support_tickets
         SET subject = COALESCE(?, subject),
             category = COALESCE(?, category),
             priority = COALESCE(?, priority),
             message = COALESCE(?, message),
             status = COALESCE(?, status),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?
           AND user_id = ?
           AND school_id = ?`,
      ).run(
        subject,
        category,
        priority,
        message,
        status,
        req.params.id,
        req.user.id,
        schoolId,
      );

      const ticket = getOwnedTicket(req.params.id, req.user.id, schoolId);
      const response: StudentSupportTicketResponse = {
        status: "success",
        data: serializeStudentSupportTicket(ticket),
      };
      res.json(response);
    },
  ),
);

router.delete(
  "/tickets/:id",
  validate(studentSupportTicketParamSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentSupportTicketEmptyResponse>,
    ) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        throw new AppError("Student profile not found", 404);
      }

      getOwnedTicket(req.params.id, req.user.id, schoolId);

      db.prepare(
        `DELETE FROM support_tickets
         WHERE id = ?
           AND user_id = ?
           AND school_id = ?`,
      ).run(req.params.id, req.user.id, schoolId);

      const response: StudentSupportTicketEmptyResponse = {
        status: "success",
        data: null,
      };
      res.json(response);
    },
  ),
);

export default router;
