import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import type { AdminCertificate, AdminCertificateTemplate } from "../../shared/admin-credentials";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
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

const TEMPLATE_COLUMNS = "id, name, type, description, content, school_id, created_at, updated_at";

interface IdentityRow {
  id: string;
}

interface CertificateIdentityRow extends IdentityRow {
  student_id: string;
}

type CertificateListQuery = NonNullable<z.infer<typeof certificateListSchema>["query"]>;
type CertificateCreateBody = z.infer<typeof certificateCreateSchema>["body"];
type CertificateUpdateBody = z.infer<typeof certificateUpdateSchema>["body"];
type CertificateTemplateCreateBody = z.infer<typeof certificateTemplateCreateSchema>["body"];
type CertificateTemplateUpdateBody = z.infer<typeof certificateTemplateUpdateSchema>["body"];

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
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nullableDate(value: string | undefined) {
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseCertificateList(req: AuthRequest): CertificateListQuery {
  return (
    certificateListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseCertificateCreate(req: AuthRequest): CertificateCreateBody {
  return certificateCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseCertificateUpdate(req: AuthRequest): CertificateUpdateBody {
  return certificateUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseTemplateCreate(req: AuthRequest): CertificateTemplateCreateBody {
  return certificateTemplateCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseTemplateUpdate(req: AuthRequest): CertificateTemplateUpdateBody {
  return certificateTemplateUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

async function ensureStudent(id: string, schoolId: string) {
  const student = await qGet<IdentityRow>(
    "SELECT id FROM students WHERE id = ? AND school_id = ?",
    [id, schoolId],
  );
  if (!student) {
    throw new AppError("Student not found", 404);
  }
  return student;
}

async function selectCertificate(
  id: string,
  schoolId: string,
): Promise<AdminCertificate | undefined> {
  return qGet<AdminCertificate>(
    `SELECT ${CERTIFICATE_SELECT}
     FROM certificates c
     LEFT JOIN students s ON s.id = c.student_id AND s.school_id = c.school_id
     WHERE c.id = ? AND c.school_id = ?`,
    [id, schoolId],
  );
}

async function selectTemplate(
  id: string,
  schoolId: string,
): Promise<AdminCertificateTemplate | undefined> {
  return qGet<AdminCertificateTemplate>(
    `SELECT ${TEMPLATE_COLUMNS}
     FROM certificate_templates
     WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(certificateListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = parseCertificateList(req);
    const studentId = filters.student_id ?? "";
    const type = filters.type?.trim() ?? "";
    const status = filters.status ?? "";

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
    const data = await qAll<AdminCertificate>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/templates/list",
  validate(certificateTemplateListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await qAll<AdminCertificateTemplate>(
      `SELECT ${TEMPLATE_COLUMNS}
       FROM certificate_templates
       WHERE school_id = ?
       ORDER BY created_at DESC`,
      [schoolId],
    );
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(certificateIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await selectCertificate(req.params.id, schoolId);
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
    const body = parseCertificateCreate(req);
    await ensureStudent(body.student_id, schoolId);

    const id = uuidv4();
    const status = body.status ?? "active";
    const type = body.type?.trim() || "completion";
    await qRun(
      `INSERT INTO certificates (
        id, student_id, title, type, issue_date, expiry_date, status, school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.student_id,
        body.title.trim(),
        type,
        body.issue_date,
        nullableDate(body.expiry_date) ?? null,
        status,
        schoolId,
      ],
    );

    const data = await selectCertificate(id, schoolId);
    if (!data) throw new AppError("Created certificate could not be loaded", 500);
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
    const existing = await selectCertificate(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Certificate not found", 404);
    }

    const body = parseCertificateUpdate(req);
    if (body.student_id) {
      await ensureStudent(body.student_id, schoolId);
    }
    const expiryDate = nullableDate(body.expiry_date);
    const studentId = body.student_id ?? existing.student_id;
    const status = body.status ?? existing.status;

    await qRun(
      `UPDATE certificates
       SET student_id = ?,
           title = ?,
           type = ?,
           issue_date = ?,
           expiry_date = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        studentId,
        body.title?.trim() ?? existing.title,
        body.type?.trim() || existing.type,
        body.issue_date ?? existing.issue_date,
        expiryDate === undefined ? existing.expiry_date : expiryDate,
        status,
        req.params.id,
        schoolId,
      ],
    );

    const data = await selectCertificate(req.params.id, schoolId);
    if (!data) throw new AppError("Updated certificate could not be loaded", 500);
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
    const existing = await qGet<CertificateIdentityRow>(
      `SELECT id, student_id
       FROM certificates
       WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );
    if (!existing) {
      throw new AppError("Certificate not found", 404);
    }
    await qRun("DELETE FROM certificates WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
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
    const { name, type, description, content } = parseTemplateCreate(req);
    const id = uuidv4();
    await qRun(
      `INSERT INTO certificate_templates (
        id, name, type, description, content, school_id
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        name.trim(),
        type ?? "completion",
        nullableText(description) ?? null,
        nullableText(content) ?? null,
        schoolId,
      ],
    );
    const data = await selectTemplate(id, schoolId);
    if (!data) throw new AppError("Created template could not be loaded", 500);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/templates/:id",
  validate(certificateTemplateUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await selectTemplate(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Template not found", 404);
    }
    const body = parseTemplateUpdate(req);
    const description = nullableText(body.description);
    const content = nullableText(body.content);

    await qRun(
      `UPDATE certificate_templates
       SET name = ?,
           type = ?,
           description = ?,
           content = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        body.name?.trim() ?? existing.name,
        body.type ?? existing.type,
        description === undefined ? existing.description : description,
        content === undefined ? existing.content : content,
        req.params.id,
        schoolId,
      ],
    );
    const data = await selectTemplate(req.params.id, schoolId);
    if (!data) throw new AppError("Updated template could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/templates/:id",
  validate(certificateIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await selectTemplate(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Template not found", 404);
    }
    await qRun("DELETE FROM certificate_templates WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
