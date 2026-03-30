import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { CustomFormRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { customFormResponseSchema, customFormSchema } from "../validations";

const FORM_COLS =
  "id, title, description, form_type, fields, target_audience, is_active, response_count, starts_at, ends_at, created_by, school_id, created_at, updated_at";
const RESPONSE_COLS =
  "id, form_id, respondent_id, respondent_name, respondent_email, answers, submitted_at, school_id";

const router = Router();
router.use(protect);

// GET all forms
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const form_type =
      typeof req.query.form_type === "string" ? req.query.form_type : undefined;
    const is_active =
      typeof req.query.is_active === "string" ? req.query.is_active : undefined;
    let sql = `SELECT ${FORM_COLS} FROM custom_forms WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (form_type) {
      sql += " AND form_type = ?";
      params.push(form_type);
    }
    if (is_active !== undefined) {
      sql += " AND is_active = ?";
      params.push(is_active === "true" ? 1 : 0);
    }
    sql += " ORDER BY created_at DESC";
    const data = db.prepare(sql).all(...params);
    res.json({ status: "success", data });
  }),
);

// GET single form with responses
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const form = db
      .prepare(
        `SELECT ${FORM_COLS} FROM custom_forms WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as CustomFormRow | undefined;
    if (!form) return next(new AppError("Form not found", 404));
    const responses = db
      .prepare(
        `SELECT ${RESPONSE_COLS} FROM form_responses WHERE form_id = ? AND school_id = ? ORDER BY submitted_at DESC`,
      )
      .all(req.params.id, req.user.school_id);
    res.json({ status: "success", data: { ...form, responses } });
  }),
);

// POST create form
router.post(
  "/",
  restrictTo("admin"),
  validate(customFormSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      title,
      description,
      form_type,
      fields,
      target_audience,
      starts_at,
      ends_at,
    } = req.body;
    const id = uuidv4();
    const fieldsStr =
      typeof fields === "string" ? fields : JSON.stringify(fields);
    db.prepare(
      `INSERT INTO custom_forms (id, title, description, form_type, fields, target_audience, starts_at, ends_at, created_by, school_id) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      title,
      description || null,
      form_type || "survey",
      fieldsStr,
      target_audience || "all",
      starts_at || null,
      ends_at || null,
      req.user.id,
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// PUT update form
router.put(
  "/:id",
  restrictTo("admin"),
  validate(customFormSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      title,
      description,
      form_type,
      fields,
      target_audience,
      is_active,
      starts_at,
      ends_at,
    } = req.body;
    const fieldsStr = fields
      ? typeof fields === "string"
        ? fields
        : JSON.stringify(fields)
      : undefined;
    db.prepare(
      `UPDATE custom_forms SET title=COALESCE(?,title), description=COALESCE(?,description), form_type=COALESCE(?,form_type), fields=COALESCE(?,fields), target_audience=COALESCE(?,target_audience), is_active=COALESCE(?,is_active), starts_at=COALESCE(?,starts_at), ends_at=COALESCE(?,ends_at), updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      title,
      description,
      form_type,
      fieldsStr,
      target_audience,
      is_active !== undefined ? (is_active ? 1 : 0) : undefined,
      starts_at,
      ends_at,
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

// DELETE form
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM custom_forms WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id) as { id: string } | undefined;
    if (!existing) return next(new AppError("Form not found", 404));
    db.prepare(
      "DELETE FROM form_responses WHERE form_id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);
    db.prepare("DELETE FROM custom_forms WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", data: null });
  }),
);

// POST submit response
router.post(
  "/:id/respond",
  restrictTo("admin"),
  validate(customFormResponseSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { answers, respondent_name, respondent_email } = req.body;
    const id = uuidv4();
    const answersStr =
      typeof answers === "string" ? answers : JSON.stringify(answers);
    db.prepare(
      `INSERT INTO form_responses (id, form_id, respondent_id, respondent_name, respondent_email, answers, school_id) VALUES (?,?,?,?,?,?,?)`,
    ).run(
      id,
      req.params.id,
      req.user.id,
      respondent_name || req.user.name,
      respondent_email || req.user.email,
      answersStr,
      req.user.school_id,
    );
    db.prepare(
      "UPDATE custom_forms SET response_count = response_count + 1 WHERE id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);
    res.status(201).json({ status: "success", data: { id } });
  }),
);

export default router;
