import { NextFunction, Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { createDirectThreadFromMessage } from "../../services/messaging";
import { emitMessageRead } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import { messageSchema } from "../../validations";

interface MessageRow {
  id: string;
  sender_id: string;
  receiver_id: string;
  subject: string | null;
  content: string;
  read: number;
  school_id: string;
  sender_name: string | null;
  sender_email: string | null;
  receiver_name: string | null;
  created_at: string;
  updated_at: string;
}

interface MessageReadRow {
  id: string;
  thread_id: string | null;
  sender_id: string;
  read: number;
}

const COLS = `m.id, m.sender_id, m.receiver_id, m.subject, m.content, m.read,
  m.school_id,
  sender.name AS sender_name, sender.email AS sender_email,
  receiver.name AS receiver_name,
  m.created_at, m.updated_at`;

const router = Router();
router.use(protect);

// GET /api/teacher/messages — all messages (inbox + sent) for this teacher
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const read =
      typeof req.query.read === "string" ? req.query.read : undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;

    let query = `SELECT ${COLS}
      FROM messages m
      LEFT JOIN users sender ON m.sender_id = sender.id
      LEFT JOIN users receiver ON m.receiver_id = receiver.id
      WHERE m.school_id = ? AND (m.sender_id = ? OR m.receiver_id = ?)`;
    const params: (string | number)[] = [
      req.user.school_id,
      req.user.id,
      req.user.id,
    ];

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

    const data = db.prepare(query).all(...params) as MessageRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/messages/inbox — received messages
router.get(
  "/inbox",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${COLS}
         FROM messages m
         LEFT JOIN users sender ON m.sender_id = sender.id
         LEFT JOIN users receiver ON m.receiver_id = receiver.id
         WHERE m.school_id = ? AND m.receiver_id = ?
         ORDER BY m.created_at DESC`,
      )
      .all(req.user.school_id, req.user.id) as MessageRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/messages/sent — messages sent by this teacher
router.get(
  "/sent",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${COLS}
         FROM messages m
         LEFT JOIN users sender ON m.sender_id = sender.id
         LEFT JOIN users receiver ON m.receiver_id = receiver.id
         WHERE m.school_id = ? AND m.sender_id = ?
         ORDER BY m.created_at DESC`,
      )
      .all(req.user.school_id, req.user.id) as MessageRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/messages/:id — single message
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLS}
         FROM messages m
         LEFT JOIN users sender ON m.sender_id = sender.id
         LEFT JOIN users receiver ON m.receiver_id = receiver.id
         WHERE m.id = ? AND m.school_id = ?
           AND (m.sender_id = ? OR m.receiver_id = ?)`,
      )
      .get(req.params.id, req.user.school_id, req.user.id, req.user.id) as
      | MessageRow
      | undefined;
    if (!data) return next(new AppError("Message not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST /api/teacher/messages — send a message
router.post(
  "/",
  restrictTo("teacher", "admin"),
  validate(messageSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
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
    const message = db
      .prepare(
        `SELECT ${COLS} FROM messages m
         LEFT JOIN users sender ON m.sender_id = sender.id
         LEFT JOIN users receiver ON m.receiver_id = receiver.id
         WHERE m.id = ? AND m.school_id = ?`,
      )
      .get(latestMessageId, req.user.school_id) as MessageRow;
    res.status(201).json({ status: "success", data: message });
  }),
);

// PUT /api/teacher/messages/:id/read — mark a message as read
router.put(
  "/:id/read",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        "SELECT id, thread_id, sender_id, read FROM messages WHERE id = ? AND school_id = ? AND receiver_id = ?",
      )
      .get(req.params.id, req.user.school_id, req.user.id) as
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

    const updated = db
      .prepare(
        `SELECT ${COLS} FROM messages m
         LEFT JOIN users sender ON m.sender_id = sender.id
         LEFT JOIN users receiver ON m.receiver_id = receiver.id
         WHERE m.id = ? AND m.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as MessageRow;
    res.json({ status: "success", data: updated });
  }),
);

// DELETE /api/teacher/messages/:id — delete own message (sent by this teacher)
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        "SELECT id FROM messages WHERE id = ? AND school_id = ? AND sender_id = ?",
      )
      .get(req.params.id, req.user.school_id, req.user.id) as
      | { id: string }
      | undefined;
    if (!existing) return next(new AppError("Message not found", 404));

    db.prepare("DELETE FROM messages WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.status(204).send();
  }),
);

export default router;
