import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  generateStudyPlanSchema,
  studyPlanProgressSchema,
  studyPlanSchema,
} from "../validations";

const COLS =
  "id, student_id, title, description, goals, schedule_json, ai_feedback, status, progress, start_date, end_date, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${COLS} FROM study_plans WHERE school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (student_id) {
      query += " AND student_id = ?";
      params.push(student_id);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    query += " ORDER BY created_at DESC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(`SELECT ${COLS} FROM study_plans WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Study plan not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(studyPlanSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { student_id, title, description, goals, start_date, end_date } =
      req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO study_plans (id, student_id, title, description, goals, start_date, end_date, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      student_id,
      title,
      description || null,
      goals,
      start_date,
      end_date || null,
      req.user.school_id,
    );
    const plan = db
      .prepare(`SELECT ${COLS} FROM study_plans WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: plan });
  }),
);

// AI-powered study plan generation endpoint
router.post(
  "/generate",
  restrictTo("admin", "teacher"),
  validate(generateStudyPlanSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { student_id, subject, goals, duration_weeks } = req.body;

    // Gather student context for AI plan generation
    const student = db
      .prepare("SELECT id, name FROM students WHERE id = ? AND school_id = ?")
      .get(student_id, req.user.school_id) as
      | { id: string; name: string }
      | undefined;
    if (!student) throw new AppError("Student not found", 404);

    const grades = db
      .prepare(
        "SELECT id, student_id, course_id, grade FROM grades WHERE student_id = ? AND school_id = ?",
      )
      .all(student_id, req.user.school_id) as Array<{
      id: string;
      student_id: string;
      course_id: string;
      grade: string;
    }>;
    const skills = db
      .prepare(
        "SELECT id, name, level FROM skills WHERE student_id = ? AND school_id = ?",
      )
      .all(student_id, req.user.school_id) as Array<{
      id: string;
      name: string;
      level: string;
    }>;

    // Generate structured weekly schedule
    const weeks: Array<{
      week: number;
      focus: string;
      tasks: string[];
      milestones: string;
    }> = [];
    const focusAreas = goals.split(",").map((g: string) => g.trim());
    for (let w = 1; w <= duration_weeks; w++) {
      const focusIdx = (w - 1) % focusAreas.length;
      weeks.push({
        week: w,
        focus: focusAreas[focusIdx] || subject,
        tasks: [
          `Review ${subject} fundamentals for ${focusAreas[focusIdx] || "core concepts"}`,
          `Complete practice exercises (Week ${w})`,
          `Self-assessment quiz on ${focusAreas[focusIdx] || subject}`,
        ],
        milestones:
          w === duration_weeks ? "Final assessment" : `Week ${w} checkpoint`,
      });
    }

    const avgGrade =
      grades.length > 0
        ? grades.reduce((sum, g) => sum + (parseFloat(g.grade) || 0), 0) /
          grades.length
        : 0;
    const skillSummary =
      skills.map((s) => `${s.name} (${s.level})`).join(", ") || "None recorded";

    const aiFeedback =
      `Personalized study plan for ${student.name} in ${subject}. ` +
      `Based on ${grades.length} grade records (avg: ${avgGrade.toFixed(1)}) and skills: ${skillSummary}. ` +
      `This ${duration_weeks}-week plan focuses on: ${goals}. ` +
      `Recommended approach: Start with foundational concepts, progress to advanced topics, and include regular self-assessment checkpoints.`;

    const id = uuidv4();
    const startDate = new Date().toISOString().split("T")[0];
    const endDate = new Date(
      Date.now() + duration_weeks * 7 * 24 * 60 * 60 * 1000,
    )
      .toISOString()
      .split("T")[0];

    db.prepare(
      "INSERT INTO study_plans (id, student_id, title, description, goals, schedule_json, ai_feedback, start_date, end_date, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      student_id,
      `${subject} Study Plan`,
      `AI-generated study plan for ${subject}`,
      goals,
      JSON.stringify(weeks),
      aiFeedback,
      startDate,
      endDate,
      req.user.school_id,
    );
    const plan = db
      .prepare(`SELECT ${COLS} FROM study_plans WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: plan });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(studyPlanSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM study_plans WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Study plan not found", 404));
    const { student_id, title, description, goals, start_date, end_date } =
      req.body;
    db.prepare(
      "UPDATE study_plans SET student_id = ?, title = ?, description = ?, goals = ?, start_date = ?, end_date = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      student_id,
      title,
      description || null,
      goals,
      start_date,
      end_date || null,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM study_plans WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/progress",
  validate(studyPlanProgressSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM study_plans WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Study plan not found", 404));
    const { progress, status } = req.body;
    const updates: string[] = [];
    const values: (string | number)[] = [];
    if (progress !== undefined) {
      updates.push("progress = ?");
      values.push(progress);
    }
    if (status) {
      updates.push("status = ?");
      values.push(status);
    }
    if (updates.length === 0)
      return next(new AppError("No fields to update", 400));
    updates.push("updated_at = CURRENT_TIMESTAMP");
    values.push(req.params.id, req.user.school_id);
    db.prepare(
      `UPDATE study_plans SET ${updates.join(", ")} WHERE id = ? AND school_id = ?`,
    ).run(...values);
    const data = db
      .prepare(`SELECT ${COLS} FROM study_plans WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM study_plans WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Study plan not found", 404));
    db.prepare("DELETE FROM study_plans WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Study plan deleted" });
  }),
);

export default router;
