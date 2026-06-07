import { Response, Router } from "express";
import type {
  ParentChild,
  ParentChildrenListResponse,
} from "../../../shared/parent-children";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { listGuardianChildren } from "../../services/guardian-access";
import { catchAsync } from "../../utils/error-handler";
import { parentChildrenListSchema } from "../../validations";

const COLS =
  `s.id, s.name, s.email, s.grade,
   (
     SELECT sic.class_name
     FROM student_id_cards sic
     WHERE sic.student_id = s.id
       AND sic.school_id = s.school_id
       AND sic.status = 'active'
     ORDER BY sic.created_at DESC
     LIMIT 1
   ) AS class_name,
   (
     SELECT sic.photo_url
     FROM student_id_cards sic
     WHERE sic.student_id = s.id
       AND sic.school_id = s.school_id
       AND sic.status = 'active'
     ORDER BY sic.created_at DESC
     LIMIT 1
   ) AS photo_url,
   (
     SELECT sic.card_number
     FROM student_id_cards sic
     WHERE sic.student_id = s.id
       AND sic.school_id = s.school_id
       AND sic.status = 'active'
     ORDER BY sic.created_at DESC
     LIMIT 1
   ) AS card_number,
   (
     SELECT ay.name
     FROM academic_years ay
     WHERE ay.school_id = s.school_id
       AND ay.is_current = 1
     ORDER BY ay.start_date DESC
     LIMIT 1
   ) AS academic_year,
   s.status, s.date_of_birth, s.address, s.parent_name, s.parent_email,
   s.parent_phone, s.school_id, s.created_at, s.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

// GET /api/parent/children - all students this parent or guardian can view.
router.get(
  "/",
  validate(parentChildrenListSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<ParentChildrenListResponse>) => {
      const children = listGuardianChildren<ParentChild>(
        req.user,
        COLS,
        "profile",
      );

      res.json({ status: "success", data: children });
    },
  ),
);

export default router;
