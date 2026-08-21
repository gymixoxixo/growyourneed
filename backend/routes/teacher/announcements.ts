import { type NextFunction, type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { emitAnnouncementUpdated, notifySchool } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import { announcementSchema, announcementUpdateSchema } from "../../validations";

type AnnouncementTargetAudience = "all" | "teachers" | "parents" | "students" | "staff";
type AnnouncementPriority = "low" | "normal" | "high" | "urgent";
type AnnouncementStatus = "draft" | "published" | "archived";
type AnnouncementAction = "created" | "updated" | "published" | "archived" | "deleted";

const ANNOUNCEMENT_PRIORITIES: AnnouncementPriority[] = ["low", "normal", "high", "urgent"];
const ANNOUNCEMENT_STATUSES: AnnouncementStatus[] = ["draft", "published", "archived"];

interface AnnouncementRow {
  id: string;
  title: string;
  content: string;
  target_audience: AnnouncementTargetAudience | null;
  priority: AnnouncementPriority | null;
  status: AnnouncementStatus;
  expires_at: string | null;
  author_id: string | null;
  author_name: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const COLS = `a.id, a.title, a.content, a.target_audience, a.priority,
  a.status, a.expires_at, a.author_id,
  u.name AS author_name,
  a.school_id, a.created_at, a.updated_at`;

const router = Router();
router.use(protect);

function requireAnnouncementSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }
  return req.user.school_id;
}

function isAnnouncementPriority(value: string): value is AnnouncementPriority {
  return ANNOUNCEMENT_PRIORITIES.some((priority) => priority === value);
}

function isAnnouncementStatus(value: string): value is AnnouncementStatus {
  return ANNOUNCEMENT_STATUSES.some((status) => status === value);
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

async function readAnnouncement(
  announcementId: string,
  schoolId: string,
  authorId?: string,
): Promise<AnnouncementRow | undefined> {
  const authorClause = authorId ? " AND a.author_id = ?" : "";
  const params = authorId ? [announcementId, schoolId, authorId] : [announcementId, schoolId];

  return qGet<AnnouncementRow>(
    `SELECT ${COLS} FROM announcements a
     LEFT JOIN users u ON a.author_id = u.id
     WHERE a.id = ? AND a.school_id = ?${authorClause}`,
    params,
  );
}

// GET /api/teacher/announcements — all school announcements
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAnnouncementSchoolId(req);
    const statusParam = typeof req.query.status === "string" ? req.query.status : undefined;
    const priorityParam = typeof req.query.priority === "string" ? req.query.priority : undefined;
    let status: AnnouncementStatus | undefined;
    if (statusParam) {
      if (!isAnnouncementStatus(statusParam)) {
        throw new AppError("Invalid announcement status filter", 400);
      }
      status = statusParam;
    }

    let priority: AnnouncementPriority | undefined;
    if (priorityParam) {
      if (!isAnnouncementPriority(priorityParam)) {
        throw new AppError("Invalid announcement priority filter", 400);
      }
      priority = priorityParam;
    }

    let query = `SELECT ${COLS}
      FROM announcements a
      LEFT JOIN users u ON a.author_id = u.id
      WHERE a.school_id = ?`;
    const params: string[] = [schoolId];

    if (status) {
      query += " AND a.status = ?";
      params.push(status);
    }
    if (priority) {
      query += " AND a.priority = ?";
      params.push(priority);
    }
    query += " ORDER BY a.created_at DESC";

    const data = await qAll<AnnouncementRow>(query, params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/announcements/:id — single announcement
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAnnouncementSchoolId(req);
    const data = await readAnnouncement(req.params.id, schoolId);
    if (!data) return next(new AppError("Announcement not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST /api/teacher/announcements — create a draft announcement
router.post(
  "/",
  restrictTo("teacher", "admin"),
  validate(announcementSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAnnouncementSchoolId(req);
    const { title, content, target_audience, priority, status, expires_at } = req.body as {
      title: string;
      content: string;
      target_audience?: AnnouncementTargetAudience;
      priority?: AnnouncementPriority;
      status?: AnnouncementStatus;
      expires_at?: string;
    };
    const nextStatus = status ?? "draft";
    const nextAudience = target_audience ?? "all";
    const nextPriority = priority ?? "normal";

    const id = uuidv4();
    await qRun(
      `INSERT INTO announcements
         (id, title, content, target_audience, priority, status, expires_at, author_id, school_id)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        id,
        title,
        content,
        nextAudience,
        nextPriority,
        nextStatus,
        expires_at ?? null,
        req.user.id,
        schoolId,
      ],
    );

    const announcement = await readAnnouncement(id, schoolId);
    if (!announcement) throw new AppError("Announcement could not be loaded", 500);
    emitAnnouncementChange(announcement, nextStatus === "published" ? "published" : "created");
    if (nextStatus === "published") {
      notifyPublishedAnnouncement(announcement);
    }
    res.status(201).json({ status: "success", data: announcement });
  }),
);

// PUT /api/teacher/announcements/:id — update an announcement
router.put(
  "/:id",
  restrictTo("teacher", "admin"),
  validate(announcementUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAnnouncementSchoolId(req);
    const existing = await readAnnouncement(req.params.id, schoolId, req.user.id);
    if (!existing) return next(new AppError("Announcement not found", 404));

    const { title, content, target_audience, priority, status, expires_at } = req.body as {
      title?: string;
      content?: string;
      target_audience?: AnnouncementTargetAudience;
      priority?: AnnouncementPriority;
      status?: AnnouncementStatus;
      expires_at?: string;
    };
    const nextTitle = title ?? existing.title;
    const nextContent = content ?? existing.content;
    const nextAudience = target_audience ?? existing.target_audience ?? "all";
    const nextPriority = priority ?? existing.priority ?? "normal";
    const nextStatus = status ?? existing.status;
    const nextExpiresAt = expires_at !== undefined ? expires_at || null : existing.expires_at;

    await qRun(
      `UPDATE announcements
       SET title=?, content=?, target_audience=?, priority=?, status=?, expires_at=?,
           updated_at=CURRENT_TIMESTAMP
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

    const updated = await readAnnouncement(req.params.id, schoolId);
    if (!updated) throw new AppError("Announcement not found", 404);
    const action = getAnnouncementAction(existing.status, updated.status);
    emitAnnouncementChange(updated, action);
    if (action === "published") {
      notifyPublishedAnnouncement(updated);
    }
    res.json({ status: "success", data: updated });
  }),
);

// PUT /api/teacher/announcements/:id/publish — publish (set status = 'published')
router.put(
  "/:id/publish",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAnnouncementSchoolId(req);
    const existing = await readAnnouncement(req.params.id, schoolId, req.user.id);
    if (!existing) return next(new AppError("Announcement not found", 404));

    await qRun(
      "UPDATE announcements SET status='published', updated_at=CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );

    const updated = await readAnnouncement(req.params.id, schoolId);
    if (!updated) throw new AppError("Announcement not found", 404);
    const action = getAnnouncementAction(existing.status, updated.status);
    emitAnnouncementChange(updated, action);
    if (action === "published") {
      notifyPublishedAnnouncement(updated);
    }
    res.json({ status: "success", data: updated });
  }),
);

// PUT /api/teacher/announcements/:id/archive — archive
router.put(
  "/:id/archive",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAnnouncementSchoolId(req);
    const existing = await readAnnouncement(req.params.id, schoolId, req.user.id);
    if (!existing) return next(new AppError("Announcement not found", 404));

    await qRun(
      "UPDATE announcements SET status='archived', updated_at=CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );

    const updated = await readAnnouncement(req.params.id, schoolId);
    if (!updated) throw new AppError("Announcement not found", 404);
    emitAnnouncementChange(updated, existing.status === "archived" ? "updated" : "archived");
    res.json({ status: "success", data: updated });
  }),
);

// DELETE /api/teacher/announcements/:id — delete own announcement
router.delete(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAnnouncementSchoolId(req);
    const existing = await readAnnouncement(req.params.id, schoolId, req.user.id);
    if (!existing) return next(new AppError("Announcement not found", 404));

    await qRun("DELETE FROM announcements WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    emitAnnouncementChange(existing, "deleted");
    res.status(204).send();
  }),
);

export default router;
