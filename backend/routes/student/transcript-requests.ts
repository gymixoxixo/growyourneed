import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import type {
  StudentTranscriptRequest,
  StudentTranscriptRequestCreateResponse,
  StudentTranscriptRequestListResponse,
  StudentTranscriptRequestPayload,
} from "../../../shared/student-transcript-requests";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  studentTranscriptRequestCreateSchema,
  studentTranscriptRequestListQuerySchema,
} from "../../validations";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

function nullableTrimmed(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function selectStudentTranscriptRequest(
  id: string,
  studentId: string,
  schoolId: string,
): StudentTranscriptRequest | undefined {
  return db
    .prepare(
      `SELECT tr.id,
              tr.student_id,
              s.name AS student_name,
              tr.purpose,
              tr.status,
              tr.notes,
              tr.school_id,
              tr.created_at,
              tr.updated_at
       FROM transcript_requests tr
       LEFT JOIN students s
         ON s.id = tr.student_id
        AND s.school_id = tr.school_id
       WHERE tr.id = ?
         AND tr.student_id = ?
         AND tr.school_id = ?`,
    )
    .get(id, studentId, schoolId) as StudentTranscriptRequest | undefined;
}

router.get(
  "/",
  validate(studentTranscriptRequestListQuerySchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentTranscriptRequestListResponse>,
    ) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        res.json({ status: "success", data: [] });
        return;
      }

      const requests = db
        .prepare(
          `SELECT tr.id,
                  tr.student_id,
                  s.name AS student_name,
                  tr.purpose,
                  tr.status,
                  tr.notes,
                  tr.school_id,
                  tr.created_at,
                  tr.updated_at
           FROM transcript_requests tr
           LEFT JOIN students s
             ON s.id = tr.student_id
            AND s.school_id = tr.school_id
           WHERE tr.student_id = ? AND tr.school_id = ?
           ORDER BY tr.created_at DESC`,
        )
        .all(student.id, schoolId) as StudentTranscriptRequest[];

      res.json({ status: "success", data: requests });
    },
  ),
);

router.post(
  "/",
  validate(studentTranscriptRequestCreateSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentTranscriptRequestCreateResponse>,
    ) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        throw new AppError("Student profile not found", 404);
      }

      const { purpose, notes } = req.body as StudentTranscriptRequestPayload;
      const id = uuidv4();

      db.prepare(
        `INSERT INTO transcript_requests (
           id,
           student_id,
           purpose,
           notes,
           school_id
         ) VALUES (?, ?, ?, ?, ?)`,
      ).run(id, student.id, purpose.trim(), nullableTrimmed(notes), schoolId);

      const createdRequest = selectStudentTranscriptRequest(
        id,
        student.id,
        schoolId,
      );
      if (!createdRequest) {
        throw new AppError("Transcript request could not be loaded", 500);
      }

      res.status(201).json({ status: "success", data: createdRequest });
    },
  ),
);

export default router;
