import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { emitToSchool } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import { examResultSchema, examSchema } from "../../validations";

interface ExamRow {
  id: string;
  title: string;
  course_id: string | null;
  exam_type: string;
  date: string;
  start_time: string;
  end_time: string;
  room: string | null;
  max_marks: number;
  passing_marks: number;
  status: string;
  instructions: string | null;
  invigilator_id: string | null;
  school_id: string;
  course_name: string | null;
  created_at: string;
  updated_at: string;
}

interface ExamResultRow {
  id: string;
  exam_id: string;
  student_id: string;
  marks_obtained: number | null;
  grade: string | null;
  remarks: string | null;
  status: string;
  school_id: string;
  student_name: string | null;
  created_at: string;
  updated_at: string;
}

interface BulkResultEntry {
  student_id: string;
  marks_obtained?: number;
  grade?: string;
  remarks?: string;
  status?: string;
}

const EXAM_COLS = `e.id, e.title, e.course_id, e.exam_type, e.date, e.start_time,
  e.end_time, e.room, e.max_marks, e.passing_marks, e.status, e.instructions,
  e.invigilator_id, e.school_id, c.name AS course_name, e.created_at, e.updated_at`;

const RESULT_COLS = `r.id, r.exam_id, r.student_id, r.marks_obtained, r.grade,
  r.remarks, r.status, r.school_id, s.name AS student_name,
  r.created_at, r.updated_at`;

const router = Router();
router.use(protect);

// GET /api/teacher/exams — exams for teacher's courses
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const exam_type =
      typeof req.query.exam_type === "string" ? req.query.exam_type : undefined;

    let query = `SELECT ${EXAM_COLS}
      FROM exams e
      LEFT JOIN courses c ON e.course_id = c.id
      WHERE e.school_id = ? AND (c.teacher_id = ? OR e.invigilator_id = ?)`;
    const params: (string | number)[] = [
      req.user.school_id,
      req.user.id,
      req.user.id,
    ];

    if (course_id) {
      query += " AND e.course_id = ?";
      params.push(course_id);
    }
    if (status) {
      query += " AND e.status = ?";
      params.push(status);
    }
    if (exam_type) {
      query += " AND e.exam_type = ?";
      params.push(exam_type);
    }
    query += " ORDER BY e.date DESC";

    const data = db.prepare(query).all(...params) as ExamRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET /api/teacher/exams/:id — single exam
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${EXAM_COLS}
         FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id
         WHERE e.id = ? AND e.school_id = ?
           AND (c.teacher_id = ? OR e.invigilator_id = ?)`,
      )
      .get(req.params.id, req.user.school_id, req.user.id, req.user.id) as
      | ExamRow
      | undefined;
    if (!data) return next(new AppError("Exam not found", 404));
    res.json({ status: "success", data });
  }),
);

// GET /api/teacher/exams/:id/results — all results for an exam
router.get(
  "/:id/results",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const exam = db
      .prepare(
        `SELECT e.id FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id
         WHERE e.id = ? AND e.school_id = ?
           AND (c.teacher_id = ? OR e.invigilator_id = ?)`,
      )
      .get(req.params.id, req.user.school_id, req.user.id, req.user.id) as
      | { id: string }
      | undefined;
    if (!exam) return next(new AppError("Exam not found", 404));

    const data = db
      .prepare(
        `SELECT ${RESULT_COLS}
         FROM exam_results r
         LEFT JOIN students s ON r.student_id = s.id
         WHERE r.exam_id = ? AND r.school_id = ?
         ORDER BY s.name ASC`,
      )
      .all(req.params.id, req.user.school_id) as ExamResultRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

// POST /api/teacher/exams — create an exam
router.post(
  "/",
  restrictTo("teacher", "admin"),
  validate(examSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const {
      title,
      course_id,
      exam_type,
      date,
      start_time,
      end_time,
      room,
      max_marks,
      passing_marks,
      instructions,
      invigilator_id,
    } = req.body as {
      title: string;
      course_id?: string;
      exam_type?: string;
      date: string;
      start_time: string;
      end_time: string;
      room?: string;
      max_marks?: number;
      passing_marks?: number;
      instructions?: string;
      invigilator_id?: string;
    };

    if (course_id) {
      const course = db
        .prepare(
          "SELECT id FROM courses WHERE id = ? AND school_id = ? AND teacher_id = ?",
        )
        .get(course_id, req.user.school_id, req.user.id) as
        | { id: string }
        | undefined;
      if (!course)
        return next(new AppError("Course not found or not yours", 403));
    }

    const id = uuidv4();
    db.prepare(
      `INSERT INTO exams
        (id, title, course_id, exam_type, date, start_time, end_time, room,
         max_marks, passing_marks, instructions, invigilator_id, school_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      title,
      course_id ?? null,
      exam_type ?? "midterm",
      date,
      start_time,
      end_time,
      room ?? null,
      max_marks ?? 100,
      passing_marks ?? 40,
      instructions ?? null,
      invigilator_id ?? req.user.id,
      req.user.school_id,
    );

    const created = db
      .prepare(
        `SELECT ${EXAM_COLS} FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id
         WHERE e.id = ? AND e.school_id = ?`,
      )
      .get(id, req.user.school_id) as ExamRow;
    emitToSchool(req.user.school_id, "exam:created", {
      id: created.id,
      course_id: created.course_id,
      date: created.date,
      action: "created",
    });
    res.status(201).json({ status: "success", data: created });
  }),
);

// PUT /api/teacher/exams/:id — update an exam
router.put(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        `SELECT e.id FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id
         WHERE e.id = ? AND e.school_id = ?
           AND (c.teacher_id = ? OR e.invigilator_id = ?)`,
      )
      .get(req.params.id, req.user.school_id, req.user.id, req.user.id) as
      | { id: string }
      | undefined;
    if (!existing) return next(new AppError("Exam not found", 404));

    const {
      title,
      date,
      start_time,
      end_time,
      room,
      max_marks,
      passing_marks,
      instructions,
      status,
    } = req.body as {
      title?: string;
      date?: string;
      start_time?: string;
      end_time?: string;
      room?: string;
      max_marks?: number;
      passing_marks?: number;
      instructions?: string;
      status?: string;
    };
    db.prepare(
      `UPDATE exams SET
        title = COALESCE(?, title),
        date = COALESCE(?, date),
        start_time = COALESCE(?, start_time),
        end_time = COALESCE(?, end_time),
        room = COALESCE(?, room),
        max_marks = COALESCE(?, max_marks),
        passing_marks = COALESCE(?, passing_marks),
        instructions = COALESCE(?, instructions),
        status = COALESCE(?, status),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      title ?? null,
      date ?? null,
      start_time ?? null,
      end_time ?? null,
      room ?? null,
      max_marks ?? null,
      passing_marks ?? null,
      instructions ?? null,
      status ?? null,
      req.params.id,
      req.user.school_id,
    );

    const updated = db
      .prepare(
        `SELECT ${EXAM_COLS} FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id
         WHERE e.id = ? AND e.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as ExamRow;
    emitToSchool(req.user.school_id, "exam:updated", {
      id: updated.id,
      course_id: updated.course_id,
      date: updated.date,
      action: "updated",
    });
    res.json({ status: "success", data: updated });
  }),
);

// DELETE /api/teacher/exams/:id
router.delete(
  "/:id",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        `SELECT e.id FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id
         WHERE e.id = ? AND e.school_id = ?
           AND (c.teacher_id = ? OR e.invigilator_id = ?)`,
      )
      .get(req.params.id, req.user.school_id, req.user.id, req.user.id) as
      | { id: string }
      | undefined;
    if (!existing) return next(new AppError("Exam not found", 404));

    db.prepare("DELETE FROM exams WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    emitToSchool(req.user.school_id, "exam:deleted", {
      id: existing.id,
      action: "deleted",
    });
    res.status(204).send();
  }),
);

// POST /api/teacher/exams/:id/results — submit a single exam result
router.post(
  "/:id/results",
  restrictTo("teacher", "admin"),
  validate(examResultSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const exam = db
      .prepare(
        `SELECT e.id FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id
         WHERE e.id = ? AND e.school_id = ?
           AND (c.teacher_id = ? OR e.invigilator_id = ?)`,
      )
      .get(req.params.id, req.user.school_id, req.user.id, req.user.id) as
      | { id: string }
      | undefined;
    if (!exam) return next(new AppError("Exam not found", 404));

    const { student_id, marks_obtained, grade, remarks, status } = req.body as {
      student_id: string;
      marks_obtained?: number;
      grade?: string;
      remarks?: string;
      status?: string;
    };
    const id = uuidv4();
    db.prepare(
      `INSERT INTO exam_results
        (id, exam_id, student_id, marks_obtained, grade, remarks, status, school_id)
       VALUES (?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      req.params.id,
      student_id,
      marks_obtained ?? null,
      grade ?? null,
      remarks ?? null,
      status ?? "graded",
      req.user.school_id,
    );

    const result = db
      .prepare(
        `SELECT ${RESULT_COLS} FROM exam_results r
         LEFT JOIN students s ON r.student_id = s.id
         WHERE r.id = ? AND r.school_id = ?`,
      )
      .get(id, req.user.school_id) as ExamResultRow;
    emitToSchool(req.user.school_id, "exam-result:created", {
      id: result.id,
      exam_id: result.exam_id,
      student_id: result.student_id,
      action: "created",
    });
    res.status(201).json({ status: "success", data: result });
  }),
);

// POST /api/teacher/exams/:id/results/bulk — bulk submit results
router.post(
  "/:id/results/bulk",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const exam = db
      .prepare(
        `SELECT e.id FROM exams e
         LEFT JOIN courses c ON e.course_id = c.id
         WHERE e.id = ? AND e.school_id = ?
           AND (c.teacher_id = ? OR e.invigilator_id = ?)`,
      )
      .get(req.params.id, req.user.school_id, req.user.id, req.user.id) as
      | { id: string }
      | undefined;
    if (!exam) return next(new AppError("Exam not found", 404));

    const { results } = req.body as { results: BulkResultEntry[] };
    if (!Array.isArray(results) || results.length === 0) {
      res
        .status(400)
        .json({ status: "error", message: "results array is required" });
      return;
    }

    const insert = db.prepare(
      `INSERT INTO exam_results
        (id, exam_id, student_id, marks_obtained, grade, remarks, status, school_id)
       VALUES (?,?,?,?,?,?,?,?)`,
    );
    const insertMany = db.transaction((rows: BulkResultEntry[]) => {
      const ids: string[] = [];
      for (const row of rows) {
        const id = uuidv4();
        insert.run(
          id,
          req.params.id,
          row.student_id,
          row.marks_obtained ?? null,
          row.grade ?? null,
          row.remarks ?? null,
          row.status ?? "graded",
          req.user.school_id,
        );
        ids.push(id);
      }
      return ids;
    });

    const ids = insertMany(results);
    emitToSchool(req.user.school_id, "exam-result:created", {
      exam_id: req.params.id,
      count: ids.length,
      action: "bulk-created",
    });
    res
      .status(201)
      .json({ status: "success", created: ids.length, data: { ids } });
  }),
);

// PUT /api/teacher/exams/:id/results/:resultId — update a result
router.put(
  "/:id/results/:resultId",
  restrictTo("teacher", "admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        "SELECT id FROM exam_results WHERE id = ? AND exam_id = ? AND school_id = ?",
      )
      .get(req.params.resultId, req.params.id, req.user.school_id) as
      | { id: string }
      | undefined;
    if (!existing) return next(new AppError("Result not found", 404));

    const { marks_obtained, grade, remarks, status } = req.body as {
      marks_obtained?: number;
      grade?: string;
      remarks?: string;
      status?: string;
    };
    db.prepare(
      `UPDATE exam_results SET
        marks_obtained = COALESCE(?, marks_obtained),
        grade = COALESCE(?, grade),
        remarks = COALESCE(?, remarks),
        status = COALESCE(?, status),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      marks_obtained ?? null,
      grade ?? null,
      remarks ?? null,
      status ?? null,
      req.params.resultId,
      req.user.school_id,
    );

    const updated = db
      .prepare(
        `SELECT ${RESULT_COLS} FROM exam_results r
         LEFT JOIN students s ON r.student_id = s.id
         WHERE r.id = ? AND r.school_id = ?`,
      )
      .get(req.params.resultId, req.user.school_id) as ExamResultRow;
    emitToSchool(req.user.school_id, "exam-result:updated", {
      id: updated.id,
      exam_id: updated.exam_id,
      student_id: updated.student_id,
      action: "updated",
    });
    res.json({ status: "success", data: updated });
  }),
);

export default router;
