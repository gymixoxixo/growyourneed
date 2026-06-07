import { NextFunction, Response, Router } from "express";
import type {
  TeacherProfile,
  TeacherProfileResponse,
  UpdateTeacherProfilePayload,
} from "../../../shared/teacher-profile";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { profileReadSchema, profileUpdateSchema } from "../../validations";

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

const USER_COLS =
  "id, name, email, role, phone, avatar_url, school_id, created_at, updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("teacher"));

function requireTeacherSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("Teacher school context is required", 403);
  }

  return req.user.school_id;
}

function normalizeOptionalText(
  value: string | null | undefined,
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;

  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function normalizeRequiredText(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  return value.trim();
}

function normalizeProfilePayload(
  payload: UpdateTeacherProfilePayload,
): UpdateTeacherProfilePayload {
  const normalized: UpdateTeacherProfilePayload = {};
  const name = normalizeRequiredText(payload.name);
  const email = normalizeRequiredText(payload.email);
  const phone = normalizeOptionalText(payload.phone);
  const avatarUrl = normalizeOptionalText(payload.avatar_url);

  if (name !== undefined) normalized.name = name;
  if (email !== undefined) normalized.email = email;
  if (phone !== undefined) normalized.phone = phone;
  if (avatarUrl !== undefined) normalized.avatar_url = avatarUrl;

  return normalized;
}

function serializeTeacherProfile(user: UserRow): TeacherProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: "teacher",
    phone: user.phone,
    avatar_url: user.avatar_url,
    school_id: user.school_id,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

// GET /api/teacher/profile — own user record
router.get(
  "/",
  validate(profileReadSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<TeacherProfileResponse>,
      next: NextFunction,
    ) => {
      const schoolId = requireTeacherSchoolId(req);
      const data = db
        .prepare(
          `SELECT ${USER_COLS}
           FROM users
           WHERE id = ? AND school_id = ? AND role = 'teacher'`,
        )
        .get(req.user.id, schoolId) as UserRow | undefined;
      if (!data) return next(new AppError("User not found", 404));
      res.json({ status: "success", data: serializeTeacherProfile(data) });
    },
  ),
);

// PUT /api/teacher/profile — update own profile
router.put(
  "/",
  validate(profileUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireTeacherSchoolId(req);
    const { name, email, phone, avatar_url } = normalizeProfilePayload(
      req.body as UpdateTeacherProfilePayload,
    );

    const existing = db
      .prepare(
        "SELECT id FROM users WHERE id = ? AND school_id = ? AND role = 'teacher'",
      )
      .get(req.user.id, schoolId) as { id: string } | undefined;
    if (!existing) return next(new AppError("User not found", 404));

    // Check email uniqueness if changing
    if (email) {
      const conflict = db
        .prepare("SELECT id FROM users WHERE email = ? AND id != ?")
        .get(email, req.user.id) as { id: string } | undefined;
      if (conflict) return next(new AppError("Email already in use", 409));
    }

    const fields: string[] = [];
    const params: (string | null)[] = [];

    if (name !== undefined) {
      fields.push("name = ?");
      params.push(name);
    }
    if (email !== undefined) {
      fields.push("email = ?");
      params.push(email);
    }
    if (phone !== undefined) {
      fields.push("phone = ?");
      params.push(phone ?? null);
    }
    if (avatar_url !== undefined) {
      fields.push("avatar_url = ?");
      params.push(avatar_url ?? null);
    }

    if (fields.length > 0) {
      fields.push("updated_at = CURRENT_TIMESTAMP");
      db.prepare(
        `UPDATE users
         SET ${fields.join(", ")}
         WHERE id = ? AND school_id = ? AND role = 'teacher'`,
      ).run(...params, req.user.id, schoolId);
    }

    const updated = db
      .prepare(
        `SELECT ${USER_COLS}
         FROM users
         WHERE id = ? AND school_id = ? AND role = 'teacher'`,
      )
      .get(req.user.id, schoolId) as UserRow;
    res.json({ status: "success", data: serializeTeacherProfile(updated) });
  }),
);

export default router;
