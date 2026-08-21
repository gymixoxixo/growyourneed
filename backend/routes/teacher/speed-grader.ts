import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { getSafeInternalOrHttpUrl } from "../../../shared/platform";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { emitToSchool } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";

type SubmissionStatus = "submitted" | "graded" | "returned" | "late";
type AnnotationType = "text" | "voice" | "pointer";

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

interface AnnotationRow {
  id: string;
  submission_id: string;
  teacher_id: string;
  annotation_type: AnnotationType;
  content: string;
  x_pos: number | null;
  y_pos: number | null;
  rubric_id: string | null;
  score: number | null;
  school_id: string;
  created_at: string;
}

interface AccessibleAssignmentRow {
  id: string;
  course_id: string;
  teacher_id: string;
  max_score: number | null;
}

interface SubmissionAccessRow extends SubmissionRow {
  teacher_id: string;
  max_score: number | null;
}

interface SubmissionWithStudent extends SubmissionRow {
  student_name: string;
  student_number: string;
}

interface SubmissionDetailRow extends SubmissionRow {
  student_name: string;
}

interface GradePayload {
  score?: unknown;
  feedback?: unknown;
  status?: unknown;
}

interface AnnotationPayload {
  submission_id?: unknown;
  annotation_type?: unknown;
  content?: unknown;
  x_pos?: unknown;
  y_pos?: unknown;
  rubric_id?: unknown;
  score?: unknown;
}

const SUBMISSION_STATUSES = new Set<SubmissionStatus>(["submitted", "graded", "returned", "late"]);

const ANNOTATION_TYPES = new Set<AnnotationType>(["text", "voice", "pointer"]);

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

function toSafeSubmissionWithStudent(row: SubmissionWithStudent): SubmissionWithStudent {
  return {
    ...row,
    file_url: getSafeInternalOrHttpUrl(row.file_url),
  };
}

function toSafeSubmissionDetailRow(row: SubmissionDetailRow): SubmissionDetailRow {
  return {
    ...row,
    file_url: getSafeInternalOrHttpUrl(row.file_url),
  };
}

function toSafeSubmissionAccessRow(row: SubmissionAccessRow): SubmissionAccessRow {
  return {
    ...row,
    file_url: getSafeInternalOrHttpUrl(row.file_url),
  };
}

function canAccessTeacherOwnedRow(req: AuthRequest, teacherId: string): boolean {
  return req.user.role === "admin" || teacherId === req.user.id;
}

function requireSpeedGraderSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped grading access required", 403);
  }
  return req.user.school_id;
}

async function getAccessibleAssignment(
  req: AuthRequest,
  assignmentId: string,
  schoolId: string,
): Promise<AccessibleAssignmentRow> {
  const assignment = await qGet<AccessibleAssignmentRow>(
    `SELECT a.id, a.course_id, c.teacher_id, a.max_score
     FROM assignments a
     JOIN courses c
       ON c.id = a.course_id
      AND c.school_id = a.school_id
     WHERE a.id = ?
       AND a.school_id = ?`,
    [assignmentId, schoolId],
  );

  if (!(assignment && canAccessTeacherOwnedRow(req, assignment.teacher_id))) {
    throw new AppError("Assignment not found", 404);
  }

  return assignment;
}

async function getAccessibleSubmission(
  req: AuthRequest,
  submissionId: string,
  schoolId: string,
): Promise<SubmissionAccessRow> {
  const submission = await qGet<SubmissionAccessRow>(
    `SELECT sub.id, sub.assignment_id, sub.student_id, sub.file_url,
            sub.text_content, sub.submitted_at, sub.status, sub.score,
            sub.feedback, sub.school_id, c.teacher_id, a.max_score
     FROM submissions sub
     JOIN assignments a
       ON a.id = sub.assignment_id
      AND a.school_id = sub.school_id
     JOIN courses c
       ON c.id = a.course_id
      AND c.school_id = a.school_id
     WHERE sub.id = ?
       AND sub.school_id = ?`,
    [submissionId, schoolId],
  );

  if (!(submission && canAccessTeacherOwnedRow(req, submission.teacher_id))) {
    throw new AppError("Submission not found", 404);
  }

  return submission;
}

function parseOptionalScore(value: unknown, maxScore: number | null): number | undefined {
  if (value === undefined) return;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new AppError("Score must be a finite number.", 400);
  }
  if (value < 0) {
    throw new AppError("Score cannot be negative.", 400);
  }
  if (maxScore !== null && value > maxScore) {
    throw new AppError(`Score cannot exceed ${maxScore}.`, 400);
  }
  return value;
}

function parseOptionalStatus(value: unknown): SubmissionStatus | undefined {
  if (value === undefined) return;
  if (typeof value !== "string" || !SUBMISSION_STATUSES.has(value as SubmissionStatus)) {
    throw new AppError("Invalid submission status.", 400);
  }
  return value as SubmissionStatus;
}

function parseOptionalFeedback(value: unknown): string | undefined {
  if (value === undefined) return;
  if (typeof value !== "string") {
    throw new AppError("Feedback must be text.", 400);
  }
  return value.trim();
}

function parseAnnotationType(value: unknown): AnnotationType {
  if (typeof value !== "string" || !ANNOTATION_TYPES.has(value as AnnotationType)) {
    throw new AppError("Invalid annotation type.", 400);
  }
  return value as AnnotationType;
}

function parseOptionalNumber(value: unknown, field: string): number | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new AppError(`${field} must be a finite number.`, 400);
  }
  return value;
}

function parseOptionalText(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new AppError("Optional text fields must be strings.", 400);
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

// GET /api/teacher/speed-grader/submissions/:assignmentId
router.get(
  "/submissions/:assignmentId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSpeedGraderSchoolId(req);
    await getAccessibleAssignment(req, req.params.assignmentId, schoolId);

    const submissions = await qAll<SubmissionWithStudent>(
      `SELECT sub.id, sub.assignment_id, sub.student_id, sub.file_url,
              sub.text_content, sub.submitted_at, sub.status, sub.score,
              sub.feedback, sub.school_id, s.name AS student_name, s.id AS student_number
       FROM submissions sub
       JOIN students s
         ON s.id = sub.student_id
        AND s.school_id = sub.school_id
       WHERE sub.assignment_id = ?
         AND sub.school_id = ?
         AND sub.id = (
           SELECT sub2.id
           FROM submissions sub2
           WHERE sub2.assignment_id = sub.assignment_id
             AND sub2.student_id = sub.student_id
             AND sub2.school_id = sub.school_id
           ORDER BY sub2.submitted_at DESC, sub2.id DESC
           LIMIT 1
         )
       ORDER BY s.name`,
      [req.params.assignmentId, schoolId],
    );

    res.json({
      status: "success",
      data: submissions.map(toSafeSubmissionWithStudent),
    });
  }),
);

// GET /api/teacher/speed-grader/submissions/:assignmentId/:submissionId
router.get(
  "/submissions/:assignmentId/:submissionId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSpeedGraderSchoolId(req);
    await getAccessibleAssignment(req, req.params.assignmentId, schoolId);

    const submission = await qGet<SubmissionDetailRow>(
      `SELECT sub.id, sub.assignment_id, sub.student_id, sub.file_url,
              sub.text_content, sub.submitted_at, sub.status, sub.score,
              sub.feedback, sub.school_id, s.name AS student_name
       FROM submissions sub
       JOIN students s
         ON s.id = sub.student_id
        AND s.school_id = sub.school_id
       WHERE sub.id = ?
         AND sub.assignment_id = ?
         AND sub.school_id = ?`,
      [req.params.submissionId, req.params.assignmentId, schoolId],
    );
    if (!submission) throw new AppError("Submission not found", 404);

    await getAccessibleSubmission(req, submission.id, schoolId);

    const annotations = await qAll<AnnotationRow>(
      `SELECT id, submission_id, teacher_id, annotation_type, content,
              x_pos, y_pos, rubric_id, score, school_id, created_at
       FROM submission_annotations
       WHERE submission_id = ?
         AND school_id = ?
       ORDER BY created_at`,
      [req.params.submissionId, schoolId],
    );

    res.json({
      status: "success",
      data: { submission: toSafeSubmissionDetailRow(submission), annotations },
    });
  }),
);

// PATCH /api/teacher/speed-grader/submissions/:submissionId/grade
router.patch(
  "/submissions/:submissionId/grade",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSpeedGraderSchoolId(req);
    const existing = await getAccessibleSubmission(req, req.params.submissionId, schoolId);
    const payload = req.body as GradePayload | undefined;
    const score = parseOptionalScore(payload?.score, existing.max_score);
    const feedback = parseOptionalFeedback(payload?.feedback);
    const status = parseOptionalStatus(payload?.status);

    const updates: string[] = [];
    const values: Array<string | number | null> = [];
    if (score !== undefined) {
      updates.push("score = ?");
      values.push(score);
    }
    if (feedback !== undefined) {
      updates.push("feedback = ?");
      values.push(feedback.length > 0 ? feedback : null);
    }
    if (status !== undefined) {
      updates.push("status = ?");
      values.push(status);
    }

    if (updates.length === 0) {
      throw new AppError("No grading changes were provided.", 400);
    }

    await qRun(`UPDATE submissions SET ${updates.join(", ")} WHERE id = ? AND school_id = ?`, [
      ...values,
      req.params.submissionId,
      schoolId,
    ]);

    const updated = await getAccessibleSubmission(req, req.params.submissionId, schoolId);

    emitToSchool(schoolId, "submission:graded", {
      id: updated.id,
      assignment_id: updated.assignment_id,
      student_id: updated.student_id,
      status: updated.status,
      score: updated.score,
    });

    res.json({ status: "success", data: toSafeSubmissionAccessRow(updated) });
  }),
);

// POST /api/teacher/speed-grader/annotations
router.post(
  "/annotations",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSpeedGraderSchoolId(req);
    const payload = req.body as AnnotationPayload | undefined;
    if (typeof payload?.submission_id !== "string") {
      throw new AppError("submission_id is required.", 400);
    }
    if (typeof payload.content !== "string" || payload.content.trim().length === 0) {
      throw new AppError("content is required.", 400);
    }

    const submission = await getAccessibleSubmission(req, payload.submission_id, schoolId);
    const annotationType = parseAnnotationType(payload.annotation_type);
    const xPos = parseOptionalNumber(payload.x_pos, "x_pos");
    const yPos = parseOptionalNumber(payload.y_pos, "y_pos");
    const rubricId = parseOptionalText(payload.rubric_id);
    const score = parseOptionalScore(payload.score, submission.max_score) ?? null;
    const id = uuidv4();

    await qRun(
      `INSERT INTO submission_annotations (
        id,
        submission_id,
        teacher_id,
        annotation_type,
        content,
        x_pos,
        y_pos,
        rubric_id,
        score,
        school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        payload.submission_id,
        req.user.id,
        annotationType,
        payload.content.trim(),
        xPos,
        yPos,
        rubricId,
        score,
        schoolId,
      ],
    );

    emitToSchool(schoolId, "submission:annotation:created", {
      id,
      submission_id: payload.submission_id,
      assignment_id: submission.assignment_id,
      student_id: submission.student_id,
    });

    res.status(201).json({ status: "success", data: { id } });
  }),
);

// DELETE /api/teacher/speed-grader/annotations/:id
router.delete(
  "/annotations/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSpeedGraderSchoolId(req);
    const annotation = await qGet<{
      id: string;
      submission_id: string;
      assignment_id: string;
      student_id: string;
      teacher_id: string;
    }>(
      `SELECT ann.id, ann.submission_id, sub.assignment_id, sub.student_id,
              c.teacher_id
       FROM submission_annotations ann
       JOIN submissions sub
         ON sub.id = ann.submission_id
        AND sub.school_id = ann.school_id
       JOIN assignments a
         ON a.id = sub.assignment_id
        AND a.school_id = sub.school_id
       JOIN courses c
         ON c.id = a.course_id
        AND c.school_id = a.school_id
       WHERE ann.id = ?
         AND ann.school_id = ?`,
      [req.params.id, schoolId],
    );

    if (!(annotation && canAccessTeacherOwnedRow(req, annotation.teacher_id))) {
      throw new AppError("Annotation not found", 404);
    }

    await qRun("DELETE FROM submission_annotations WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);

    emitToSchool(schoolId, "submission:annotation:deleted", {
      id: annotation.id,
      submission_id: annotation.submission_id,
      assignment_id: annotation.assignment_id,
      student_id: annotation.student_id,
    });

    res.json({ status: "success", data: null });
  }),
);

export default router;
