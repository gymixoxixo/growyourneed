import { NextFunction, Response, Router } from "express";
import fs from "fs";
import path from "path";
import puppeteer from "puppeteer";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import type {
  AdminReportCard,
  AdminReportCardFilters,
} from "../../shared/admin-exams";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  VISIBLE_GRADE_SQL,
  buildWeightedGradeSummaries,
  requireGradeSchoolId,
  type GradeSummaryInputRow,
} from "../services/gradebook";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  reportCardCreateSchema,
  reportCardGenerateSchema,
  reportCardIdSchema,
  reportCardListSchema,
  reportCardUpdateSchema,
} from "../validations";

type ReportCardCreateBody = z.infer<typeof reportCardCreateSchema>["body"];
type ReportCardUpdateBody = z.infer<typeof reportCardUpdateSchema>["body"];
type ReportCardGenerateBody = z.infer<typeof reportCardGenerateSchema>["body"];

interface StudentRow {
  id: string;
  name: string;
  email: string | null;
  grade: string | null;
  date_of_birth: string | null;
}

interface StudentIdentityRow {
  id: string;
}

interface SettingRow {
  value: string;
}

interface GradeRow {
  course_name: string | null;
  grade: string;
  score: number | null;
}

interface GeneratedGradeSummary {
  gpa: number | null;
  total_marks: number | null;
  percentage: number | null;
}

const COLS = `rc.id, rc.student_id, s.name AS student_name,
  s.grade AS student_grade, rc.term, rc.academic_year, rc.gpa,
  rc.total_marks, rc.percentage, rc.rank, rc.attendance_percentage,
  rc.teacher_remarks, rc.principal_remarks, rc.status, rc.school_id,
  rc.created_at, rc.updated_at`;

const FROM_REPORT_CARDS = `FROM report_cards rc
  LEFT JOIN students s
    ON s.id = rc.student_id
   AND s.school_id = rc.school_id`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "teacher"));

function parseReportCardList(req: AuthRequest): AdminReportCardFilters {
  return reportCardListSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).query;
}

function parseReportCardCreate(req: AuthRequest): ReportCardCreateBody {
  return reportCardCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseReportCardUpdate(req: AuthRequest): ReportCardUpdateBody {
  return reportCardUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseReportCardGenerate(req: AuthRequest): ReportCardGenerateBody {
  return reportCardGenerateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function hasOwnField<TField extends string>(
  body: Partial<Record<TField, unknown>>,
  field: TField,
) {
  return Object.prototype.hasOwnProperty.call(body, field);
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function assertStudentBelongsToSchool(
  studentId: string,
  schoolId: string,
): Promise<void> {
  const row = await qGet<StudentIdentityRow>(
    "SELECT id FROM students WHERE id = ? AND school_id = ?",
    [studentId, schoolId],
  );
  if (!row) {
    throw new AppError("Student not found", 404);
  }
}

async function getReportCardById(
  id: string,
  schoolId: string,
): Promise<AdminReportCard | null> {
  return qGet<AdminReportCard>(
    `SELECT ${COLS} ${FROM_REPORT_CARDS}
     WHERE rc.id = ? AND rc.school_id = ?`,
    [id, schoolId],
  );
}

async function getGeneratedGradeSummary(
  studentId: string,
  term: string,
  schoolId: string,
): Promise<GeneratedGradeSummary> {
  const rows = await qAll<GradeSummaryInputRow>(
    `SELECT g.student_id, s.name AS student_name, g.course_id,
            c.name AS course_name, g.score, g.grade_category_id,
            gc.name AS category_name, gc.weight AS category_weight,
            g.weight AS grade_weight
       FROM grades g
       LEFT JOIN students s
         ON g.student_id = s.id
        AND g.school_id = s.school_id
       LEFT JOIN courses c
         ON g.course_id = c.id
        AND g.school_id = c.school_id
       LEFT JOIN grade_categories gc
         ON g.grade_category_id = gc.id
        AND g.school_id = gc.school_id
      WHERE g.student_id = ?
        AND g.school_id = ?
        AND ${VISIBLE_GRADE_SQL}
        AND (g.semester = ? OR g.semester IS NULL)`,
    [studentId, schoolId, term],
  );
  const summary = buildWeightedGradeSummaries(rows)[0];
  const scores = rows
    .map((row) => row.score)
    .filter((score): score is number => score !== null && score !== undefined);

  return {
    gpa: summary?.gpa ?? null,
    total_marks:
      scores.length > 0
        ? Math.round(scores.reduce((total, score) => total + score, 0) * 100) /
          100
        : null,
    percentage: summary?.percentage ?? null,
  };
}

async function getSetting(
  schoolId: string,
  key: string,
): Promise<string | null> {
  const row = await qGet<SettingRow>(
    "SELECT value FROM settings WHERE key = ? AND school_id = ?",
    [key, schoolId],
  );
  return row?.value ?? null;
}

router.get(
  "/",
  validate(reportCardListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const filters = parseReportCardList(req);
    let query = `SELECT ${COLS} ${FROM_REPORT_CARDS} WHERE rc.school_id = ?`;
    const params: (string | number)[] = [schoolId];

    if (filters.student_id) {
      await assertStudentBelongsToSchool(filters.student_id, schoolId);
      query += " AND rc.student_id = ?";
      params.push(filters.student_id);
    }
    if (filters.term) {
      query += " AND rc.term = ?";
      params.push(filters.term);
    }
    if (filters.academic_year) {
      query += " AND rc.academic_year = ?";
      params.push(filters.academic_year);
    }
    if (filters.status) {
      query += " AND rc.status = ?";
      params.push(filters.status);
    }

    query += " ORDER BY rc.created_at DESC, rc.id DESC";
    const data = await qAll<AdminReportCard>(query, params);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(reportCardCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const body = parseReportCardCreate(req);
    await assertStudentBelongsToSchool(body.student_id, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO report_cards (
         id, student_id, term, academic_year, gpa, total_marks, percentage,
         rank, attendance_percentage, teacher_remarks, status, school_id
       ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        body.student_id,
        body.term,
        body.academic_year,
        body.gpa ?? null,
        body.total_marks ?? null,
        body.percentage ?? null,
        body.rank ?? null,
        body.attendance_percentage ?? null,
        normalizeOptionalText(body.remarks),
        body.status ?? "draft",
        schoolId,
      ],
    );
    const data = await getReportCardById(id, schoolId);
    if (!data) return next(new AppError("Report card not found", 404));
    res.status(201).json({ status: "success", data });
  }),
);

router.post(
  "/generate",
  validate(reportCardGenerateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const body = parseReportCardGenerate(req);
    const allStudentIds: string[] =
      body.student_ids ??
      (
        await qAll<{ id: string }>(
          "SELECT id FROM students WHERE school_id = ? AND status = 'active'",
          [schoolId],
        )
      ).map((student) => student.id);

    for (const studentId of allStudentIds) {
      await assertStudentBelongsToSchool(studentId, schoolId);
    }

    const generated: string[] = [];
    for (const studentId of allStudentIds) {
      const existing = await qGet<{ id: string }>(
        `SELECT id FROM report_cards
         WHERE student_id = ?
           AND term = ?
           AND academic_year = ?
           AND school_id = ?`,
        [studentId, body.term, body.academic_year, schoolId],
      );
      if (!existing) {
        const id = uuidv4();
        const summary = await getGeneratedGradeSummary(
          studentId,
          body.term,
          schoolId,
        );
        await qRun(
          `INSERT INTO report_cards (
             id, student_id, term, academic_year, gpa, total_marks,
             percentage, school_id
           ) VALUES (?,?,?,?,?,?,?,?)`,
          [
            id,
            studentId,
            body.term,
            body.academic_year,
            summary.gpa,
            summary.total_marks,
            summary.percentage,
            schoolId,
          ],
        );
        generated.push(id);
      }
    }
    res.status(201).json({
      status: "success",
      data: { generated_count: generated.length, ids: generated },
    });
  }),
);

router.get(
  "/:id",
  validate(reportCardIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const data = await getReportCardById(req.params.id, schoolId);
    if (!data) return next(new AppError("Report card not found", 404));
    res.json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(reportCardUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const existing = await getReportCardById(req.params.id, schoolId);
    if (!existing) return next(new AppError("Report card not found", 404));
    const body = parseReportCardUpdate(req);
    const nextStudentId = body.student_id ?? existing.student_id;
    if (body.student_id) {
      await assertStudentBelongsToSchool(body.student_id, schoolId);
    }

    await qRun(
      `UPDATE report_cards SET
         student_id = ?,
         term = ?,
         academic_year = ?,
         gpa = ?,
         total_marks = ?,
         percentage = ?,
         rank = ?,
         attendance_percentage = ?,
         teacher_remarks = ?,
         status = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        nextStudentId,
        body.term ?? existing.term,
        body.academic_year ?? existing.academic_year,
        hasOwnField(body, "gpa") ? body.gpa ?? null : existing.gpa,
        hasOwnField(body, "total_marks")
          ? body.total_marks ?? null
          : existing.total_marks,
        hasOwnField(body, "percentage")
          ? body.percentage ?? null
          : existing.percentage,
        hasOwnField(body, "rank") ? body.rank ?? null : existing.rank,
        hasOwnField(body, "attendance_percentage")
          ? body.attendance_percentage ?? null
          : existing.attendance_percentage,
        hasOwnField(body, "remarks")
          ? normalizeOptionalText(body.remarks)
          : existing.teacher_remarks,
        body.status ?? existing.status,
        req.params.id,
        schoolId,
      ],
    );
    const data = await getReportCardById(req.params.id, schoolId);
    if (!data) return next(new AppError("Report card not found", 404));
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id/pdf",
  validate(reportCardIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const card = await getReportCardById(req.params.id, schoolId);
    if (!card) return next(new AppError("Report card not found", 404));

    const student = await qGet<StudentRow>(
      `SELECT id, name, email, grade, date_of_birth
         FROM students
        WHERE id = ? AND school_id = ?`,
      [card.student_id, schoolId],
    );
    if (!student) return next(new AppError("Student not found", 404));

    const grades = await qAll<GradeRow>(
      `SELECT c.name as course_name, g.grade, g.score
         FROM grades g
         LEFT JOIN courses c ON g.course_id = c.id AND g.school_id = c.school_id
        WHERE g.student_id = ?
          AND g.school_id = ?
          AND ${VISIBLE_GRADE_SQL}
          AND (g.semester = ? OR g.semester IS NULL)
        ORDER BY c.name`,
      [card.student_id, schoolId, card.term],
    );

    const schoolName =
      (await getSetting(schoolId, "general_school_name")) ?? "School";
    const logoUrl = await getSetting(schoolId, "appearance_logo_url");
    const primaryColor =
      (await getSetting(schoolId, "appearance_primary_color")) ?? "#4F46E5";

    let logoHtml = "";
    if (logoUrl) {
      const logoPath = path.resolve(process.cwd(), logoUrl.replace(/^\//, ""));
      if (fs.existsSync(logoPath)) {
        const ext = path.extname(logoPath).replace(".", "");
        const base64 = fs.readFileSync(logoPath).toString("base64");
        logoHtml = `<img src="data:image/${escapeHtml(ext)};base64,${base64}" style="width: 50px; height: 50px;" />`;
      }
    }

    const gradeRows = grades
      .map(
        (grade) => `
        <tr>
          <td>${escapeHtml(grade.course_name || "-")}</td>
          <td>${escapeHtml(grade.grade)}</td>
          <td>${grade.score !== null ? escapeHtml(grade.score) : "-"}</td>
        </tr>`,
      )
      .join("");

    const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: Helvetica, Arial, sans-serif; margin: 0; padding: 40px; color: #374151; }
        .header { display: flex; align-items: center; border-bottom: 2px solid ${escapeHtml(primaryColor)}; padding-bottom: 15px; margin-bottom: 20px; }
        .header-logo { margin-right: 15px; }
        .school-info h1 { font-size: 24px; color: ${escapeHtml(primaryColor)}; margin: 0; }
        .school-info p { margin: 5px 0 0 0; color: #6B7280; font-size: 14px; }
        .info-section { margin-bottom: 20px; }
        .info-row { display: flex; margin-bottom: 8px; font-size: 12px; }
        .info-label { width: 130px; font-weight: bold; }
        .table { width: 100%; border-collapse: collapse; margin-bottom: 25px; border: 1px solid #E5E7EB; }
        .table th, .table td { padding: 10px; text-align: left; font-size: 12px; border-bottom: 1px solid #E5E7EB; }
        .table th { background-color: ${escapeHtml(primaryColor)}; color: white; font-weight: bold; }
        .table tr:nth-child(even) { background-color: #F9FAFB; }
        .section-title { font-size: 18px; color: ${escapeHtml(primaryColor)}; font-weight: bold; margin-bottom: 15px; }
        .summary-stats { margin-bottom: 25px; }
        .remarks { margin-bottom: 20px; font-size: 12px; line-height: 1.5; }
        .footer { text-align: center; font-size: 10px; color: #9CA3AF; margin-top: 40px; border-top: 1px solid #E5E7EB; padding-top: 10px; }
      </style>
    </head>
    <body>
      <div class="header">
        ${logoHtml ? `<div class="header-logo">${logoHtml}</div>` : ""}
        <div class="school-info">
          <h1>${escapeHtml(schoolName)}</h1>
          <p>Student Report Card</p>
        </div>
      </div>

      <div class="info-section">
        <div class="info-row"><div class="info-label">Student:</div><div>${escapeHtml(student.name)}</div></div>
        <div class="info-row"><div class="info-label">Grade / Class:</div><div>${escapeHtml(student.grade || "-")}</div></div>
        <div class="info-row"><div class="info-label">Term:</div><div>${escapeHtml(card.term)}</div></div>
        <div class="info-row"><div class="info-label">Academic Year:</div><div>${escapeHtml(card.academic_year)}</div></div>
        ${student.date_of_birth ? `<div class="info-row"><div class="info-label">Date of Birth:</div><div>${escapeHtml(student.date_of_birth)}</div></div>` : ""}
      </div>

      ${
        grades.length > 0
          ? `<div class="section-title">Subject Grades</div>
      <table class="table">
        <tr>
          <th style="width: 50%;">Subject</th>
          <th style="width: 25%;">Grade</th>
          <th style="width: 25%;">Score</th>
        </tr>
        ${gradeRows}
      </table>`
          : ""
      }

      <div class="section-title">Summary</div>
      <div class="summary-stats">
        ${card.gpa !== null ? `<div class="info-row"><div class="info-label">GPA:</div><div>${card.gpa.toFixed(2)}</div></div>` : ""}
        ${card.total_marks !== null ? `<div class="info-row"><div class="info-label">Total Marks:</div><div>${card.total_marks}</div></div>` : ""}
        ${card.percentage !== null ? `<div class="info-row"><div class="info-label">Percentage:</div><div>${card.percentage.toFixed(1)}%</div></div>` : ""}
        ${card.rank !== null ? `<div class="info-row"><div class="info-label">Class Rank:</div><div>#${card.rank}</div></div>` : ""}
        ${card.attendance_percentage !== null ? `<div class="info-row"><div class="info-label">Attendance:</div><div>${card.attendance_percentage.toFixed(1)}%</div></div>` : ""}
      </div>

      ${
        card.teacher_remarks
          ? `<div class="section-title" style="font-size: 14px;">Teacher Remarks</div>
      <div class="remarks">${escapeHtml(card.teacher_remarks)}</div>`
          : ""
      }

      ${
        card.principal_remarks
          ? `<div class="section-title" style="font-size: 14px;">Principal Remarks</div>
      <div class="remarks">${escapeHtml(card.principal_remarks)}</div>`
          : ""
      }

      <div class="footer">
        Generated on ${escapeHtml(new Date().toLocaleDateString())} &bull; ${escapeHtml(schoolName)} &bull; EduFlow Pro
      </div>
    </body>
    </html>`;

    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    try {
      const page = await browser.newPage();
      await page.setContent(htmlContent, { waitUntil: "load" });
      const pdfBuffer = await page.pdf({
        format: "A4",
        printBackground: true,
        margin: { top: "0", bottom: "0", left: "0", right: "0" },
      });

      const filenameStudent = student.name.replace(/[^a-zA-Z0-9]/g, "_");
      const filenameTerm = card.term.replace(/[^a-zA-Z0-9]/g, "_");
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `inline; filename="report-card-${filenameStudent}-${filenameTerm}.pdf"`,
      );
      res.end(pdfBuffer);
    } finally {
      await browser.close();
    }
  }),
);

router.delete(
  "/:id",
  validate(reportCardIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const existing = await getReportCardById(req.params.id, schoolId);
    if (!existing) return next(new AppError("Report card not found", 404));
    await qRun("DELETE FROM report_cards WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: { id: existing.id } });
  }),
);

export default router;
