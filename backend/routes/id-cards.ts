import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { catchAsync } from "../utils/error-handler";
import { idCardBatchSchema, idCardSchema } from "../validations";

const COLS =
  "id, student_id, student_name, class_name, photo_url, card_number, barcode_data, qr_data, issue_date, expiry_date, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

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
    const data = db.prepare(sql).all(...params);
    res.json({ status: "success", data });
  }),
);

// GET single
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const row = db
      .prepare(
        `SELECT ${COLS} FROM student_id_cards WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!row)
      return res
        .status(404)
        .json({ status: "error", message: "ID card not found" });
    res.json({ status: "success", data: row });
  }),
);

// POST create single
router.post(
  "/",
  restrictTo("admin"),
  validate(idCardSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      student_id,
      student_name,
      class_name,
      photo_url,
      issue_date,
      expiry_date,
    } = req.body;
    const id = uuidv4();
    const cardNumber = `SID-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const barcodeData = `BAR-${cardNumber}`;
    const qrData = JSON.stringify({
      studentId: student_id,
      name: student_name,
      school: "EduFlow Academy",
      card: cardNumber,
    });
    db.prepare(
      `INSERT INTO student_id_cards (id, student_id, student_name, class_name, photo_url, card_number, barcode_data, qr_data, issue_date, expiry_date, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      student_id,
      student_name,
      class_name || null,
      photo_url || null,
      cardNumber,
      barcodeData,
      qrData,
      issue_date,
      expiry_date,
      req.user.school_id,
    );
    res
      .status(201)
      .json({ status: "success", data: { id, card_number: cardNumber } });
  }),
);

// POST batch generate
router.post(
  "/batch",
  restrictTo("admin"),
  validate(idCardBatchSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { student_ids, issue_date, expiry_date } = req.body;
    if (
      !student_ids ||
      !Array.isArray(student_ids) ||
      student_ids.length === 0
    ) {
      return res
        .status(400)
        .json({ status: "error", message: "student_ids array required" });
    }
    const results: Record<string, string | number | null>[] = [];
    const stmt = db.prepare(
      `INSERT INTO student_id_cards (id, student_id, student_name, class_name, card_number, barcode_data, qr_data, issue_date, expiry_date, school_id) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    );
    const batchInsert = db.transaction(() => {
      for (const sid of student_ids) {
        const student = db
          .prepare(
            "SELECT id, name FROM students WHERE id = ? AND school_id = ?",
          )
          .get(sid, req.user.school_id);
        if (!student) continue;
        const id = uuidv4();
        const cardNumber = `SID-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const qrData = JSON.stringify({
          studentId: student.id,
          name: student.name,
          school: "EduFlow Academy",
          card: cardNumber,
        });
        stmt.run(
          id,
          student.id,
          student.name,
          null,
          cardNumber,
          `BAR-${cardNumber}`,
          qrData,
          issue_date || new Date().toISOString().split("T")[0],
          expiry_date || `${new Date().getFullYear() + 1}-08-31`,
          req.user.school_id,
        );
        results.push({ id, student_id: student.id, card_number: cardNumber });
      }
    });
    batchInsert();
    res.status(201).json({ status: "success", data: results });
  }),
);

// PUT update status
router.put(
  "/:id",
  restrictTo("admin"),
  validate(idCardSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { status, class_name, photo_url } = req.body;
    db.prepare(
      `UPDATE student_id_cards SET status=COALESCE(?,status), class_name=COALESCE(?,class_name), photo_url=COALESCE(?,photo_url), updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(status, class_name, photo_url, req.params.id, req.user.school_id);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

// DELETE
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    db.prepare(
      "DELETE FROM student_id_cards WHERE id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
