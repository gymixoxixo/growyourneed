import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import { catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const role =
      typeof req.query.role === "string" ? req.query.role : undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    let query =
      "SELECT id, name, email, role, phone FROM users WHERE school_id = ?";
    const params: (string | number)[] = [req.user.school_id];
    if (role) {
      query += " AND role = ?";
      params.push(role);
    }
    if (search) {
      query += " AND (name LIKE ? OR email LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
    }
    query += " ORDER BY name ASC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

export default router;
