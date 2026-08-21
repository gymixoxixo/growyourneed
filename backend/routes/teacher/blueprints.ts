import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface BlueprintRow {
  id: string;
  teacher_id: string;
  title: string;
  description: string | null;
  subject: string | null;
  grade_level: string | null;
  academic_year: string | null;
  units_json: string;
  lessons_json: string;
  is_shared: number;
  status: "draft" | "shared" | "archived";
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface BlueprintListRow extends BlueprintRow {
  author_name: string | null;
}

interface BlueprintPayload {
  title?: string;
  description?: string;
  subject?: string;
  grade_level?: string;
  academic_year?: string;
  units_json?: string;
  lessons?: unknown[];
  status?: string;
  is_shared?: boolean;
}

type BlueprintStatus = BlueprintRow["status"];

const blueprintStatuses = new Set<BlueprintStatus>(["draft", "shared", "archived"]);
const BLUEPRINT_COLUMNS = `id,
  teacher_id,
  title,
  description,
  subject,
  grade_level,
  academic_year,
  COALESCE(NULLIF(units_json, ''), lessons_json, '[]') AS units_json,
  COALESCE(NULLIF(lessons_json, ''), units_json, '[]') AS lessons_json,
  CASE WHEN status = 'shared' THEN 1 ELSE COALESCE(is_shared, 0) END AS is_shared,
  status,
  school_id,
  created_at,
  updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("teacher"));

function requireTeacherBlueprintSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped blueprint access required", 403);
  }

  return req.user.school_id;
}

function normalizeBlueprintStatus(status: string | undefined, isShared: boolean | undefined) {
  const nextStatus = isShared === true ? "shared" : status || "draft";
  if (!blueprintStatuses.has(nextStatus as BlueprintStatus)) {
    throw new AppError("Invalid blueprint status", 400);
  }

  return nextStatus as BlueprintStatus;
}

function getBlueprintUnitsJson(payload: BlueprintPayload, fallback = "[]"): string {
  if (typeof payload.units_json === "string") {
    return payload.units_json;
  }

  if (payload.lessons !== undefined) {
    return JSON.stringify(payload.lessons);
  }

  return fallback;
}

async function getAccessibleBlueprint(
  blueprintId: string,
  teacherId: string,
  schoolId: string,
): Promise<BlueprintRow> {
  const blueprint = await qGet<BlueprintRow>(
    `SELECT ${BLUEPRINT_COLUMNS}
       FROM curriculum_blueprints
       WHERE id = ?
         AND school_id = ?
         AND (teacher_id = ? OR is_shared = 1 OR status = 'shared')
       LIMIT 1`,
    [blueprintId, schoolId, teacherId],
  );

  if (!blueprint) {
    throw new AppError("Blueprint not found", 404);
  }

  return blueprint;
}

async function getOwnedBlueprint(
  blueprintId: string,
  teacherId: string,
  schoolId: string,
): Promise<BlueprintRow> {
  const blueprint = await qGet<BlueprintRow>(
    `SELECT ${BLUEPRINT_COLUMNS}
       FROM curriculum_blueprints
       WHERE id = ?
         AND teacher_id = ?
         AND school_id = ?
       LIMIT 1`,
    [blueprintId, teacherId, schoolId],
  );

  if (!blueprint) {
    throw new AppError("Blueprint not found", 404);
  }

  return blueprint;
}

// GET /api/teacher/blueprints — own + shared from school
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherBlueprintSchoolId(req);
    const blueprints = await qAll<BlueprintListRow>(
      `SELECT b.id,
              b.teacher_id,
              b.title,
              b.description,
              b.subject,
              b.grade_level,
              b.academic_year,
              COALESCE(NULLIF(b.units_json, ''), b.lessons_json, '[]') AS units_json,
              COALESCE(NULLIF(b.lessons_json, ''), b.units_json, '[]') AS lessons_json,
              CASE WHEN b.status = 'shared' THEN 1 ELSE COALESCE(b.is_shared, 0) END AS is_shared,
              b.status,
              b.school_id,
              b.created_at,
              b.updated_at,
              u.name AS author_name
         FROM curriculum_blueprints b
         LEFT JOIN users u ON u.id = b.teacher_id
         WHERE (b.teacher_id = ? OR b.is_shared = 1 OR b.status = 'shared')
           AND b.school_id = ?
         ORDER BY b.updated_at DESC`,
      [req.user.id, schoolId],
    );
    res.json({ status: "success", data: blueprints });
  }),
);

// GET /api/teacher/blueprints/:id
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherBlueprintSchoolId(req);
    const blueprint = await getAccessibleBlueprint(req.params.id, req.user.id, schoolId);
    res.json({ status: "success", data: blueprint });
  }),
);

// POST /api/teacher/blueprints
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherBlueprintSchoolId(req);
    const payload = req.body as BlueprintPayload;
    const title = payload.title?.trim();
    if (!title) throw new AppError("title is required", 400);
    const status = normalizeBlueprintStatus(payload.status, payload.is_shared);
    const unitsJson = getBlueprintUnitsJson(payload);
    const id = uuidv4();

    await qRun(
      `INSERT INTO curriculum_blueprints (
         id,
         teacher_id,
         title,
         description,
         subject,
         grade_level,
         academic_year,
         units_json,
         lessons_json,
         is_shared,
         status,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.user.id,
        title,
        payload.description ?? null,
        payload.subject ?? null,
        payload.grade_level ?? null,
        payload.academic_year ?? null,
        unitsJson,
        unitsJson,
        status === "shared" ? 1 : 0,
        status,
        schoolId,
      ],
    );
    const bp = await getOwnedBlueprint(id, req.user.id, schoolId);
    res.status(201).json({ status: "success", data: bp });
  }),
);

// PUT /api/teacher/blueprints/:id
router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherBlueprintSchoolId(req);
    const existing = await getOwnedBlueprint(req.params.id, req.user.id, schoolId);
    const payload = req.body as BlueprintPayload;
    const nextStatus =
      payload.status !== undefined || payload.is_shared !== undefined
        ? normalizeBlueprintStatus(
            payload.status ?? (payload.is_shared === false ? "draft" : existing.status),
            payload.is_shared,
          )
        : existing.status;
    const unitsJson = getBlueprintUnitsJson(payload, existing.units_json);

    await qRun(
      `UPDATE curriculum_blueprints
          SET title = ?,
              description = ?,
              subject = ?,
              grade_level = ?,
              academic_year = ?,
              units_json = ?,
              lessons_json = ?,
              is_shared = ?,
              status = ?,
              updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
          AND teacher_id = ?
          AND school_id = ?`,
      [
        payload.title?.trim() || existing.title,
        payload.description ?? existing.description,
        payload.subject ?? existing.subject,
        payload.grade_level ?? existing.grade_level,
        payload.academic_year ?? existing.academic_year,
        unitsJson,
        unitsJson,
        nextStatus === "shared" ? 1 : 0,
        nextStatus,
        req.params.id,
        req.user.id,
        schoolId,
      ],
    );
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/teacher/blueprints/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTeacherBlueprintSchoolId(req);
    await getOwnedBlueprint(req.params.id, req.user.id, schoolId);
    await qRun(
      "DELETE FROM curriculum_blueprints WHERE id = ? AND teacher_id = ? AND school_id = ?",
      [req.params.id, req.user.id, schoolId],
    );
    res.json({ status: "success", data: null });
  }),
);

export default router;
