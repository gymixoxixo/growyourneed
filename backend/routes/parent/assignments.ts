import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { listGuardianChildIds } from "../../services/guardian-access";
import {
  getSafeParentAssignmentSubmissionFileUrl,
  type ParentAssignmentsListResponse,
  type ParentChildAssignment,
} from "../../../shared/parent-assignments";
import { parentAssignmentsListSchema } from "../../validations";
import { AppError, catchAsync } from "../../utils/error-handler";

const COLS = `a.id, a.title, a.description, a.course_id, c.name AS course_name,
  e.student_id, s.name AS student_name, a.due_date, a.status, a.max_score,
  sub.id AS submission_id, sub.status AS submission_status,
  sub.submitted_at, sub.score AS submission_score,
  sub.feedback AS submission_feedback, sub.file_url AS submission_file_url,
  sub.text_content AS submission_text_content,
  a.school_id, a.created_at, a.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

function serializeParentChildAssignment(
  assignment: ParentChildAssignment,
): ParentChildAssignment {
  return {
    ...assignment,
    submission_file_url: getSafeParentAssignmentSubmissionFileUrl(
      assignment.submission_file_url,
    ),
  };
}

// GET /api/parent/assignments - assignments for all children
router.get(
  "/",
  validate(parentAssignmentsListSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<ParentAssignmentsListResponse>) => {
      if (!req.user.school_id) {
        throw new AppError("Parent school scope is required.", 403);
      }

      const ids = listGuardianChildIds(req.user, "assignments");

      if (ids.length === 0) {
        res.json({ status: "success", data: [] });
        return;
      }

      const childIdMarkers = ids.map(() => "?").join(", ");

      const assignments = db
        .prepare(
          `SELECT DISTINCT ${COLS}
         FROM assignments a
         LEFT JOIN courses c ON a.course_id = c.id AND c.school_id = a.school_id
         INNER JOIN enrollments e ON e.course_id = a.course_id AND e.school_id = a.school_id AND e.status = 'active'
         LEFT JOIN students s ON s.id = e.student_id AND s.school_id = a.school_id
         LEFT JOIN submissions sub ON sub.id = (
           SELECT sub2.id
           FROM submissions sub2
           WHERE sub2.assignment_id = a.id
             AND sub2.student_id = e.student_id
             AND sub2.school_id = a.school_id
           ORDER BY sub2.submitted_at DESC, sub2.id DESC
           LIMIT 1
         )
         WHERE a.school_id = ?
           AND a.status != 'draft'
           AND e.student_id IN (${childIdMarkers})
         ORDER BY a.due_date ASC`,
        )
        .all(req.user.school_id, ...ids) as ParentChildAssignment[];

      res.json({
        status: "success",
        data: assignments.map(serializeParentChildAssignment),
      });
    },
  ),
);

export default router;
