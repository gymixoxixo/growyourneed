import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { createDirectThreadFromMessage } from "../../services/messaging";
import { emitMessageRead } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import {
  studentMessageCreateSchema,
  studentMessageListQuerySchema,
  studentMessageReadParamsSchema,
} from "../../validations";
import type {
  StudentMessage,
  StudentMessageDeliveryStatus,
  StudentMessageListResponse,
  StudentMessageResponse,
  StudentMessageSendPayload,
} from "../../../shared/student-messages";

interface StudentMessageRow {
  id: string;
  thread_id: string | null;
  sender_id: string;
  sender_name: string | null;
  sender_role: string | null;
  receiver_id: string;
  receiver_name: string | null;
  receiver_role: string | null;
  subject: string | null;
  content: string;
  is_read: number;
  read_at: string | null;
  delivery_status: StudentMessageDeliveryStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface MessageReadRow {
  id: string;
  thread_id: string | null;
  sender_id: string;
  is_read: number;
}

const COLS = `m.id,
  m.thread_id,
  m.sender_id,
  su.name AS sender_name,
  su.role AS sender_role,
  m.receiver_id,
  ru.name AS receiver_name,
  ru.role AS receiver_role,
  m.subject,
  m.content,
  m.read AS is_read,
  m.read_at,
  CASE
    WHEN m.delivery_status IN ('sent', 'delivered', 'read') THEN m.delivery_status
    ELSE 'sent'
  END AS delivery_status,
  m.school_id,
  m.created_at,
  m.updated_at`;

function serializeStudentMessage(row: StudentMessageRow): StudentMessage {
  return {
    id: row.id,
    thread_id: row.thread_id,
    sender_id: row.sender_id,
    sender_name: row.sender_name,
    sender_role: row.sender_role,
    receiver_id: row.receiver_id,
    receiver_name: row.receiver_name,
    receiver_role: row.receiver_role,
    subject: row.subject,
    content: row.content,
    is_read: row.is_read,
    read_at: row.read_at,
    delivery_status: row.delivery_status,
    school_id: row.school_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function getAccessibleStudentMessage(
  messageId: string,
  userId: string,
  schoolId: string,
): StudentMessage {
  const message = db
    .prepare(
      `SELECT ${COLS}
       FROM messages m
       LEFT JOIN users su
         ON m.sender_id = su.id
        AND m.school_id = su.school_id
       LEFT JOIN users ru
         ON m.receiver_id = ru.id
        AND m.school_id = ru.school_id
       WHERE m.id = ?
         AND m.school_id = ?
         AND (m.receiver_id = ? OR m.sender_id = ?)
       LIMIT 1`,
    )
    .get(messageId, schoolId, userId, userId) as
    | StudentMessageRow
    | undefined;

  if (!message) {
    throw new AppError("Message not found", 404);
  }

  return serializeStudentMessage(message);
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

// GET /api/student/messages - inbox for the student
router.get(
  "/",
  validate(studentMessageListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentMessageListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const messages = db
      .prepare(
        `SELECT ${COLS}
         FROM messages m
         LEFT JOIN users su
           ON m.sender_id = su.id
          AND m.school_id = su.school_id
         LEFT JOIN users ru
           ON m.receiver_id = ru.id
          AND m.school_id = ru.school_id
         WHERE m.school_id = ?
           AND (m.receiver_id = ? OR m.sender_id = ?)
         ORDER BY m.created_at DESC, m.id DESC`,
      )
      .all(schoolId, req.user.id, req.user.id) as StudentMessageRow[];

    res.json({ status: "success", data: messages.map(serializeStudentMessage) });
  }),
);

// POST /api/student/messages - send a message
router.post(
  "/",
  validate(studentMessageCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentMessageResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      throw new AppError("Student profile not found", 404);
    }

    const payload = req.body as StudentMessageSendPayload;
    const thread = await createDirectThreadFromMessage(req.user, {
      participant_id: payload.receiver_id,
      subject: payload.subject?.trim() || undefined,
      content: payload.content.trim(),
    });
    const messageId = thread.messages[thread.messages.length - 1]?.id;
    if (!messageId) {
      throw new AppError("Message could not be loaded after send.", 500);
    }

    const message = getAccessibleStudentMessage(
      messageId,
      req.user.id,
      schoolId,
    );
    res.status(201).json({ status: "success", data: message });
  }),
);

// PUT /api/student/messages/:id/read - mark message as read
router.put(
  "/:id/read",
  validate(studentMessageReadParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentMessageResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      throw new AppError("Student profile not found", 404);
    }

    const existing = db
      .prepare(
        `SELECT id, thread_id, sender_id, read AS is_read
         FROM messages
         WHERE id = ?
           AND receiver_id = ?
           AND school_id = ?
         LIMIT 1`,
      )
      .get(req.params.id, req.user.id, schoolId) as
      | MessageReadRow
      | undefined;
    if (!existing) {
      throw new AppError("Message not found", 404);
    }

    const readAt = new Date().toISOString();
    db.prepare(
      "UPDATE messages SET read = 1, read_at = ?, delivery_status = 'read', updated_at = ? WHERE id = ? AND school_id = ?",
    ).run(readAt, readAt, req.params.id, schoolId);

    if (existing.is_read === 0 && existing.thread_id) {
      emitMessageRead(existing.sender_id, {
        thread_id: existing.thread_id,
        message_id: existing.id,
        user_id: req.user.id,
        read_at: readAt,
      });
    }

    res.json({
      status: "success",
      data: getAccessibleStudentMessage(req.params.id, req.user.id, schoolId),
    });
  }),
);

export default router;
