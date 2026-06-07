import { Response, Router } from "express";
import type {
  ParentChildGrade,
  ParentGradesListResponse,
} from "../../../shared/parent-grades";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { VISIBLE_GRADE_SQL } from "../../services/gradebook";
import { listGuardianChildIds } from "../../services/guardian-access";
import { catchAsync } from "../../utils/error-handler";
import { parentGradesListSchema } from "../../validations";

const COLS = `g.id, g.student_id, s.name AS student_name, g.course_id,
  c.name AS course_name, g.grade_category_id, gc.name AS category_name,
  g.grade, g.score, g.weight, g.semester, g.comments,
  COALESCE(g.publish_status, 'published') AS publish_status,
  g.published_at, g.finalized_at, g.school_id, g.created_at, g.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

// GET /api/parent/grades - grades for all children of this parent.
router.get(
  "/",
  validate(parentGradesListSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<ParentGradesListResponse>) => {
      const ids = listGuardianChildIds(req.user, "grades");

      if (ids.length === 0) {
        res.json({ status: "success", data: [] });
        return;
      }

      const childIdMarkers = ids.map(() => "?").join(", ");
      const grades = db
        .prepare(
          `SELECT ${COLS}
         FROM grades g
         LEFT JOIN students s ON g.student_id = s.id AND g.school_id = s.school_id
         LEFT JOIN courses c ON g.course_id = c.id AND g.school_id = c.school_id
         LEFT JOIN grade_categories gc
           ON g.grade_category_id = gc.id
          AND g.school_id = gc.school_id
         WHERE g.student_id IN (${childIdMarkers}) AND g.school_id = ?
           AND ${VISIBLE_GRADE_SQL}
         ORDER BY s.name ASC, g.created_at DESC`,
        )
        .all(...ids, req.user.school_id) as ParentChildGrade[];

      res.json({ status: "success", data: grades });
    },
  ),
);

export default router;
