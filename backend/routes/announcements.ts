import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import type {
  AdminAnnouncement,
  AdminAnnouncementAudience,
  AdminAnnouncementPriority,
  AdminAnnouncementStatus,
} from "../../shared/admin-announcements";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitAnnouncementUpdated, notifySchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import logger from "../utils/logger";
import { dispatchWebhook } from "../utils/webhook-delivery";
import {
  announcementIdSchema,
  announcementListSchema,
  announcementSchema,
  announcementUpdateSchema,
} from "../validations";

type AnnouncementAction = "created" | "updated" | "published" | "archived" | "deleted";

type AnnouncementListQuery = NonNullable<z.infer<typeof announcementListSchema>["query"]>;
type CreateAnnouncementBody = z.infer<typeof announcementSchema>["body"];
type UpdateAnnouncementBody = z.infer<typeof announcementUpdateSchema>["body"];

const COLS =
  "id, title, content, author_id, target_audience, priority, status, expires_at, school_id, created_at, updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return req.user.school_id;
}

function parseListQuery(req: AuthRequest): AnnouncementListQuery {
  return (
    announcementListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseCreateBody(req: AuthRequest): CreateAnnouncementBody {
  return announcementSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseUpdateBody(req: AuthRequest): UpdateAnnouncementBody {
  return announcementUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function normalizeOptionalDate(value: string | undefined): string | null {
  if (value === undefined) return null;
  return value.trim().length > 0 ? value : null;
}

function logAsyncFailure(context: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  logger.warn(context, { error: message });
}

function getAnnouncement(id: string, schoolId: string) {
  return qGet<AdminAnnouncement>(
    `SELECT ${COLS}
     FROM announcements
     WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

function emitAnnouncementChange(row: AdminAnnouncement, action: AnnouncementAction) {
  emitAnnouncementUpdated(row.school_id, {
    school_id: row.school_id,
    announcement_id: row.id,
    action,
    target_audience: row.target_audience,
    status: row.status,
    updated_at: row.updated_at,
  });
}

function notifyPublishedAnnouncement(row: AdminAnnouncement) {
  notifySchool(row.school_id, {
    title: row.title,
    message: `New announcement: ${row.title}`,
    type: "info",
  });
}

function getAnnouncementAction(
  previousStatus: AdminAnnouncementStatus,
  nextStatus: AdminAnnouncementStatus,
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
  validate(announcementListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = parseListQuery(req);

    let query = `SELECT ${COLS} FROM announcements WHERE school_id = ?`;
    const params: string[] = [schoolId];
    if (filters.target_audience) {
      query += " AND target_audience = ?";
      params.push(filters.target_audience);
    }
    if (filters.priority) {
      query += " AND priority = ?";
      params.push(filters.priority);
    }
    query += " ORDER BY created_at DESC";

    const data = await qAll<AdminAnnouncement>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(announcementIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getAnnouncement(req.params.id, schoolId);
    if (!data) throw new AppError("Announcement not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(announcementSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = parseCreateBody(req);
    const id = uuidv4();
    const targetAudience: AdminAnnouncementAudience = body.target_audience ?? "all";
    const priority: AdminAnnouncementPriority = body.priority ?? "normal";
    const status: AdminAnnouncementStatus = body.status ?? "draft";

    await qRun(
      `INSERT INTO announcements (
         id, title, content, author_id, target_audience, priority, status,
         expires_at, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.title,
        body.content,
        req.user.id,
        targetAudience,
        priority,
        status,
        normalizeOptionalDate(body.expires_at),
        schoolId,
      ],
    );

    const announcement = await getAnnouncement(id, schoolId);
    if (!announcement) {
      throw new AppError("Created announcement could not be loaded", 500);
    }

    emitAnnouncementChange(announcement, status === "published" ? "published" : "created");
    if (status === "published") {
      notifyPublishedAnnouncement(announcement);
    }

    dispatchWebhook(schoolId, "announcement.created", {
      id,
      title: body.title,
      target_audience: targetAudience,
      priority,
      status,
    }).catch((error: unknown) =>
      logAsyncFailure("Announcement created webhook delivery failed", error),
    );
    res.status(201).json({ status: "success", data: announcement });
  }),
);

router.put(
  "/:id",
  validate(announcementUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getAnnouncement(req.params.id, schoolId);
    if (!existing) throw new AppError("Announcement not found", 404);

    const body = parseUpdateBody(req);
    const nextTitle = body.title ?? existing.title;
    const nextContent = body.content ?? existing.content;
    const nextAudience = body.target_audience ?? existing.target_audience ?? "all";
    const nextPriority = body.priority ?? existing.priority;
    const nextStatus = body.status ?? existing.status;
    const nextExpiresAt =
      body.expires_at !== undefined ? normalizeOptionalDate(body.expires_at) : existing.expires_at;

    await qRun(
      `UPDATE announcements
       SET title = ?,
           content = ?,
           target_audience = ?,
           priority = ?,
           status = ?,
           expires_at = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        nextTitle,
        nextContent,
        nextAudience,
        nextPriority,
        nextStatus,
        nextExpiresAt,
        req.params.id,
        schoolId,
      ],
    );

    const data = await getAnnouncement(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Updated announcement could not be loaded", 500);
    }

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
  validate(announcementIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getAnnouncement(req.params.id, schoolId);
    if (!existing) throw new AppError("Announcement not found", 404);

    await qRun("DELETE FROM announcements WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    emitAnnouncementChange(existing, "deleted");
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
