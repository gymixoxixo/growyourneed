import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminIdCardBatchGeneratePayload,
  AdminIdCardCreatePayload,
  AdminIdCardFilters,
  AdminIdCardStatus,
  AdminIdCardUpdatePayload,
  AdminStudentIdCard,
} from "../../shared/admin-id-cards";
import { knex, qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  idCardBatchSchema,
  idCardIdSchema,
  idCardListSchema,
  idCardSchema,
  idCardUpdateSchema,
} from "../validations";

interface StudentIdentityRow {
  id: string;
  name: string;
  grade: string | null;
}

type MutationRunner = (sql: string, params: readonly unknown[]) => Promise<void>;

const ID_CARD_COLUMNS = `
  id,
  student_id,
  student_name,
  class_name,
  photo_url,
  card_number,
  barcode_data,
  qr_data,
  issue_date,
  expiry_date,
  status,
  school_id,
  created_at,
  updated_at
`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped ID card access required", 403);
  }
  return req.user.school_id;
}

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultExpiryDate(): string {
  const date = new Date();
  return `${date.getFullYear() + 1}-08-31`;
}

function createCardNumber(id: string): string {
  return `SID-${new Date().getFullYear()}-${id.slice(0, 8).toUpperCase()}`;
}

function createQrData(schoolId: string, student: StudentIdentityRow, cardNumber: string): string {
  return JSON.stringify({
    school_id: schoolId,
    student_id: student.id,
    student_name: student.name,
    card_number: cardNumber,
  });
}

function trimOrNull(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function getStudent(studentId: string, schoolId: string): Promise<StudentIdentityRow> {
  const student = await qGet<StudentIdentityRow>(
    `SELECT id, name, grade
       FROM students
       WHERE id = ? AND school_id = ?`,
    [studentId, schoolId],
  );
  if (!student) {
    throw new AppError("Student not found", 404);
  }
  return student;
}

async function fetchCard(id: string, schoolId: string): Promise<AdminStudentIdCard> {
  const card = await qGet<AdminStudentIdCard>(
    `SELECT ${ID_CARD_COLUMNS}
       FROM student_id_cards
       WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
  if (!card) {
    throw new AppError("ID card not found", 404);
  }
  return card;
}

async function insertCardRecord(
  student: StudentIdentityRow,
  body: AdminIdCardCreatePayload | AdminIdCardBatchGeneratePayload,
  schoolId: string,
  runMutation: MutationRunner,
): Promise<string> {
  const id = uuidv4();
  const cardNumber = createCardNumber(id);
  const issueDate = body.issue_date || todayDate();
  const expiryDate = body.expiry_date || defaultExpiryDate();
  const className =
    "class_name" in body && body.class_name ? trimOrNull(body.class_name) : student.grade;
  const photoUrl = "photo_url" in body && body.photo_url ? trimOrNull(body.photo_url) : null;
  const status = "status" in body && body.status ? body.status : ("active" as AdminIdCardStatus);

  await runMutation(
    `INSERT INTO student_id_cards (
       id,
       student_id,
       student_name,
       class_name,
       photo_url,
       card_number,
       barcode_data,
       qr_data,
       issue_date,
       expiry_date,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      student.id,
      student.name,
      className ?? null,
      photoUrl,
      cardNumber,
      `BAR-${cardNumber}`,
      createQrData(schoolId, student, cardNumber),
      issueDate,
      expiryDate,
      status,
      schoolId,
    ],
  );

  return id;
}

async function insertCard(
  student: StudentIdentityRow,
  body: AdminIdCardCreatePayload | AdminIdCardBatchGeneratePayload,
  schoolId: string,
): Promise<AdminStudentIdCard> {
  const id = await insertCardRecord(student, body, schoolId, qRun);
  return fetchCard(id, schoolId);
}

function emitCardEvent(
  schoolId: string,
  eventName: string,
  card: AdminStudentIdCard,
  extra?: Record<string, string>,
) {
  emitToSchool(schoolId, eventName, {
    id: card.id,
    student_id: card.student_id,
    card_number: card.card_number,
    status: card.status,
    ...extra,
  });
}

function queryString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function listFilters(req: AuthRequest): AdminIdCardFilters {
  return {
    status:
      typeof req.query.status === "string" ? (req.query.status as AdminIdCardStatus) : undefined,
    class_name: queryString(req.query.class_name),
    search: queryString(req.query.search),
  };
}

router.get(
  "/",
  validate(idCardListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = listFilters(req);
    const whereClauses = ["school_id = ?"];
    const params: string[] = [schoolId];

    if (filters.status) {
      whereClauses.push("status = ?");
      params.push(filters.status);
    }

    if (filters.class_name) {
      whereClauses.push("class_name = ?");
      params.push(filters.class_name);
    }

    if (filters.search) {
      const pattern = `%${filters.search}%`;
      whereClauses.push("(student_name LIKE ? OR card_number LIKE ? OR class_name LIKE ?)");
      params.push(pattern, pattern, pattern);
    }

    const data = await qAll<AdminStudentIdCard>(
      `SELECT ${ID_CARD_COLUMNS}
         FROM student_id_cards
         WHERE ${whereClauses.join(" AND ")}
         ORDER BY created_at DESC`,
      params,
    );

    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(idCardIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    res.json({
      status: "success",
      data: await fetchCard(req.params.id, schoolId),
    });
  }),
);

router.post(
  "/",
  validate(idCardSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = req.body as AdminIdCardCreatePayload;
    const student = await getStudent(body.student_id, schoolId);
    const card = await insertCard(student, body, schoolId);

    emitCardEvent(schoolId, "student-id-card:created", card, {
      action: "created",
    });

    res.status(201).json({ status: "success", data: card });
  }),
);

router.post(
  "/batch",
  validate(idCardBatchSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = (req.body ?? {}) as AdminIdCardBatchGeneratePayload;
    const requestedStudentIds = [...new Set(body.student_ids ?? [])];
    const students =
      requestedStudentIds.length > 0
        ? await qAll<StudentIdentityRow>(
            `SELECT id, name, grade
               FROM students
               WHERE id IN (${requestedStudentIds.map(() => "?").join(", ")})
                 AND school_id = ?
               ORDER BY name ASC`,
            [...requestedStudentIds, schoolId],
          )
        : await qAll<StudentIdentityRow>(
            `SELECT s.id, s.name, s.grade
               FROM students s
               WHERE s.school_id = ?
                 AND NOT EXISTS (
                   SELECT 1
                   FROM student_id_cards sic
                   WHERE sic.student_id = s.id
                     AND sic.school_id = s.school_id
                     AND sic.status = 'active'
                 )
               ORDER BY s.name ASC`,
            [schoolId],
          );

    if (requestedStudentIds.length > 0 && students.length !== requestedStudentIds.length) {
      throw new AppError("Student not found", 404);
    }

    const cardIds = await knex.transaction(async (trx) => {
      const ids: string[] = [];
      const runInTransaction: MutationRunner = async (sql, params) => {
        await trx.raw(sql, [...params]);
      };
      for (const student of students) {
        ids.push(await insertCardRecord(student, body, schoolId, runInTransaction));
      }
      return ids;
    });
    const cards: AdminStudentIdCard[] = [];
    for (const cardId of cardIds) {
      cards.push(await fetchCard(cardId, schoolId));
    }

    for (const card of cards) {
      emitCardEvent(schoolId, "student-id-card:created", card, {
        action: "created",
      });
    }

    res.status(201).json({ status: "success", data: cards });
  }),
);

router.put(
  "/:id",
  validate(idCardUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await fetchCard(req.params.id, schoolId);
    const body = req.body as Omit<AdminIdCardUpdatePayload, "id">;
    const updates: string[] = [];
    const params: Array<string | null> = [];

    if (body.status !== undefined) {
      updates.push("status = ?");
      params.push(body.status);
    }
    if (body.class_name !== undefined) {
      updates.push("class_name = ?");
      params.push(trimOrNull(body.class_name));
    }
    if (body.photo_url !== undefined) {
      updates.push("photo_url = ?");
      params.push(trimOrNull(body.photo_url));
    }
    if (body.issue_date !== undefined) {
      updates.push("issue_date = ?");
      params.push(body.issue_date);
    }
    if (body.expiry_date !== undefined) {
      updates.push("expiry_date = ?");
      params.push(body.expiry_date);
    }

    await qRun(
      `UPDATE student_id_cards
       SET ${updates.join(", ")}, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [...params, req.params.id, schoolId],
    );

    const card = await fetchCard(req.params.id, schoolId);
    emitCardEvent(schoolId, "student-id-card:updated", card, {
      previous_status: existing.status,
      action: "updated",
    });

    res.json({ status: "success", data: card });
  }),
);

router.delete(
  "/:id",
  validate(idCardIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await fetchCard(req.params.id, schoolId);
    await qRun(
      `DELETE FROM student_id_cards
       WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );

    emitCardEvent(schoolId, "student-id-card:deleted", existing, {
      action: "deleted",
    });

    res.json({ status: "success", data: { id: existing.id } });
  }),
);

export default router;
