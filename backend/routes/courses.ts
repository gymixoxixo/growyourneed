import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminCourse,
  AdminCourseCreatePayload,
  AdminCourseStatus,
  AdminCourseUpdatePayload,
} from "../../shared/admin-course-schedule";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  courseCreateSchema,
  courseDeleteSchema,
  courseIdSchema,
  courseListSchema,
  courseUpdateSchema,
} from "../validations";

const JOIN_COLS =
  "c.id, c.name, c.code, c.teacher_id, c.description, c.credits, c.status, c.school_id, c.created_at, c.updated_at, u.name as teacher_name";

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "teacher"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped course access required", 403);
  }
  return req.user.school_id;
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextRequiredText(value: string | undefined, fallback: string): string {
  return value === undefined ? fallback : value.trim();
}

function nextOptionalText(
  value: string | undefined,
  fallback: string | null,
): string | null {
  if (value === undefined) return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function assertTeacherBelongsToSchool(
  teacherId: string,
  schoolId: string,
): Promise<void> {
  const teacher = await qGet<{ id: string }>(
    "SELECT id FROM users WHERE id = ? AND school_id = ? AND role = 'teacher' AND is_active = 1",
    [teacherId, schoolId],
  );
  if (!teacher) {
    throw new AppError("Course teacher not found for this school", 404);
  }
}

async function resolveTeacherIdForWrite(params: {
  req: AuthRequest;
  schoolId: string;
  requestedTeacherId?: string;
  existingTeacherId?: string | null;
}): Promise<string | null> {
  if (params.req.user.role === "teacher") {
    const nextTeacherId =
      params.requestedTeacherId ?? params.existingTeacherId ?? params.req.user.id;
    if (nextTeacherId !== params.req.user.id) {
      throw new AppError("Teachers can only manage their own courses", 403);
    }
    return params.req.user.id;
  }

  if (params.requestedTeacherId === undefined) {
    return params.existingTeacherId ?? null;
  }

  await assertTeacherBelongsToSchool(params.requestedTeacherId, params.schoolId);
  return params.requestedTeacherId;
}

function assertTeacherCanMutateCourse(req: AuthRequest, course: AdminCourse): void {
  if (req.user.role !== "teacher") return;
  if (course.teacher_id !== req.user.id) {
    throw new AppError("Course not found", 404);
  }
}

async function getCourse(
  id: string,
  schoolId: string,
): Promise<AdminCourse | undefined> {
  return qGet<AdminCourse>(
    `SELECT ${JOIN_COLS}
     FROM courses c
     LEFT JOIN users u ON c.teacher_id = u.id AND c.school_id = u.school_id
     WHERE c.id = ? AND c.school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(courseListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status =
      typeof req.query.status === "string"
        ? (req.query.status as AdminCourseStatus)
        : undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : undefined;
    let query = `SELECT ${JOIN_COLS} FROM courses c LEFT JOIN users u ON c.teacher_id = u.id AND c.school_id = u.school_id WHERE c.school_id = ?`;
    const params: (string | number)[] = [schoolId];
    if (status) {
      query += " AND c.status = ?";
      params.push(status);
    }
    if (search) {
      query += " AND (c.name LIKE ? OR c.code LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
    }
    query += " ORDER BY c.created_at DESC";
    const data = await qAll<AdminCourse>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(courseIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getCourse(req.params.id, schoolId);
    if (!data) throw new AppError("Course not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(courseCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { name, code, teacher_id, description, credits, status } =
      req.body as AdminCourseCreatePayload;
    const nextTeacherId = await resolveTeacherIdForWrite({
      req,
      schoolId,
      requestedTeacherId: teacher_id,
    });
    const id = uuidv4();
    await qRun(
      "INSERT INTO courses (id, name, code, teacher_id, description, credits, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        name.trim(),
        code.trim(),
        nextTeacherId,
        normalizeOptionalText(description),
        credits ?? 0,
        status || "active",
        schoolId,
      ],
    );
    const course = await getCourse(id, schoolId);
    if (!course) throw new AppError("Created course could not be loaded", 500);
    res.status(201).json({ status: "success", data: course });
  }),
);

router.put(
  "/:id",
  validate(courseUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getCourse(req.params.id, schoolId);
    if (!existing) throw new AppError("Course not found", 404);
    assertTeacherCanMutateCourse(req, existing);

    const { name, code, teacher_id, description, credits, status } =
      req.body as Omit<AdminCourseUpdatePayload, "id">;
    const nextTeacherId = await resolveTeacherIdForWrite({
      req,
      schoolId,
      requestedTeacherId: teacher_id,
      existingTeacherId: existing.teacher_id,
    });
    await qRun(
      "UPDATE courses SET name = ?, code = ?, teacher_id = ?, description = ?, credits = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [
        nextRequiredText(name, existing.name),
        nextRequiredText(code, existing.code),
        nextTeacherId,
        nextOptionalText(description, existing.description),
        credits ?? existing.credits,
        status ?? existing.status,
        req.params.id,
        schoolId,
      ],
    );
    const data = await getCourse(req.params.id, schoolId);
    if (!data) throw new AppError("Updated course could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(courseDeleteSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getCourse(req.params.id, schoolId);
    if (!existing) throw new AppError("Course not found", 404);
    assertTeacherCanMutateCourse(req, existing);
    await qRun("DELETE FROM courses WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
