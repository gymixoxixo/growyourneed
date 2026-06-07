import { Response, Router } from "express";
import { z } from "zod";
import type {
  AdminAcademicAttendanceRate,
  AdminAcademicGradeAverage,
  AdminAcademicReportData,
  AdminFinancialReportData,
  AdminReportAuditLog,
  AdminReportAuditLogListData,
  AdminReportBudgetSummary,
  AdminReportStatusSummary,
} from "../../shared/admin-reports";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  adminReportAuditLogListSchema,
  adminReportReadSchema,
} from "../validations";

type AdminReportAuditLogListQuery = NonNullable<
  z.infer<typeof adminReportAuditLogListSchema>["query"]
>;

const statusSummaryRowSchema: z.ZodType<AdminReportStatusSummary> = z
  .object({
    status: z.string(),
    count: z.number(),
    total: z.number(),
  })
  .strict();

const budgetSummaryRowSchema: z.ZodType<AdminReportBudgetSummary> = z
  .object({
    department: z.string(),
    allocated: z.number(),
    spent: z.number(),
  })
  .strict();

const gradeAverageRowSchema: z.ZodType<AdminAcademicGradeAverage> = z
  .object({
    name: z.string().nullable(),
    avg_grade: z.number().nullable(),
    count: z.number(),
  })
  .strict();

const attendanceRateRowSchema: z.ZodType<AdminAcademicAttendanceRate> = z
  .object({
    rate: z.number().nullable(),
  })
  .strict();

const auditLogRowSchema: z.ZodType<AdminReportAuditLog> = z
  .object({
    id: z.string(),
    user_id: z.string().nullable(),
    action: z.string(),
    entity_type: z.string().nullable(),
    entity_id: z.string().nullable(),
    details: z.string().nullable(),
    ip_address: z.string().nullable(),
    school_id: z.string(),
    created_at: z.string(),
    user_name: z.string().nullable(),
  })
  .strict();

const countRowSchema = z.object({ count: z.number() }).strict();

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function requestShape(req: AuthRequest) {
  return {
    body: req.body,
    query: req.query,
    params: req.params,
  };
}

function parseAuditLogQuery(req: AuthRequest): AdminReportAuditLogListQuery {
  return (
    adminReportAuditLogListSchema.parse(requestShape(req)).query ?? {
      page: 1,
      limit: 50,
    }
  );
}

router.get(
  "/financial",
  validate(adminReportReadSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const invoices = z.array(statusSummaryRowSchema).parse(
      db
        .prepare(
          `SELECT status, COUNT(*) as count, COALESCE(SUM(amount), 0) as total
           FROM invoices
           WHERE school_id = ?
           GROUP BY status
           ORDER BY status ASC`,
        )
        .all(schoolId),
    );
    const payroll = z.array(statusSummaryRowSchema).parse(
      db
        .prepare(
          `SELECT status, COUNT(*) as count, COALESCE(SUM(amount), 0) as total
           FROM payroll
           WHERE school_id = ?
           GROUP BY status
           ORDER BY status ASC`,
        )
        .all(schoolId),
    );
    const budget = z.array(budgetSummaryRowSchema).parse(
      db
        .prepare(
          `SELECT department, allocated, spent
           FROM budget
           WHERE school_id = ?
           ORDER BY department ASC`,
        )
        .all(schoolId),
    );

    const data: AdminFinancialReportData = { invoices, payroll, budget };
    res.json({ status: "success", data });
  }),
);

router.get(
  "/academic",
  validate(adminReportReadSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const gradeAverages = z.array(gradeAverageRowSchema).parse(
      db
        .prepare(
          `SELECT c.name, AVG(CAST(g.grade AS REAL)) as avg_grade, COUNT(g.id) as count
           FROM grades g
           LEFT JOIN courses c ON g.course_id = c.id AND c.school_id = g.school_id
           WHERE g.school_id = ?
           GROUP BY g.course_id, c.name
           ORDER BY c.name ASC`,
        )
        .all(schoolId),
    );
    const attendanceRate = attendanceRateRowSchema.parse(
      db
        .prepare(
          `SELECT
             CASE
               WHEN COUNT(*) = 0 THEN NULL
               ELSE ROUND(
                 100.0 * SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) / COUNT(*),
                 1
               )
             END as rate
           FROM attendance
           WHERE school_id = ?`,
        )
        .get(schoolId),
    );

    const data: AdminAcademicReportData = {
      grade_averages: gradeAverages,
      attendance_rate: attendanceRate,
    };
    res.json({ status: "success", data });
  }),
);

router.get(
  "/",
  validate(adminReportAuditLogListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { page, limit } = parseAuditLogQuery(req);
    const offset = (page - 1) * limit;
    const rows = db
      .prepare(
        `SELECT
           a.id,
           a.user_id,
           a.action,
           a.entity_type,
           a.entity_id,
           a.details,
           a.ip_address,
           a.school_id,
           a.created_at,
           u.name as user_name
         FROM audit_logs a
         LEFT JOIN users u ON a.user_id = u.id AND u.school_id = a.school_id
         WHERE a.school_id = ?
         ORDER BY a.created_at DESC
         LIMIT ? OFFSET ?`,
      )
      .all(schoolId, limit, offset);
    const totalRow = countRowSchema.parse(
      db
        .prepare("SELECT COUNT(*) as count FROM audit_logs WHERE school_id = ?")
        .get(schoolId),
    );

    const data: AdminReportAuditLogListData = {
      total: totalRow.count,
      page,
      limit,
      data: z.array(auditLogRowSchema).parse(rows),
    };

    res.json({ status: "success", data });
  }),
);

export default router;
