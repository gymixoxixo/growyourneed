import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { TotalRow } from "../types/db-rows";
import { catchAsync } from "../utils/error-handler";
import { auditLogSchema } from "../validations";

const router = Router();
router.use(protect);

router.get(
  "/",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const page =
      typeof req.query.page === "string" ? Number(req.query.page) : 1;
    const limit =
      typeof req.query.limit === "string" ? Number(req.query.limit) : 50;
    const action =
      typeof req.query.action === "string" ? req.query.action : undefined;
    const entity_type =
      typeof req.query.entity_type === "string"
        ? req.query.entity_type
        : undefined;
    const user_id =
      typeof req.query.user_id === "string" ? req.query.user_id : undefined;
    const offset = (page - 1) * limit;
    let query =
      "SELECT a.id, a.user_id, a.action, a.entity_type, a.entity_id, a.details, a.school_id, a.created_at, u.name as user_name FROM audit_logs a LEFT JOIN users u ON a.user_id = u.id WHERE a.school_id = ?";
    let countQuery =
      "SELECT COUNT(*) as total FROM audit_logs a WHERE a.school_id = ?";
    const params: (string | number)[] = [req.user.school_id];
    const countParams: (string | number)[] = [req.user.school_id];
    if (action) {
      query += " AND a.action = ?";
      countQuery += " AND a.action = ?";
      params.push(action);
      countParams.push(action);
    }
    if (entity_type) {
      query += " AND a.entity_type = ?";
      countQuery += " AND a.entity_type = ?";
      params.push(entity_type);
      countParams.push(entity_type);
    }
    if (user_id) {
      query += " AND a.user_id = ?";
      countQuery += " AND a.user_id = ?";
      params.push(user_id);
      countParams.push(user_id);
    }
    query += " ORDER BY a.created_at DESC LIMIT ? OFFSET ?";
    params.push(Number(limit), offset);
    const data = db.prepare(query).all(...params);
    const total = (db.prepare(countQuery).get(...countParams) as TotalRow)
      .total;
    res.json({
      status: "success",
      results: data.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
      data,
    });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(auditLogSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { action, entity_type, entity_id, details } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      req.user.id,
      action,
      entity_type || null,
      entity_id || null,
      details || null,
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id, action } });
  }),
);

export default router;
