import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { complianceGenerateSchema } from "../../validations";

interface ComplianceExportRow {
  id: string;
  report_type: string;
  report_year: string;
  status: "pending" | "generated" | "submitted" | "error";
  file_url: string | null;
  generated_by: string;
  generated_at: string;
  submitted_at: string | null;
  notes: string | null;
  school_id: string;
}

const REPORT_TYPES = [
  "enrollment_census",
  "attendance_summary",
  "special_education",
  "ell_report",
  "staff_roster",
  "financial_audit",
  "title1_report",
  "graduation_rate",
  "discipline_summary",
] as const;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

// GET /api/admin/compliance
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { report_type, status } = req.query as {
      report_type?: string;
      status?: string;
    };
    let sql = `SELECT c.*, u.name AS generated_by_name FROM compliance_exports c
               LEFT JOIN users u ON u.id = c.generated_by WHERE c.school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (report_type) {
      sql += ` AND c.report_type = ?`;
      params.push(report_type);
    }
    if (status) {
      sql += ` AND c.status = ?`;
      params.push(status);
    }
    sql += ` ORDER BY c.generated_at DESC`;
    const reports = db.prepare(sql).all(...params);
    res.json({ status: "success", data: reports });
  }),
);

// GET /api/admin/compliance/report-types
router.get(
  "/report-types",
  catchAsync(async (_req: AuthRequest, res: Response) => {
    res.json({ status: "success", data: REPORT_TYPES });
  }),
);

// POST /api/admin/compliance/generate — request a report
router.post(
  "/generate",
  validate(complianceGenerateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { report_type, report_year, notes } = req.body as {
      report_type: string;
      report_year: string;
      notes?: string;
    };
    if (!report_type || !report_year)
      throw new AppError("report_type and report_year are required", 400);
    if (!(REPORT_TYPES as readonly string[]).includes(report_type))
      throw new AppError("Invalid report_type", 400);

    // Generate in-memory data based on report type for this school
    let fileUrl: string | null = null;
    let reportData: unknown = null;

    switch (report_type) {
      case "enrollment_census":
        reportData = db
          .prepare(
            `SELECT grade, status, COUNT(*) AS count FROM students WHERE school_id = ? GROUP BY grade, status`,
          )
          .all(req.user.school_id);
        break;
      case "attendance_summary":
        reportData = db
          .prepare(
            `SELECT status, COUNT(*) AS count FROM attendance WHERE school_id = ? AND strftime('%Y', date) = ? GROUP BY status`,
          )
          .all(req.user.school_id, report_year);
        break;
      case "special_education":
        reportData = db
          .prepare(
            `SELECT program_type, status, COUNT(*) AS count FROM iep_records WHERE school_id = ? GROUP BY program_type, status`,
          )
          .all(req.user.school_id);
        break;
      case "staff_roster":
        reportData = db
          .prepare(
            `SELECT id, name, email, role, status FROM users WHERE school_id = ? AND role != 'student' ORDER BY name`,
          )
          .all(req.user.school_id);
        break;
      default:
        reportData = {
          report_type,
          report_year,
          school_id: req.user.school_id,
        };
    }

    const id = uuidv4();
    db.prepare(
      `INSERT INTO compliance_exports (id, report_type, report_year, status, file_url, generated_by, notes, school_id)
       VALUES (?, ?, ?, 'generated', ?, ?, ?, ?)`,
    ).run(
      id,
      report_type,
      report_year,
      fileUrl,
      req.user.id,
      notes ?? null,
      req.user.school_id,
    );

    const report = db
      .prepare(
        `SELECT id, report_type, report_year, status, file_url, generated_by, generated_at, submitted_at, notes, school_id FROM compliance_exports WHERE id = ?`,
      )
      .get(id) as ComplianceExportRow;
    res
      .status(201)
      .json({ status: "success", data: { report, report_data: reportData } });
  }),
);

// PATCH /api/admin/compliance/:id/submit — mark as submitted
router.patch(
  "/:id/submit",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id FROM compliance_exports WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!existing) throw new AppError("Report not found", 404);
    db.prepare(
      `UPDATE compliance_exports SET status = 'submitted', submitted_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
