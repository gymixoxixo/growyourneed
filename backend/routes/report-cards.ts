import { NextFunction, Response, Router } from "express";
import fs from "fs";
import path from "path";
import puppeteer from "puppeteer";
import { v4 as uuidv4 } from "uuid";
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
import { reportCardGenerateSchema, reportCardSchema } from "../validations";

const COLS =
  "id, student_id, term, academic_year, gpa, total_marks, percentage, rank, attendance_percentage, teacher_remarks, principal_remarks, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// GET all report cards
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student_id =
      typeof req.query.student_id === "string"
        ? req.query.student_id
        : undefined;
    const term =
      typeof req.query.term === "string" ? req.query.term : undefined;
    const academic_year =
      typeof req.query.academic_year === "string"
        ? req.query.academic_year
        : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${COLS} FROM report_cards WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (student_id) {
      query += " AND student_id = ?";
      params.push(student_id);
    }
    if (term) {
      query += " AND term = ?";
      params.push(term);
    }
    if (academic_year) {
      query += " AND academic_year = ?";
      params.push(academic_year);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    query += " ORDER BY created_at DESC";
    const data = await qAll(query, params);
    res.json({ status: "success", results: data.length, data });
  }),
);

// GET single report card
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = await qGet(
      `SELECT ${COLS} FROM report_cards WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    if (!data) return next(new AppError("Report card not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST create report card
router.post(
  "/",
  restrictTo("admin", "teacher"),
  validate(reportCardSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      student_id,
      term,
      academic_year,
      gpa,
      total_marks,
      percentage,
      rank,
      attendance_percentage,
      remarks,
    } = req.body;
    const id = uuidv4();
    await qRun(
      `INSERT INTO report_cards (id, student_id, term, academic_year, gpa, total_marks, percentage, rank, attendance_percentage, teacher_remarks, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        student_id,
        term,
        academic_year,
        gpa || null,
        total_marks || null,
        percentage || null,
        rank || null,
        attendance_percentage || null,
        remarks || null,
        req.user.school_id,
      ],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM report_cards WHERE id = ? AND school_id = ?`,
      [id, req.user.school_id],
    );
    res.status(201).json({ status: "success", data });
  }),
);

// PUT update report card
router.put(
  "/:id",
  restrictTo("admin", "teacher"),
  validate(reportCardSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM report_cards WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Report card not found", 404));
    const {
      gpa,
      total_marks,
      percentage,
      rank,
      attendance_percentage,
      remarks,
      status,
    } = req.body;
    await qRun(
      `UPDATE report_cards SET gpa=?, total_marks=?, percentage=?, rank=?, attendance_percentage=?, teacher_remarks=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
      [
        gpa || null,
        total_marks || null,
        percentage || null,
        rank || null,
        attendance_percentage || null,
        remarks || null,
        status || "draft",
        req.params.id,
        req.user.school_id,
      ],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM report_cards WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    res.json({ status: "success", data });
  }),
);

// ── PDF generation ──────────────────────────────────

interface ReportCardRow {
  id: string;
  student_id: string;
  term: string;
  academic_year: string;
  gpa: number | null;
  total_marks: number | null;
  percentage: number | null;
  rank: number | null;
  attendance_percentage: number | null;
  teacher_remarks: string | null;
  principal_remarks: string | null;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StudentRow {
  id: string;
  name: string;
  email: string | null;
  grade: string | null;
  date_of_birth: string | null;
}

interface SettingRow {
  value: string;
}

interface GradeRow {
  course_name: string;
  grade: string;
  score: number | null;
}

interface GeneratedGradeSummary {
  gpa: number | null;
  total_marks: number | null;
  percentage: number | null;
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
  return row?.value || null;
}

router.get(
  "/:id/pdf",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireGradeSchoolId(req.user);
    const card = await qGet<ReportCardRow>(
      `SELECT ${COLS} FROM report_cards WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );
    if (!card) return next(new AppError("Report card not found", 404));

    const student = await qGet<StudentRow>(
      "SELECT id, name, email, grade, date_of_birth FROM students WHERE id = ? AND school_id = ?",
      [card.student_id, schoolId],
    );
    if (!student) return next(new AppError("Student not found", 404));

    // Fetch subject grades for this student + term
    const grades = await qAll<GradeRow>(
      `SELECT c.name as course_name, g.grade, g.score
         FROM grades g
         LEFT JOIN courses c ON g.course_id = c.id AND g.school_id = c.school_id
         WHERE g.student_id = ? AND g.school_id = ?
           AND ${VISIBLE_GRADE_SQL}
           AND (g.semester = ? OR g.semester IS NULL)
         ORDER BY c.name`,
      [card.student_id, schoolId, card.term],
    );

    // School branding from settings
    const schoolName =
      (await getSetting(schoolId, "general_school_name")) || "School";
    const logoUrl = await getSetting(schoolId, "appearance_logo_url");
    const primaryColor =
      (await getSetting(schoolId, "appearance_primary_color")) ||
      "#4F46E5";

    // ── Build PDF via Puppeteer ──
    let logoHtml = "";
    if (logoUrl) {
      const logoPath = path.resolve(process.cwd(), logoUrl.replace(/^\//, ""));
      if (fs.existsSync(logoPath)) {
        const ext = path.extname(logoPath).replace(".", "");
        const base64 = fs.readFileSync(logoPath).toString("base64");
        logoHtml = `<img src="data:image/${ext};base64,${base64}" style="width: 50px; height: 50px;" />`;
      }
    }

    const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; margin: 0; padding: 40px; color: #374151; }
        .header { display: flex; align-items: center; border-bottom: 2px solid ${primaryColor}; padding-bottom: 15px; margin-bottom: 20px; }
        .header-logo { margin-right: 15px; }
        .school-info h1 { font-size: 24px; color: ${primaryColor}; margin: 0; }
        .school-info p { margin: 5px 0 0 0; color: #6B7280; font-size: 14px; }
        .info-section { margin-bottom: 20px; }
        .info-row { display: flex; margin-bottom: 8px; font-size: 12px; }
        .info-label { width: 130px; font-weight: bold; }
        .table { width: 100%; border-collapse: collapse; margin-bottom: 25px; border: 1px solid #E5E7EB; }
        .table th, .table td { padding: 10px; text-align: left; font-size: 12px; border-bottom: 1px solid #E5E7EB; }
        .table th { background-color: ${primaryColor}; color: white; font-weight: bold; }
        .table tr:nth-child(even) { background-color: #F9FAFB; }
        .section-title { font-size: 18px; color: ${primaryColor}; font-weight: bold; margin-bottom: 15px; }
        .summary-stats { margin-bottom: 25px; }
        .remarks { margin-bottom: 20px; font-size: 12px; line-height: 1.5; }
        .footer { text-align: center; font-size: 10px; color: #9CA3AF; margin-top: 40px; border-top: 1px solid #E5E7EB; padding-top: 10px; }
      </style>
    </head>
    <body>
      <div class="header">
        ${logoHtml ? `<div class="header-logo">${logoHtml}</div>` : ""}
        <div class="school-info">
          <h1>${schoolName}</h1>
          <p>Student Report Card</p>
        </div>
      </div>

      <div class="info-section">
        <div class="info-row"><div class="info-label">Student:</div><div>${student.name}</div></div>
        <div class="info-row"><div class="info-label">Grade / Class:</div><div>${student.grade || "—"}</div></div>
        <div class="info-row"><div class="info-label">Term:</div><div>${card.term}</div></div>
        <div class="info-row"><div class="info-label">Academic Year:</div><div>${card.academic_year}</div></div>
        ${student.date_of_birth ? `<div class="info-row"><div class="info-label">Date of Birth:</div><div>${student.date_of_birth}</div></div>` : ""}
      </div>

      ${grades.length > 0 ? `
      <div class="section-title">Subject Grades</div>
      <table class="table">
        <tr>
          <th style="width: 50%;">Subject</th>
          <th style="width: 25%;">Grade</th>
          <th style="width: 25%;">Score</th>
        </tr>
        ${grades.map(g => `
        <tr>
          <td>${g.course_name || "—"}</td>
          <td>${g.grade}</td>
          <td>${g.score != null ? g.score : "—"}</td>
        </tr>
        `).join("")}
      </table>
      ` : ""}

      <div class="section-title">Summary</div>
      <div class="summary-stats">
        ${card.gpa != null ? `<div class="info-row"><div class="info-label">GPA:</div><div>${card.gpa.toFixed(2)}</div></div>` : ""}
        ${card.total_marks != null ? `<div class="info-row"><div class="info-label">Total Marks:</div><div>${card.total_marks}</div></div>` : ""}
        ${card.percentage != null ? `<div class="info-row"><div class="info-label">Percentage:</div><div>${card.percentage.toFixed(1)}%</div></div>` : ""}
        ${card.rank != null ? `<div class="info-row"><div class="info-label">Class Rank:</div><div>#${card.rank}</div></div>` : ""}
        ${card.attendance_percentage != null ? `<div class="info-row"><div class="info-label">Attendance:</div><div>${card.attendance_percentage.toFixed(1)}%</div></div>` : ""}
      </div>

      ${card.teacher_remarks ? `
      <div class="section-title" style="font-size: 14px;">Teacher Remarks</div>
      <div class="remarks">${card.teacher_remarks}</div>
      ` : ""}

      ${card.principal_remarks ? `
      <div class="section-title" style="font-size: 14px;">Principal Remarks</div>
      <div class="remarks">${card.principal_remarks}</div>
      ` : ""}

      <div class="footer">
        Generated on ${new Date().toLocaleDateString()} &bull; ${schoolName} &bull; EduFlow Pro
      </div>
    </body>
    </html>
    `;

    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();
    await page.setContent(htmlContent, { waitUntil: 'load' });
    
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '0', bottom: '0', left: '0', right: '0' }
    });
    
    await browser.close();

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="report-card-${student.name.replace(/[^a-zA-Z0-9]/g, "_")}-${card.term}.pdf"`);
    res.end(pdfBuffer);
  }),
);

// DELETE report card
router.delete(
  "/:id",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM report_cards WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Report card not found", 404));
    await qRun("DELETE FROM report_cards WHERE id = ? AND school_id = ?", [
      req.params.id,
      req.user.school_id,
    ]);
    res.json({ status: "success", message: "Report card deleted" });
  }),
);

// POST generate report cards in bulk
router.post(
  "/generate",
  restrictTo("admin", "teacher"),
  validate(reportCardGenerateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireGradeSchoolId(req.user);
    const { term, academic_year, student_ids } = req.body;
    const allStudentIds: string[] =
      student_ids ||
      (
        await qAll<{ id: string }>(
          "SELECT id FROM students WHERE school_id = ? AND status = 'active'",
          [schoolId],
        )
      ).map((s) => s.id);
    const generated: string[] = [];
    for (const sid of allStudentIds) {
      const existing = await qGet(
        "SELECT id FROM report_cards WHERE student_id = ? AND term = ? AND academic_year = ? AND school_id = ?",
        [sid, term, academic_year, schoolId],
      );
      if (!existing) {
        const id = uuidv4();
        const summary = await getGeneratedGradeSummary(sid, term, schoolId);
        await qRun(
          `INSERT INTO report_cards (
             id, student_id, term, academic_year, gpa, total_marks,
             percentage, school_id
           ) VALUES (?,?,?,?,?,?,?,?)`,
          [
            id,
            sid,
            term,
            academic_year,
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

export default router;
