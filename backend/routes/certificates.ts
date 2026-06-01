import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import { certificateSchema, certificateTemplateSchema } from "../validations";

const CERT_COLS =
  "id, student_id, title, type, issue_date, expiry_date, status, school_id, created_at, updated_at";
const TMPL_COLS =
  "id, name, type, description, content, school_id, created_at, updated_at";

interface CertificateIdentityRow {
  id: string;
  student_id: string;
}

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const type =
      typeof req.query.type === "string" ? req.query.type : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${CERT_COLS.split(", ")
      .map((c) => "c." + c)
      .join(
        ", ",
      )}, s.name as student_name FROM certificates c LEFT JOIN students s ON c.student_id = s.id WHERE c.school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (student_id) {
      query += " AND c.student_id = ?";
      params.push(student_id);
    }
    if (type) {
      query += " AND c.type = ?";
      params.push(type);
    }
    if (status) {
      query += " AND c.status = ?";
      params.push(status);
    }
    query += " ORDER BY c.created_at DESC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${CERT_COLS.split(", ")
          .map((c) => "c." + c)
          .join(
            ", ",
          )}, s.name as student_name FROM certificates c LEFT JOIN students s ON c.student_id = s.id WHERE c.id = ? AND c.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Certificate not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(certificateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { student_id, title, type, issue_date, expiry_date, status } =
      req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO certificates (id, student_id, title, type, issue_date, expiry_date, status, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      student_id,
      title,
      type,
      issue_date,
      expiry_date || null,
      status || "active",
      req.user.school_id,
    );
    const certificate = db
      .prepare(
        `SELECT ${CERT_COLS} FROM certificates WHERE id = ? AND school_id = ?`,
      )
      .get(id, req.user.school_id);
    emitToSchool(req.user.school_id, "certificate:created", {
      id,
      student_id,
      status: status || "active",
      action: "created",
    });
    res.status(201).json({ status: "success", data: certificate });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(certificateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM certificates WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Certificate not found", 404));
    const { student_id, title, type, issue_date, expiry_date, status } =
      req.body;
    db.prepare(
      "UPDATE certificates SET student_id = ?, title = ?, type = ?, issue_date = ?, expiry_date = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      student_id,
      title,
      type,
      issue_date,
      expiry_date || null,
      status || "active",
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(
        `SELECT ${CERT_COLS} FROM certificates WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    emitToSchool(req.user.school_id, "certificate:updated", {
      id: req.params.id,
      student_id,
      status: status || "active",
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id, student_id FROM certificates WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id) as
      | CertificateIdentityRow
      | undefined;
    if (!existing) return next(new AppError("Certificate not found", 404));
    db.prepare("DELETE FROM certificates WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    emitToSchool(req.user.school_id, "certificate:deleted", {
      id: existing.id,
      student_id: existing.student_id,
      action: "deleted",
    });
    res.json({ status: "success", message: "Certificate deleted" });
  }),
);

// ── Certificate Templates ──
router.get(
  "/templates/list",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${TMPL_COLS} FROM certificate_templates WHERE school_id = ? ORDER BY created_at DESC`,
      )
      .all(req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/templates",
  restrictTo("admin"),
  validate(certificateTemplateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, type, description, content } = req.body;
    const id = uuidv4();
    db.prepare(
      "INSERT INTO certificate_templates (id, name, type, description, content, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      name,
      type || "completion",
      description || null,
      content || null,
      req.user.school_id,
    );
    const template = db
      .prepare(
        `SELECT ${TMPL_COLS} FROM certificate_templates WHERE id = ? AND school_id = ?`,
      )
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: template });
  }),
);

router.put(
  "/templates/:id",
  restrictTo("admin"),
  validate(certificateTemplateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        "SELECT id FROM certificate_templates WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Template not found", 404));
    const { name, type, description, content } = req.body;
    db.prepare(
      "UPDATE certificate_templates SET name = COALESCE(?, name), type = COALESCE(?, type), description = COALESCE(?, description), content = COALESCE(?, content), updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(name, type, description, content, req.params.id, req.user.school_id);
    const data = db
      .prepare(
        `SELECT ${TMPL_COLS} FROM certificate_templates WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/templates/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        "SELECT id FROM certificate_templates WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Template not found", 404));
    db.prepare(
      "DELETE FROM certificate_templates WHERE id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);
    res.json({ status: "success", message: "Template deleted" });
  }),
);

export default router;
