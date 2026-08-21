import { type Response, Router } from "express";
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
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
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

type CountValue = number | string;

type DbComplianceEnrollmentCensusRow = Omit<AdminComplianceEnrollmentCensusRow, "count"> & {
  count: CountValue;
};

type DbComplianceAttendanceSummaryRow = Omit<AdminComplianceAttendanceSummaryRow, "count"> & {
  count: CountValue;
};

type DbComplianceSpecialEducationRow = Omit<AdminComplianceSpecialEducationRow, "count"> & {
  count: CountValue;
};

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

function toCount(value: CountValue): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeEnrollmentCensusRow(
  row: DbComplianceEnrollmentCensusRow,
): AdminComplianceEnrollmentCensusRow {
  return {
    ...row,
    count: toCount(row.count),
  };
}

function normalizeAttendanceSummaryRow(
  row: DbComplianceAttendanceSummaryRow,
): AdminComplianceAttendanceSummaryRow {
  return {
    ...row,
    count: toCount(row.count),
  };
}

function normalizeSpecialEducationRow(
  row: DbComplianceSpecialEducationRow,
): AdminComplianceSpecialEducationRow {
  return {
    ...row,
    count: toCount(row.count),
  };
}

function reportYearRange(reportYear: string) {
  const nextYear = Number(reportYear) + 1;
  return {
    startDate: `${reportYear}-01-01`,
    endDate: `${nextYear}-01-01`,
  };
}

function getComplianceReport(
  id: string,
  schoolId: string,
): Promise<AdminComplianceReport | undefined> {
  return qGet<AdminComplianceReport>(
    `SELECT ${COMPLIANCE_COLUMNS}
     FROM compliance_exports c
     LEFT JOIN users u
       ON u.id = c.generated_by
      AND u.school_id = c.school_id
     WHERE c.id = ? AND c.school_id = ?`,
    [id, schoolId],
  );
}

async function buildReportData(
  reportType: AdminComplianceReportType,
  reportYear: string,
  schoolId: string,
): Promise<AdminComplianceReportData> {
  switch (reportType) {
    case "enrollment_census":
      return (
        await qAll<DbComplianceEnrollmentCensusRow>(
          `SELECT grade, status, COUNT(*) AS count
           FROM students
           WHERE school_id = ?
           GROUP BY grade, status`,
          [schoolId],
        )
      ).map(normalizeEnrollmentCensusRow);
    case "attendance_summary": {
      const range = reportYearRange(reportYear);
      return (
        await qAll<DbComplianceAttendanceSummaryRow>(
          `SELECT status, COUNT(*) AS count
           FROM attendance
           WHERE school_id = ? AND date >= ? AND date < ?
           GROUP BY status`,
          [schoolId, range.startDate, range.endDate],
        )
      ).map(normalizeAttendanceSummaryRow);
    }
    case "special_education":
      return (
        await qAll<DbComplianceSpecialEducationRow>(
          `SELECT program_type, status, COUNT(*) AS count
           FROM iep_records
           WHERE school_id = ?
           GROUP BY program_type, status`,
          [schoolId],
        )
      ).map(normalizeSpecialEducationRow);
    case "staff_roster":
      return qAll<AdminComplianceStaffRosterRow>(
        `SELECT id, name, email, role, status
         FROM users
         WHERE school_id = ? AND role != 'student'
         ORDER BY name`,
        [schoolId],
      );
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
    const reportType = typeof req.query.report_type === "string" ? req.query.report_type : "";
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
    const reports = await qAll<AdminComplianceReport>(sql, params);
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
    const { report_type, report_year, notes } = req.body as AdminComplianceGeneratePayload;

    const reportData = await buildReportData(report_type, report_year, schoolId);
    const id = uuidv4();
    await qRun(
      `INSERT INTO compliance_exports (
         id, report_type, report_year, status, file_url, generated_by, notes,
         school_id
       ) VALUES (?, ?, ?, 'generated', ?, ?, ?, ?)`,
      [id, report_type, report_year, null, req.user.id, normalizeOptionalText(notes), schoolId],
    );

    const report = await getComplianceReport(id, schoolId);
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
    const existing = await getComplianceReport(req.params.id, schoolId);
    if (!existing) throw new AppError("Report not found", 404);

    await qRun(
      `UPDATE compliance_exports
       SET status = 'submitted', submitted_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );

    const report = await getComplianceReport(req.params.id, schoolId);
    if (!report) throw new AppError("Compliance report could not be loaded", 500);
    res.json({ status: "success", data: report });
  }),
);

export default router;
