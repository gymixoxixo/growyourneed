import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitAnnouncementUpdated, notifySchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import { dispatchWebhook } from "../utils/webhook-delivery";
import { announcementSchema, announcementUpdateSchema } from "../validations";

type AnnouncementTargetAudience =
  | "all"
  | "teachers"
  | "parents"
  | "students"
  | "staff";
type AnnouncementPriority = "low" | "normal" | "high" | "urgent";
type AnnouncementStatus = "draft" | "published" | "archived";
type AnnouncementAction =
  | "created"
  | "updated"
  | "published"
  | "archived"
  | "deleted";

interface AnnouncementRow {
  id: string;
  title: string;
  content: string;
  author_id: string | null;
  target_audience: AnnouncementTargetAudience | null;
  priority: AnnouncementPriority;
  status: AnnouncementStatus;
  expires_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface CreateAnnouncementBody {
  title: string;
  content: string;
  target_audience?: AnnouncementTargetAudience;
  priority?: AnnouncementPriority;
  status?: AnnouncementStatus;
  expires_at?: string;
}

interface UpdateAnnouncementBody {
  title?: string;
  content?: string;
  target_audience?: AnnouncementTargetAudience;
  priority?: AnnouncementPriority;
  status?: AnnouncementStatus;
  expires_at?: string;
}

const ANNOUNCEMENT_AUDIENCES: AnnouncementTargetAudience[] = [
  "all",
  "teachers",
  "parents",
  "students",
  "staff",
];
const ANNOUNCEMENT_PRIORITIES: AnnouncementPriority[] = [
  "low",
  "normal",
  "high",
  "urgent",
];

const COLS =
  "id, title, content, author_id, target_audience, priority, status, expires_at, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

function isAnnouncementAudience(value: string): value is AnnouncementTargetAudience {
  return ANNOUNCEMENT_AUDIENCES.some((audience) => audience === value);
}

function isAnnouncementPriority(value: string): value is AnnouncementPriority {
  return ANNOUNCEMENT_PRIORITIES.some((priority) => priority === value);
}

function emitAnnouncementChange(row: AnnouncementRow, action: AnnouncementAction) {
  emitAnnouncementUpdated(row.school_id, {
    school_id: row.school_id,
    announcement_id: row.id,
    action,
    target_audience: row.target_audience,
    status: row.status,
    updated_at: row.updated_at,
  });
}

function notifyPublishedAnnouncement(row: AnnouncementRow) {
  notifySchool(row.school_id, {
    title: row.title,
    message: `New announcement: ${row.title}`,
    type: "info",
  });
}

function getAnnouncementAction(
  previousStatus: AnnouncementStatus,
  nextStatus: AnnouncementStatus,
): AnnouncementAction {
  if (previousStatus !== "published" && nextStatus === "published") {
    return "published";
  }
  if (previousStatus !== "archived" && nextStatus === "archived") {
    return "archived";
  }
  return "updated";
}

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const targetAudienceParam =
      typeof req.query.target_audience === "string"
        ? req.query.target_audience
        : undefined;
    const priorityParam =
      typeof req.query.priority === "string" ? req.query.priority : undefined;

    let targetAudience: AnnouncementTargetAudience | undefined;
    if (targetAudienceParam) {
      if (!isAnnouncementAudience(targetAudienceParam)) {
        throw new AppError("Invalid target_audience filter", 400);
      }
      targetAudience = targetAudienceParam;
    }

    let priority: AnnouncementPriority | undefined;
    if (priorityParam) {
      if (!isAnnouncementPriority(priorityParam)) {
        throw new AppError("Invalid priority filter", 400);
      }
      priority = priorityParam;
    }

    let query = `SELECT ${COLS} FROM announcements WHERE school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (targetAudience) {
      query += " AND target_audience = ?";
      params.push(targetAudience);
    }
    if (priority) {
      query += " AND priority = ?";
      params.push(priority);
    }
    query += " ORDER BY created_at DESC";
    const data = db.prepare(query).all(...params) as AnnouncementRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLS} FROM announcements WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AnnouncementRow | undefined;
    if (!data) return next(new AppError("Announcement not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(announcementSchema),
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { title, content, target_audience, priority, status, expires_at } =
      req.body as CreateAnnouncementBody;
    const id = uuidv4();
    const nextStatus = status ?? "draft";
    db.prepare(
      `INSERT INTO announcements
         (id, title, content, author_id, target_audience, priority, status, expires_at, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      title,
      content,
      req.user.id,
      target_audience ?? "all",
      priority ?? "normal",
      nextStatus,
      expires_at || null,
      req.user.school_id,
    );
    const announcement = db
      .prepare(
        `SELECT ${COLS} FROM announcements WHERE id = ? AND school_id = ?`,
      )
      .get(id, req.user.school_id) as AnnouncementRow;

    emitAnnouncementChange(announcement, nextStatus === "published" ? "published" : "created");
    if (nextStatus === "published") {
      notifyPublishedAnnouncement(announcement);
    }

    dispatchWebhook(req.user.school_id, "announcement.created", {
      id,
      title,
      target_audience: target_audience ?? "all",
      priority: priority ?? "normal",
      status: nextStatus,
    }).catch(() => undefined);
    res.status(201).json({ status: "success", data: announcement });
  }),
);

router.put(
  "/:id",
  validate(announcementUpdateSchema),
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(`SELECT ${COLS} FROM announcements WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id) as AnnouncementRow | undefined;
    if (!existing) return next(new AppError("Announcement not found", 404));

    const body = req.body as UpdateAnnouncementBody;
    const nextTitle = body.title ?? existing.title;
    const nextContent = body.content ?? existing.content;
    const nextAudience = body.target_audience ?? existing.target_audience ?? "all";
    const nextPriority = body.priority ?? existing.priority;
    const nextStatus = body.status ?? existing.status;
    const nextExpiresAt =
      body.expires_at !== undefined ? body.expires_at || null : existing.expires_at;

    db.prepare(
      `UPDATE announcements
       SET title = ?, content = ?, target_audience = ?, priority = ?, status = ?,
           expires_at = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      nextTitle,
      nextContent,
      nextAudience,
      nextPriority,
      nextStatus,
      nextExpiresAt,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(
        `SELECT ${COLS} FROM announcements WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AnnouncementRow;

    const action = getAnnouncementAction(existing.status, data.status);
    emitAnnouncementChange(data, action);
    if (action === "published") {
      notifyPublishedAnnouncement(data);
    }

    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(`SELECT ${COLS} FROM announcements WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id) as AnnouncementRow | undefined;
    if (!existing) return next(new AppError("Announcement not found", 404));
    db.prepare("DELETE FROM announcements WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    emitAnnouncementChange(existing, "deleted");
    res.json({ status: "success", message: "Announcement deleted" });
  }),
);

export default router;
