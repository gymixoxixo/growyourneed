import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { examResultSchema, examSchema } from "../validations";

const EXAM_COLS =
  "id, title, course_id, exam_type, date, start_time, end_time, room, max_marks, passing_marks, status, instructions, invigilator_id, school_id, created_at, updated_at";
const RESULT_COLS =
  "id, exam_id, student_id, marks_obtained, grade, remarks, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// GET all exams
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const exam_type =
      typeof req.query.exam_type === "string" ? req.query.exam_type : undefined;
    let query = `SELECT ${EXAM_COLS} FROM exams WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (course_id) {
      query += " AND course_id = ?";
      params.push(course_id);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (exam_type) {
      query += " AND exam_type = ?";
      params.push(exam_type);
    }
    query += " ORDER BY date DESC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET single exam
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(`SELECT ${EXAM_COLS} FROM exams WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Exam not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST create exam
router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(examSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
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
    } = req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO exams (id, title, course_id, exam_type, date, start_time, end_time, room, max_marks, passing_marks, instructions, invigilator_id, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      title,
      course_id || null,
      exam_type || "midterm",
      date,
      start_time,
      end_time,
      room || null,
      max_marks || 100,
      passing_marks || 40,
      instructions || null,
      invigilator_id || null,
      req.user.school_id,
    );
    const exam = db
      .prepare(`SELECT ${EXAM_COLS} FROM exams WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: exam });
  }),
);

// PUT update exam
router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(examSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM exams WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Exam not found", 404));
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
      status,
      instructions,
      invigilator_id,
    } = req.body;
    db.prepare(
      `UPDATE exams SET title=?, course_id=?, exam_type=?, date=?, start_time=?, end_time=?, room=?, max_marks=?, passing_marks=?, status=?, instructions=?, invigilator_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      title,
      course_id || null,
      exam_type || "midterm",
      date,
      start_time,
      end_time,
      room || null,
      max_marks || 100,
      passing_marks || 40,
      status || "scheduled",
      instructions || null,
      invigilator_id || null,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${EXAM_COLS} FROM exams WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

// DELETE exam
router.delete(
  "/:id",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM exams WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Exam not found", 404));
    db.prepare("DELETE FROM exams WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Exam deleted" });
  }),
);

// ── Exam Results ──
router.get(
  "/:examId/results",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${RESULT_COLS} FROM exam_results WHERE exam_id = ? AND school_id = ?`,
      )
      .all(req.params.examId, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/:examId/results",
  restrictTo("admin", "teacher"),
  validate(examResultSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { student_id, marks_obtained, grade, remarks, status } = req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO exam_results (id, exam_id, student_id, marks_obtained, grade, remarks, status, school_id) VALUES (?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      req.params.examId,
      student_id,
      marks_obtained,
      grade || null,
      remarks || null,
      status || "graded",
      req.user.school_id,
    );
    const result = db
      .prepare(`SELECT ${RESULT_COLS} FROM exam_results WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: result });
  }),
);

router.put(
  "/results/:id",
  restrictTo("admin", "teacher"),
  validate(examResultSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM exam_results WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Exam result not found", 404));
    const { marks_obtained, grade, remarks, status } = req.body;
    db.prepare(
      "UPDATE exam_results SET marks_obtained=?, grade=?, remarks=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?",
    ).run(
      marks_obtained,
      grade || null,
      remarks || null,
      status || "graded",
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${RESULT_COLS} FROM exam_results WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

export default router;
