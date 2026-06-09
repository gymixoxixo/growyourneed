import { type Response, Router } from "express";
import type {
  ParentMessage,
  ParentMessageDeliveryStatus,
  ParentMessageListResponse,
  ParentMessageResponse,
  ParentMessageSendPayload,
} from "../../../shared/parent-messages";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { createDirectThreadFromMessage } from "../../services/messaging";
import { emitMessageRead } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  parentMessageCreateSchema,
  parentMessageListQuerySchema,
  parentMessageReadParamsSchema,
} from "../../validations";

interface ParentMessageRow {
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
  delivery_status: ParentMessageDeliveryStatus;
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

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

function requireParentSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("Parent messaging requires a school id.", 403);
  }

  return req.user.school_id;
}

function serializeParentMessage(row: ParentMessageRow): ParentMessage {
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

async function getAccessibleParentMessage(
  messageId: string,
  userId: string,
  schoolId: string,
): Promise<ParentMessage> {
  const message = await qGet<ParentMessageRow>(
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
    [messageId, schoolId, userId, userId],
  );

  if (!message) {
    throw new AppError("Message not found", 404);
  }

  return serializeParentMessage(message);
}

// GET /api/parent/messages
router.get(
  "/",
  validate(parentMessageListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentMessageListResponse>) => {
    const schoolId = requireParentSchoolId(req);
    const messages = await qAll<ParentMessageRow>(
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
      [schoolId, req.user.id, req.user.id],
    );

    res.json({ status: "success", data: messages.map(serializeParentMessage) });
  }),
);

// POST /api/parent/messages
router.post(
  "/",
  validate(parentMessageCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentMessageResponse>) => {
    const schoolId = requireParentSchoolId(req);
    const payload = req.body as ParentMessageSendPayload;
    const thread = await createDirectThreadFromMessage(req.user, {
      participant_id: payload.receiver_id,
      subject: payload.subject?.trim() || undefined,
      content: payload.content.trim(),
    });
    const messageId = thread.messages[thread.messages.length - 1]?.id;
    if (!messageId) {
      throw new AppError("Message could not be loaded after send.", 500);
    }

    const message = await getAccessibleParentMessage(messageId, req.user.id, schoolId);

    res.status(201).json({
      status: "success",
      data: message,
    });
  }),
);

// PUT /api/parent/messages/:id/read
router.put(
  "/:id/read",
  validate(parentMessageReadParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentMessageResponse>) => {
    const schoolId = requireParentSchoolId(req);
    const msg = await qGet<MessageReadRow>(
      `SELECT id, thread_id, sender_id, read AS is_read
         FROM messages
         WHERE id = ?
           AND receiver_id = ?
           AND school_id = ?
         LIMIT 1`,
      [req.params.id, req.user.id, schoolId],
    );
    if (!msg) {
      throw new AppError("Message not found", 404);
    }

    const readAt = new Date().toISOString();
    await qRun(
      "UPDATE messages SET read = 1, read_at = ?, delivery_status = 'read', updated_at = ? WHERE id = ? AND school_id = ?",
      [readAt, readAt, req.params.id, schoolId],
    );

    if (msg.is_read === 0 && msg.thread_id) {
      emitMessageRead(msg.sender_id, {
        thread_id: msg.thread_id,
        message_id: msg.id,
        user_id: req.user.id,
        read_at: readAt,
      });
    }

    const message = await getAccessibleParentMessage(req.params.id, req.user.id, schoolId);

    res.json({
      status: "success",
      data: message,
    });
  }),
);

export default router;
