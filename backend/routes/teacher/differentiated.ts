import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { emitToSchool } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import { getSafeInternalOrHttpUrl } from "../../../shared/platform";

interface DiffAssignmentRow {
  id: string;
  assignment_id: string;
  variant_label: string;
  description: string | null;
  student_ids_json: string;
  file_url: string | null;
  school_id: string;
  created_at: string;
}

interface DifferentiatedVariant extends DiffAssignmentRow {
  assignment_title: string;
  course_id: string;
  teacher_id: string;
  student_ids: string[];
  student_count: number;
}

interface AccessibleAssignmentRow {
  id: string;
  course_id: string;
  title: string;
  teacher_id: string;
}

interface VariantPayload {
  assignment_id?: unknown;
  variant_label?: unknown;
  description?: unknown;
  student_ids?: unknown;
  file_url?: unknown;
}

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

function getSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required.", 403);
  }
  return req.user.school_id;
}

function canAccessTeacherOwnedRow(req: AuthRequest, teacherId: string): boolean {
  return req.user.role === "admin" || teacherId === req.user.id;
}

function getAccessibleAssignment(
  req: AuthRequest,
  assignmentId: string,
): AccessibleAssignmentRow {
  const schoolId = getSchoolId(req);
  const assignment = db
    .prepare(
      `SELECT a.id, a.course_id, a.title, c.teacher_id
       FROM assignments a
       JOIN courses c ON c.id = a.course_id AND c.school_id = a.school_id
       WHERE a.id = ? AND a.school_id = ?`,
    )
    .get(assignmentId, schoolId) as AccessibleAssignmentRow | undefined;

  if (!assignment || !canAccessTeacherOwnedRow(req, assignment.teacher_id)) {
    throw new AppError("Assignment not found", 404);
  }

  return assignment;
}

function parseStoredStudentIds(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is string => typeof id === "string" && id.length > 0,
    );
  } catch {
    return [];
  }
}

function toVariant(
  row: DiffAssignmentRow & {
    assignment_title: string;
    course_id: string;
    teacher_id: string;
  },
): DifferentiatedVariant {
  const studentIds = parseStoredStudentIds(row.student_ids_json);
  return {
    ...row,
    file_url: getSafeInternalOrHttpUrl(row.file_url),
    student_ids: studentIds,
    student_count: studentIds.length,
  };
}

function parseRequiredText(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new AppError(`${field} is required.`, 400);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new AppError(`${field} is required.`, 400);
  }
  return trimmed;
}

function parseOptionalText(
  value: unknown,
  field: string,
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new AppError(`${field} must be text.`, 400);
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseOptionalFileUrl(value: unknown): string | null | undefined {
  const parsed = parseOptionalText(value, "file_url");
  if (parsed === undefined || parsed === null) {
    return parsed;
  }

  const safeUrl = getSafeInternalOrHttpUrl(parsed);
  if (!safeUrl) {
    throw new AppError(
      "file_url must be an internal path or http(s) URL.",
      400,
    );
  }

  return safeUrl;
}

function parseStudentIds(value: unknown): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new AppError("student_ids must be an array.", 400);
  }

  const unique = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || item.trim().length === 0) {
      throw new AppError("student_ids must contain student IDs.", 400);
    }
    unique.add(item.trim());
  }

  return [...unique];
}

function validateStudentEnrollment(
  schoolId: string,
  assignment: AccessibleAssignmentRow,
  studentIds: string[],
): void {
  if (studentIds.length === 0) return;

  const placeholders = studentIds.map(() => "?").join(", ");
  const rows = db
    .prepare(
      `SELECT DISTINCT e.student_id
       FROM enrollments e
       JOIN students s ON s.id = e.student_id AND s.school_id = e.school_id
       WHERE e.course_id = ?
         AND e.school_id = ?
         AND e.status = 'active'
         AND e.student_id IN (${placeholders})`,
    )
    .all(assignment.course_id, schoolId, ...studentIds) as Array<{
    student_id: string;
  }>;

  const enrolledIds = new Set(rows.map((row) => row.student_id));
  const missingStudent = studentIds.find((id) => !enrolledIds.has(id));
  if (missingStudent) {
    throw new AppError(
      "One or more selected students are not actively enrolled in this assignment course.",
      400,
    );
  }
}

function getVariant(req: AuthRequest, id: string): DifferentiatedVariant {
  const schoolId = getSchoolId(req);
  const row = db
    .prepare(
      `SELECT da.id, da.assignment_id, da.variant_label, da.description,
              da.student_ids_json, da.file_url, da.school_id, da.created_at,
              a.title AS assignment_title, a.course_id, c.teacher_id
       FROM differentiated_assignments da
       JOIN assignments a ON a.id = da.assignment_id AND a.school_id = da.school_id
       JOIN courses c ON c.id = a.course_id AND c.school_id = a.school_id
       WHERE da.id = ? AND da.school_id = ?`,
    )
    .get(id, schoolId) as
    | (DiffAssignmentRow & {
        assignment_title: string;
        course_id: string;
        teacher_id: string;
      })
    | undefined;

  if (!row || !canAccessTeacherOwnedRow(req, row.teacher_id)) {
    throw new AppError("Variant not found", 404);
  }

  return toVariant(row);
}

function listVariants(
  req: AuthRequest,
  assignmentId?: string,
): DifferentiatedVariant[] {
  const schoolId = getSchoolId(req);
  const params: string[] = [schoolId];
  let query = `SELECT da.id, da.assignment_id, da.variant_label, da.description,
                      da.student_ids_json, da.file_url, da.school_id, da.created_at,
                      a.title AS assignment_title, a.course_id, c.teacher_id
               FROM differentiated_assignments da
               JOIN assignments a ON a.id = da.assignment_id AND a.school_id = da.school_id
               JOIN courses c ON c.id = a.course_id AND c.school_id = a.school_id
               WHERE da.school_id = ?`;

  if (assignmentId) {
    getAccessibleAssignment(req, assignmentId);
    query += " AND da.assignment_id = ?";
    params.push(assignmentId);
  }

  if (req.user.role !== "admin") {
    query += " AND c.teacher_id = ?";
    params.push(req.user.id);
  }

  query += " ORDER BY da.created_at DESC, da.variant_label ASC";

  const rows = db.prepare(query).all(...params) as Array<
    DiffAssignmentRow & {
      assignment_title: string;
      course_id: string;
      teacher_id: string;
    }
  >;
  return rows.map(toVariant);
}

// GET /api/teacher/differentiated
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const assignmentId =
      typeof req.query.assignment_id === "string"
        ? req.query.assignment_id
        : undefined;
    const variants = listVariants(req, assignmentId);
    res.json({ status: "success", results: variants.length, data: variants });
  }),
);

// GET /api/teacher/differentiated/:assignmentId
router.get(
  "/:assignmentId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const variants = listVariants(req, req.params.assignmentId);
    res.json({ status: "success", results: variants.length, data: variants });
  }),
);

// POST /api/teacher/differentiated
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = getSchoolId(req);
    const payload = req.body as VariantPayload | undefined;
    const assignmentId = parseRequiredText(
      payload?.assignment_id,
      "assignment_id",
    );
    const variantLabel = parseRequiredText(
      payload?.variant_label,
      "variant_label",
    );
    const description =
      parseOptionalText(payload?.description, "description") ?? null;
    const fileUrl = parseOptionalFileUrl(payload?.file_url) ?? null;
    const studentIds = parseStudentIds(payload?.student_ids);
    const assignment = getAccessibleAssignment(req, assignmentId);
    validateStudentEnrollment(schoolId, assignment, studentIds);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO differentiated_assignments (id, assignment_id, variant_label, description, student_ids_json, file_url, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      assignmentId,
      variantLabel,
      description,
      JSON.stringify(studentIds),
      fileUrl,
      schoolId,
    );

    const variant = getVariant(req, id);
    emitToSchool(schoolId, "differentiated:created", {
      id,
      assignment_id: assignmentId,
    });
    res.status(201).json({ status: "success", data: variant });
  }),
);

// PUT /api/teacher/differentiated/:id
router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = getSchoolId(req);
    const existing = getVariant(req, req.params.id);
    const payload = req.body as VariantPayload | undefined;
    const variantLabel =
      payload?.variant_label === undefined
        ? existing.variant_label
        : parseRequiredText(payload.variant_label, "variant_label");
    const description =
      payload?.description === undefined
        ? existing.description
        : parseOptionalText(payload.description, "description");
    const fileUrl =
      payload?.file_url === undefined
        ? existing.file_url
        : parseOptionalFileUrl(payload.file_url);
    const studentIds =
      payload?.student_ids === undefined
        ? existing.student_ids
        : parseStudentIds(payload.student_ids);
    const assignment = getAccessibleAssignment(req, existing.assignment_id);
    validateStudentEnrollment(schoolId, assignment, studentIds);

    db.prepare(
      `UPDATE differentiated_assignments SET variant_label = ?, description = ?, student_ids_json = ?, file_url = ? WHERE id = ? AND school_id = ?`,
    ).run(
      variantLabel,
      description ?? null,
      JSON.stringify(studentIds),
      fileUrl ?? null,
      req.params.id,
      schoolId,
    );

    const updated = getVariant(req, req.params.id);
    emitToSchool(schoolId, "differentiated:updated", {
      id: updated.id,
      assignment_id: updated.assignment_id,
    });
    res.json({ status: "success", data: updated });
  }),
);

// DELETE /api/teacher/differentiated/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = getSchoolId(req);
    const existing = getVariant(req, req.params.id);
    db.prepare(
      `DELETE FROM differentiated_assignments WHERE id = ? AND school_id = ?`,
    ).run(req.params.id, schoolId);
    emitToSchool(schoolId, "differentiated:deleted", {
      id: existing.id,
      assignment_id: existing.assignment_id,
    });
    res.json({ status: "success", data: null });
  }),
);

export default router;
