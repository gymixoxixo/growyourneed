import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { parentCanAccessStudent } from "../../services/guardian-access";
import {
  parentPermissionNotesMaxLength,
  parentPermissionResponseValues,
  parentPermissionSignatureMaxLength,
  parentPermissionSignatureMinLength,
  type ParentPermissionForm,
  type ParentPermissionFormRespondPayload,
  type ParentPermissionFormRespondResponse,
  type ParentPermissionFormResponse,
  type ParentPermissionFormResponsesResponse,
  type ParentPermissionFormsResponse,
} from "../../../shared/parent-forms";
import { AppError, catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);

const respondBodySchema = z.object({
  form_id: z.string().trim().min(1),
  student_id: z.string().trim().min(1),
  response: z.enum(parentPermissionResponseValues),
  signature_name: z
    .string()
    .trim()
    .min(parentPermissionSignatureMinLength)
    .max(parentPermissionSignatureMaxLength),
  notes: z.string().trim().max(parentPermissionNotesMaxLength).optional(),
});

const respondSchema = z.object({ body: respondBodySchema });

interface ParentFormScope {
  parentId: string;
  schoolId: string;
}

function getParentFormScope(req: AuthRequest): ParentFormScope {
  if (req.user.role !== "parent" || !req.user.school_id) {
    throw new AppError("Parent access required", 403);
  }

  return {
    parentId: req.user.id,
    schoolId: req.user.school_id,
  };
}

const responseColumns = `
  pfr.id,
  pfr.form_id,
  pf.title AS form_title,
  pfr.parent_id,
  pfr.student_id,
  s.name AS student_name,
  pfr.response,
  pfr.signature_name,
  pfr.notes,
  pfr.school_id,
  pfr.created_at
`;

function listFormResponses(
  parentId: string,
  schoolId: string,
): ParentPermissionFormResponse[] {
  return db
    .prepare(
      `SELECT ${responseColumns}
       FROM permission_form_responses pfr
       LEFT JOIN permission_forms pf
         ON pf.id = pfr.form_id
        AND pf.school_id = pfr.school_id
       LEFT JOIN students s
         ON s.id = pfr.student_id
        AND s.school_id = pfr.school_id
       WHERE pfr.parent_id = ?
         AND pfr.school_id = ?
       ORDER BY pfr.created_at DESC`,
    )
    .all(parentId, schoolId) as ParentPermissionFormResponse[];
}

function getFormResponse(
  responseId: string,
  parentId: string,
  schoolId: string,
): ParentPermissionFormResponse {
  const response = db
    .prepare(
      `SELECT ${responseColumns}
       FROM permission_form_responses pfr
       LEFT JOIN permission_forms pf
         ON pf.id = pfr.form_id
        AND pf.school_id = pfr.school_id
       LEFT JOIN students s
         ON s.id = pfr.student_id
        AND s.school_id = pfr.school_id
       WHERE pfr.id = ?
         AND pfr.parent_id = ?
         AND pfr.school_id = ?`,
    )
    .get(responseId, parentId, schoolId) as
    | ParentPermissionFormResponse
    | undefined;

  if (!response) {
    throw new AppError("Form response not found", 404);
  }

  return response;
}

function normalizeOptionalText(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response<ParentPermissionFormsResponse>) => {
    const { parentId, schoolId } = getParentFormScope(req);
    const forms = db
      .prepare(
        `SELECT
           pf.id,
           pf.title,
           pf.description,
           pf.due_date,
           pf.target_grade,
           pf.status,
           pf.school_id,
           pf.created_at,
           pf.updated_at,
           MAX(pfr.response) AS my_response,
           MAX(pfr.signature_name) AS my_signature,
           MAX(pfr.id) AS my_response_id
         FROM permission_forms pf
         LEFT JOIN permission_form_responses pfr
           ON pfr.form_id = pf.id
          AND pfr.parent_id = ?
          AND pfr.school_id = pf.school_id
         WHERE pf.school_id = ?
           AND pf.status IN ('active', 'closed')
         GROUP BY pf.id
         ORDER BY pf.created_at DESC`,
      )
      .all(parentId, schoolId) as ParentPermissionForm[];

    res.json({ status: "success", data: forms });
  }),
);

router.get(
  "/responses",
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<ParentPermissionFormResponsesResponse>,
    ) => {
      const { parentId, schoolId } = getParentFormScope(req);
      res.json({
        status: "success",
        data: listFormResponses(parentId, schoolId),
      });
    },
  ),
);

router.post(
  "/respond",
  validate(respondSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<ParentPermissionFormRespondResponse>,
    ) => {
      const { parentId, schoolId } = getParentFormScope(req);
      const payload: ParentPermissionFormRespondPayload =
        respondBodySchema.parse(req.body);

      const form = db
        .prepare(
          `SELECT id
           FROM permission_forms
           WHERE id = ?
             AND school_id = ?
             AND status = 'active'`,
        )
        .get(payload.form_id, schoolId) as { id: string } | undefined;

      if (!form) {
        throw new AppError("Form not found or already closed", 404);
      }

      if (!parentCanAccessStudent(req.user, payload.student_id, "forms")) {
        throw new AppError("Student not found or not your child", 403);
      }

      const existing = db
        .prepare(
          `SELECT id
           FROM permission_form_responses
           WHERE form_id = ?
             AND parent_id = ?
             AND student_id = ?
             AND school_id = ?`,
        )
        .get(payload.form_id, parentId, payload.student_id, schoolId) as
        | { id: string }
        | undefined;

      if (existing) {
        throw new AppError("Already responded to this form", 409);
      }

      const id = uuidv4();
      db.prepare(
        `INSERT INTO permission_form_responses (
           id,
           form_id,
           parent_id,
           student_id,
           response,
           signature_name,
           notes,
           school_id
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        payload.form_id,
        parentId,
        payload.student_id,
        payload.response,
        payload.signature_name.trim(),
        normalizeOptionalText(payload.notes),
        schoolId,
      );

      res.status(201).json({
        status: "success",
        data: getFormResponse(id, parentId, schoolId),
      });
    },
  ),
);

export default router;
