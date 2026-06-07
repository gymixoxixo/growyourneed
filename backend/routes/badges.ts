import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminBadge,
  AdminBadgeAward,
  AdminBadgeAwardResult,
  AdminBadgeCreatePayload,
  AdminBadgeLeaderboardEntry,
  AdminBadgeUpdatePayload,
} from "../../shared/admin-credentials";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  badgeAwardDeleteSchema,
  badgeAwardSchema,
  badgeCreateSchema,
  badgeIdSchema,
  badgeLeaderboardSchema,
  badgeListSchema,
  badgeUpdateSchema,
} from "../validations";

const BADGE_COLUMNS =
  "id, name, description, icon, criteria, school_id, created_at, updated_at";

interface BadgeIdentityRow {
  id: string;
}

interface BadgeAwardIdentityRow {
  id: string;
  badge_id: string;
  student_id: string;
}

interface CountRow {
  count: number;
}

type AdminBadgeUpdateBody = Omit<AdminBadgeUpdatePayload, "id">;

const router = Router();
router.use(protect);

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped credential access required", 403);
  }
  return req.user.school_id;
}

function nullableText(value: string | undefined) {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function ensureBadge(id: string, schoolId: string) {
  const badge = db
    .prepare("SELECT id FROM badges WHERE id = ? AND school_id = ?")
    .get(id, schoolId) as BadgeIdentityRow | undefined;
  if (!badge) {
    throw new AppError("Badge not found", 404);
  }
  return badge;
}

function ensureStudent(id: string, schoolId: string) {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND school_id = ?")
    .get(id, schoolId) as BadgeIdentityRow | undefined;
  if (!student) {
    throw new AppError("Student not found", 404);
  }
  return student;
}

router.get(
  "/",
  restrictTo("admin"),
  validate(badgeListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    let query = `SELECT ${BADGE_COLUMNS} FROM badges WHERE school_id = ?`;
    const params: string[] = [schoolId];
    if (search.length > 0) {
      query += " AND name LIKE ?";
      params.push(`%${search}%`);
    }
    query += " ORDER BY name ASC";
    const data = db.prepare(query).all(...params) as AdminBadge[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/leaderboard",
  restrictTo("admin"),
  validate(badgeLeaderboardSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = db
      .prepare(
        `SELECT ba.student_id, s.name AS student_name, COUNT(*) AS badge_count
         FROM badge_awards ba
         JOIN students s ON s.id = ba.student_id AND s.school_id = ba.school_id
         WHERE ba.school_id = ?
         GROUP BY ba.student_id, s.name
         ORDER BY badge_count DESC, s.name ASC
         LIMIT 50`,
      )
      .all(schoolId) as AdminBadgeLeaderboardEntry[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  restrictTo("admin"),
  validate(badgeIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = db
      .prepare(`SELECT ${BADGE_COLUMNS} FROM badges WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as AdminBadge | undefined;
    if (!data) {
      throw new AppError("Badge not found", 404);
    }
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(badgeCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { name, description, icon, criteria } =
      req.body as AdminBadgeCreatePayload;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO badges (
        id, name, description, icon, criteria, school_id
      ) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      name.trim(),
      nullableText(description) ?? null,
      nullableText(icon) ?? null,
      nullableText(criteria) ?? null,
      schoolId,
    );
    const data = db
      .prepare(`SELECT ${BADGE_COLUMNS} FROM badges WHERE id = ? AND school_id = ?`)
      .get(id, schoolId) as AdminBadge;
    emitToSchool(schoolId, "badge:created", { id, action: "created" });
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(badgeUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare(`SELECT ${BADGE_COLUMNS} FROM badges WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as AdminBadge | undefined;
    if (!existing) {
      throw new AppError("Badge not found", 404);
    }
    const body = req.body as AdminBadgeUpdateBody;
    const description = nullableText(body.description);
    const icon = nullableText(body.icon);
    const criteria = nullableText(body.criteria);

    db.prepare(
      `UPDATE badges
       SET name = ?,
           description = ?,
           icon = ?,
           criteria = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      body.name?.trim() ?? existing.name,
      description === undefined ? existing.description : description,
      icon === undefined ? existing.icon : icon,
      criteria === undefined ? existing.criteria : criteria,
      req.params.id,
      schoolId,
    );
    const data = db
      .prepare(`SELECT ${BADGE_COLUMNS} FROM badges WHERE id = ? AND school_id = ?`)
      .get(req.params.id, schoolId) as AdminBadge;
    emitToSchool(schoolId, "badge:updated", {
      id: req.params.id,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  validate(badgeIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    ensureBadge(req.params.id, schoolId);
    const awardCount = db
      .prepare("SELECT COUNT(*) AS count FROM badge_awards WHERE badge_id = ? AND school_id = ?")
      .get(req.params.id, schoolId) as CountRow;
    if (awardCount.count > 0) {
      throw new AppError("Badge has awards and cannot be deleted", 409);
    }
    db.prepare("DELETE FROM badges WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    emitToSchool(schoolId, "badge:deleted", {
      id: req.params.id,
      action: "deleted",
    });
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

router.get(
  "/:id/awards",
  restrictTo("admin"),
  validate(badgeIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    ensureBadge(req.params.id, schoolId);
    const data = db
      .prepare(
        `SELECT ba.id,
                ba.badge_id,
                ba.student_id,
                ba.awarded_by,
                ba.note,
                ba.school_id,
                ba.created_at,
                b.name AS badge_name,
                s.name AS student_name
         FROM badge_awards ba
         JOIN badges b ON b.id = ba.badge_id AND b.school_id = ba.school_id
         JOIN students s ON s.id = ba.student_id AND s.school_id = ba.school_id
         WHERE ba.badge_id = ? AND ba.school_id = ?
         ORDER BY ba.created_at DESC`,
      )
      .all(req.params.id, schoolId) as AdminBadgeAward[];
    res.json({ status: "success", data });
  }),
);

router.post(
  "/:id/award",
  restrictTo("admin", "teacher"),
  validate(badgeAwardSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    ensureBadge(req.params.id, schoolId);
    const { student_id, note } = req.body as {
      student_id: string;
      note?: string;
    };
    ensureStudent(student_id, schoolId);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO badge_awards (
        id, badge_id, student_id, awarded_by, note, school_id
      ) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(id, req.params.id, student_id, req.user.id, nullableText(note) ?? null, schoolId);
    emitToSchool(schoolId, "badge-award:created", {
      id,
      badge_id: req.params.id,
      student_id,
      action: "created",
    });

    const data: AdminBadgeAwardResult = { id };
    res.status(201).json({ status: "success", data });
  }),
);

router.delete(
  "/awards/:awardId",
  restrictTo("admin"),
  validate(badgeAwardDeleteSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare(
        `SELECT id, badge_id, student_id
         FROM badge_awards
         WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.awardId, schoolId) as BadgeAwardIdentityRow | undefined;
    if (!existing) {
      throw new AppError("Award not found", 404);
    }
    db.prepare("DELETE FROM badge_awards WHERE id = ? AND school_id = ?").run(
      req.params.awardId,
      schoolId,
    );
    emitToSchool(schoolId, "badge-award:deleted", {
      id: existing.id,
      badge_id: existing.badge_id,
      student_id: existing.student_id,
      action: "deleted",
    });
    res.json({ status: "success", data: { id: req.params.awardId } });
  }),
);

export default router;
