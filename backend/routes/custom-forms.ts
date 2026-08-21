import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminCustomForm,
  AdminCustomFormAnswers,
  AdminCustomFormAudience,
  AdminCustomFormDetail,
  AdminCustomFormField,
  AdminCustomFormType,
} from "../../shared/admin-custom-forms";
import { adminCustomFormAudiences, adminCustomFormTypes } from "../../shared/admin-custom-forms";
import { knex, qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  customFormAnswersObjectSchema,
  customFormFieldsSchema,
  customFormIdSchema,
  customFormListSchema,
  customFormResponseRouteSchema,
  customFormSchema,
  customFormUpdateSchema,
} from "../validations";

const router = Router();

router.use(protect);
router.use(restrictTo("admin"));

const FORM_COLUMNS =
  "id, title, description, form_type, fields, target_audience, is_active, response_count, starts_at, ends_at, created_by, school_id, created_at, updated_at";
const RESPONSE_COLUMNS =
  "id, form_id, respondent_id, respondent_name, respondent_email, answers, submitted_at, school_id";

interface CustomFormRow {
  id: string;
  title: string;
  description: string | null;
  form_type: string | null;
  fields: string;
  target_audience: string | null;
  is_active: boolean | number | string | null;
  response_count: number | string | null;
  starts_at: string | null;
  ends_at: string | null;
  created_by: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface FormResponseRow {
  id: string;
  form_id: string;
  respondent_id: string | null;
  respondent_name: string | null;
  respondent_email: string | null;
  answers: string;
  submitted_at: string;
  school_id: string;
}

type CustomFormBody = {
  title?: string;
  description?: string;
  form_type?: AdminCustomFormType;
  fields?: AdminCustomFormField[] | string;
  target_audience?: AdminCustomFormAudience;
  is_active?: boolean | 0 | 1;
  starts_at?: string;
  ends_at?: string;
};

type CustomFormResponseBody = {
  answers: AdminCustomFormAnswers | string;
  respondent_name?: string;
  respondent_email?: string;
};

function requireSchoolId(req: AuthRequest): string {
  const schoolId = req.user.school_id;
  if (!schoolId) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return schoolId;
}

function isCustomFormType(value: string | null): value is AdminCustomFormType {
  return value !== null && (adminCustomFormTypes as readonly string[]).includes(value);
}

function normalizeFormType(value: string | null): AdminCustomFormType {
  if (!value) {
    return "survey";
  }
  if (!isCustomFormType(value)) {
    throw new AppError("Custom form type is invalid", 422);
  }
  return value;
}

function isCustomFormAudience(value: string | null): value is AdminCustomFormAudience {
  return value !== null && (adminCustomFormAudiences as readonly string[]).includes(value);
}

function normalizeAudience(value: string | null): AdminCustomFormAudience {
  if (!value) {
    return "all";
  }
  if (!isCustomFormAudience(value)) {
    throw new AppError("Custom form audience is invalid", 422);
  }
  return value;
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeActive(value: boolean | 0 | 1 | undefined): 0 | 1 {
  if (value === undefined) {
    return 1;
  }
  return value === true || value === 1 ? 1 : 0;
}

function normalizeStoredActive(value: boolean | number | string | null): 0 | 1 {
  if (value === false || value === 0 || value === "0") {
    return 0;
  }
  return 1;
}

function toNumber(value: number | string | null | undefined, label: string): number {
  const numericValue = Number(value ?? 0);
  if (!Number.isFinite(numericValue)) {
    throw new AppError(`${label} is invalid`, 422);
  }
  return numericValue;
}

function parseFields(fieldsJson: string): AdminCustomFormField[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(fieldsJson);
  } catch {
    throw new AppError("Custom form fields are corrupt", 422);
  }

  if (Array.isArray(parsed) && parsed.length === 0) {
    return [];
  }

  const result = customFormFieldsSchema.safeParse(parsed);
  if (!result.success) {
    throw new AppError("Custom form fields are invalid", 422);
  }
  return result.data;
}

function normalizeIncomingFields(fields: AdminCustomFormField[] | string) {
  if (typeof fields === "string") {
    return parseFields(fields);
  }
  const result = customFormFieldsSchema.safeParse(fields);
  if (!result.success) {
    throw new AppError("Custom form fields are invalid", 400);
  }
  return result.data;
}

function parseAnswers(answersJson: string): AdminCustomFormAnswers {
  let parsed: unknown;
  try {
    parsed = JSON.parse(answersJson);
  } catch {
    throw new AppError("Custom form response answers are corrupt", 422);
  }

  const result = customFormAnswersObjectSchema.safeParse(parsed);
  if (!result.success) {
    throw new AppError("Custom form response answers are invalid", 422);
  }
  return result.data;
}

function normalizeIncomingAnswers(
  answers: AdminCustomFormAnswers | string,
): AdminCustomFormAnswers {
  if (typeof answers === "string") {
    return parseAnswers(answers);
  }
  const result = customFormAnswersObjectSchema.safeParse(answers);
  if (!result.success) {
    throw new AppError("Custom form response answers are invalid", 400);
  }
  return result.data;
}

function serializeForm(row: CustomFormRow): AdminCustomForm {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    form_type: normalizeFormType(row.form_type),
    fields: parseFields(row.fields),
    target_audience: normalizeAudience(row.target_audience),
    is_active: normalizeStoredActive(row.is_active),
    response_count: toNumber(row.response_count, "Custom form response count"),
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    created_by: row.created_by,
    school_id: row.school_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function serializeResponse(row: FormResponseRow) {
  return {
    id: row.id,
    form_id: row.form_id,
    respondent_id: row.respondent_id,
    respondent_name: row.respondent_name,
    respondent_email: row.respondent_email,
    answers: parseAnswers(row.answers),
    submitted_at: row.submitted_at,
    school_id: row.school_id,
  };
}

async function getFormRow(id: string, schoolId: string): Promise<CustomFormRow | undefined> {
  return qGet<CustomFormRow>(
    `SELECT ${FORM_COLUMNS} FROM custom_forms WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

async function getFormOrThrow(id: string, schoolId: string): Promise<CustomFormRow> {
  const row = await getFormRow(id, schoolId);
  if (!row) {
    throw new AppError("Form not found", 404);
  }
  return row;
}

router.get(
  "/",
  validate(customFormListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const formType = typeof req.query.form_type === "string" ? req.query.form_type : undefined;
    const activeFilter = typeof req.query.is_active === "string" ? req.query.is_active : undefined;
    const params: (string | number)[] = [schoolId];
    const whereParts = ["school_id = ?"];

    if (formType) {
      whereParts.push("form_type = ?");
      params.push(formType);
    }
    if (activeFilter !== undefined) {
      whereParts.push("is_active = ?");
      params.push(activeFilter === "true" ? 1 : 0);
    }

    const rows = await qAll<CustomFormRow>(
      `SELECT ${FORM_COLUMNS}
         FROM custom_forms
         WHERE ${whereParts.join(" AND ")}
         ORDER BY created_at DESC`,
      params,
    );

    return res.json({
      status: "success",
      data: rows.map(serializeForm),
    });
  }),
);

router.post(
  "/",
  validate(customFormSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = req.body as CustomFormBody;
    const id = uuidv4();
    const fields = normalizeIncomingFields(body.fields ?? []);

    await qRun(
      `INSERT INTO custom_forms (
        id, title, description, form_type, fields, target_audience, is_active,
        starts_at, ends_at, created_by, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.title?.trim(),
        normalizeOptionalText(body.description),
        body.form_type ?? "survey",
        JSON.stringify(fields),
        body.target_audience ?? "all",
        normalizeActive(body.is_active),
        body.starts_at ?? null,
        body.ends_at ?? null,
        req.user.id,
        schoolId,
      ],
    );

    return res.status(201).json({
      status: "success",
      data: serializeForm(await getFormOrThrow(id, schoolId)),
    });
  }),
);

router.get(
  "/:id",
  validate(customFormIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const form = serializeForm(await getFormOrThrow(req.params.id, schoolId));
    const responses = await qAll<FormResponseRow>(
      `SELECT ${RESPONSE_COLUMNS}
         FROM form_responses
         WHERE form_id = ? AND school_id = ?
         ORDER BY submitted_at DESC`,
      [req.params.id, schoolId],
    );

    const data: AdminCustomFormDetail = {
      ...form,
      responses: responses.map(serializeResponse),
    };

    return res.json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(customFormUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getFormOrThrow(req.params.id, schoolId);
    const body = req.body as CustomFormBody;
    const nextFields =
      body.fields === undefined
        ? parseFields(existing.fields)
        : normalizeIncomingFields(body.fields);

    await qRun(
      `UPDATE custom_forms
       SET title = ?,
           description = ?,
           form_type = ?,
           fields = ?,
           target_audience = ?,
           is_active = ?,
           starts_at = ?,
           ends_at = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        body.title?.trim() ?? existing.title,
        body.description === undefined
          ? existing.description
          : normalizeOptionalText(body.description),
        body.form_type ?? normalizeFormType(existing.form_type),
        JSON.stringify(nextFields),
        body.target_audience ?? normalizeAudience(existing.target_audience),
        body.is_active === undefined
          ? normalizeStoredActive(existing.is_active)
          : normalizeActive(body.is_active),
        body.starts_at === undefined ? existing.starts_at : (body.starts_at ?? null),
        body.ends_at === undefined ? existing.ends_at : (body.ends_at ?? null),
        req.params.id,
        schoolId,
      ],
    );

    return res.json({
      status: "success",
      data: serializeForm(await getFormOrThrow(req.params.id, schoolId)),
    });
  }),
);

router.delete(
  "/:id",
  validate(customFormIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await getFormOrThrow(req.params.id, schoolId);

    await knex.transaction(async (trx) => {
      await trx.raw("DELETE FROM form_responses WHERE form_id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
      await trx.raw("DELETE FROM custom_forms WHERE id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
    });

    return res.json({
      status: "success",
      data: { id: req.params.id },
    });
  }),
);

router.post(
  "/:id/respond",
  validate(customFormResponseRouteSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await getFormOrThrow(req.params.id, schoolId);

    const body = req.body as CustomFormResponseBody;
    const id = uuidv4();
    const answers = normalizeIncomingAnswers(body.answers);

    await knex.transaction(async (trx) => {
      await trx.raw(
        `INSERT INTO form_responses (
        id, form_id, respondent_id, respondent_name, respondent_email, answers,
        school_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          req.params.id,
          req.user.id,
          normalizeOptionalText(body.respondent_name) ?? req.user.name,
          normalizeOptionalText(body.respondent_email) ?? req.user.email,
          JSON.stringify(answers),
          schoolId,
        ],
      );

      await trx.raw(
        `UPDATE custom_forms
       SET response_count = response_count + 1, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
        [req.params.id, schoolId],
      );
    });

    return res.status(201).json({
      status: "success",
      data: { id },
    });
  }),
);

export default router;
