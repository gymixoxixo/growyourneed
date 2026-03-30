import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface ExamSession {
  id: string;
  exam_id: string;
  teacher_id: string;
  student_ids_json: string;
  status: "pending" | "active" | "ended";
  integrity_events_json: string;
  school_id: string;
  started_at: string | null;
  ended_at: string | null;
}

const router = Router();
router.use(protect);

// GET /api/teacher/integrity — exam monitor sessions
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const sessions = db
      .prepare(
        `SELECT es.*, e.title AS exam_title FROM exam_sessions es
         LEFT JOIN exams e ON e.id = es.exam_id
         WHERE es.teacher_id = ? AND es.school_id = ?
         ORDER BY es.started_at DESC`,
      )
      .all(req.user.id, req.user.school_id) as (ExamSession & {
      exam_title: string;
    })[];
    res.json({ status: "success", data: sessions });
  }),
);

// GET /api/teacher/integrity/:id — session detail with integrity events
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const session = db
      .prepare(
        `SELECT es.*, e.title AS exam_title FROM exam_sessions es
         LEFT JOIN exams e ON e.id = es.exam_id
         WHERE es.id = ? AND es.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as
      | (ExamSession & { exam_title: string })
      | undefined;
    if (!session) throw new AppError("Session not found", 404);
    res.json({ status: "success", data: session });
  }),
);

// POST /api/teacher/integrity — start a monitoring session
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { exam_id, student_ids } = req.body as {
      exam_id: string;
      student_ids: string[];
    };
    if (!exam_id || !Array.isArray(student_ids))
      throw new AppError("exam_id and student_ids are required", 400);

    // Verify exam belongs to this school
    const exam = db
      .prepare(`SELECT id FROM exams WHERE id = ? AND school_id = ?`)
      .get(exam_id, req.user.school_id);
    if (!exam) throw new AppError("Exam not found", 404);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO exam_sessions (id, exam_id, teacher_id, student_ids_json, status, integrity_events_json, school_id, started_at)
       VALUES (?, ?, ?, ?, 'active', '[]', ?, CURRENT_TIMESTAMP)`,
    ).run(
      id,
      exam_id,
      req.user.id,
      JSON.stringify(student_ids),
      req.user.school_id,
    );

    const session = db
      .prepare(
        `SELECT id, exam_id, teacher_id, student_ids_json, status, integrity_events_json, school_id, started_at, ended_at FROM exam_sessions WHERE id = ?`,
      )
      .get(id) as ExamSession;
    res.status(201).json({ status: "success", data: session });
  }),
);

// POST /api/teacher/integrity/:id/event — log an integrity event
router.post(
  "/:id/event",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { student_id, event_type, description } = req.body as {
      student_id: string;
      event_type: string;
      description?: string;
    };
    if (!student_id || !event_type)
      throw new AppError("student_id and event_type are required", 400);

    const session = db
      .prepare(
        `SELECT id, exam_id, teacher_id, student_ids_json, status, integrity_events_json, school_id, started_at, ended_at FROM exam_sessions WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as ExamSession | undefined;
    if (!session) throw new AppError("Session not found", 404);

    const events = JSON.parse(session.integrity_events_json) as Array<{
      student_id: string;
      event_type: string;
      description?: string;
      timestamp: string;
    }>;
    events.push({
      student_id,
      event_type,
      description,
      timestamp: new Date().toISOString(),
    });
    db.prepare(
      `UPDATE exam_sessions SET integrity_events_json = ? WHERE id = ?`,
    ).run(JSON.stringify(events), req.params.id);
    res.json({ status: "success", data: null });
  }),
);

// PATCH /api/teacher/integrity/:id/end — end monitoring session
router.patch(
  "/:id/end",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const session = db
      .prepare(
        `SELECT id FROM exam_sessions WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id);
    if (!session) throw new AppError("Session not found", 404);
    db.prepare(
      `UPDATE exam_sessions SET status = 'ended', ended_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
