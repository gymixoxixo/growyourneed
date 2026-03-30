import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { feeStructureSchema } from "../validations";

const COLS =
  "id, name, grade, amount, frequency, category, academic_year, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// GET all fee structures
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const grade =
      typeof req.query.grade === "string" ? req.query.grade : undefined;
    const category =
      typeof req.query.category === "string" ? req.query.category : undefined;
    const academic_year =
      typeof req.query.academic_year === "string"
        ? req.query.academic_year
        : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${COLS} FROM fee_structures WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (grade) {
      query += " AND grade = ?";
      params.push(grade);
    }
    if (category) {
      query += " AND category = ?";
      params.push(category);
    }
    if (academic_year) {
      query += " AND academic_year = ?";
      params.push(academic_year);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    query += " ORDER BY grade ASC, name ASC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET single fee structure
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLS} FROM fee_structures WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Fee structure not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST create fee structure
router.post(
  "/",
  restrictTo("admin"),
  validate(feeStructureSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, grade, amount, frequency, category, academic_year } =
      req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO fee_structures (id, name, grade, amount, frequency, category, academic_year, school_id) VALUES (?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      name,
      grade,
      amount,
      frequency || "monthly",
      category || "tuition",
      academic_year || "2024-2025",
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM fee_structures WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data });
  }),
);

// PUT update fee structure
router.put(
  "/:id",
  restrictTo("admin"),
  validate(feeStructureSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM fee_structures WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Fee structure not found", 404));
    const { name, grade, amount, frequency, category, academic_year, status } =
      req.body;
    db.prepare(
      `UPDATE fee_structures SET name=?, grade=?, amount=?, frequency=?, category=?, academic_year=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      name,
      grade,
      amount,
      frequency || "monthly",
      category || "tuition",
      academic_year || "2024-2025",
      status || "active",
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM fee_structures WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

// DELETE fee structure
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM fee_structures WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Fee structure not found", 404));
    db.prepare("DELETE FROM fee_structures WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Fee structure deleted" });
  }),
);

export default router;
