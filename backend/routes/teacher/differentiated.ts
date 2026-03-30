import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface DiffAssignmentRow {
  id: string;
  assignment_id: string;
  variant_label: string;
  description: string | null;
  student_ids_json: string;
  file_url: string | null;
  school_id: string;
  created_at: string;
}

const router = Router();
router.use(protect);

// GET /api/teacher/differentiated/:assignmentId — variants for an assignment
router.get(
  "/:assignmentId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const variants = db
      .prepare(
        `SELECT da.*, a.title AS assignment_title
         FROM differentiated_assignments da
         JOIN assignments a ON a.id = da.assignment_id
         WHERE da.assignment_id = ? AND da.school_id = ?
         ORDER BY da.variant_label`,
      )
      .all(
        req.params.assignmentId,
        req.user.school_id,
      ) as (DiffAssignmentRow & { assignment_title: string })[];
    res.json({ status: "success", data: variants });
  }),
);

// POST /api/teacher/differentiated — create variant
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { assignment_id, variant_label, description, student_ids, file_url } =
      req.body as {
        assignment_id: string;
        variant_label: string;
        description?: string;
        student_ids?: string[];
        file_url?: string;
      };
    if (!assignment_id || !variant_label)
      throw new AppError("assignment_id and variant_label are required", 400);

    // Ensure the assignment belongs to this teacher's school
    const assignment = db
      .prepare(`SELECT id FROM assignments WHERE id = ? AND school_id = ?`)
      .get(assignment_id, req.user.school_id);
    if (!assignment) throw new AppError("Assignment not found", 404);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO differentiated_assignments (id, assignment_id, variant_label, description, student_ids_json, file_url, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      assignment_id,
      variant_label,
      description ?? null,
      JSON.stringify(student_ids ?? []),
      file_url ?? null,
      req.user.school_id,
    );

    const variant = db
      .prepare(
        `SELECT id, assignment_id, variant_label, description, student_ids_json, file_url, school_id, created_at FROM differentiated_assignments WHERE id = ?`,
      )
      .get(id) as DiffAssignmentRow;
    res.status(201).json({ status: "success", data: variant });
  }),
);

// PUT /api/teacher/differentiated/:id
router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id, assignment_id, variant_label, description, student_ids_json, file_url, school_id, created_at FROM differentiated_assignments WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as DiffAssignmentRow | undefined;
    if (!existing) throw new AppError("Variant not found", 404);

    const { variant_label, description, student_ids, file_url } = req.body as {
      variant_label?: string;
      description?: string;
      student_ids?: string[];
      file_url?: string;
    };

    db.prepare(
      `UPDATE differentiated_assignments SET variant_label = ?, description = ?, student_ids_json = ?, file_url = ? WHERE id = ?`,
    ).run(
      variant_label ?? existing.variant_label,
      description ?? existing.description,
      student_ids !== undefined
        ? JSON.stringify(student_ids)
        : existing.student_ids_json,
      file_url ?? existing.file_url,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/teacher/differentiated/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id FROM differentiated_assignments WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!existing) throw new AppError("Variant not found", 404);
    db.prepare(`DELETE FROM differentiated_assignments WHERE id = ?`).run(
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

export default router;
