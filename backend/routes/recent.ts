import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import { catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const limit = Math.min(Number(req.query.limit) || 10, 50);
    const data = db
      .prepare(
        "SELECT a.id, a.user_id, a.action, a.entity_type, a.entity_id, a.details, a.school_id, a.created_at, u.name as user_name FROM audit_logs a LEFT JOIN users u ON a.user_id = u.id WHERE a.school_id = ? ORDER BY a.created_at DESC LIMIT ?",
      )
      .all(req.user.school_id, limit);
    res.json({ status: "success", results: data.length, data });
  }),
);

export default router;
