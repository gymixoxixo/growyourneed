import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  adminClassDefaultCapacity,
  type AdminClassRecord,
} from "../../shared/admin-classes";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  classCreateSchema,
  classIdSchema,
  classListSchema,
  classUpdateSchema,
} from "../validations";

interface CourseRefRow {
  id: string;
}

interface ExistingClassRow {
  id: string;
}

const CLASS_SELECT = `cl.id, cl.course_id, cl.room, cl.schedule,
  cl.capacity, cl.school_id, cl.created_at, cl.updated_at,
  c.name AS course_name, c.code AS course_code`;

const CLASS_JOINS = `FROM classes cl
  LEFT JOIN courses c ON cl.course_id = c.id AND cl.school_id = c.school_id`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireAdminClassSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped class access required", 403);
  }
  return req.user.school_id;
}

function normalizeOptionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function ensureCourse(courseId: string, schoolId: string) {
  const course = db
    .prepare("SELECT id FROM courses WHERE id = ? AND school_id = ?")
    .get(courseId, schoolId) as CourseRefRow | undefined;

  if (!course) {
    throw new AppError("Course not found", 404);
  }
}

function selectClass(
  id: string,
  schoolId: string,
): AdminClassRecord | undefined {
  return db
    .prepare(
      `SELECT ${CLASS_SELECT}
       ${CLASS_JOINS}
       WHERE cl.id = ? AND cl.school_id = ?`,
    )
    .get(id, schoolId) as AdminClassRecord | undefined;
}

function ensureClass(id: string, schoolId: string) {
  const existing = db
    .prepare("SELECT id FROM classes WHERE id = ? AND school_id = ?")
    .get(id, schoolId) as ExistingClassRow | undefined;

  if (!existing) {
    throw new AppError("Class not found", 404);
  }
}

router.get(
  "/",
  validate(classListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAdminClassSchoolId(req);
    const data = db
      .prepare(
        `SELECT ${CLASS_SELECT}
         ${CLASS_JOINS}
         WHERE cl.school_id = ?
         ORDER BY cl.created_at DESC`,
      )
      .all(schoolId) as AdminClassRecord[];

    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(classIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAdminClassSchoolId(req);
    const data = selectClass(req.params.id, schoolId);
    if (!data) return next(new AppError("Class not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(classCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAdminClassSchoolId(req);
    const { course_id, capacity } = req.body as {
      course_id: string;
      capacity?: number;
    };
    ensureCourse(course_id, schoolId);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO classes (
        id, course_id, room, schedule, capacity, school_id
      ) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      course_id,
      normalizeOptionalText(req.body.room),
      normalizeOptionalText(req.body.schedule),
      capacity ?? adminClassDefaultCapacity,
      schoolId,
    );

    const data = selectClass(id, schoolId);
    if (!data) {
      throw new AppError("Class not found", 404);
    }
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(classUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAdminClassSchoolId(req);
    ensureClass(req.params.id, schoolId);

    if (typeof req.body.course_id === "string") {
      ensureCourse(req.body.course_id, schoolId);
    }

    db.prepare(
      `UPDATE classes
          SET course_id = CASE WHEN ? THEN ? ELSE course_id END,
              room = CASE WHEN ? THEN ? ELSE room END,
              schedule = CASE WHEN ? THEN ? ELSE schedule END,
              capacity = CASE WHEN ? THEN ? ELSE capacity END,
              updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND school_id = ?`,
    ).run(
      Object.prototype.hasOwnProperty.call(req.body, "course_id") ? 1 : 0,
      req.body.course_id ?? null,
      Object.prototype.hasOwnProperty.call(req.body, "room") ? 1 : 0,
      normalizeOptionalText(req.body.room),
      Object.prototype.hasOwnProperty.call(req.body, "schedule") ? 1 : 0,
      normalizeOptionalText(req.body.schedule),
      Object.prototype.hasOwnProperty.call(req.body, "capacity") ? 1 : 0,
      req.body.capacity ?? null,
      req.params.id,
      schoolId,
    );

    const data = selectClass(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Class not found", 404);
    }
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(classIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAdminClassSchoolId(req);
    ensureClass(req.params.id, schoolId);
    db.prepare("DELETE FROM classes WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
