import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { courseSchema } from "../validations";

const COLS =
  "id, name, code, teacher_id, description, credits, status, school_id, created_at, updated_at";
const JOIN_COLS =
  "c.id, c.name, c.code, c.teacher_id, c.description, c.credits, c.status, c.school_id, c.created_at, c.updated_at, u.name as teacher_name";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    let query = `SELECT ${JOIN_COLS} FROM courses c LEFT JOIN users u ON c.teacher_id = u.id WHERE c.school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      query += " AND c.status = ?";
      params.push(status);
    }
    if (search) {
      query += " AND (c.name LIKE ? OR c.code LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
    }
    query += " ORDER BY c.created_at DESC";
    const data = await qAll(query, params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = await qGet(
      `SELECT ${JOIN_COLS} FROM courses c LEFT JOIN users u ON c.teacher_id = u.id WHERE c.id = ? AND c.school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    if (!data) return next(new AppError("Course not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(courseSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, code, teacher_id, description, credits, status } = req.body;
    const id = uuidv4();
    await qRun(
      "INSERT INTO courses (id, name, code, teacher_id, description, credits, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        name,
        code,
        teacher_id || null,
        description || null,
        credits || 0,
        status || "active",
        req.user.school_id,
      ],
    );
    const course = await qGet(
      `SELECT ${COLS} FROM courses WHERE id = ? AND school_id = ?`,
      [id, req.user.school_id],
    );
    res.status(201).json({ status: "success", data: course });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(courseSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM courses WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Course not found", 404));
    const { name, code, teacher_id, description, credits, status } = req.body;
    await qRun(
      "UPDATE courses SET name = ?, code = ?, teacher_id = ?, description = ?, credits = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [
        name,
        code,
        teacher_id || null,
        description || null,
        credits || 0,
        status || "active",
        req.params.id,
        req.user.school_id,
      ],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM courses WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM courses WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Course not found", 404));
    await qRun("DELETE FROM courses WHERE id = ? AND school_id = ?", [
      req.params.id,
      req.user.school_id,
    ]);
    res.json({ status: "success", message: "Course deleted" });
  }),
);

export default router;
