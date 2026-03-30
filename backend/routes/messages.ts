import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitNewMessage } from "../socket";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { messageSchema } from "../validations";

const COLS =
  "id, sender_id, receiver_id, subject, content, read, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(Math.max(1, Number(req.query.limit) || 25), 100);
    const offset = (page - 1) * limit;

    const countRow = await qGet<CountRow>(
      "SELECT COUNT(*) as count FROM messages WHERE school_id = ? AND (sender_id = ? OR receiver_id = ?)",
      [req.user.school_id, req.user.id, req.user.id],
    );
    const total = Number(countRow?.count || 0);
    const data = await qAll(
      `
    SELECT m.id, m.sender_id, m.receiver_id, m.subject, m.content, m.read, m.school_id, m.created_at, m.updated_at, 
      s.name as sender_name, s.email as sender_email,
      r.name as receiver_name, r.email as receiver_email
    FROM messages m
    LEFT JOIN users s ON m.sender_id = s.id
    LEFT JOIN users r ON m.receiver_id = r.id
    WHERE m.school_id = ? AND (m.sender_id = ? OR m.receiver_id = ?)
    ORDER BY m.created_at DESC
    LIMIT ? OFFSET ?
  `,
      [req.user.school_id, req.user.id, req.user.id, limit, offset],
    );

    res.json({
      status: "success",
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = await qGet(
      `
    SELECT m.id, m.sender_id, m.receiver_id, m.subject, m.content, m.read, m.school_id, m.created_at, m.updated_at, s.name as sender_name, r.name as receiver_name
    FROM messages m
    LEFT JOIN users s ON m.sender_id = s.id
    LEFT JOIN users r ON m.receiver_id = r.id
    WHERE m.id = ? AND m.school_id = ? AND (m.sender_id = ? OR m.receiver_id = ?)
  `,
      [req.params.id, req.user.school_id, req.user.id, req.user.id],
    );
    if (!data) return next(new AppError("Message not found", 404));
    // Mark as read
    await qRun(
      "UPDATE messages SET read = 1 WHERE id = ? AND school_id = ? AND receiver_id = ?",
      [req.params.id, req.user.school_id, req.user.id],
    );
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(messageSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { receiver_id, subject, content } = req.body;
    const id = uuidv4();
    await qRun(
      "INSERT INTO messages (id, sender_id, receiver_id, subject, content, school_id) VALUES (?, ?, ?, ?, ?, ?)",
      [id, req.user.id, receiver_id, subject, content, req.user.school_id],
    );
    const message = await qGet(
      `SELECT ${COLS} FROM messages WHERE id = ? AND school_id = ?`,
      [id, req.user.school_id],
    );
    emitNewMessage(receiver_id, {
      id,
      sender_id: req.user.id,
      subject,
      content,
      created_at: new Date().toISOString(),
    });
    res.status(201).json({ status: "success", data: message });
  }),
);

router.put(
  "/:id",
  validate(messageSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM messages WHERE id = ? AND school_id = ? AND sender_id = ?",
      [req.params.id, req.user.school_id, req.user.id],
    );
    if (!existing)
      return next(new AppError("Message not found or not authorized", 404));
    const { subject, content } = req.body;
    await qRun(
      "UPDATE messages SET subject = ?, content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [subject, content, req.params.id, req.user.school_id],
    );
    const message = await qGet(
      `SELECT ${COLS} FROM messages WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    res.json({ status: "success", data: message });
  }),
);

router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM messages WHERE id = ? AND school_id = ? AND sender_id = ?",
      [req.params.id, req.user.school_id, req.user.id],
    );
    if (!existing)
      return next(new AppError("Message not found or not authorized", 404));
    await qRun("DELETE FROM messages WHERE id = ? AND school_id = ?", [
      req.params.id,
      req.user.school_id,
    ]);
    res.json({ status: "success", message: "Message deleted" });
  }),
);

export default router;
