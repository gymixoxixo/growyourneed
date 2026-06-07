import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminCertificate,
  AdminCertificateCreatePayload,
  AdminCertificateTemplate,
  AdminCertificateTemplateCreatePayload,
  AdminCertificateTemplateUpdatePayload,
  AdminCertificateUpdatePayload,
} from "../../shared/admin-credentials";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  certificateCreateSchema,
  certificateIdSchema,
  certificateListSchema,
  certificateTemplateCreateSchema,
  certificateTemplateListSchema,
  certificateTemplateUpdateSchema,
  certificateUpdateSchema,
} from "../validations";

const CERTIFICATE_SELECT = `
  c.id,
  c.student_id,
  s.name AS student_name,
  c.title,
  c.type,
  c.issue_date,
  c.expiry_date,
  c.status,
  c.school_id,
  c.created_at,
  c.updated_at
`;

const TEMPLATE_COLUMNS =
  "id, name, type, description, content, school_id, created_at, updated_at";

interface IdentityRow {
  id: string;
}

interface CertificateIdentityRow extends IdentityRow {
  student_id: string;
}

type AdminCertificateUpdateBody = Omit<AdminCertificateUpdatePayload, "id">;
type AdminCertificateTemplateUpdateBody = Omit<
  AdminCertificateTemplateUpdatePayload,
  "id"
>;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped credential access required", 403);
  }
  return req.user.school_id;
}

function nullableText(value: string | undefined) {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nullableDate(value: string | undefined) {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function ensureStudent(id: string, schoolId: string) {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND school_id = ?")
    .get(id, schoolId) as IdentityRow | undefined;
  if (!student) {
    throw new AppError("Student not found", 404);
  }
  return student;
}

function selectCertificate(id: string, schoolId: string) {
  return db
    .prepare(
      `SELECT ${CERTIFICATE_SELECT}
       FROM certificates c
       LEFT JOIN students s ON s.id = c.student_id AND s.school_id = c.school_id
       WHERE c.id = ? AND c.school_id = ?`,
    )
    .get(id, schoolId) as AdminCertificate | undefined;
}

function selectTemplate(id: string, schoolId: string) {
  return db
    .prepare(
      `SELECT ${TEMPLATE_COLUMNS}
       FROM certificate_templates
       WHERE id = ? AND school_id = ?`,
    )
    .get(id, schoolId) as AdminCertificateTemplate | undefined;
}

router.get(
  "/",
  validate(certificateListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const studentId =
      typeof req.query.student_id === "string" ? req.query.student_id : "";
    const type = typeof req.query.type === "string" ? req.query.type.trim() : "";
    const status =
      typeof req.query.status === "string" ? req.query.status : "";

    let query = `SELECT ${CERTIFICATE_SELECT}
      FROM certificates c
      LEFT JOIN students s ON s.id = c.student_id AND s.school_id = c.school_id
      WHERE c.school_id = ?`;
    const params: string[] = [schoolId];

    if (studentId.length > 0) {
      query += " AND c.student_id = ?";
      params.push(studentId);
    }
    if (type.length > 0) {
      query += " AND c.type = ?";
      params.push(type);
    }
    if (status.length > 0) {
      query += " AND c.status = ?";
      params.push(status);
    }

    query += " ORDER BY c.created_at DESC";
    const data = db.prepare(query).all(...params) as AdminCertificate[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/templates/list",
  validate(certificateTemplateListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = db
      .prepare(
        `SELECT ${TEMPLATE_COLUMNS}
         FROM certificate_templates
         WHERE school_id = ?
         ORDER BY created_at DESC`,
      )
      .all(schoolId) as AdminCertificateTemplate[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(certificateIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = selectCertificate(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Certificate not found", 404);
    }
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(certificateCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = req.body as AdminCertificateCreatePayload;
    ensureStudent(body.student_id, schoolId);

    const id = uuidv4();
    const status = body.status ?? "active";
    const type = body.type?.trim() || "completion";
    db.prepare(
      `INSERT INTO certificates (
        id, student_id, title, type, issue_date, expiry_date, status, school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      body.student_id,
      body.title.trim(),
      type,
      body.issue_date,
      nullableDate(body.expiry_date) ?? null,
      status,
      schoolId,
    );

    const data = selectCertificate(id, schoolId);
    emitToSchool(schoolId, "certificate:created", {
      id,
      student_id: body.student_id,
      status,
      action: "created",
    });
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(certificateUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = selectCertificate(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Certificate not found", 404);
    }

    const body = req.body as AdminCertificateUpdateBody;
    if (body.student_id) {
      ensureStudent(body.student_id, schoolId);
    }
    const expiryDate = nullableDate(body.expiry_date);
    const studentId = body.student_id ?? existing.student_id;
    const status = body.status ?? existing.status;

    db.prepare(
      `UPDATE certificates
       SET student_id = ?,
           title = ?,
           type = ?,
           issue_date = ?,
           expiry_date = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      studentId,
      body.title?.trim() ?? existing.title,
      body.type?.trim() || existing.type,
      body.issue_date ?? existing.issue_date,
      expiryDate === undefined ? existing.expiry_date : expiryDate,
      status,
      req.params.id,
      schoolId,
    );

    const data = selectCertificate(req.params.id, schoolId);
    emitToSchool(schoolId, "certificate:updated", {
      id: req.params.id,
      student_id: studentId,
      status,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(certificateIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare(
        `SELECT id, student_id
         FROM certificates
         WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, schoolId) as CertificateIdentityRow | undefined;
    if (!existing) {
      throw new AppError("Certificate not found", 404);
    }
    db.prepare("DELETE FROM certificates WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    emitToSchool(schoolId, "certificate:deleted", {
      id: existing.id,
      student_id: existing.student_id,
      action: "deleted",
    });
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

router.post(
  "/templates",
  validate(certificateTemplateCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { name, type, description, content } =
      req.body as AdminCertificateTemplateCreatePayload;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO certificate_templates (
        id, name, type, description, content, school_id
      ) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      name.trim(),
      type ?? "completion",
      nullableText(description) ?? null,
      nullableText(content) ?? null,
      schoolId,
    );
    const data = selectTemplate(id, schoolId);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/templates/:id",
  validate(certificateTemplateUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = selectTemplate(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Template not found", 404);
    }
    const body = req.body as AdminCertificateTemplateUpdateBody;
    const description = nullableText(body.description);
    const content = nullableText(body.content);

    db.prepare(
      `UPDATE certificate_templates
       SET name = ?,
           type = ?,
           description = ?,
           content = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      body.name?.trim() ?? existing.name,
      body.type ?? existing.type,
      description === undefined ? existing.description : description,
      content === undefined ? existing.content : content,
      req.params.id,
      schoolId,
    );
    const data = selectTemplate(req.params.id, schoolId);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/templates/:id",
  validate(certificateIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = selectTemplate(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Template not found", 404);
    }
    db.prepare(
      "DELETE FROM certificate_templates WHERE id = ? AND school_id = ?",
    ).run(req.params.id, schoolId);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
