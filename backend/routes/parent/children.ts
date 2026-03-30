import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

export interface ChildRow {
  id: string;
  name: string;
  email: string;
  grade: string | null;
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
  "id, name, email, grade, status, date_of_birth, address, parent_name, parent_email, parent_phone, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// GET /api/parent/children — all students where parent_email matches logged-in user's email
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const children = db
      .prepare(
        `SELECT ${COLS} FROM students
         WHERE parent_email = ? AND school_id = ?
         ORDER BY name ASC`,
      )
      .all(req.user.email, req.user.school_id) as ChildRow[];

    res.json({ status: "success", data: children });
  }),
);

export default router;
