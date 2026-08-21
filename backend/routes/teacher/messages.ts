import { type Response, Router } from "express";
import type {
  TeacherMessageReadRow,
  TeacherMessageResponse,
  TeacherMessageRow,
} from "../../../shared/teacher-communication";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { createDirectThreadFromMessage } from "../../services/messaging";
import { emitMessageRead } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import { messageSchema } from "../../validations";

const COLS = `m.id, m.sender_id, m.receiver_id, m.subject, m.content, m.read,
  m.school_id,
  sender.name AS sender_name, sender.email AS sender_email,
  receiver.name AS receiver_name,
  m.created_at, m.updated_at`;

const router = Router();
router.use(protect);

function requireTeacherMessageSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped messaging access required", 403);
  }

  return req.user.school_id;
}

async function getAccessibleTeacherMessage(
  messageId: string,
  userId: string,
  schoolId: string,
): Promise<TeacherMessageRow> {
  const message = await qGet<TeacherMessageRow>(
    `SELECT ${COLS}
       FROM messages m
       LEFT JOIN users sender ON m.sender_id = sender.id
       LEFT JOIN users receiver ON m.receiver_id = receiver.id
       WHERE m.id = ?
         AND m.school_id = ?
         AND (m.sender_id = ? OR m.receiver_id = ?)
       LIMIT 1`,
    [messageId, schoolId, userId, userId],
  );

  if (!message) {
    throw new AppError("Message not found", 404);
  }

  return message;
}

// GET /api/teacher/messages — all messages (inbox + sent) for this teacher
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherMessageSchoolId(req);
    const read = typeof req.query.read === "string" ? req.query.read : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;

    let query = `SELECT ${COLS}
      FROM messages m
      LEFT JOIN users sender ON m.sender_id = sender.id
      LEFT JOIN users receiver ON m.receiver_id = receiver.id
      WHERE m.school_id = ? AND (m.sender_id = ? OR m.receiver_id = ?)`;
    const params: (string | number)[] = [schoolId, req.user.id, req.user.id];

    if (read !== undefined) {
      query += " AND m.read = ?";
      params.push(read === "true" || read === "1" ? 1 : 0);
    }
    if (search) {
      query += " AND (m.subject LIKE ? OR m.content LIKE ?)";
      const pattern = `%${search}%`;
      params.push(pattern, pattern);
    }
    query += " ORDER BY m.created_at DESC";

    const data = await qAll<TeacherMessageRow>(query, params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/messages/inbox — received messages
router.get(
  "/inbox",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherMessageSchoolId(req);
    const data = await qAll<TeacherMessageRow>(
      `SELECT ${COLS}
         FROM messages m
         LEFT JOIN users sender ON m.sender_id = sender.id
         LEFT JOIN users receiver ON m.receiver_id = receiver.id
         WHERE m.school_id = ? AND m.receiver_id = ?
         ORDER BY m.created_at DESC`,
      [schoolId, req.user.id],
    );
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/messages/sent — messages sent by this teacher
router.get(
  "/sent",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherMessageSchoolId(req);
    const data = await qAll<TeacherMessageRow>(
      `SELECT ${COLS}
         FROM messages m
         LEFT JOIN users sender ON m.sender_id = sender.id
         LEFT JOIN users receiver ON m.receiver_id = receiver.id
         WHERE m.school_id = ? AND m.sender_id = ?
         ORDER BY m.created_at DESC`,
      [schoolId, req.user.id],
    );
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/messages/:id — single message
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response<TeacherMessageResponse>) => {
    const schoolId = requireTeacherMessageSchoolId(req);
    const data = await getAccessibleTeacherMessage(req.params.id, req.user.id, schoolId);
    res.json({ status: "success", data });
  }),
);

// POST /api/teacher/messages — send a message
router.post(
  "/",
  restrictTo("teacher", "admin"),
  validate(messageSchema),
  catchAsync(async (req: AuthRequest, res: Response<TeacherMessageResponse>) => {
    const schoolId = requireTeacherMessageSchoolId(req);
    const { receiver_id, subject, content } = req.body as {
      receiver_id: string;
      subject?: string;
      content: string;
    };
    const thread = await createDirectThreadFromMessage(req.user, {
      participant_id: receiver_id,
      subject,
      content,
    });
    const latestMessageId = thread.messages[thread.messages.length - 1]?.id;
    if (!latestMessageId) {
      throw new AppError("Message could not be loaded after send.", 500);
    }

    const message = await getAccessibleTeacherMessage(latestMessageId, req.user.id, schoolId);
    res.status(201).json({ status: "success", data: message });
  }),
);

// PUT /api/teacher/messages/:id/read — mark a message as read
router.put(
  "/:id/read",
  catchAsync(async (req: AuthRequest, res: Response<TeacherMessageResponse>) => {
    const schoolId = requireTeacherMessageSchoolId(req);
    const existing = await qGet<TeacherMessageReadRow>(
      "SELECT id, thread_id, sender_id, read FROM messages WHERE id = ? AND school_id = ? AND receiver_id = ? LIMIT 1",
      [req.params.id, schoolId, req.user.id],
    );
    if (!existing) {
      throw new AppError("Message not found", 404);
    }

    const readAt = new Date().toISOString();
    await qRun(
      "UPDATE messages SET read = 1, read_at = ?, delivery_status = 'read', updated_at = ? WHERE id = ? AND school_id = ?",
      [readAt, readAt, req.params.id, schoolId],
    );

    if (existing.read === 0 && existing.thread_id) {
      emitMessageRead(existing.sender_id, {
        thread_id: existing.thread_id,
        message_id: existing.id,
        user_id: req.user.id,
        read_at: readAt,
      });
    }

    res.json({
      status: "success",
      data: await getAccessibleTeacherMessage(req.params.id, req.user.id, schoolId),
    });
  }),
);

// DELETE /api/teacher/messages/:id — delete own message (sent by this teacher)
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherMessageSchoolId(req);
    const existing = await qGet<{ id: string }>(
      "SELECT id FROM messages WHERE id = ? AND school_id = ? AND sender_id = ? LIMIT 1",
      [req.params.id, schoolId, req.user.id],
    );
    if (!existing) {
      throw new AppError("Message not found", 404);
    }

    await qRun("DELETE FROM messages WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.status(204).send();
  }),
);

export default router;
