import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import type {
  AdminBadge,
  AdminBadgeAward,
  AdminBadgeAwardResult,
  AdminBadgeLeaderboardEntry,
} from "../../shared/admin-credentials";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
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

const BADGE_COLUMNS = "id, name, description, icon, criteria, school_id, created_at, updated_at";

interface BadgeIdentityRow {
  id: string;
}

interface BadgeAwardIdentityRow {
  id: string;
  badge_id: string;
  student_id: string;
}

interface CountRow {
  count: NumericValue;
}

interface DbBadgeLeaderboardEntry extends Omit<AdminBadgeLeaderboardEntry, "badge_count"> {
  badge_count: NumericValue;
}

type NumericValue = number | string;
type BadgeListQuery = NonNullable<z.infer<typeof badgeListSchema>["query"]>;
type BadgeCreateBody = z.infer<typeof badgeCreateSchema>["body"];
type BadgeUpdateBody = z.infer<typeof badgeUpdateSchema>["body"];
type BadgeAwardBody = z.infer<typeof badgeAwardSchema>["body"];

const router = Router();
router.use(protect);

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped credential access required", 403);
  }
  return req.user.school_id;
}

function nullableText(value: string | undefined) {
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toNumber(value: NumericValue): number {
  return typeof value === "number" ? value : Number(value);
}

function normalizeLeaderboardEntry(row: DbBadgeLeaderboardEntry): AdminBadgeLeaderboardEntry {
  return {
    ...row,
    badge_count: toNumber(row.badge_count),
  };
}

function parseBadgeList(req: AuthRequest): BadgeListQuery {
  return (
    badgeListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseBadgeCreate(req: AuthRequest): BadgeCreateBody {
  return badgeCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseBadgeUpdate(req: AuthRequest): BadgeUpdateBody {
  return badgeUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseBadgeAward(req: AuthRequest): BadgeAwardBody {
  return badgeAwardSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

async function getBadge(id: string, schoolId: string): Promise<AdminBadge | undefined> {
  return qGet<AdminBadge>(`SELECT ${BADGE_COLUMNS} FROM badges WHERE id = ? AND school_id = ?`, [
    id,
    schoolId,
  ]);
}

async function ensureBadge(id: string, schoolId: string) {
  const badge = await qGet<BadgeIdentityRow>(
    "SELECT id FROM badges WHERE id = ? AND school_id = ?",
    [id, schoolId],
  );
  if (!badge) {
    throw new AppError("Badge not found", 404);
  }
  return badge;
}

async function ensureStudent(id: string, schoolId: string) {
  const student = await qGet<BadgeIdentityRow>(
    "SELECT id FROM students WHERE id = ? AND school_id = ?",
    [id, schoolId],
  );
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
    const filters = parseBadgeList(req);
    const search = filters.search?.trim() ?? "";
    let query = `SELECT ${BADGE_COLUMNS} FROM badges WHERE school_id = ?`;
    const params: string[] = [schoolId];
    if (search.length > 0) {
      query += " AND name LIKE ?";
      params.push(`%${search}%`);
    }
    query += " ORDER BY name ASC";
    const data = await qAll<AdminBadge>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/leaderboard",
  restrictTo("admin"),
  validate(badgeLeaderboardSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const rows = await qAll<DbBadgeLeaderboardEntry>(
      `SELECT ba.student_id, s.name AS student_name, COUNT(*) AS badge_count
       FROM badge_awards ba
       JOIN students s ON s.id = ba.student_id AND s.school_id = ba.school_id
       WHERE ba.school_id = ?
       GROUP BY ba.student_id, s.name
       ORDER BY badge_count DESC, s.name ASC
       LIMIT 50`,
      [schoolId],
    );
    const data = rows.map(normalizeLeaderboardEntry);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  restrictTo("admin"),
  validate(badgeIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getBadge(req.params.id, schoolId);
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
    const { name, description, icon, criteria } = parseBadgeCreate(req);
    const id = uuidv4();
    await qRun(
      `INSERT INTO badges (
        id, name, description, icon, criteria, school_id
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        name.trim(),
        nullableText(description) ?? null,
        nullableText(icon) ?? null,
        nullableText(criteria) ?? null,
        schoolId,
      ],
    );
    const data = await getBadge(id, schoolId);
    if (!data) throw new AppError("Created badge could not be loaded", 500);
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
    const existing = await getBadge(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Badge not found", 404);
    }
    const body = parseBadgeUpdate(req);
    const description = nullableText(body.description);
    const icon = nullableText(body.icon);
    const criteria = nullableText(body.criteria);

    await qRun(
      `UPDATE badges
       SET name = ?,
           description = ?,
           icon = ?,
           criteria = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        body.name?.trim() ?? existing.name,
        description === undefined ? existing.description : description,
        icon === undefined ? existing.icon : icon,
        criteria === undefined ? existing.criteria : criteria,
        req.params.id,
        schoolId,
      ],
    );
    const data = await getBadge(req.params.id, schoolId);
    if (!data) throw new AppError("Updated badge could not be loaded", 500);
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
    await ensureBadge(req.params.id, schoolId);
    const awardCount = await qGet<CountRow>(
      "SELECT COUNT(*) AS count FROM badge_awards WHERE badge_id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (toNumber(awardCount?.count ?? 0) > 0) {
      throw new AppError("Badge has awards and cannot be deleted", 409);
    }
    await qRun("DELETE FROM badges WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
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
    await ensureBadge(req.params.id, schoolId);
    const data = await qAll<AdminBadgeAward>(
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
      [req.params.id, schoolId],
    );
    res.json({ status: "success", data });
  }),
);

router.post(
  "/:id/award",
  restrictTo("admin", "teacher"),
  validate(badgeAwardSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await ensureBadge(req.params.id, schoolId);
    const { student_id, note } = parseBadgeAward(req);
    await ensureStudent(student_id, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO badge_awards (
        id, badge_id, student_id, awarded_by, note, school_id
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, req.params.id, student_id, req.user.id, nullableText(note) ?? null, schoolId],
    );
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
    const existing = await qGet<BadgeAwardIdentityRow>(
      `SELECT id, badge_id, student_id
       FROM badge_awards
       WHERE id = ? AND school_id = ?`,
      [req.params.awardId, schoolId],
    );
    if (!existing) {
      throw new AppError("Award not found", 404);
    }
    await qRun("DELETE FROM badge_awards WHERE id = ? AND school_id = ?", [
      req.params.awardId,
      schoolId,
    ]);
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
