import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface SubmissionRow {
  id: string;
  assignment_id: string;
  student_id: string;
  file_url: string | null;
  text_content: string | null;
  submitted_at: string;
  status: string;
  score: number | null;
  feedback: string | null;
  school_id: string;
}

interface AnnotationRow {
  id: string;
  submission_id: string;
  teacher_id: string;
  annotation_type: "text" | "voice" | "pointer";
  content: string;
  x_pos: number | null;
  y_pos: number | null;
  rubric_id: string | null;
  score: number | null;
  school_id: string;
  created_at: string;
}

const router = Router();
router.use(protect);

// GET /api/teacher/speed-grader/submissions/:assignmentId
router.get(
  "/submissions/:assignmentId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const submissions = db
      .prepare(
        `SELECT sub.*, s.name AS student_name, s.id AS student_number
         FROM submissions sub
         JOIN students s ON s.id = sub.student_id
         WHERE sub.assignment_id = ? AND sub.school_id = ?
         ORDER BY s.name`,
      )
      .all(req.params.assignmentId, req.user.school_id) as (SubmissionRow & {
      student_name: string;
      student_number: string;
    })[];
    res.json({ status: "success", data: submissions });
  }),
);

// GET /api/teacher/speed-grader/submissions/:assignmentId/:submissionId
router.get(
  "/submissions/:assignmentId/:submissionId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const submission = db
      .prepare(
        `SELECT sub.*, s.name AS student_name
         FROM submissions sub
         JOIN students s ON s.id = sub.student_id
         WHERE sub.id = ? AND sub.school_id = ?`,
      )
      .get(req.params.submissionId, req.user.school_id) as
      | (SubmissionRow & { student_name: string })
      | undefined;
    if (!submission) throw new AppError("Submission not found", 404);

    const annotations = db
      .prepare(
        `SELECT id, submission_id, teacher_id, annotation_type, content, x_pos, y_pos, rubric_id, score, school_id, created_at FROM submission_annotations WHERE submission_id = ? AND school_id = ? ORDER BY created_at`,
      )
      .all(req.params.submissionId, req.user.school_id) as AnnotationRow[];

    res.json({ status: "success", data: { submission, annotations } });
  }),
);

// PATCH /api/teacher/speed-grader/submissions/:submissionId/grade
router.patch(
  "/submissions/:submissionId/grade",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { score, feedback, status } = req.body as {
      score?: number;
      feedback?: string;
      status?: string;
    };
    const existing = db
      .prepare(`SELECT id FROM submissions WHERE id = ? AND school_id = ?`)
      .get(req.params.submissionId, req.user.school_id);
    if (!existing) throw new AppError("Submission not found", 404);

    db.prepare(
      `UPDATE submissions SET score = COALESCE(?, score), feedback = COALESCE(?, feedback), status = COALESCE(?, status) WHERE id = ?`,
    ).run(
      score ?? null,
      feedback ?? null,
      status ?? null,
      req.params.submissionId,
    );

    res.json({ status: "success", data: null });
  }),
);

// POST /api/teacher/speed-grader/annotations
router.post(
  "/annotations",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      submission_id,
      annotation_type,
      content,
      x_pos,
      y_pos,
      rubric_id,
      score,
    } = req.body as {
      submission_id: string;
      annotation_type: "text" | "voice" | "pointer";
      content: string;
      x_pos?: number;
      y_pos?: number;
      rubric_id?: string;
      score?: number;
    };
    if (!submission_id || !annotation_type || !content)
      throw new AppError(
        "submission_id, annotation_type, content are required",
        400,
      );

    const id = uuidv4();
    db.prepare(
      `INSERT INTO submission_annotations (id, submission_id, teacher_id, annotation_type, content, x_pos, y_pos, rubric_id, score, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      submission_id,
      req.user.id,
      annotation_type,
      content,
      x_pos ?? null,
      y_pos ?? null,
      rubric_id ?? null,
      score ?? null,
      req.user.school_id,
    );

    res.status(201).json({ status: "success", data: { id } });
  }),
);

// DELETE /api/teacher/speed-grader/annotations/:id
router.delete(
  "/annotations/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id FROM submission_annotations WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!existing) throw new AppError("Annotation not found", 404);
    db.prepare(`DELETE FROM submission_annotations WHERE id = ?`).run(
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

export default router;
