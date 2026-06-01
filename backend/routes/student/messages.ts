import { NextFunction, Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { createDirectThreadFromMessage } from "../../services/messaging";
import { emitMessageRead } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";

interface MessageRow {
  id: string;
  sender_id: string;
  sender_name: string | null;
  receiver_id: string;
  receiver_name: string | null;
  subject: string | null;
  content: string;
  is_read: number;
  school_id: string;
  created_at: string;
}

interface MessageReadRow {
  id: string;
  thread_id: string | null;
  sender_id: string;
  read: number;
}

const COLS = `m.id, m.sender_id, su.name AS sender_name, m.receiver_id,
  ru.name AS receiver_name, m.subject, m.content, m.read AS is_read, m.school_id, m.created_at`;

const router = Router();
router.use(protect);

// GET /api/student/messages — inbox for the student
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const messages = db
      .prepare(
        `SELECT ${COLS}
         FROM messages m
         LEFT JOIN users su ON m.sender_id = su.id
         LEFT JOIN users ru ON m.receiver_id = ru.id
         WHERE (m.receiver_id = ? OR m.sender_id = ?) AND m.school_id = ?
         ORDER BY m.created_at DESC`,
      )
      .all(req.user.id, req.user.id, req.user.school_id) as MessageRow[];

    res.json({ status: "success", data: messages });
  }),
);

// POST /api/student/messages — send a message
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { receiver_id, subject, content } = req.body as {
      receiver_id: string;
      subject?: string;
      content: string;
    };

    if (!receiver_id || !content) {
      throw new AppError("receiver_id and content are required", 400);
    }

    const thread = await createDirectThreadFromMessage(req.user, {
      participant_id: receiver_id,
      subject,
      content,
    });
    const id = thread.messages[thread.messages.length - 1]?.id;
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// PUT /api/student/messages/:id/read — mark message as read
router.put(
  "/:id/read",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        "SELECT id, thread_id, sender_id, read FROM messages WHERE id = ? AND receiver_id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | MessageReadRow
      | undefined;
    if (!existing) return next(new AppError("Message not found", 404));

    const readAt = new Date().toISOString();
    db.prepare(
      "UPDATE messages SET read = 1, read_at = ?, delivery_status = 'read', updated_at = ? WHERE id = ? AND school_id = ?",
    ).run(readAt, readAt, req.params.id, req.user.school_id);

    if (existing.read === 0 && existing.thread_id) {
      emitMessageRead(existing.sender_id, {
        thread_id: existing.thread_id,
        message_id: existing.id,
        user_id: req.user.id,
        read_at: readAt,
      });
    }

    res.json({ status: "success" });
  }),
);

export default router;
