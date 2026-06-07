import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminStudent,
  AdminStudentCreatePayload,
  AdminStudentStatus,
  AdminStudentUpdatePayload,
} from "../../shared/admin-students";
import {
  adminStudentsDefaultLimit,
  adminStudentsMaxLimit,
} from "../../shared/admin-students";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import type { CountRow, EmailRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { dispatchWebhook } from "../utils/webhook-delivery";
import {
  studentCreateSchema,
  studentDeleteSchema,
  studentIdSchema,
  studentListSchema,
  studentUpdateSchema,
} from "../validations";

const STUDENT_COLUMNS =
  "id, name, email, grade, status, parent_name, parent_email, parent_phone, date_of_birth, address, school_id, created_at, updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  const schoolId = req.user.school_id;
  if (!schoolId) {
    throw new AppError("School-scoped student access required", 403);
  }
  return schoolId;
}

function normalizeRequiredText(value: string): string {
  return value.trim();
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function hasOwnField<T extends object>(value: T, key: keyof T): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function logAsyncFailure(context: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  console.warn(`${context}: ${message}`);
}

async function selectStudent(
  id: string,
  schoolId: string,
): Promise<AdminStudent | undefined> {
  return qGet<AdminStudent>(
    `SELECT ${STUDENT_COLUMNS} FROM students WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

async function assertStudentEmailAvailable(
  email: string | null,
  currentStudentId: string | null,
) {
  if (!email) return;
  const existing = currentStudentId
    ? await qGet<EmailRow>(
        "SELECT email FROM students WHERE email = ? AND id != ?",
        [email, currentStudentId],
      )
    : await qGet<EmailRow>("SELECT email FROM students WHERE email = ?", [
        email,
      ]);
  if (existing) {
    throw new AppError("A student with this email already exists", 409);
  }
}

router.get(
  "/",
  validate(studentListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const grade =
      typeof req.query.grade === "string" ? req.query.grade.trim() : "";
    const status =
      typeof req.query.status === "string"
        ? (req.query.status as AdminStudentStatus)
        : undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(
      Math.max(1, Number(req.query.limit) || adminStudentsDefaultLimit),
      adminStudentsMaxLimit,
    );
    const offset = (page - 1) * limit;

    let whereClause = "WHERE school_id = ?";
    const params: (string | number)[] = [schoolId];
    if (grade.length > 0) {
      whereClause += " AND grade = ?";
      params.push(grade);
    }
    if (status) {
      whereClause += " AND status = ?";
      params.push(status);
    }
    if (search.length > 0) {
      whereClause += " AND (name LIKE ? OR email LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
    }

    const countRow = await qGet<CountRow>(
      `SELECT COUNT(*) as count FROM students ${whereClause}`,
      params,
    );
    const total = Number(countRow?.count || 0);
    const data = await qAll<AdminStudent>(
      `SELECT ${STUDENT_COLUMNS}
       FROM students
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    res.json({
      status: "success",
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  }),
);

router.get(
  "/:id",
  validate(studentIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const data = await selectStudent(req.params.id, schoolId);
    if (!data) return next(new AppError("Student not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(studentCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      name,
      email,
      grade,
      status,
      parent_name,
      parent_email,
      parent_phone,
      date_of_birth,
      address,
    } = req.body as AdminStudentCreatePayload;

    const normalizedName = normalizeRequiredText(name);
    const normalizedEmail = normalizeOptionalText(email);
    const normalizedGrade = normalizeOptionalText(grade);
    const normalizedParentName = normalizeOptionalText(parent_name);
    const normalizedParentEmail = normalizeOptionalText(parent_email);
    const normalizedParentPhone = normalizeOptionalText(parent_phone);
    const normalizedDateOfBirth = normalizeOptionalText(date_of_birth);
    const normalizedAddress = normalizeOptionalText(address);
    const nextStatus = status ?? "active";

    await assertStudentEmailAvailable(normalizedEmail, null);

    const id = uuidv4();
    await qRun(
      `INSERT INTO students (
        id,
        name,
        email,
        grade,
        status,
        parent_name,
        parent_email,
        parent_phone,
        date_of_birth,
        address,
        school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        normalizedName,
        normalizedEmail,
        normalizedGrade,
        nextStatus,
        normalizedParentName,
        normalizedParentEmail,
        normalizedParentPhone,
        normalizedDateOfBirth,
        normalizedAddress,
        schoolId,
      ],
    );

    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "CREATE",
        "STUDENT",
        id,
        `Created student: ${normalizedName}`,
        schoolId,
      ],
    );

    const data = await selectStudent(id, schoolId);
    if (!data) {
      throw new AppError("Student not found after creation", 500);
    }
    emitToSchool(schoolId, "student:created", {
      id,
      name: normalizedName,
      action: "created",
    });
    dispatchWebhook(schoolId, "student.created", {
      id,
      name: normalizedName,
      email: normalizedEmail,
      grade: normalizedGrade,
      status: nextStatus,
    }).catch((error: unknown) =>
      logAsyncFailure("Student created webhook delivery failed", error),
    );

    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(studentUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = await selectStudent(req.params.id, schoolId);
    if (!existing) return next(new AppError("Student not found", 404));

    const payload = req.body as Omit<AdminStudentUpdatePayload, "id">;
    const {
      name,
      email,
      grade,
      status,
      parent_name,
      parent_email,
      parent_phone,
      date_of_birth,
      address,
    } = payload;

    const nextName = hasOwnField(payload, "name")
      ? normalizeRequiredText(name ?? "")
      : existing.name;
    const nextEmail = hasOwnField(payload, "email")
      ? normalizeOptionalText(email)
      : existing.email;
    const nextGrade = hasOwnField(payload, "grade")
      ? normalizeOptionalText(grade)
      : existing.grade;
    const nextStatus = status ?? existing.status;
    const nextParentName = hasOwnField(payload, "parent_name")
      ? normalizeOptionalText(parent_name)
      : existing.parent_name;
    const nextParentEmail = hasOwnField(payload, "parent_email")
      ? normalizeOptionalText(parent_email)
      : existing.parent_email;
    const nextParentPhone = hasOwnField(payload, "parent_phone")
      ? normalizeOptionalText(parent_phone)
      : existing.parent_phone;
    const nextDateOfBirth = hasOwnField(payload, "date_of_birth")
      ? normalizeOptionalText(date_of_birth)
      : existing.date_of_birth;
    const nextAddress = hasOwnField(payload, "address")
      ? normalizeOptionalText(address)
      : existing.address;

    await assertStudentEmailAvailable(nextEmail, req.params.id);

    await qRun(
      `UPDATE students
       SET name = ?,
           email = ?,
           grade = ?,
           status = ?,
           parent_name = ?,
           parent_email = ?,
           parent_phone = ?,
           date_of_birth = ?,
           address = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        nextName,
        nextEmail,
        nextGrade,
        nextStatus,
        nextParentName,
        nextParentEmail,
        nextParentPhone,
        nextDateOfBirth,
        nextAddress,
        req.params.id,
        schoolId,
      ],
    );

    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "UPDATE",
        "STUDENT",
        req.params.id,
        `Updated student: ${req.params.id}`,
        schoolId,
      ],
    );

    const data = await selectStudent(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Student not found after update", 500);
    }
    emitToSchool(schoolId, "student:updated", {
      id: req.params.id,
      action: "updated",
    });
    dispatchWebhook(schoolId, "student.updated", {
      id: req.params.id,
      name: nextName,
      email: nextEmail,
      grade: nextGrade,
      status: nextStatus,
    }).catch((error: unknown) =>
      logAsyncFailure("Student updated webhook delivery failed", error),
    );

    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(studentDeleteSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = await selectStudent(req.params.id, schoolId);
    if (!existing) return next(new AppError("Student not found", 404));

    await qRun("DELETE FROM students WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);

    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "DELETE",
        "STUDENT",
        req.params.id,
        `Deleted student: ${req.params.id}`,
        schoolId,
      ],
    );
    emitToSchool(schoolId, "student:deleted", {
      id: req.params.id,
      action: "deleted",
    });
    dispatchWebhook(schoolId, "student.deleted", {
      id: req.params.id,
    }).catch((error: unknown) =>
      logAsyncFailure("Student deleted webhook delivery failed", error),
    );

    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
