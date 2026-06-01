import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

export interface ChildRow {
  id: string;
  name: string;
  email: string;
  grade: string | null;
  class_name: string | null;
  photo_url: string | null;
  card_number: string | null;
  academic_year: string | null;
  status: string;
  date_of_birth: string | null;
  address: string | null;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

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

// GET /api/parent/children - all students where parent_email matches logged-in user's email
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const children = db
      .prepare(
        `SELECT ${COLS}
         FROM students s
         WHERE s.parent_email = ? AND s.school_id = ?
         ORDER BY s.name ASC`,
      )
      .all(req.user.email, req.user.school_id) as ChildRow[];

    res.json({ status: "success", data: children });
  }),
);

export default router;
