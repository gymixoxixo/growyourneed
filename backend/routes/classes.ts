import { type NextFunction, type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { type AdminClassRecord, adminClassDefaultCapacity } from "../../shared/admin-classes";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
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

type NumericValue = number | string | null;
type DbClassRecord = Omit<AdminClassRecord, "capacity"> & {
  capacity: NumericValue;
};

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

function toOptionalNumber(value: NumericValue): number | null {
  if (value === null) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function normalizeClassRecord(row: DbClassRecord): AdminClassRecord {
  return {
    ...row,
    capacity: toOptionalNumber(row.capacity),
  };
}

function normalizeOptionalClassRecord(
  row: DbClassRecord | undefined,
): AdminClassRecord | undefined {
  return row ? normalizeClassRecord(row) : undefined;
}

async function ensureCourse(courseId: string, schoolId: string) {
  const course = await qGet<CourseRefRow>("SELECT id FROM courses WHERE id = ? AND school_id = ?", [
    courseId,
    schoolId,
  ]);

  if (!course) {
    throw new AppError("Course not found", 404);
  }
}

async function selectClass(id: string, schoolId: string): Promise<AdminClassRecord | undefined> {
  return normalizeOptionalClassRecord(
    await qGet<DbClassRecord>(
      `SELECT ${CLASS_SELECT}
       ${CLASS_JOINS}
       WHERE cl.id = ? AND cl.school_id = ?`,
      [id, schoolId],
    ),
  );
}

async function ensureClass(id: string, schoolId: string) {
  const existing = await qGet<ExistingClassRow>(
    "SELECT id FROM classes WHERE id = ? AND school_id = ?",
    [id, schoolId],
  );

  if (!existing) {
    throw new AppError("Class not found", 404);
  }
}

router.get(
  "/",
  validate(classListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireAdminClassSchoolId(req);
    const rows = await qAll<DbClassRecord>(
      `SELECT ${CLASS_SELECT}
       ${CLASS_JOINS}
       WHERE cl.school_id = ?
       ORDER BY cl.created_at DESC`,
      [schoolId],
    );
    const data = rows.map(normalizeClassRecord);

    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(classIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireAdminClassSchoolId(req);
    const data = await selectClass(req.params.id, schoolId);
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
    await ensureCourse(course_id, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO classes (
        id, course_id, room, schedule, capacity, school_id
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        course_id,
        normalizeOptionalText(req.body.room),
        normalizeOptionalText(req.body.schedule),
        capacity ?? adminClassDefaultCapacity,
        schoolId,
      ],
    );

    const data = await selectClass(id, schoolId);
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
    await ensureClass(req.params.id, schoolId);

    if (typeof req.body.course_id === "string") {
      await ensureCourse(req.body.course_id, schoolId);
    }

    await qRun(
      `UPDATE classes
          SET course_id = CASE WHEN ? = 1 THEN ? ELSE course_id END,
              room = CASE WHEN ? = 1 THEN ? ELSE room END,
              schedule = CASE WHEN ? = 1 THEN ? ELSE schedule END,
              capacity = CASE WHEN ? = 1 THEN ? ELSE capacity END,
              updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND school_id = ?`,
      [
        Object.hasOwn(req.body, "course_id") ? 1 : 0,
        req.body.course_id ?? null,
        Object.hasOwn(req.body, "room") ? 1 : 0,
        normalizeOptionalText(req.body.room),
        Object.hasOwn(req.body, "schedule") ? 1 : 0,
        normalizeOptionalText(req.body.schedule),
        Object.hasOwn(req.body, "capacity") ? 1 : 0,
        req.body.capacity ?? null,
        req.params.id,
        schoolId,
      ],
    );

    const data = await selectClass(req.params.id, schoolId);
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
    await ensureClass(req.params.id, schoolId);
    await qRun("DELETE FROM classes WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
