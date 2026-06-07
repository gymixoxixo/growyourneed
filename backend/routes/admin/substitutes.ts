import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminAvailableSubstitute,
  AdminSubstituteAssignPayload,
  AdminSubstituteRequest,
  AdminSubstituteRequestCreatePayload,
  AdminSubstituteRequestRow,
} from "../../../shared/admin-substitutes";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  substituteAssignSchema,
  substituteAvailableSchema,
  substituteCreateSchema,
  substituteIdSchema,
  substituteListSchema,
} from "../../validations";

const SUBSTITUTE_REQUEST_COLUMNS = `
  sr.id, sr.teacher_id, sr.request_date, sr.class_ids_json, sr.reason,
  sr.notes, sr.substitute_id, sr.status, sr.school_id, sr.created_at,
  sr.updated_at, t.name AS teacher_name, s.name AS substitute_name
`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function normalizeOptionalText(value: string | undefined) {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function decodeClassIds(classIdsJson: string) {
  try {
    const parsed = JSON.parse(classIdsJson);
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : [];
  } catch (error) {
    if (error instanceof SyntaxError) {
      return [];
    }
    throw error;
  }
}

function mapSubstituteRequest(
  row: AdminSubstituteRequestRow,
): AdminSubstituteRequest {
  return {
    ...row,
    class_ids: decodeClassIds(row.class_ids_json),
  };
}

function getSubstituteRequest(id: string, schoolId: string) {
  const row = db
    .prepare(
      `SELECT ${SUBSTITUTE_REQUEST_COLUMNS}
       FROM substitute_requests sr
       INNER JOIN users t
         ON t.id = sr.teacher_id
        AND t.school_id = sr.school_id
       LEFT JOIN users s
         ON s.id = sr.substitute_id
        AND s.school_id = sr.school_id
       WHERE sr.id = ? AND sr.school_id = ?`,
    )
    .get(id, schoolId) as AdminSubstituteRequestRow | undefined;
  return row ? mapSubstituteRequest(row) : undefined;
}

function assertTeacherBelongsToSchool(teacherId: string, schoolId: string) {
  const teacher = db
    .prepare(
      "SELECT id FROM users WHERE id = ? AND school_id = ? AND role = 'teacher'",
    )
    .get(teacherId, schoolId) as { id: string } | undefined;
  if (!teacher) {
    throw new AppError("Teacher not found", 404);
  }
}

function assertSubstituteBelongsToSchool(substituteId: string, schoolId: string) {
  const substitute = db
    .prepare(
      "SELECT id FROM users WHERE id = ? AND school_id = ? AND role IN ('teacher','staff')",
    )
    .get(substituteId, schoolId) as { id: string } | undefined;
  if (!substitute) {
    throw new AppError("Substitute user not found", 404);
  }
}

function assertClassesBelongToSchool(classIds: string[], schoolId: string) {
  const uniqueClassIds = [...new Set(classIds)];
  const placeholders = uniqueClassIds.map(() => "?").join(", ");
  const rows = db
    .prepare(
      `SELECT id FROM classes WHERE school_id = ? AND id IN (${placeholders})`,
    )
    .all(schoolId, ...uniqueClassIds) as Array<{ id: string }>;
  if (rows.length !== uniqueClassIds.length) {
    throw new AppError("One or more classes were not found", 404);
  }
  return uniqueClassIds;
}

router.get(
  "/",
  validate(substituteListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const date = typeof req.query.date === "string" ? req.query.date : "";

    let sql = `SELECT ${SUBSTITUTE_REQUEST_COLUMNS}
               FROM substitute_requests sr
               INNER JOIN users t
                 ON t.id = sr.teacher_id
                AND t.school_id = sr.school_id
               LEFT JOIN users s
                 ON s.id = sr.substitute_id
                AND s.school_id = sr.school_id
               WHERE sr.school_id = ?`;
    const params: string[] = [schoolId];

    if (status) {
      sql += " AND sr.status = ?";
      params.push(status);
    }
    if (date) {
      sql += " AND sr.request_date = ?";
      params.push(date);
    }

    sql += " ORDER BY sr.request_date DESC, sr.created_at DESC";
    const rows = db.prepare(sql).all(...params) as AdminSubstituteRequestRow[];
    const requests = rows.map(mapSubstituteRequest);
    res.json({ status: "success", data: requests });
  }),
);

router.get(
  "/available",
  validate(substituteAvailableSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const date = typeof req.query.date === "string" ? req.query.date : "";

    let sql = `SELECT id, name, email, role
               FROM users
               WHERE school_id = ?
                 AND role IN ('teacher','staff')`;
    const params: string[] = [schoolId];
    if (date) {
      sql += ` AND id NOT IN (
                 SELECT substitute_id
                 FROM substitute_requests
                 WHERE request_date = ?
                   AND school_id = ?
                   AND substitute_id IS NOT NULL
               )`;
      params.push(date, schoolId);
    }
    sql += " ORDER BY name";
    const available = db.prepare(sql).all(...params) as AdminAvailableSubstitute[];
    res.json({ status: "success", data: available });
  }),
);

router.post(
  "/",
  validate(substituteCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { teacher_id, request_date, class_ids, reason, notes } =
      req.body as AdminSubstituteRequestCreatePayload;

    assertTeacherBelongsToSchool(teacher_id, schoolId);
    const scopedClassIds = assertClassesBelongToSchool(class_ids, schoolId);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO substitute_requests (
         id, teacher_id, request_date, class_ids_json, reason, notes, status,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, 'open', ?)`,
    ).run(
      id,
      teacher_id,
      request_date,
      JSON.stringify(scopedClassIds),
      normalizeOptionalText(reason),
      normalizeOptionalText(notes),
      schoolId,
    );

    const request = getSubstituteRequest(id, schoolId);
    if (!request) throw new AppError("Substitute request could not be loaded", 500);
    res.status(201).json({ status: "success", data: request });
  }),
);

router.patch(
  "/:id/assign",
  validate(substituteAssignSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { substitute_id } = req.body as Omit<
      AdminSubstituteAssignPayload,
      "id"
    >;
    const request = getSubstituteRequest(req.params.id, schoolId);
    if (!request) throw new AppError("Request not found", 404);
    assertSubstituteBelongsToSchool(substitute_id, schoolId);

    db.prepare(
      `UPDATE substitute_requests
       SET substitute_id = ?, status = 'filled', updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(substitute_id, req.params.id, schoolId);

    const updated = getSubstituteRequest(req.params.id, schoolId);
    if (!updated) throw new AppError("Substitute request could not be loaded", 500);
    res.json({ status: "success", data: updated });
  }),
);

router.patch(
  "/:id/cancel",
  validate(substituteIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const request = getSubstituteRequest(req.params.id, schoolId);
    if (!request) throw new AppError("Request not found", 404);

    db.prepare(
      `UPDATE substitute_requests
       SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(req.params.id, schoolId);

    const updated = getSubstituteRequest(req.params.id, schoolId);
    if (!updated) throw new AppError("Substitute request could not be loaded", 500);
    res.json({ status: "success", data: updated });
  }),
);

export default router;
