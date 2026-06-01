import { Response, Router } from "express";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { uploadDocument } from "../../middleware/upload";
import { emitToSchool } from "../../socket";
import { uploadMulterFile } from "../../utils/storage";
import { AppError, catchAsync } from "../../utils/error-handler";

type SubmissionStatus = "submitted" | "graded" | "returned" | "late";

interface AssignmentRow {
  id: string;
  course_id: string;
  course_name: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  max_score: number | null;
  status: "pending" | SubmissionStatus;
  assignment_status: "active" | "closed" | "draft";
  submission_id: string | null;
  submission_status: SubmissionStatus | null;
  submitted_at: string | null;
  submission_score: number | null;
  submission_feedback: string | null;
  submission_file_url: string | null;
  submission_text_content: string | null;
  school_id: string;
  created_at: string;
}

interface StudentIdentityRow {
  id: string;
}

interface AssignmentAccessRow {
  id: string;
  due_date: string | null;
  status: "active" | "closed" | "draft";
}

interface SubmissionIdentityRow {
  id: string;
  status: SubmissionStatus;
}

interface SubmissionRow {
  id: string;
  assignment_id: string;
  student_id: string;
  file_url: string | null;
  text_content: string | null;
  submitted_at: string;
  status: SubmissionStatus;
  score: number | null;
  feedback: string | null;
  school_id: string;
}

const COLS = `a.id, a.course_id, c.name AS course_name, a.title, a.description,
  a.due_date, a.max_score, COALESCE(sub.status, 'pending') AS status,
  a.status AS assignment_status, sub.id AS submission_id,
  sub.status AS submission_status, sub.submitted_at,
  sub.score AS submission_score, sub.feedback AS submission_feedback,
  sub.file_url AS submission_file_url,
  sub.text_content AS submission_text_content,
  a.school_id, a.created_at`;

const router = Router();
router.use(protect);

function resolveTextContent(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isPastDue(dueDate: string | null): boolean {
  if (!dueDate) return false;
  const parsed = new Date(dueDate);
  if (Number.isNaN(parsed.getTime())) return false;

  if (/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    parsed.setHours(23, 59, 59, 999);
  }

  return parsed.getTime() < Date.now();
}

async function persistSubmissionFile(req: AuthRequest): Promise<string | null> {
  if (!req.file) return null;

  const stored = await uploadMulterFile(req.file, "documents");
  const id = uuidv4();
  const storedName = path.basename(stored.key);

  db.prepare(
    `INSERT INTO uploaded_files (
      id,
      original_name,
      stored_name,
      mime_type,
      size,
      category,
      file_url,
      storage_key,
      uploaded_by,
      school_id,
      individual_account_id,
      owner_type,
      owner_id,
      thread_id,
      message_id,
      file_purpose
    ) VALUES (?, ?, ?, ?, ?, 'document', ?, ?, ?, ?, NULL, 'school', ?, NULL, NULL, ?)`,
  ).run(
    id,
    req.file.originalname,
    storedName,
    req.file.mimetype,
    req.file.size,
    stored.url,
    stored.key,
    req.user.id,
    req.user.school_id,
    req.user.school_id,
    "assignment-submission",
  );

  return stored.url;
}

// GET /api/student/assignments - assignments for courses student is enrolled in
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = db
      .prepare(
        "SELECT id FROM students WHERE email = ? AND school_id = ? AND status = 'active'",
      )
      .get(req.user.email, req.user.school_id) as
      | StudentIdentityRow
      | undefined;

    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }

    const assignments = db
      .prepare(
        `SELECT ${COLS}
         FROM assignments a
         JOIN courses c ON a.course_id = c.id AND c.school_id = a.school_id
         JOIN enrollments e ON e.course_id = a.course_id
           AND e.student_id = ?
           AND e.school_id = a.school_id
           AND e.status = 'active'
         LEFT JOIN submissions sub ON sub.id = (
           SELECT sub2.id
           FROM submissions sub2
           WHERE sub2.assignment_id = a.id
             AND sub2.student_id = e.student_id
             AND sub2.school_id = a.school_id
           ORDER BY sub2.submitted_at DESC, sub2.id DESC
           LIMIT 1
         )
         WHERE a.school_id = ? AND a.status != 'draft'
         ORDER BY a.due_date ASC`,
      )
      .all(student.id, req.user.school_id) as AssignmentRow[];

    res.json({ status: "success", data: assignments });
  }),
);

// POST /api/student/assignments/:id/submissions - submit work for an active assignment
router.post(
  "/:id/submissions",
  uploadDocument.single("file"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = db
      .prepare(
        "SELECT id FROM students WHERE email = ? AND school_id = ? AND status = 'active'",
      )
      .get(req.user.email, req.user.school_id) as
      | StudentIdentityRow
      | undefined;

    if (!student) {
      throw new AppError("Active student profile not found.", 404);
    }

    const assignment = db
      .prepare(
        `SELECT a.id, a.due_date, a.status
         FROM assignments a
         JOIN courses c ON c.id = a.course_id AND c.school_id = a.school_id
         JOIN enrollments e ON e.course_id = a.course_id
           AND e.student_id = ?
           AND e.school_id = a.school_id
           AND e.status = 'active'
         WHERE a.id = ?
           AND a.school_id = ?`,
      )
      .get(student.id, req.params.id, req.user.school_id) as
      | AssignmentAccessRow
      | undefined;

    if (!assignment) {
      throw new AppError("Assignment not found for this student.", 404);
    }

    if (assignment.status !== "active") {
      throw new AppError("This assignment is not open for submissions.", 409);
    }

    const latestSubmission = db
      .prepare(
        `SELECT id, status
         FROM submissions
         WHERE assignment_id = ? AND student_id = ? AND school_id = ?
         ORDER BY submitted_at DESC, id DESC
         LIMIT 1`,
      )
      .get(assignment.id, student.id, req.user.school_id) as
      | SubmissionIdentityRow
      | undefined;

    if (latestSubmission?.status === "graded") {
      throw new AppError("This assignment has already been graded.", 409);
    }

    const body = req.body as
      | { text_content?: unknown; notes?: unknown }
      | undefined;
    const textContent = resolveTextContent(body?.text_content ?? body?.notes);

    if (!req.file && !textContent) {
      throw new AppError("A file or text submission is required.", 400);
    }

    const fileUrl = await persistSubmissionFile(req);
    const submissionId = uuidv4();
    const submittedAt = new Date().toISOString();
    const submissionStatus: SubmissionStatus = isPastDue(assignment.due_date)
      ? "late"
      : "submitted";

    db.prepare(
      `INSERT INTO submissions (
        id,
        assignment_id,
        student_id,
        file_url,
        text_content,
        submitted_at,
        status,
        school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      submissionId,
      assignment.id,
      student.id,
      fileUrl,
      textContent,
      submittedAt,
      submissionStatus,
      req.user.school_id,
    );

    const submission = db
      .prepare(
        `SELECT id, assignment_id, student_id, file_url, text_content,
                submitted_at, status, score, feedback, school_id
         FROM submissions
         WHERE id = ? AND school_id = ?`,
      )
      .get(submissionId, req.user.school_id) as SubmissionRow;

    emitToSchool(req.user.school_id, "submission:created", {
      id: submission.id,
      assignment_id: submission.assignment_id,
      student_id: submission.student_id,
      status: submission.status,
    });

    res.status(201).json({ status: "success", data: submission });
  }),
);

export default router;
