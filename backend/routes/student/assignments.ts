import path from "node:path";
import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  StudentAssignment,
  StudentAssignmentListResponse,
  StudentAssignmentSubmissionCreatePayload,
  StudentAssignmentSubmissionStatus,
  StudentSubmission,
  StudentSubmissionResponse,
} from "../../../shared/student-assignments";
import { getSafeStudentAssignmentSubmissionFileUrl } from "../../../shared/student-assignments";
import { knex, qAll, qGet } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { uploadDocument } from "../../middleware/upload";
import { validate } from "../../middleware/validate";
import { emitToSchool } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";
import { uploadMulterFile } from "../../utils/storage";
import type { ActiveStudentIdentity } from "../../utils/student-identity";
import { getActiveStudentIdentity, requireStudentSchoolId } from "../../utils/student-identity";
import {
  studentAssignmentListQuerySchema,
  studentAssignmentSubmissionCreateSchema,
  studentAssignmentSubmissionParamsSchema,
} from "../../validations";

interface AssignmentAccessRow {
  id: string;
  due_date: string | null;
  status: "active" | "closed" | "draft";
}

interface SubmissionIdentityRow {
  id: string;
  status: StudentAssignmentSubmissionStatus;
}

interface StoredSubmissionFile {
  original_name: string;
  stored_name: string;
  mime_type: string;
  size: number;
  file_url: string;
  storage_key: string;
}

interface SubmissionInsertInput {
  id: string;
  assignment_id: string;
  student_id: string;
  file_url: string | null;
  text_content: string | null;
  submitted_at: string;
  status: StudentAssignmentSubmissionStatus;
  school_id: string;
  uploaded_file: StoredSubmissionFile | null;
  uploaded_by: string;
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
router.use(restrictTo("student"));

async function requireActiveStudent(req: AuthRequest): Promise<ActiveStudentIdentity> {
  const student = await getActiveStudentIdentity(req);
  if (!student) {
    throw new AppError("Active student profile not found.", 404);
  }
  return student;
}

function trimOptionalSubmissionText(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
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

async function storeSubmissionFile(
  file: Express.Multer.File | undefined,
): Promise<StoredSubmissionFile | null> {
  if (!file) return null;

  const stored = await uploadMulterFile(file, "documents");
  const storedName = path.basename(stored.key);
  const safeFileUrl = getSafeStudentAssignmentSubmissionFileUrl(stored.url);
  if (!safeFileUrl) {
    throw new AppError("Stored assignment file URL is not safe.", 500);
  }

  return {
    original_name: file.originalname,
    stored_name: storedName,
    mime_type: file.mimetype,
    size: file.size,
    file_url: safeFileUrl,
    storage_key: stored.key,
  };
}

function serializeStudentAssignment(assignment: StudentAssignment): StudentAssignment {
  return {
    ...assignment,
    submission_file_url: getSafeStudentAssignmentSubmissionFileUrl(assignment.submission_file_url),
  };
}

function serializeStudentSubmission(submission: StudentSubmission): StudentSubmission {
  return {
    ...submission,
    file_url: getSafeStudentAssignmentSubmissionFileUrl(submission.file_url),
  };
}

async function insertSubmissionWithFileMetadata(input: SubmissionInsertInput): Promise<void> {
  await knex.transaction(async (trx) => {
    if (input.uploaded_file) {
      await trx.raw(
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
        [
          uuidv4(),
          input.uploaded_file.original_name,
          input.uploaded_file.stored_name,
          input.uploaded_file.mime_type,
          input.uploaded_file.size,
          input.uploaded_file.file_url,
          input.uploaded_file.storage_key,
          input.uploaded_by,
          input.school_id,
          input.school_id,
          "assignment-submission",
        ],
      );
    }

    await trx.raw(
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
      [
        input.id,
        input.assignment_id,
        input.student_id,
        input.file_url,
        input.text_content,
        input.submitted_at,
        input.status,
        input.school_id,
      ],
    );
  });
}

async function getAccessibleAssignmentForStudent(
  studentId: string,
  assignmentId: string,
  schoolId: string,
): Promise<AssignmentAccessRow> {
  const assignment = await qGet<AssignmentAccessRow>(
    `SELECT a.id, a.due_date, a.status
       FROM assignments a
       JOIN courses c ON c.id = a.course_id AND c.school_id = a.school_id
       JOIN enrollments e ON e.course_id = a.course_id
         AND e.student_id = ?
         AND e.school_id = a.school_id
         AND e.status = 'active'
       WHERE a.id = ?
         AND a.school_id = ?`,
    [studentId, assignmentId, schoolId],
  );

  if (!assignment) {
    throw new AppError("Assignment not found for this student.", 404);
  }

  if (assignment.status !== "active") {
    throw new AppError("This assignment is not open for submissions.", 409);
  }

  return assignment;
}

async function assertAssignmentCanReceiveSubmission(
  assignmentId: string,
  studentId: string,
  schoolId: string,
): Promise<void> {
  const latestSubmission = await qGet<SubmissionIdentityRow>(
    `SELECT id, status
       FROM submissions
       WHERE assignment_id = ? AND student_id = ? AND school_id = ?
       ORDER BY submitted_at DESC, id DESC
       LIMIT 1`,
    [assignmentId, studentId, schoolId],
  );

  if (latestSubmission?.status === "graded") {
    throw new AppError("This assignment has already been graded.", 409);
  }
}

function getSubmissionText(body: StudentAssignmentSubmissionCreatePayload): string | null {
  return trimOptionalSubmissionText(body.text_content) ?? trimOptionalSubmissionText(body.notes);
}

function requireSubmissionContent(
  file: Express.Multer.File | undefined,
  textContent: string | null,
): void {
  if (!(file || textContent)) {
    throw new AppError("A file or text submission is required.", 400);
  }
}

async function loadSavedSubmission(
  submissionId: string,
  schoolId: string,
): Promise<StudentSubmission> {
  const submission = await qGet<StudentSubmission>(
    `SELECT id, assignment_id, student_id, file_url, text_content,
              submitted_at, status, score, feedback, school_id
       FROM submissions
       WHERE id = ? AND school_id = ?`,
    [submissionId, schoolId],
  );

  if (!submission) {
    throw new AppError("Submission could not be loaded after save.", 500);
  }

  return submission;
}

// GET /api/student/assignments - assignments for courses student is enrolled in
router.get(
  "/",
  validate(studentAssignmentListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentAssignmentListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await getActiveStudentIdentity(req);
    if (!student) {
      const response: StudentAssignmentListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const assignments = await qAll<StudentAssignment>(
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
      [student.id, schoolId],
    );

    const response: StudentAssignmentListResponse = {
      status: "success",
      data: assignments.map(serializeStudentAssignment),
    };
    res.json(response);
  }),
);

// POST /api/student/assignments/:id/submissions - submit work for an active assignment
router.post(
  "/:id/submissions",
  validate(studentAssignmentSubmissionParamsSchema),
  uploadDocument.single("file"),
  validate(studentAssignmentSubmissionCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentSubmissionResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await requireActiveStudent(req);
    const assignment = await getAccessibleAssignmentForStudent(student.id, req.params.id, schoolId);
    await assertAssignmentCanReceiveSubmission(assignment.id, student.id, schoolId);

    const body = req.body as StudentAssignmentSubmissionCreatePayload;
    const textContent = getSubmissionText(body);
    requireSubmissionContent(req.file, textContent);

    const storedFile = await storeSubmissionFile(req.file);
    const submissionId = uuidv4();
    const submittedAt = new Date().toISOString();
    const submissionStatus: StudentAssignmentSubmissionStatus = isPastDue(assignment.due_date)
      ? "late"
      : "submitted";

    await insertSubmissionWithFileMetadata({
      id: submissionId,
      assignment_id: assignment.id,
      student_id: student.id,
      file_url: storedFile?.file_url ?? null,
      text_content: textContent,
      submitted_at: submittedAt,
      status: submissionStatus,
      school_id: schoolId,
      uploaded_file: storedFile,
      uploaded_by: req.user.id,
    });

    const submission = await loadSavedSubmission(submissionId, schoolId);

    emitToSchool(schoolId, "submission:created", {
      id: submission.id,
      assignment_id: submission.assignment_id,
      student_id: submission.student_id,
      status: submission.status,
    });

    const response: StudentSubmissionResponse = {
      status: "success",
      data: serializeStudentSubmission(submission),
    };
    res.status(201).json(response);
  }),
);

export default router;
