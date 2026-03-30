import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface PollRow {
  id: string;
  teacher_id: string;
  class_id: string;
  title: string;
  type: "poll" | "exit-ticket" | "quiz";
  questions_json: string;
  status: "draft" | "active" | "closed";
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface PollResponseRow {
  id: string;
  poll_id: string;
  student_id: string;
  answers_json: string;
  submitted_at: string;
  school_id: string;
}

const router = Router();
router.use(protect);

// GET /api/teacher/polls
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { class_id, status } = req.query as {
      class_id?: string;
      status?: string;
    };
    let sql = `SELECT p.*, co.name AS class_name,
               (SELECT COUNT(*) FROM poll_responses r WHERE r.poll_id = p.id) AS response_count
               FROM classroom_polls p
               LEFT JOIN classes c ON c.id = p.class_id
               LEFT JOIN courses co ON co.id = c.course_id
               WHERE p.teacher_id = ? AND p.school_id = ?`;
    const params: string[] = [req.user.id, req.user.school_id];
    if (class_id) {
      sql += ` AND p.class_id = ?`;
      params.push(class_id);
    }
    if (status) {
      sql += ` AND p.status = ?`;
      params.push(status);
    }
    sql += ` ORDER BY p.created_at DESC`;
    const polls = db.prepare(sql).all(...params);
    res.json({ status: "success", data: polls });
  }),
);

// GET /api/teacher/polls/:id/results
router.get(
  "/:id/results",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const poll = db
      .prepare(
        `SELECT id, teacher_id, class_id, title, type, questions_json, status, school_id, created_at, updated_at FROM classroom_polls WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as PollRow | undefined;
    if (!poll) throw new AppError("Poll not found", 404);

    const responses = db
      .prepare(
        `SELECT r.*, s.name AS student_name FROM poll_responses r
         JOIN students s ON s.id = r.student_id
         WHERE r.poll_id = ? AND r.school_id = ? ORDER BY r.submitted_at`,
      )
      .all(req.params.id, req.user.school_id) as (PollResponseRow & {
      student_name: string;
    })[];

    res.json({ status: "success", data: { poll, responses } });
  }),
);

// POST /api/teacher/polls — create poll
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { class_id, title, type, questions } = req.body as {
      class_id: string;
      title: string;
      type: "poll" | "exit-ticket" | "quiz";
      questions: unknown[];
    };
    if (!class_id || !title || !type || !questions)
      throw new AppError("class_id, title, type, questions are required", 400);
    const validTypes = ["poll", "exit-ticket", "quiz"];
    if (!validTypes.includes(type)) throw new AppError("Invalid type", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO classroom_polls (id, teacher_id, class_id, title, type, questions_json, status, school_id)
       VALUES (?, ?, ?, ?, ?, ?, 'draft', ?)`,
    ).run(
      id,
      req.user.id,
      class_id,
      title,
      type,
      JSON.stringify(questions),
      req.user.school_id,
    );

    const poll = db
      .prepare(
        `SELECT id, teacher_id, class_id, title, type, questions_json, status, school_id, created_at, updated_at FROM classroom_polls WHERE id = ?`,
      )
      .get(id) as PollRow;
    res.status(201).json({ status: "success", data: poll });
  }),
);

// PATCH /api/teacher/polls/:id/status — activate or close
router.patch(
  "/:id/status",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { status } = req.body as { status: "draft" | "active" | "closed" };
    const valid = ["draft", "active", "closed"];
    if (!valid.includes(status)) throw new AppError("Invalid status", 400);

    const poll = db
      .prepare(
        `SELECT id FROM classroom_polls WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id);
    if (!poll) throw new AppError("Poll not found", 404);

    db.prepare(
      `UPDATE classroom_polls SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(status, req.params.id);
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/teacher/polls/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const poll = db
      .prepare(
        `SELECT id FROM classroom_polls WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id);
    if (!poll) throw new AppError("Poll not found", 404);
    db.prepare(`DELETE FROM classroom_polls WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
