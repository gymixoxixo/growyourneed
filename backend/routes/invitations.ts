import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { catchAsync } from "../utils/error-handler";
import { invitationSchema } from "../validations";

const COLS =
  "id, email, role, status, sent_at, expires_at, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// List invitations
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${COLS} FROM invitations WHERE school_id = ? ORDER BY sent_at DESC`,
      )
      .all(req.user.school_id);
    res.json({ status: "success", data });
  }),
);

// Create invitation
router.post(
  "/",
  restrictTo("admin"),
  validate(invitationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { email, role } = req.body;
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
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// Resend invitation
router.put(
  "/:id/resend",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const expires_at = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    ).toISOString();
    db.prepare(
      "UPDATE invitations SET status = ?, sent_at = CURRENT_TIMESTAMP, expires_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run("pending", expires_at, req.params.id, req.user.school_id);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

// Revoke invitation
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    db.prepare(
      "UPDATE invitations SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run("revoked", req.params.id, req.user.school_id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
