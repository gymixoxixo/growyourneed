import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  GRADE_JOIN_COLS,
  GRADE_JOINS,
  VISIBLE_GRADE_SQL,
  assertCanGradeStudentInCourse,
  assertCanManageCourse,
  assertCategoryBelongsToCourse,
  assertCategoryWeight,
  assertGradeNotFinalizedForTeacher,
  assertGradePublishStatus,
  assertGradeWeight,
  buildWeightedGradeSummaries,
  getManageableGrade,
  requireGradeSchoolId,
  type GradeSummaryInputRow,
} from "../../services/gradebook";
import { emitToSchool } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import { gradeSchema } from "../../validations";

interface GradeRow {
  id: string;
  student_id: string;
  course_id: string;
  grade_category_id: string | null;
  grade: string;
  score: number | null;
  weight: number | null;
  semester: string | null;
  comments: string | null;
  publish_status: "draft" | "published" | "finalized";
  published_at: string | null;
  finalized_at: string | null;
  school_id: string;
  student_name: string | null;
  course_name: string | null;
  category_name: string | null;
  category_weight: number | null;
  created_at: string;
  updated_at: string;
}

interface BulkGradeEntry {
  student_id: string;
  grade: string;
  score?: number;
  grade_category_id?: string;
  weight?: number;
  comments?: string;
}

interface GradeCategoryRow {
  id: string;
  school_id: string;
  course_id: string | null;
  name: string;
  weight: number;
  status: string;
  is_default: number;
  created_at: string;
  updated_at: string;
}

const COLS = GRADE_JOIN_COLS;

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

// GET /api/teacher/grades — grades for teacher's courses
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const semester =
      typeof req.query.semester === "string" ? req.query.semester : undefined;
    const publish_status =
      typeof req.query.publish_status === "string"
        ? req.query.publish_status
        : undefined;

    if (publish_status) {
      assertGradePublishStatus(publish_status);
    }

    let query = `SELECT ${COLS}
      FROM grades g
      ${GRADE_JOINS}
      WHERE g.school_id = ?`;
    const params: (string | number)[] = [requireGradeSchoolId(req.user)];

    if (req.user.role === "teacher") {
      query += " AND c.teacher_id = ?";
      params.push(req.user.id);
    }

    if (student_id) {
      query += " AND g.student_id = ?";
      params.push(student_id);
    }
    if (course_id) {
      query += " AND g.course_id = ?";
      params.push(course_id);
    }
    if (semester) {
      query += " AND g.semester = ?";
      params.push(semester);
    }
    if (publish_status) {
      query += " AND COALESCE(g.publish_status, 'published') = ?";
      params.push(publish_status);
    }
    query += " ORDER BY g.created_at DESC";

    const data = db.prepare(query).all(...params) as GradeRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/grades/:id — single grade
router.get(
  "/categories",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;

    if (course_id) {
      assertCanManageCourse(req.user, course_id);
    }

    let query = `SELECT id, school_id, course_id, name, weight, status,
                        is_default, created_at, updated_at
                 FROM grade_categories
                 WHERE school_id = ?`;
    const params: string[] = [schoolId];

    if (course_id) {
      query += " AND (course_id = ? OR course_id IS NULL)";
      params.push(course_id);
    } else if (req.user.role === "teacher") {
      query += ` AND (
        course_id IS NULL OR course_id IN (
          SELECT id FROM courses WHERE school_id = ? AND teacher_id = ?
        )
      )`;
      params.push(schoolId, req.user.id);
    }

    query += " ORDER BY course_id IS NOT NULL DESC, name ASC";
    const data = db.prepare(query).all(...params) as GradeCategoryRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

router.post(
  "/categories",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const { course_id, name, weight, is_default } = req.body as {
      course_id?: string;
      name?: string;
      weight?: number;
      is_default?: boolean;
    };

    if (!name || !name.trim()) {
      throw new AppError("Category name is required", 400);
    }
    const categoryWeight = weight ?? 100;
    assertCategoryWeight(categoryWeight);
    if (course_id) {
      assertCanManageCourse(req.user, course_id);
    }

    const id = uuidv4();
    db.prepare(
      `INSERT INTO grade_categories (
         id, school_id, course_id, name, weight, is_default
       ) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      schoolId,
      course_id ?? null,
      name.trim(),
      categoryWeight,
      is_default ? 1 : 0,
    );

    const data = db
      .prepare(
        `SELECT id, school_id, course_id, name, weight, status, is_default,
                created_at, updated_at
         FROM grade_categories
         WHERE id = ? AND school_id = ?`,
      )
      .get(id, schoolId) as GradeCategoryRow;

    res.status(201).json({ status: "success", data });
  }),
);

router.get(
  "/summary",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const semester =
      typeof req.query.semester === "string" ? req.query.semester : undefined;

    let query = `SELECT g.student_id, s.name AS student_name, g.course_id,
                        c.name AS course_name, g.score, g.grade_category_id,
                        gc.name AS category_name, gc.weight AS category_weight,
                        g.weight AS grade_weight
                 FROM grades g
                 ${GRADE_JOINS}
                 WHERE g.school_id = ?
                   AND ${VISIBLE_GRADE_SQL}`;
    const params: (string | number)[] = [schoolId];

    if (req.user.role === "teacher") {
      query += " AND c.teacher_id = ?";
      params.push(req.user.id);
    }
    if (course_id) {
      assertCanManageCourse(req.user, course_id);
      query += " AND g.course_id = ?";
      params.push(course_id);
    }
    if (semester) {
      query += " AND g.semester = ?";
      params.push(semester);
    }

    query += " ORDER BY s.name ASC, c.name ASC";
    const rows = db.prepare(query).all(...params) as GradeSummaryInputRow[];
    const data = buildWeightedGradeSummaries(rows);

    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const data = db
      .prepare(
        `SELECT ${COLS}
         FROM grades g
         ${GRADE_JOINS}
         WHERE g.id = ? AND g.school_id = ?
           AND (? = 'admin' OR c.teacher_id = ?)`,
      )
      .get(req.params.id, schoolId, req.user.role, req.user.id) as
      | GradeRow
      | undefined;
    if (!data) return next(new AppError("Grade not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST /api/teacher/grades — submit a grade
router.post(
  "/",
  restrictTo("teacher", "admin"),
  validate(gradeSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const { student_id, course_id, grade, score, semester, comments } =
      req.body as {
        student_id: string;
        course_id: string;
        grade_category_id?: string;
        grade: string;
        score?: number;
        weight?: number;
        publish_status?: "draft" | "published";
        semester?: string;
        comments?: string;
      };
    const { grade_category_id, weight, publish_status } = req.body as {
      grade_category_id?: string;
      weight?: number;
      publish_status?: "draft" | "published";
    };

    assertCanGradeStudentInCourse(req.user, student_id, course_id);
    assertCategoryBelongsToCourse(req.user, grade_category_id, course_id);
    assertGradeWeight(weight);
    const nextStatus = publish_status ?? "draft";
    assertGradePublishStatus(nextStatus);
    const now = new Date().toISOString();

    const id = uuidv4();
    db.prepare(
      `INSERT INTO grades (
         id, student_id, course_id, grade_category_id, grade, score, weight,
         semester, comments, publish_status, published_at, school_id
       ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      student_id,
      course_id,
      grade_category_id ?? null,
      grade,
      score ?? null,
      weight ?? 1,
      semester ?? null,
      comments ?? null,
      nextStatus,
      nextStatus === "published" ? now : null,
      schoolId,
    );

    const record = db
      .prepare(
        `SELECT ${COLS} FROM grades g
         ${GRADE_JOINS}
         WHERE g.id = ? AND g.school_id = ?`,
      )
      .get(id, schoolId) as GradeRow;
    emitToSchool(schoolId, "grade:created", {
      id,
      student_id,
      course_id,
      publish_status: nextStatus,
      action: "created",
    });
    res.status(201).json({ status: "success", data: record });
  }),
);

// POST /api/teacher/grades/bulk — bulk submit grades for a course
router.post(
  "/bulk",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const {
      course_id,
      semester,
      entries,
      grade_category_id,
      weight,
      publish_status,
    } = req.body as {
      course_id: string;
      semester?: string;
      grade_category_id?: string;
      weight?: number;
      publish_status?: "draft" | "published";
      entries: BulkGradeEntry[];
    };

    if (!Array.isArray(entries) || entries.length === 0) {
      res
        .status(400)
        .json({ status: "error", message: "entries array is required" });
      return;
    }

    assertCanManageCourse(req.user, course_id);
    assertCategoryBelongsToCourse(req.user, grade_category_id, course_id);
    assertGradeWeight(weight);
    const nextStatus = publish_status ?? "draft";
    assertGradePublishStatus(nextStatus);

    for (const entry of entries) {
      assertCanGradeStudentInCourse(req.user, entry.student_id, course_id);
      assertCategoryBelongsToCourse(
        req.user,
        entry.grade_category_id ?? grade_category_id,
        course_id,
      );
      assertGradeWeight(entry.weight ?? weight);
    }

    const insert = db.prepare(
      `INSERT INTO grades (
         id, student_id, course_id, grade_category_id, grade, score, weight,
         semester, comments, publish_status, published_at, school_id
       ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    );
    const now = new Date().toISOString();

    const insertMany = db.transaction((rows: BulkGradeEntry[]) => {
      const ids: string[] = [];
      for (const row of rows) {
        const id = uuidv4();
        const rowCategoryId = row.grade_category_id ?? grade_category_id ?? null;
        insert.run(
          id,
          row.student_id,
          course_id,
          rowCategoryId,
          row.grade,
          row.score ?? null,
          row.weight ?? weight ?? 1,
          semester ?? null,
          row.comments ?? null,
          nextStatus,
          nextStatus === "published" ? now : null,
          schoolId,
        );
        ids.push(id);
      }
      return ids;
    });

    const ids = insertMany(entries);
    for (const id of ids) {
      emitToSchool(schoolId, "grade:created", {
        id,
        course_id,
        publish_status: nextStatus,
        action: "created",
      });
    }
    res
      .status(201)
      .json({ status: "success", created: ids.length, data: { ids } });
  }),
);

// PUT /api/teacher/grades/:id — update a grade
router.put(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const existing = getManageableGrade(req.user, req.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));
    assertGradeNotFinalizedForTeacher(req.user, existing);

    const { grade, score, semester, comments, grade_category_id, weight } =
      req.body as {
      grade?: string;
      score?: number;
      semester?: string;
      comments?: string;
      grade_category_id?: string;
      weight?: number;
    };
    assertCategoryBelongsToCourse(
      req.user,
      grade_category_id,
      existing.course_id,
    );
    assertGradeWeight(weight);
    db.prepare(
      `UPDATE grades SET
        grade = COALESCE(?, grade),
        score = COALESCE(?, score),
        grade_category_id = COALESCE(?, grade_category_id),
        weight = COALESCE(?, weight),
        semester = COALESCE(?, semester),
        comments = COALESCE(?, comments),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      grade ?? null,
      score ?? null,
      grade_category_id ?? null,
      weight ?? null,
      semester ?? null,
      comments ?? null,
      req.params.id,
      schoolId,
    );

    const updated = db
      .prepare(
        `SELECT ${COLS} FROM grades g
         ${GRADE_JOINS}
         WHERE g.id = ? AND g.school_id = ?`,
      )
      .get(req.params.id, schoolId) as GradeRow;
    emitToSchool(schoolId, "grade:updated", {
      id: updated.id,
      student_id: updated.student_id,
      course_id: updated.course_id,
      publish_status: updated.publish_status,
      action: "updated",
    });
    res.json({ status: "success", data: updated });
  }),
);

router.patch(
  "/:id/publish",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const existing = getManageableGrade(req.user, req.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));
    assertGradeNotFinalizedForTeacher(req.user, existing);
    if (existing.publish_status === "finalized") {
      return next(new AppError("Finalized grades must be reopened first", 403));
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE grades SET
        publish_status = 'published',
        published_at = COALESCE(published_at, ?),
        finalized_at = NULL,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(now, req.params.id, schoolId);

    const updated = db
      .prepare(
        `SELECT ${COLS} FROM grades g
         ${GRADE_JOINS}
         WHERE g.id = ? AND g.school_id = ?`,
      )
      .get(req.params.id, schoolId) as GradeRow;
    emitToSchool(schoolId, "grade:published", {
      id: updated.id,
      student_id: updated.student_id,
      course_id: updated.course_id,
      publish_status: updated.publish_status,
      action: "published",
    });
    res.json({ status: "success", data: updated });
  }),
);

router.patch(
  "/:id/finalize",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const existing = getManageableGrade(req.user, req.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE grades SET
        publish_status = 'finalized',
        published_at = COALESCE(published_at, ?),
        finalized_at = ?,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(now, now, req.params.id, schoolId);

    const updated = db
      .prepare(
        `SELECT ${COLS} FROM grades g
         ${GRADE_JOINS}
         WHERE g.id = ? AND g.school_id = ?`,
      )
      .get(req.params.id, schoolId) as GradeRow;
    emitToSchool(schoolId, "grade:finalized", {
      id: updated.id,
      student_id: updated.student_id,
      course_id: updated.course_id,
      publish_status: updated.publish_status,
      action: "finalized",
    });
    res.json({ status: "success", data: updated });
  }),
);

router.patch(
  "/:id/reopen",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const existing = getManageableGrade(req.user, req.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));

    db.prepare(
      `UPDATE grades SET
        publish_status = 'draft',
        published_at = NULL,
        finalized_at = NULL,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(req.params.id, schoolId);

    const updated = db
      .prepare(
        `SELECT ${COLS} FROM grades g
         ${GRADE_JOINS}
         WHERE g.id = ? AND g.school_id = ?`,
      )
      .get(req.params.id, schoolId) as GradeRow;
    emitToSchool(schoolId, "grade:reopened", {
      id: updated.id,
      student_id: updated.student_id,
      course_id: updated.course_id,
      publish_status: updated.publish_status,
      action: "reopened",
    });
    res.json({ status: "success", data: updated });
  }),
);

// DELETE /api/teacher/grades/:id
router.delete(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const existing = getManageableGrade(req.user, req.params.id);
    if (!existing) return next(new AppError("Grade not found", 404));
    assertGradeNotFinalizedForTeacher(req.user, existing);

    db.prepare("DELETE FROM grades WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    emitToSchool(schoolId, "grade:deleted", {
      id: existing.id,
      student_id: existing.student_id,
      course_id: existing.course_id,
      action: "deleted",
    });
    res.status(204).send();
  }),
);

export default router;
