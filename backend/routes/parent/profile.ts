import { type NextFunction, type Response, Router } from "express";
import type {
  ParentProfile,
  ParentProfileResponse,
  UpdateParentProfilePayload,
} from "../../../shared/parent-profile";
import { qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { profileReadSchema, profileUpdateSchema } from "../../validations";

type ParentProfileRow = ParentProfile;
type ParentUserIdRow = { id: string };
type ProfileUpdateParam = string | null;

const USER_COLS = "id, name, email, role, phone, avatar_url, school_id, created_at, updated_at";

const hasOwnField = <K extends keyof UpdateParentProfilePayload>(
  payload: UpdateParentProfilePayload,
  field: K,
) => Object.hasOwn(payload, field);

const normalizeNullableText = (value: string | null | undefined): string | null | undefined => {
  if (value === undefined) return;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
};

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

const readParentProfile = (userId: string, schoolId: string | null) =>
  qGet<ParentProfileRow>(
    `SELECT ${USER_COLS}
       FROM users
       WHERE id = ? AND school_id = ? AND role = 'parent'`,
    [userId, schoolId],
  );

const readParentUserId = (userId: string, schoolId: string | null) =>
  qGet<ParentUserIdRow>("SELECT id FROM users WHERE id = ? AND school_id = ? AND role = 'parent'", [
    userId,
    schoolId,
  ]);

const readEmailConflict = (email: string, schoolId: string | null, userId: string) =>
  qGet<ParentUserIdRow>("SELECT id FROM users WHERE email = ? AND school_id = ? AND id != ?", [
    email,
    schoolId,
    userId,
  ]);

// GET /api/parent/profile
router.get(
  "/",
  validate(profileReadSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentProfileResponse>, next: NextFunction) => {
    const user = await readParentProfile(req.user.id, req.user.school_id);
    if (!user) return next(new AppError("User not found", 404));
    res.json({ status: "success", data: user });
  }),
);

// PUT /api/parent/profile
router.put(
  "/",
  validate(profileUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentProfileResponse>, next: NextFunction) => {
    const { body: parsedBody } = profileUpdateSchema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    const payload = parsedBody as UpdateParentProfilePayload;
    const name = payload.name;
    const email = payload.email;
    const phone = normalizeNullableText(payload.phone);
    const avatarUrl = normalizeNullableText(payload.avatar_url);

    const existing = await readParentUserId(req.user.id, req.user.school_id);
    if (!existing) return next(new AppError("User not found", 404));

    if (email) {
      const conflict = await readEmailConflict(email, req.user.school_id, req.user.id);
      if (conflict) return next(new AppError("Email already in use", 409));
    }

    const updates: string[] = [];
    const params: ProfileUpdateParam[] = [];

    if (hasOwnField(payload, "name")) {
      updates.push("name = ?");
      params.push(name ?? null);
    }
    if (hasOwnField(payload, "email")) {
      updates.push("email = ?");
      params.push(email ?? null);
    }
    if (hasOwnField(payload, "phone")) {
      updates.push("phone = ?");
      params.push(phone ?? null);
    }
    if (hasOwnField(payload, "avatar_url")) {
      updates.push("avatar_url = ?");
      params.push(avatarUrl ?? null);
    }

    if (!updates.length) {
      return next(new AppError("At least one profile field is required", 400));
    }

    await qRun(
      `UPDATE users
       SET ${updates.join(", ")}, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ? AND role = 'parent'`,
      [...params, req.user.id, req.user.school_id],
    );

    const updated = await readParentProfile(req.user.id, req.user.school_id);
    if (!updated) return next(new AppError("User not found", 404));
    res.json({ status: "success", data: updated });
  }),
);

export default router;
