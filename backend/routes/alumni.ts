import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { AlumniRow, CountCntRow, TotalRow } from "../types/db-rows";
import { catchAsync } from "../utils/error-handler";
import { alumniDonationSchema, alumniSchema } from "../validations";

const ALUMNI_COLS =
  "id, name, email, phone, graduation_year, degree, department, current_company, current_position, location, linkedin_url, engagement_level, total_donations, notes, school_id, created_at, updated_at";
const DONATION_COLS =
  "id, alumni_id, amount, purpose, date, payment_method, receipt_number, school_id, created_at";

const router = Router();
router.use(protect);

// GET all alumni
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const graduation_year =
      typeof req.query.graduation_year === "string"
        ? req.query.graduation_year
        : undefined;
    const engagement_level =
      typeof req.query.engagement_level === "string"
        ? req.query.engagement_level
        : undefined;
    const department =
      typeof req.query.department === "string"
        ? req.query.department
        : undefined;
    let sql = `SELECT ${ALUMNI_COLS} FROM alumni WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (graduation_year) {
      sql += " AND graduation_year = ?";
      params.push(graduation_year);
    }
    if (engagement_level) {
      sql += " AND engagement_level = ?";
      params.push(engagement_level);
    }
    if (department) {
      sql += " AND department = ?";
      params.push(department);
    }
    sql += " ORDER BY graduation_year DESC, name";
    const data = db.prepare(sql).all(...params);
    res.json({ status: "success", data });
  }),
);

// Stats (must be before /:id to avoid matching 'stats' as id)
router.get(
  "/stats/summary",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const total = db
      .prepare("SELECT COUNT(*) as cnt FROM alumni WHERE school_id = ?")
      .get(req.user.school_id) as CountCntRow;
    const active = db
      .prepare(
        "SELECT COUNT(*) as cnt FROM alumni WHERE school_id = ? AND engagement_level='active'",
      )
      .get(req.user.school_id) as CountCntRow;
    const totalDonations = db
      .prepare(
        "SELECT COALESCE(SUM(total_donations),0) as total FROM alumni WHERE school_id = ?",
      )
      .get(req.user.school_id) as TotalRow;
    const byYear = db
      .prepare(
        "SELECT graduation_year, COUNT(*) as count FROM alumni WHERE school_id = ? GROUP BY graduation_year ORDER BY graduation_year DESC",
      )
      .all(req.user.school_id);
    res.json({
      status: "success",
      data: {
        total: total.cnt,
        active: active.cnt,
        total_donations: totalDonations.total,
        by_year: byYear,
      },
    });
  }),
);

// GET single
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const alumni = db
      .prepare(
        `SELECT ${ALUMNI_COLS} FROM alumni WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AlumniRow | undefined;
    if (!alumni)
      return res
        .status(404)
        .json({ status: "error", message: "Alumni not found" });
    const donations = db
      .prepare(
        `SELECT ${DONATION_COLS} FROM alumni_donations WHERE alumni_id = ? AND school_id = ? ORDER BY date DESC`,
      )
      .all(req.params.id, req.user.school_id);
    res.json({ status: "success", data: { ...alumni, donations } });
  }),
);

// POST create
router.post(
  "/",
  restrictTo("admin"),
  validate(alumniSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      name,
      email,
      phone,
      graduation_year,
      degree,
      department,
      current_company,
      current_position,
      location,
      linkedin_url,
      notes,
    } = req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO alumni (id, name, email, phone, graduation_year, degree, department, current_company, current_position, location, linkedin_url, notes, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      name,
      email,
      phone,
      graduation_year,
      degree,
      department,
      current_company,
      current_position,
      location,
      linkedin_url,
      notes,
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// PUT update
router.put(
  "/:id",
  restrictTo("admin"),
  validate(alumniSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      name,
      email,
      phone,
      graduation_year,
      degree,
      department,
      current_company,
      current_position,
      location,
      linkedin_url,
      engagement_level,
      notes,
    } = req.body;
    db.prepare(
      `UPDATE alumni SET name=COALESCE(?,name), email=COALESCE(?,email), phone=COALESCE(?,phone), graduation_year=COALESCE(?,graduation_year), degree=COALESCE(?,degree), department=COALESCE(?,department), current_company=COALESCE(?,current_company), current_position=COALESCE(?,current_position), location=COALESCE(?,location), linkedin_url=COALESCE(?,linkedin_url), engagement_level=COALESCE(?,engagement_level), notes=COALESCE(?,notes), updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      name,
      email,
      phone,
      graduation_year,
      degree,
      department,
      current_company,
      current_position,
      location,
      linkedin_url,
      engagement_level,
      notes,
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

// DELETE
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    db.prepare(
      "DELETE FROM alumni_donations WHERE alumni_id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);
    db.prepare("DELETE FROM alumni WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", data: null });
  }),
);

// ---- Donations ----
router.get(
  "/:id/donations",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        `SELECT ${DONATION_COLS} FROM alumni_donations WHERE alumni_id = ? AND school_id = ? ORDER BY date DESC`,
      )
      .all(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/:id/donations",
  restrictTo("admin"),
  validate(alumniDonationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { amount, purpose, date, payment_method, receipt_number } = req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO alumni_donations (id, alumni_id, amount, purpose, date, payment_method, receipt_number, school_id) VALUES (?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      req.params.id,
      amount,
      purpose,
      date,
      payment_method,
      receipt_number,
      req.user.school_id,
    );
    db.prepare(
      "UPDATE alumni SET total_donations = total_donations + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(amount, req.params.id, req.user.school_id);
    res.status(201).json({ status: "success", data: { id } });
  }),
);

export default router;
