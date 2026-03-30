import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { notifySchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import { dispatchWebhook } from "../utils/webhook-delivery";
import { announcementSchema } from "../validations";

const COLS =
  "id, title, content, target_audience, priority, expires_at, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const target_audience =
      typeof req.query.target_audience === "string"
        ? req.query.target_audience
        : undefined;
    const priority =
      typeof req.query.priority === "string" ? req.query.priority : undefined;
    let query = `SELECT ${COLS} FROM announcements WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (target_audience) {
      query += " AND target_audience = ?";
      params.push(target_audience);
    }
    if (priority) {
      query += " AND priority = ?";
      params.push(priority);
    }
    query += " ORDER BY created_at DESC";
    const data = db.prepare(query).all(...params);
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
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Announcement not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(announcementSchema),
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { title, content, target_audience, priority, expires_at } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO announcements (id, title, content, target_audience, priority, expires_at, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      title,
      content,
      target_audience || "all",
      priority || "normal",
      expires_at || null,
      req.user.school_id,
    );
    const announcement = db
      .prepare(
        `SELECT ${COLS} FROM announcements WHERE id = ? AND school_id = ?`,
      )
      .get(id, req.user.school_id);
    notifySchool(req.user.school_id, {
      title: title as string,
      message: `New announcement: ${title}`,
      type: "announcement",
    });
    dispatchWebhook(req.user.school_id, "announcement.created", {
      id,
      title,
      target_audience: target_audience ?? "all",
      priority: priority ?? "normal",
    }).catch(() => undefined);
    res.status(201).json({ status: "success", data: announcement });
  }),
);

router.put(
  "/:id",
  validate(announcementSchema),
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM announcements WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Announcement not found", 404));
    const { title, content, target_audience, priority, expires_at } = req.body;
    db.prepare(
      "UPDATE announcements SET title = ?, content = ?, target_audience = ?, priority = ?, expires_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      title,
      content,
      target_audience || "all",
      priority || "normal",
      expires_at || null,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(
        `SELECT ${COLS} FROM announcements WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM announcements WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Announcement not found", 404));
    db.prepare("DELETE FROM announcements WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Announcement deleted" });
  }),
);

export default router;
