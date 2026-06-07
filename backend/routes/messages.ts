import { NextFunction, Response, Router } from "express";
import type {
  LegacyMessageItem,
  LegacyMessageUpdateRequest,
} from "../../shared/platform";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  messageCallSchema,
  messageCallParamsSchema,
  messageContactsSchema,
  messageIdSchema,
  messageListSchema,
  messageSchema,
  messageThreadCreateSchema,
  messageThreadListSchema,
  messageThreadParamsSchema,
  messageThreadSendSchema,
  messageUpdateSchema,
} from "../validations";
import {
  createDirectThreadFromMessage,
  endThreadCall,
  getMessageThread,
  joinThreadCall,
  listMessageContacts,
  listMessageThreads,
  listThreadAttachments,
  sendThreadMessage,
  startThreadCall,
} from "../services/messaging";

const COLS =
  "id, thread_id, sender_id, receiver_id, subject, content, read, read_at, delivery_status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped messaging access required", 403);
  }
  return req.user.school_id;
}

router.use((req: AuthRequest, _res: Response, next: NextFunction) => {
  try {
    requireSchoolId(req);
    next();
  } catch (error) {
    next(error);
  }
});

router.get(
  "/contacts",
  validate(messageContactsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await listMessageContacts(req.user);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/threads",
  validate(messageThreadListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await listMessageThreads(req.user);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/threads",
  validate(messageThreadCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const participantId = req.body.participant_ids?.[0] as string | undefined;
    if (!participantId) {
      throw new AppError("A direct recipient is required.", 400);
    }
    const data = await createDirectThreadFromMessage(req.user, {
      participant_id: participantId,
      subject: req.body.subject,
      content: req.body.content,
      attachment_ids: req.body.attachment_ids,
    });
    res.status(201).json({ status: "success", data });
  }),
);

router.get(
  "/threads/:threadId",
  validate(messageThreadParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await getMessageThread(req.user, req.params.threadId);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/threads/:threadId/messages",
  validate(messageThreadSendSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await sendThreadMessage(req.user, req.params.threadId, req.body);
    res.status(201).json({ status: "success", data });
  }),
);

router.get(
  "/threads/:threadId/attachments",
  validate(messageThreadParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await listThreadAttachments(req.user, req.params.threadId);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/threads/:threadId/calls",
  validate(messageCallSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await startThreadCall(req.user, req.params.threadId, req.body);
    res.status(201).json({ status: "success", data });
  }),
);

router.post(
  "/calls/:callId/join",
  validate(messageCallParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await joinThreadCall(req.user, req.params.callId);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/calls/:callId/end",
  validate(messageCallParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await endThreadCall(req.user, req.params.callId);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/",
  validate(messageListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(Math.max(1, Number(req.query.limit) || 25), 100);
    const offset = (page - 1) * limit;

    const countRow = await qGet<CountRow>(
      "SELECT COUNT(*) as count FROM messages WHERE school_id = ? AND (sender_id = ? OR receiver_id = ?)",
      [schoolId, req.user.id, req.user.id],
    );
    const total = Number(countRow?.count || 0);
    const data = await qAll<LegacyMessageItem>(
      `
      SELECT m.id, m.thread_id, m.sender_id, m.receiver_id, m.subject, m.content, m.read, m.read_at, m.delivery_status, m.school_id, m.created_at, m.updated_at,
        s.name as sender_name, s.email as sender_email,
        r.name as receiver_name, r.email as receiver_email
      FROM messages m
      LEFT JOIN users s ON m.sender_id = s.id
      LEFT JOIN users r ON m.receiver_id = r.id
      WHERE m.school_id = ? AND (m.sender_id = ? OR m.receiver_id = ?)
      ORDER BY m.created_at DESC
      LIMIT ? OFFSET ?
    `,
      [schoolId, req.user.id, req.user.id, limit, offset],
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
  validate(messageIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const data = await qGet<LegacyMessageItem>(
      `
      SELECT m.id, m.thread_id, m.sender_id, m.receiver_id, m.subject, m.content, m.read, m.read_at, m.delivery_status, m.school_id, m.created_at, m.updated_at,
        s.name as sender_name, s.email as sender_email,
        r.name as receiver_name, r.email as receiver_email
      FROM messages m
      LEFT JOIN users s ON m.sender_id = s.id
      LEFT JOIN users r ON m.receiver_id = r.id
      WHERE m.id = ? AND m.school_id = ? AND (m.sender_id = ? OR m.receiver_id = ?)
    `,
      [req.params.id, schoolId, req.user.id, req.user.id],
    );
    if (!data) return next(new AppError("Message not found", 404));
    await qRun(
      "UPDATE messages SET read = 1, read_at = CURRENT_TIMESTAMP, delivery_status = 'read' WHERE id = ? AND school_id = ? AND receiver_id = ?",
      [req.params.id, schoolId, req.user.id],
    );
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(messageSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await createDirectThreadFromMessage(req.user, {
      participant_id: req.body.receiver_id,
      subject: req.body.subject,
      content: req.body.content,
    });
    const latestMessage = data.messages[data.messages.length - 1];
    const message = await qGet<LegacyMessageItem>(
      `SELECT ${COLS} FROM messages WHERE id = ? AND school_id = ?`,
      [latestMessage.id, schoolId],
    );
    res.status(201).json({ status: "success", data: message });
  }),
);

router.put(
  "/:id",
  validate(messageUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<
      Pick<LegacyMessageItem, "id" | "subject" | "content">
    >(
      "SELECT id, subject, content FROM messages WHERE id = ? AND school_id = ? AND sender_id = ?",
      [req.params.id, schoolId, req.user.id],
    );
    if (!existing) {
      return next(new AppError("Message not found or not authorized", 404));
    }
    const { subject, content } = req.body as Omit<
      LegacyMessageUpdateRequest,
      "id"
    >;
    const nextSubject =
      subject === undefined
        ? existing.subject
        : subject.trim().length > 0
          ? subject.trim()
          : null;
    const nextContent =
      content === undefined ? existing.content : content.trim();
    await qRun(
      "UPDATE messages SET subject = ?, content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [nextSubject, nextContent, req.params.id, schoolId],
    );
    const message = await qGet<LegacyMessageItem>(
      `SELECT ${COLS} FROM messages WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );
    res.json({ status: "success", data: message });
  }),
);

router.delete(
  "/:id",
  validate(messageIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<Pick<LegacyMessageItem, "id">>(
      "SELECT id FROM messages WHERE id = ? AND school_id = ? AND sender_id = ?",
      [req.params.id, schoolId, req.user.id],
    );
    if (!existing) {
      return next(new AppError("Message not found or not authorized", 404));
    }
    await qRun("DELETE FROM messages WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
