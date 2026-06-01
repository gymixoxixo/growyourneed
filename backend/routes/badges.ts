import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import { badgeSchema } from "../validations";

const COLS =
  "id, name, description, icon, criteria, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    let query = `SELECT ${COLS} FROM badges WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (search) {
      query += " AND name LIKE ?";
      params.push(`%${search}%`);
    }
    query += " ORDER BY name ASC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// ── Badge Award Types ───────────────────────────────────

interface LeaderboardRow {
  student_id: string;
  student_name: string;
  badge_count: number;
}

interface BadgeAwardRow {
  id: string;
  badge_id: string;
  student_id: string;
  awarded_by: string;
  note: string | null;
  school_id: string;
  created_at: string;
  badge_name: string;
  student_name: string;
}

interface BadgeAwardIdentityRow {
  id: string;
  badge_id: string;
  student_id: string;
}

// GET /api/badges/leaderboard — students ranked by badge count (MUST be before /:id)
router.get(
  "/leaderboard",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT ba.student_id, s.name AS student_name, COUNT(*) AS badge_count
         FROM badge_awards ba
         JOIN students s ON s.id = ba.student_id
         WHERE ba.school_id = ?
         GROUP BY ba.student_id
         ORDER BY badge_count DESC
         LIMIT 50`,
      )
      .all(req.user.school_id) as LeaderboardRow[];
    res.json({ status: "success", data: rows });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(`SELECT ${COLS} FROM badges WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Badge not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(badgeSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, description, icon, criteria } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO badges (id, name, description, icon, criteria, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      name,
      description || null,
      icon || null,
      criteria || null,
      req.user.school_id,
    );
    const badge = db
      .prepare(`SELECT ${COLS} FROM badges WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    emitToSchool(req.user.school_id, "badge:created", {
      id,
      action: "created",
    });
    res.status(201).json({ status: "success", data: badge });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(badgeSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM badges WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Badge not found", 404));
    const { name, description, icon, criteria } = req.body;
    db.prepare(
      "UPDATE badges SET name = ?, description = ?, icon = ?, criteria = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      name,
      description || null,
      icon || null,
      criteria || null,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM badges WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    emitToSchool(req.user.school_id, "badge:updated", {
      id: req.params.id,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM badges WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Badge not found", 404));
    db.prepare("DELETE FROM badges WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    emitToSchool(req.user.school_id, "badge:deleted", {
      id: req.params.id,
      action: "deleted",
    });
    res.json({ status: "success", message: "Badge deleted" });
  }),
);

// ── Badge Award Endpoints ───────────────────────────────

// GET /api/badges/:id/awards — all awards for a specific badge
router.get(
  "/:id/awards",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT ba.id, ba.badge_id, ba.student_id, ba.awarded_by, ba.note, ba.school_id, ba.created_at,
                b.name AS badge_name, s.name AS student_name
         FROM badge_awards ba
         JOIN badges b ON b.id = ba.badge_id
         JOIN students s ON s.id = ba.student_id
         WHERE ba.badge_id = ? AND ba.school_id = ?
         ORDER BY ba.created_at DESC`,
      )
      .all(req.params.id, req.user.school_id) as BadgeAwardRow[];
    res.json({ status: "success", data: rows });
  }),
);

// POST /api/badges/:id/award — award a badge to a student
router.post(
  "/:id/award",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const badge = db
      .prepare("SELECT id FROM badges WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!badge) return next(new AppError("Badge not found", 404));

    const { student_id, note } = req.body as {
      student_id: string;
      note?: string;
    };
    if (!student_id) return next(new AppError("student_id is required", 400));

    const student = db
      .prepare("SELECT id FROM students WHERE id = ? AND school_id = ?")
      .get(student_id, req.user.school_id);
    if (!student) return next(new AppError("Student not found", 404));

    const id = uuidv4();
    db.prepare(
      "INSERT INTO badge_awards (id, badge_id, student_id, awarded_by, note, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      req.params.id,
      student_id,
      req.user.id,
      note || null,
      req.user.school_id,
    );
    emitToSchool(req.user.school_id, "badge-award:created", {
      id,
      badge_id: req.params.id,
      student_id,
      action: "created",
    });

    res.status(201).json({ status: "success", data: { id } });
  }),
);

// DELETE /api/badges/awards/:awardId — revoke a badge award
router.delete(
  "/awards/:awardId",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id, badge_id, student_id FROM badge_awards WHERE id = ? AND school_id = ?")
      .get(req.params.awardId, req.user.school_id) as
      | BadgeAwardIdentityRow
      | undefined;
    if (!existing) return next(new AppError("Award not found", 404));
    db.prepare("DELETE FROM badge_awards WHERE id = ? AND school_id = ?").run(
      req.params.awardId,
      req.user.school_id,
    );
    emitToSchool(req.user.school_id, "badge-award:deleted", {
      id: existing.id,
      badge_id: existing.badge_id,
      student_id: existing.student_id,
      action: "deleted",
    });
    res.json({ status: "success", message: "Award revoked" });
  }),
);

export default router;
