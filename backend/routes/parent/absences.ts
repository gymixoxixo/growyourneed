import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import {
  type ParentAbsenceReport,
  type ParentAbsenceReportCreatePayload,
  type ParentAbsenceReportEmptyResponse,
  type ParentAbsenceReportResponse,
  type ParentAbsenceReportsResponse,
  parentAbsenceNotesMaxLength,
  parentAbsenceReasons,
} from "../../../shared/parent-absences";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { parentCanAccessStudent } from "../../services/guardian-access";
import { AppError, catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);

const parentAbsenceParamSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1),
  }),
});

const createAbsenceBodySchema = z.object({
  student_id: z.string().trim().min(1),
  absence_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.enum(parentAbsenceReasons),
  notes: z.string().trim().max(parentAbsenceNotesMaxLength).optional(),
});

const createAbsenceSchema = z.object({ body: createAbsenceBodySchema });

interface ParentScope {
  parentId: string;
  schoolId: string;
}

function getParentScope(req: AuthRequest): ParentScope {
  if (req.user.role !== "parent" || !req.user.school_id) {
    throw new AppError("Parent access required", 403);
  }

  return {
    parentId: req.user.id,
    schoolId: req.user.school_id,
  };
}

const parentAbsenceReportColumns = `
  ar.id,
  ar.student_id,
  s.name AS student_name,
  ar.parent_id,
  ar.absence_date,
  ar.reason,
  ar.notes,
  ar.status,
  ar.confirmed_by,
  ar.school_id,
  ar.created_at,
  ar.updated_at
`;

type ParentAbsenceReportRow = ParentAbsenceReport;
type ParentAbsenceIdRow = { id: string };

async function getParentAbsenceReport(
  reportId: string,
  parentId: string,
  schoolId: string,
): Promise<ParentAbsenceReport> {
  const report = await qGet<ParentAbsenceReportRow>(
    `SELECT ${parentAbsenceReportColumns}
       FROM parent_absence_reports ar
       LEFT JOIN students s
         ON s.id = ar.student_id
        AND s.school_id = ar.school_id
       WHERE ar.id = ?
         AND ar.parent_id = ?
         AND ar.school_id = ?`,
    [reportId, parentId, schoolId],
  );

  if (!report) {
    throw new AppError("Report not found", 404);
  }

  return report;
}

const readExistingAbsenceReport = (studentId: string, absenceDate: string, schoolId: string) =>
  qGet<ParentAbsenceIdRow>(
    `SELECT id
       FROM parent_absence_reports
       WHERE student_id = ?
         AND absence_date = ?
         AND school_id = ?`,
    [studentId, absenceDate, schoolId],
  );

function normalizeNotes(notes: string | undefined): string | null {
  const trimmed = notes?.trim();
  return trimmed ? trimmed : null;
}

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response<ParentAbsenceReportsResponse>) => {
    const { parentId, schoolId } = getParentScope(req);
    const rows = await qAll<ParentAbsenceReportRow>(
      `SELECT ${parentAbsenceReportColumns}
         FROM parent_absence_reports ar
         LEFT JOIN students s
           ON s.id = ar.student_id
          AND s.school_id = ar.school_id
         WHERE ar.parent_id = ?
           AND ar.school_id = ?
         ORDER BY ar.absence_date DESC, ar.created_at DESC`,
      [parentId, schoolId],
    );

    res.json({ status: "success", data: rows });
  }),
);

router.post(
  "/",
  validate(createAbsenceSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentAbsenceReportResponse>) => {
    const { parentId, schoolId } = getParentScope(req);
    const payload: ParentAbsenceReportCreatePayload = createAbsenceBodySchema.parse(req.body);

    if (!(await parentCanAccessStudent(req.user, payload.student_id, "absences"))) {
      throw new AppError("Student not found or not your child", 403);
    }

    const existing = await readExistingAbsenceReport(
      payload.student_id,
      payload.absence_date,
      schoolId,
    );

    if (existing) {
      throw new AppError("Absence already reported for this date", 409);
    }

    const id = uuidv4();
    await qRun(
      `INSERT INTO parent_absence_reports (
         id,
         student_id,
         parent_id,
         absence_date,
         reason,
         notes,
         status,
         school_id
       )
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [
        id,
        payload.student_id,
        parentId,
        payload.absence_date,
        payload.reason,
        normalizeNotes(payload.notes),
        schoolId,
      ],
    );

    const report = await getParentAbsenceReport(id, parentId, schoolId);
    res.status(201).json({ status: "success", data: report });
  }),
);

router.delete(
  "/:id",
  validate(parentAbsenceParamSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentAbsenceReportEmptyResponse>) => {
    const { parentId, schoolId } = getParentScope(req);
    const { id } = parentAbsenceParamSchema.shape.params.parse(req.params);
    const report = await getParentAbsenceReport(id, parentId, schoolId);

    if (report.status !== "pending") {
      throw new AppError("Only pending reports can be cancelled", 400);
    }

    await qRun(
      `DELETE FROM parent_absence_reports
         WHERE id = ?
           AND parent_id = ?
           AND school_id = ?`,
      [id, parentId, schoolId],
    );

    res.json({ status: "success", data: null });
  }),
);

export default router;
