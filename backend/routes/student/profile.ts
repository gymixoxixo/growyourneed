import { NextFunction, Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { profileUpdateSchema } from "../../validations";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string | null;
  avatar_url: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StudentRow {
  id: string;
  name: string;
  email: string;
  grade: string | null;
  status: string;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
  date_of_birth: string | null;
  address: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const USER_COLS =
  "id, name, email, role, phone, avatar_url, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// GET /api/student/profile
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const user = db
      .prepare(`SELECT ${USER_COLS} FROM users WHERE id = ? AND school_id = ?`)
      .get(req.user.id, req.user.school_id) as UserRow | undefined;
    if (!user) return next(new AppError("User not found", 404));

    const student = db
      .prepare(
        `SELECT id, name, email, grade, status, parent_name, parent_email, parent_phone,
         date_of_birth, address, school_id, created_at, updated_at
         FROM students WHERE email = ? AND school_id = ?`,
      )
      .get(req.user.email, req.user.school_id) as StudentRow | undefined;

    res.json({ status: "success", data: { ...user, student_record: student } });
  }),
);

// PUT /api/student/profile
router.put(
  "/",
  validate(profileUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { name, email, phone, avatar_url } = req.body as {
      name?: string;
      email?: string;
      phone?: string;
      avatar_url?: string;
    };

    const existing = db
      .prepare("SELECT id FROM users WHERE id = ? AND school_id = ?")
      .get(req.user.id, req.user.school_id) as { id: string } | undefined;
    if (!existing) return next(new AppError("User not found", 404));

    if (email) {
      const conflict = db
        .prepare(
          "SELECT id FROM users WHERE email = ? AND id != ? AND school_id = ?",
        )
        .get(email, req.user.id, req.user.school_id) as
        | { id: string }
        | undefined;
      if (conflict) return next(new AppError("Email already in use", 409));
    }

    db.prepare(
      `UPDATE users SET
        name = COALESCE(?, name),
        email = COALESCE(?, email),
        phone = COALESCE(?, phone),
        avatar_url = COALESCE(?, avatar_url),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      name ?? null,
      email ?? null,
      phone ?? null,
      avatar_url ?? null,
      req.user.id,
      req.user.school_id,
    );

    const updated = db
      .prepare(`SELECT ${USER_COLS} FROM users WHERE id = ?`)
      .get(req.user.id) as UserRow;
    res.json({ status: "success", data: updated });
  }),
);

export default router;
