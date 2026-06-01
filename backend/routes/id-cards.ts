import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  idCardBatchSchema,
  idCardSchema,
  idCardUpdateSchema,
} from "../validations";

interface StudentIdCardRow {
  id: string;
  student_id: string;
  student_name: string;
  class_name: string | null;
  photo_url: string | null;
  card_number: string;
  barcode_data: string | null;
  qr_data: string | null;
  issue_date: string;
  expiry_date: string;
  status: "active" | "expired" | "revoked" | "lost";
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StudentIdentityRow {
  id: string;
  name: string;
  grade: string | null;
}

interface IdCardCreateBody {
  student_id: string;
  student_name?: string;
  class_name?: string;
  photo_url?: string;
  issue_date?: string;
  expiry_date?: string;
  status?: "active" | "expired" | "revoked" | "lost";
}

interface IdCardUpdateBody {
  class_name?: string;
  photo_url?: string;
  issue_date?: string;
  expiry_date?: string;
  status?: "active" | "expired" | "revoked" | "lost";
}

interface IdCardBatchBody {
  student_ids?: string[];
  issue_date?: string;
  expiry_date?: string;
}

const COLS =
  "id, student_id, student_name, class_name, photo_url, card_number, barcode_data, qr_data, issue_date, expiry_date, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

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

function createQrData(
  schoolId: string,
  student: StudentIdentityRow,
  cardNumber: string,
): string {
  return JSON.stringify({
    school_id: schoolId,
    student_id: student.id,
    student_name: student.name,
    card_number: cardNumber,
  });
}

function getStudent(studentId: string, schoolId: string): StudentIdentityRow {
  const student = db
    .prepare("SELECT id, name, grade FROM students WHERE id = ? AND school_id = ?")
    .get(studentId, schoolId) as StudentIdentityRow | undefined;
  if (!student) {
    throw new AppError("Student not found", 404);
  }
  return student;
}

function fetchCard(id: string, schoolId: string): StudentIdCardRow {
  const card = db
    .prepare(`SELECT ${COLS} FROM student_id_cards WHERE id = ? AND school_id = ?`)
    .get(id, schoolId) as StudentIdCardRow | undefined;
  if (!card) {
    throw new AppError("ID card not found", 404);
  }
  return card;
}

function insertCard(
  student: StudentIdentityRow,
  body: IdCardCreateBody | IdCardBatchBody,
  schoolId: string,
): StudentIdCardRow {
  const id = uuidv4();
  const cardNumber = createCardNumber(id);
  const issueDate = body.issue_date || todayDate();
  const expiryDate = body.expiry_date || defaultExpiryDate();
  const className =
    "class_name" in body && body.class_name ? body.class_name : student.grade;
  const photoUrl = "photo_url" in body ? body.photo_url || null : null;

  db.prepare(
    `INSERT INTO student_id_cards (
       id, student_id, student_name, class_name, photo_url, card_number,
       barcode_data, qr_data, issue_date, expiry_date, status, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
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
    "status" in body ? body.status || "active" : "active",
    schoolId,
  );

  return fetchCard(id, schoolId);
}

// GET all ID cards
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let sql = `SELECT ${COLS} FROM student_id_cards WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      sql += " AND status = ?";
      params.push(status);
    }
    sql += " ORDER BY created_at DESC";
    const data = db.prepare(sql).all(...params) as StudentIdCardRow[];
    res.json({ status: "success", data });
  }),
);

// GET single
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({
      status: "success",
      data: fetchCard(req.params.id, req.user.school_id),
    });
  }),
);

// POST create single
router.post(
  "/",
  restrictTo("admin"),
  validate(idCardSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const body = req.body as IdCardCreateBody;
    const student = getStudent(body.student_id, req.user.school_id);
    const card = insertCard(student, body, req.user.school_id);

    emitToSchool(req.user.school_id, "student-id-card:created", {
      id: card.id,
      student_id: card.student_id,
      card_number: card.card_number,
      status: card.status,
      action: "created",
    });

    res.status(201).json({ status: "success", data: card });
  }),
);

// POST batch generate. With no student_ids, generate active cards for students
// that do not currently have one.
router.post(
  "/batch",
  restrictTo("admin"),
  validate(idCardBatchSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const body = req.body as IdCardBatchBody;
    const students = body.student_ids?.length
      ? (db
          .prepare(
            `SELECT id, name, grade
             FROM students
             WHERE id IN (${body.student_ids.map(() => "?").join(", ")})
               AND school_id = ?
             ORDER BY name ASC`,
          )
          .all(...body.student_ids, req.user.school_id) as StudentIdentityRow[])
      : (db
          .prepare(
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
          )
          .all(req.user.school_id) as StudentIdentityRow[]);

    const createCards = db.transaction(() =>
      students.map((student) => insertCard(student, body, req.user.school_id)),
    );
    const cards = createCards();

    for (const card of cards) {
      emitToSchool(req.user.school_id, "student-id-card:created", {
        id: card.id,
        student_id: card.student_id,
        card_number: card.card_number,
        status: card.status,
        action: "created",
      });
    }

    res.status(201).json({ status: "success", data: cards });
  }),
);

// PUT update card fields
router.put(
  "/:id",
  restrictTo("admin"),
  validate(idCardUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = fetchCard(req.params.id, req.user.school_id);
    const body = req.body as IdCardUpdateBody;
    db.prepare(
      `UPDATE student_id_cards
       SET status = COALESCE(?, status),
           class_name = COALESCE(?, class_name),
           photo_url = COALESCE(?, photo_url),
           issue_date = COALESCE(?, issue_date),
           expiry_date = COALESCE(?, expiry_date),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      body.status ?? null,
      body.class_name ?? null,
      body.photo_url ?? null,
      body.issue_date ?? null,
      body.expiry_date ?? null,
      req.params.id,
      req.user.school_id,
    );
    const card = fetchCard(req.params.id, req.user.school_id);

    emitToSchool(req.user.school_id, "student-id-card:updated", {
      id: card.id,
      student_id: card.student_id,
      previous_status: existing.status,
      status: card.status,
      action: "updated",
    });

    res.json({ status: "success", data: card });
  }),
);

// DELETE
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = fetchCard(req.params.id, req.user.school_id);
    db.prepare("DELETE FROM student_id_cards WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    emitToSchool(req.user.school_id, "student-id-card:deleted", {
      id: existing.id,
      student_id: existing.student_id,
      card_number: existing.card_number,
      status: existing.status,
      action: "deleted",
    });
    res.json({ status: "success", data: null });
  }),
);

export default router;
