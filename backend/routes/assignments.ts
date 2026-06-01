import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import { assignmentSchema } from "../validations";

interface AssignmentIdentityRow {
  id: string;
  course_id: string | null;
}

const COLS =
  "id, course_id, title, description, due_date, max_score, status, school_id, created_at, updated_at";
const JOIN_COLS =
  "a.id, a.course_id, a.title, a.description, a.due_date, a.max_score, a.status, a.school_id, a.created_at, a.updated_at, c.name as course_name";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const course_id =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${JOIN_COLS} FROM assignments a LEFT JOIN courses c ON a.course_id = c.id WHERE a.school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (course_id) {
      query += " AND a.course_id = ?";
      params.push(course_id);
    }
    if (status) {
      query += " AND a.status = ?";
      params.push(status);
    }
    query += " ORDER BY a.due_date ASC";
    const data = await qAll(query, params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = await qGet(
      `SELECT ${JOIN_COLS} FROM assignments a LEFT JOIN courses c ON a.course_id = c.id WHERE a.id = ? AND a.school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    if (!data) return next(new AppError("Assignment not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(assignmentSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { course_id, title, description, due_date, max_score, status } =
      req.body;
    const id = uuidv4();
    await qRun(
      "INSERT INTO assignments (id, course_id, title, description, due_date, max_score, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [id, course_id, title, description || null, due_date || null, max_score || 100, status || "active", req.user.school_id],
    );
    const assignment = await qGet(
      `SELECT ${COLS} FROM assignments WHERE id = ? AND school_id = ?`,
      [id, req.user.school_id],
    );
    emitToSchool(req.user.school_id, "assignment:created", {
      id,
      course_id,
      status: status || "active",
      action: "created",
    });
    res.status(201).json({ status: "success", data: assignment });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(assignmentSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM assignments WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Assignment not found", 404));
    const { course_id, title, description, due_date, max_score, status } =
      req.body;
    await qRun(
      "UPDATE assignments SET course_id = ?, title = ?, description = ?, due_date = ?, max_score = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [course_id, title, description || null, due_date || null, max_score || 100, status || "active", req.params.id, req.user.school_id],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM assignments WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    emitToSchool(req.user.school_id, "assignment:updated", {
      id: req.params.id,
      course_id,
      status: status || "active",
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet<AssignmentIdentityRow>(
      "SELECT id, course_id FROM assignments WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Assignment not found", 404));
    await qRun(
      "DELETE FROM assignments WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    emitToSchool(req.user.school_id, "assignment:deleted", {
      id: existing.id,
      course_id: existing.course_id,
      action: "deleted",
    });
    res.json({ status: "success", message: "Assignment deleted" });
  }),
);

export default router;
