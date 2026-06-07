import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminComplianceAttendanceSummaryRow,
  AdminComplianceEnrollmentCensusRow,
  AdminComplianceGeneratePayload,
  AdminComplianceReport,
  AdminComplianceReportData,
  AdminComplianceReportType,
  AdminComplianceSpecialEducationRow,
  AdminComplianceStaffRosterRow,
} from "../../../shared/admin-compliance";
import { adminComplianceReportTypes } from "../../../shared/admin-compliance";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  complianceGenerateSchema,
  complianceListSchema,
  complianceReportTypesSchema,
  complianceSubmitSchema,
} from "../../validations";

const COMPLIANCE_COLUMNS = `
  c.id, c.report_type, c.report_year, c.status, c.file_url, c.generated_by,
  c.generated_at, c.submitted_at, c.notes, c.school_id,
  u.name AS generated_by_name
`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function normalizeOptionalText(value: string | undefined) {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getComplianceReport(id: string, schoolId: string) {
  return db
    .prepare(
      `SELECT ${COMPLIANCE_COLUMNS}
       FROM compliance_exports c
       LEFT JOIN users u
         ON u.id = c.generated_by
        AND u.school_id = c.school_id
       WHERE c.id = ? AND c.school_id = ?`,
    )
    .get(id, schoolId) as AdminComplianceReport | undefined;
}

function buildReportData(
  reportType: AdminComplianceReportType,
  reportYear: string,
  schoolId: string,
): AdminComplianceReportData {
  switch (reportType) {
    case "enrollment_census":
      return db
        .prepare(
          `SELECT grade, status, COUNT(*) AS count
           FROM students
           WHERE school_id = ?
           GROUP BY grade, status`,
        )
        .all(schoolId) as AdminComplianceEnrollmentCensusRow[];
    case "attendance_summary":
      return db
        .prepare(
          `SELECT status, COUNT(*) AS count
           FROM attendance
           WHERE school_id = ? AND strftime('%Y', date) = ?
           GROUP BY status`,
        )
        .all(schoolId, reportYear) as AdminComplianceAttendanceSummaryRow[];
    case "special_education":
      return db
        .prepare(
          `SELECT program_type, status, COUNT(*) AS count
           FROM iep_records
           WHERE school_id = ?
           GROUP BY program_type, status`,
        )
        .all(schoolId) as AdminComplianceSpecialEducationRow[];
    case "staff_roster":
      return db
        .prepare(
          `SELECT id, name, email, role, status
           FROM users
           WHERE school_id = ? AND role != 'student'
           ORDER BY name`,
        )
        .all(schoolId) as AdminComplianceStaffRosterRow[];
    default:
      return {
        report_type: reportType,
        report_year: reportYear,
        school_id: schoolId,
      };
  }
}

router.get(
  "/",
  validate(complianceListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const reportType =
      typeof req.query.report_type === "string" ? req.query.report_type : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";

    let sql = `SELECT ${COMPLIANCE_COLUMNS}
               FROM compliance_exports c
               LEFT JOIN users u
                 ON u.id = c.generated_by
                AND u.school_id = c.school_id
               WHERE c.school_id = ?`;
    const params: string[] = [schoolId];

    if (reportType) {
      sql += " AND c.report_type = ?";
      params.push(reportType);
    }
    if (status) {
      sql += " AND c.status = ?";
      params.push(status);
    }

    sql += " ORDER BY c.generated_at DESC";
    const reports = db.prepare(sql).all(...params) as AdminComplianceReport[];
    res.json({ status: "success", data: reports });
  }),
);

router.get(
  "/report-types",
  validate(complianceReportTypesSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    requireSchoolId(req);
    res.json({ status: "success", data: [...adminComplianceReportTypes] });
  }),
);

router.post(
  "/generate",
  validate(complianceGenerateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { report_type, report_year, notes } =
      req.body as AdminComplianceGeneratePayload;

    const reportData = buildReportData(report_type, report_year, schoolId);
    const id = uuidv4();
    db.prepare(
      `INSERT INTO compliance_exports (
         id, report_type, report_year, status, file_url, generated_by, notes,
         school_id
       ) VALUES (?, ?, ?, 'generated', ?, ?, ?, ?)`,
    ).run(
      id,
      report_type,
      report_year,
      null,
      req.user.id,
      normalizeOptionalText(notes),
      schoolId,
    );

    const report = getComplianceReport(id, schoolId);
    if (!report) throw new AppError("Compliance report could not be loaded", 500);

    res.status(201).json({
      status: "success",
      data: { report, report_data: reportData },
    });
  }),
);

router.patch(
  "/:id/submit",
  validate(complianceSubmitSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getComplianceReport(req.params.id, schoolId);
    if (!existing) throw new AppError("Report not found", 404);

    db.prepare(
      `UPDATE compliance_exports
       SET status = 'submitted', submitted_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(req.params.id, schoolId);

    const report = getComplianceReport(req.params.id, schoolId);
    if (!report) throw new AppError("Compliance report could not be loaded", 500);
    res.json({ status: "success", data: report });
  }),
);

export default router;
