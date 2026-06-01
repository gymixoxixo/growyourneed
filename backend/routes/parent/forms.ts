import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { parentCanAccessStudent } from "../../services/guardian-access";
import { AppError, catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);

interface PermissionFormRow {
  id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  target_grade: string | null;
  status: "active" | "closed" | "archived";
  school_id: string;
  created_at: string;
  updated_at: string;
  // joined
  my_response: string | null;
  my_signature: string | null;
  my_response_id: string | null;
}

interface PermissionResponseRow {
  id: string;
  form_id: string;
  form_title: string | null;
  parent_id: string;
  student_id: string;
  student_name: string | null;
  response: "approved" | "declined";
  signature_name: string;
  notes: string | null;
  school_id: string;
  created_at: string;
}

const respondBodySchema = z.object({
  form_id: z.string().min(1),
  student_id: z.string().min(1),
  response: z.enum(["approved", "declined"]),
  signature_name: z.string().min(2).max(100),
  notes: z.string().max(500).optional(),
});
const respondSchema = z.object({ body: respondBodySchema });

// GET /api/parent/forms — all active forms with my response status
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const forms = db
      .prepare(
        `SELECT pf.id, pf.title, pf.description, pf.due_date, pf.target_grade, pf.status, pf.school_id, pf.created_at, pf.updated_at,
                MAX(pfr.response) as my_response,
                MAX(pfr.signature_name) as my_signature,
                MAX(pfr.id) as my_response_id
         FROM permission_forms pf
         LEFT JOIN permission_form_responses pfr
           ON pfr.form_id = pf.id AND pfr.parent_id = ?
         WHERE pf.school_id = ? AND pf.status IN ('active','closed')
         GROUP BY pf.id
         ORDER BY pf.created_at DESC`,
      )
      .all(req.user.id, req.user.school_id) as PermissionFormRow[];
    res.json({ status: "success", data: forms });
  }),
);

// GET /api/parent/forms/responses — parent's submitted responses
router.get(
  "/responses",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT pfr.*, pf.title as form_title, s.name as student_name
         FROM permission_form_responses pfr
         LEFT JOIN permission_forms pf ON pfr.form_id = pf.id
         LEFT JOIN students s ON pfr.student_id = s.id
         WHERE pfr.parent_id = ? AND pfr.school_id = ?
         ORDER BY pfr.created_at DESC`,
      )
      .all(req.user.id, req.user.school_id) as PermissionResponseRow[];
    res.json({ status: "success", data: rows });
  }),
);

// POST /api/parent/forms/respond — sign/decline a form
router.post(
  "/respond",
  validate(respondSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { form_id, student_id, response, signature_name, notes } =
      req.body as z.infer<typeof respondBodySchema>;

    const form = db
      .prepare(
        `SELECT id, title, description, due_date, target_grade, status, school_id, created_at, updated_at FROM permission_forms WHERE id = ? AND school_id = ? AND status = 'active'`,
      )
      .get(form_id, req.user.school_id);
    if (!form)
      return next(new AppError("Form not found or already closed", 404));

    if (!parentCanAccessStudent(req.user, student_id, "forms")) {
      return next(new AppError("Student not found or not your child", 403));
    }

    // Prevent duplicate response for same form + student
    const existing = db
      .prepare(
        `SELECT id FROM permission_form_responses WHERE form_id = ? AND parent_id = ? AND student_id = ? AND school_id = ?`,
      )
      .get(form_id, req.user.id, student_id, req.user.school_id);
    if (existing)
      return next(new AppError("Already responded to this form", 409));

    const id = uuidv4();
    db.prepare(
      `INSERT INTO permission_form_responses (id, form_id, parent_id, student_id, response, signature_name, notes, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      form_id,
      req.user.id,
      student_id,
      response,
      signature_name,
      notes ?? null,
      req.user.school_id,
    );

    res.status(201).json({ status: "success", data: { id } });
  }),
);

export default router;
