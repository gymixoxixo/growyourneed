import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import type { AdminInquiry } from "../../shared/admin-inquiries";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  inquiryCreateSchema,
  inquiryIdSchema,
  inquiryListSchema,
  inquiryStatusUpdateSchema,
  inquiryUpdateSchema,
} from "../validations";

type InquiryListQuery = NonNullable<
  z.infer<typeof inquiryListSchema>["query"]
>;
type InquiryCreateBody = z.infer<typeof inquiryCreateSchema>["body"];
type InquiryUpdateBody = z.infer<typeof inquiryUpdateSchema>["body"];
type InquiryStatusUpdateBody = z.infer<
  typeof inquiryStatusUpdateSchema
>["body"];

const INQUIRY_COLUMNS =
  "id, name, email, phone, message, status, notes, source, school_id, created_at, updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return req.user.school_id;
}

function parseListQuery(req: AuthRequest): InquiryListQuery {
  return (
    inquiryListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseCreateBody(req: AuthRequest): InquiryCreateBody {
  return inquiryCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseUpdateBody(req: AuthRequest): InquiryUpdateBody {
  return inquiryUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseStatusBody(req: AuthRequest): InquiryStatusUpdateBody {
  return inquiryStatusUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getInquiry(id: string, schoolId: string): AdminInquiry | undefined {
  return db
    .prepare(
      `SELECT ${INQUIRY_COLUMNS}
       FROM inquiries
       WHERE id = ? AND school_id = ?`,
    )
    .get(id, schoolId) as AdminInquiry | undefined;
}

router.get(
  "/",
  validate(inquiryListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = parseListQuery(req);

    let query = `SELECT ${INQUIRY_COLUMNS} FROM inquiries WHERE school_id = ?`;
    const params: string[] = [schoolId];

    if (filters.status) {
      query += " AND status = ?";
      params.push(filters.status);
    }

    if (filters.search) {
      query += " AND (name LIKE ? OR email LIKE ?)";
      const searchTerm = `%${filters.search}%`;
      params.push(searchTerm, searchTerm);
    }

    query += " ORDER BY created_at DESC";
    const data = db.prepare(query).all(...params) as AdminInquiry[];
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(inquiryIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = getInquiry(req.params.id, schoolId);
    if (!data) throw new AppError("Inquiry not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(inquiryCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = parseCreateBody(req);
    const id = uuidv4();

    db.prepare(
      `INSERT INTO inquiries (
         id, name, email, phone, message, source, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      body.name,
      body.email,
      normalizeOptionalText(body.phone),
      body.message,
      normalizeOptionalText(body.source),
      "pending",
      schoolId,
    );

    const data = getInquiry(id, schoolId);
    if (!data) throw new AppError("Created inquiry could not be loaded", 500);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(inquiryUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getInquiry(req.params.id, schoolId);
    if (!existing) throw new AppError("Inquiry not found", 404);

    const body = parseUpdateBody(req);
    db.prepare(
      `UPDATE inquiries
       SET name = ?,
           email = ?,
           phone = ?,
           message = ?,
           source = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      body.name,
      body.email,
      normalizeOptionalText(body.phone),
      body.message,
      normalizeOptionalText(body.source),
      req.params.id,
      schoolId,
    );

    const data = getInquiry(req.params.id, schoolId);
    if (!data) throw new AppError("Updated inquiry could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/status",
  validate(inquiryStatusUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getInquiry(req.params.id, schoolId);
    if (!existing) throw new AppError("Inquiry not found", 404);

    const { status } = parseStatusBody(req);
    db.prepare(
      `UPDATE inquiries
       SET status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(status, req.params.id, schoolId);

    const data = getInquiry(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Updated inquiry status could not be loaded", 500);
    }
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(inquiryIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getInquiry(req.params.id, schoolId);
    if (!existing) throw new AppError("Inquiry not found", 404);

    db.prepare("DELETE FROM inquiries WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
