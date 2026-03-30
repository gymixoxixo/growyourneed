import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { payrollSchema } from "../validations";

const COLS =
  "id, user_id, amount, status, pay_period, pay_date, deductions, net_amount, school_id, created_at, updated_at";
const JOIN_COLS =
  "p.id, p.user_id, p.amount, p.status, p.pay_period, p.pay_date, p.deductions, p.net_amount, p.school_id, p.created_at, p.updated_at, u.name as employee_name, u.email as employee_email";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const pay_period =
      typeof req.query.pay_period === "string"
        ? req.query.pay_period
        : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(Math.max(1, Number(req.query.limit) || 25), 100);
    const offset = (page - 1) * limit;

    const params: (string | number)[] = [req.user.school_id];
    let whereClause = "WHERE p.school_id = ? AND p.deleted_at IS NULL";
    if (status) {
      whereClause += " AND p.status = ?";
      params.push(status);
    }
    if (pay_period) {
      whereClause += " AND p.pay_period = ?";
      params.push(pay_period);
    }

    const { count: total } = db
      .prepare(`SELECT COUNT(*) as count FROM payroll p ${whereClause}`)
      .get(...params) as CountRow;
    const data = db
      .prepare(
        `SELECT ${JOIN_COLS} FROM payroll p LEFT JOIN users u ON p.user_id = u.id ${whereClause} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset);

    res.json({
      status: "success",
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${JOIN_COLS.replace(", u.email as employee_email", "")} FROM payroll p LEFT JOIN users u ON p.user_id = u.id WHERE p.id = ? AND p.school_id = ? AND p.deleted_at IS NULL`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Payroll record not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(payrollSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { user_id, amount, status, pay_period, pay_date, deductions } =
      req.body;
    const id = uuidv4();
    const net = amount - (deductions || 0);
    db.prepare(
      "INSERT INTO payroll (id, user_id, amount, status, pay_period, pay_date, deductions, net_amount, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      user_id,
      amount,
      status || "pending",
      pay_period,
      pay_date || null,
      deductions || 0,
      net,
      req.user.school_id,
    );
    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      req.user.id,
      "CREATE",
      "PAYROLL",
      id,
      `Created payroll for user ${user_id}`,
      req.user.school_id,
    );
    const record = db
      .prepare(`SELECT ${COLS} FROM payroll WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(payrollSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM payroll WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Payroll record not found", 404));
    const { user_id, amount, status, pay_period, pay_date, deductions } =
      req.body;
    const net = amount - (deductions || 0);
    db.prepare(
      "UPDATE payroll SET user_id = ?, amount = ?, status = ?, pay_period = ?, pay_date = ?, deductions = ?, net_amount = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      user_id,
      amount,
      status || "pending",
      pay_period,
      pay_date || null,
      deductions || 0,
      net,
      req.params.id,
      req.user.school_id,
    );
    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      req.user.id,
      "UPDATE",
      "PAYROLL",
      req.params.id,
      `Updated payroll record ${req.params.id}`,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM payroll WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        "SELECT id FROM payroll WHERE id = ? AND school_id = ? AND deleted_at IS NULL",
      )
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Payroll record not found", 404));
    db.prepare(
      "UPDATE payroll SET deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);
    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      req.user.id,
      "DELETE",
      "PAYROLL",
      req.params.id,
      `Deleted payroll record ${req.params.id}`,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Payroll record deleted" });
  }),
);

export default router;
