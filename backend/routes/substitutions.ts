import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminSubstitution,
  AdminSubstitutionCreatePayload,
  AdminSubstitutionUpdatePayload,
} from "../../shared/admin-substitutions";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  substitutionCreateSchema,
  substitutionIdSchema,
  substitutionListSchema,
  substitutionUpdateSchema,
} from "../validations";

const SUBSTITUTION_COLUMNS = `
  s.id,
  s.original_teacher_id,
  s.substitute_teacher_id,
  s.course_id,
  s.date,
  s.start_time,
  s.end_time,
  s.reason,
  s.status,
  s.school_id,
  s.created_at,
  s.updated_at,
  ot.name AS original_teacher_name,
  st.name AS substitute_teacher_name,
  c.name AS course_name,
  c.code AS course_code
`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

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

function getSubstitution(id: string, schoolId: string) {
  return db
    .prepare(
      `SELECT ${SUBSTITUTION_COLUMNS}
       FROM substitutions s
       INNER JOIN users ot
         ON ot.id = s.original_teacher_id
        AND ot.school_id = s.school_id
       LEFT JOIN users st
         ON st.id = s.substitute_teacher_id
        AND st.school_id = s.school_id
       LEFT JOIN courses c
         ON c.id = s.course_id
        AND c.school_id = s.school_id
       WHERE s.id = ? AND s.school_id = ?`,
    )
    .get(id, schoolId) as AdminSubstitution | undefined;
}

function assertTeacherBelongsToSchool(
  teacherId: string,
  schoolId: string,
  label: string,
) {
  const teacher = db
    .prepare(
      "SELECT id FROM users WHERE id = ? AND school_id = ? AND role = 'teacher'",
    )
    .get(teacherId, schoolId) as { id: string } | undefined;
  if (!teacher) {
    throw new AppError(`${label} not found`, 404);
  }
}

function assertCourseBelongsToSchool(courseId: string, schoolId: string) {
  const course = db
    .prepare("SELECT id FROM courses WHERE id = ? AND school_id = ?")
    .get(courseId, schoolId) as { id: string } | undefined;
  if (!course) {
    throw new AppError("Course not found", 404);
  }
}

router.get(
  "/",
  validate(substitutionListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const date = typeof req.query.date === "string" ? req.query.date : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const originalTeacherId =
      typeof req.query.original_teacher_id === "string"
        ? req.query.original_teacher_id
        : "";
    const substituteTeacherId =
      typeof req.query.substitute_teacher_id === "string"
        ? req.query.substitute_teacher_id
        : "";

    let sql = `SELECT ${SUBSTITUTION_COLUMNS}
               FROM substitutions s
               INNER JOIN users ot
                 ON ot.id = s.original_teacher_id
                AND ot.school_id = s.school_id
               LEFT JOIN users st
                 ON st.id = s.substitute_teacher_id
                AND st.school_id = s.school_id
               LEFT JOIN courses c
                 ON c.id = s.course_id
                AND c.school_id = s.school_id
               WHERE s.school_id = ?`;
    const params: string[] = [schoolId];

    if (date) {
      sql += " AND s.date = ?";
      params.push(date);
    }
    if (status) {
      sql += " AND s.status = ?";
      params.push(status);
    }
    if (originalTeacherId) {
      sql += " AND s.original_teacher_id = ?";
      params.push(originalTeacherId);
    }
    if (substituteTeacherId) {
      sql += " AND s.substitute_teacher_id = ?";
      params.push(substituteTeacherId);
    }

    sql += " ORDER BY s.date DESC, s.start_time ASC";
    const substitutions = db.prepare(sql).all(...params) as AdminSubstitution[];
    res.json({ status: "success", data: substitutions });
  }),
);

router.get(
  "/:id",
  validate(substitutionIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const substitution = getSubstitution(req.params.id, schoolId);
    if (!substitution) {
      throw new AppError("Substitution not found", 404);
    }
    res.json({ status: "success", data: substitution });
  }),
);

router.post(
  "/",
  validate(substitutionCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      original_teacher_id,
      substitute_teacher_id,
      course_id,
      date,
      start_time,
      end_time,
      reason,
      status,
    } = req.body as AdminSubstitutionCreatePayload;

    assertTeacherBelongsToSchool(
      original_teacher_id,
      schoolId,
      "Original teacher",
    );
    assertTeacherBelongsToSchool(
      substitute_teacher_id,
      schoolId,
      "Substitute teacher",
    );
    if (course_id) {
      assertCourseBelongsToSchool(course_id, schoolId);
    }

    const id = uuidv4();
    db.prepare(
      `INSERT INTO substitutions (
         id,
         original_teacher_id,
         substitute_teacher_id,
         course_id,
         date,
         start_time,
         end_time,
         reason,
         status,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      original_teacher_id,
      substitute_teacher_id,
      course_id ?? null,
      date,
      start_time,
      end_time,
      normalizeOptionalText(reason),
      status ?? "pending",
      schoolId,
    );

    const substitution = getSubstitution(id, schoolId);
    if (!substitution) {
      throw new AppError("Substitution could not be loaded", 500);
    }
    res.status(201).json({ status: "success", data: substitution });
  }),
);

router.put(
  "/:id",
  validate(substitutionUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getSubstitution(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Substitution not found", 404);
    }

    const body = req.body as Omit<AdminSubstitutionUpdatePayload, "id">;
    const originalTeacherId =
      body.original_teacher_id ?? existing.original_teacher_id;
    const substituteTeacherId =
      body.substitute_teacher_id ?? existing.substitute_teacher_id;
    const courseId =
      body.course_id === undefined ? existing.course_id : body.course_id;

    if (body.original_teacher_id !== undefined) {
      assertTeacherBelongsToSchool(
        body.original_teacher_id,
        schoolId,
        "Original teacher",
      );
    }
    if (body.substitute_teacher_id !== undefined) {
      assertTeacherBelongsToSchool(
        body.substitute_teacher_id,
        schoolId,
        "Substitute teacher",
      );
    }
    if (body.course_id) {
      assertCourseBelongsToSchool(body.course_id, schoolId);
    }

    db.prepare(
      `UPDATE substitutions
       SET original_teacher_id = ?,
           substitute_teacher_id = ?,
           course_id = ?,
           date = ?,
           start_time = ?,
           end_time = ?,
           reason = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      originalTeacherId,
      substituteTeacherId,
      courseId,
      body.date ?? existing.date,
      body.start_time ?? existing.start_time,
      body.end_time ?? existing.end_time,
      body.reason === undefined
        ? existing.reason
        : normalizeOptionalText(body.reason),
      body.status ?? existing.status,
      req.params.id,
      schoolId,
    );

    const updated = getSubstitution(req.params.id, schoolId);
    if (!updated) {
      throw new AppError("Substitution could not be loaded", 500);
    }
    res.json({ status: "success", data: updated });
  }),
);

router.delete(
  "/:id",
  validate(substitutionIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getSubstitution(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Substitution not found", 404);
    }

    db.prepare("DELETE FROM substitutions WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
