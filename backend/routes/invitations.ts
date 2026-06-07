import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import {
  AdminInvitation,
  AdminInvitationCreatePayload,
} from "../../shared/admin-users";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  invitationIdSchema,
  invitationListSchema,
  invitationSchema,
} from "../validations";

const COLS =
  "id, email, role, status, sent_at, expires_at, school_id, created_at, updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  const schoolId = req.user.school_id;
  if (!schoolId) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return schoolId;
}

function getInvitation(id: string, schoolId: string): AdminInvitation | undefined {
  return db
    .prepare(`SELECT ${COLS} FROM invitations WHERE id = ? AND school_id = ?`)
    .get(id, schoolId) as AdminInvitation | undefined;
}

// List invitations
router.get(
  "/",
  validate(invitationListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = db
      .prepare(
        `SELECT ${COLS} FROM invitations WHERE school_id = ? ORDER BY sent_at DESC`,
      )
      .all(schoolId) as AdminInvitation[];
    res.json({ status: "success", data });
  }),
);

// Create invitation
router.post(
  "/",
  validate(invitationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { email, role } = req.body as AdminInvitationCreatePayload;
    const id = uuidv4();
    const expires_at = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    ).toISOString();
    db.prepare(
      "INSERT INTO invitations (id, email, role, status, expires_at, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      email,
      role || "teacher",
      "pending",
      expires_at,
      schoolId,
    );
    const data = getInvitation(id, schoolId);
    if (!data) throw new AppError("Invitation could not be loaded", 500);
    res.status(201).json({ status: "success", data });
  }),
);

// Resend invitation
router.put(
  "/:id/resend",
  validate(invitationIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getInvitation(req.params.id, schoolId);
    if (!existing) throw new AppError("Invitation not found", 404);

    const expires_at = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    ).toISOString();
    db.prepare(
      "UPDATE invitations SET status = ?, sent_at = CURRENT_TIMESTAMP, expires_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run("pending", expires_at, req.params.id, schoolId);
    const data = getInvitation(req.params.id, schoolId);
    if (!data) throw new AppError("Invitation could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

// Revoke invitation
router.delete(
  "/:id",
  validate(invitationIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getInvitation(req.params.id, schoolId);
    if (!existing) throw new AppError("Invitation not found", 404);

    db.prepare(
      "UPDATE invitations SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run("revoked", req.params.id, schoolId);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
