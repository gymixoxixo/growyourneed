import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import type {
  AdminStudentGrowthDeleteResult,
  AdminStudyPlan,
} from "../../shared/admin-student-growth";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  generateStudyPlanSchema,
  studyPlanCreateSchema,
  studyPlanIdSchema,
  studyPlanListSchema,
  studyPlanProgressSchema,
  studyPlanUpdateSchema,
} from "../validations";

const STUDY_PLAN_COLUMNS =
  "id, student_id, title, description, goals, schedule_json, ai_feedback, status, progress, start_date, end_date, school_id, created_at, updated_at";

type StudyPlanListQuery = NonNullable<z.infer<typeof studyPlanListSchema>["query"]>;
type StudyPlanCreateBody = z.infer<typeof studyPlanCreateSchema>["body"];
type StudyPlanUpdateBody = z.infer<typeof studyPlanUpdateSchema>["body"];
type StudyPlanGenerateBody = z.infer<typeof generateStudyPlanSchema>["body"];
type StudyPlanProgressBody = z.infer<typeof studyPlanProgressSchema>["body"];

interface StudentIdentityRow {
  id: string;
  name: string;
}

interface GradeSummaryRow {
  id: string;
  student_id: string;
  course_id: string;
  grade: string;
}

interface SkillSummaryRow {
  id: string;
  name: string;
  level: string;
}

type GeneratedWeek = {
  week: number;
  focus: string;
  tasks: string[];
  milestones: string;
};

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function parseStudyPlanList(req: AuthRequest): StudyPlanListQuery {
  return (
    studyPlanListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseStudyPlanCreate(req: AuthRequest): StudyPlanCreateBody {
  return studyPlanCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseStudyPlanUpdate(req: AuthRequest): StudyPlanUpdateBody {
  return studyPlanUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseStudyPlanGenerate(req: AuthRequest): StudyPlanGenerateBody {
  return generateStudyPlanSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseStudyPlanProgress(req: AuthRequest): StudyPlanProgressBody {
  return studyPlanProgressSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeOptionalDate(value: string | undefined): string | null {
  if (value === undefined) return null;
  return value.trim().length > 0 ? value : null;
}

async function getStudentById(
  studentId: string,
  schoolId: string,
): Promise<StudentIdentityRow | undefined> {
  return qGet<StudentIdentityRow>("SELECT id, name FROM students WHERE id = ? AND school_id = ?", [
    studentId,
    schoolId,
  ]);
}

async function assertStudentBelongsToSchool(
  studentId: string,
  schoolId: string,
): Promise<StudentIdentityRow> {
  const student = await getStudentById(studentId, schoolId);
  if (!student) {
    throw new AppError("Student not found", 404);
  }
  return student;
}

async function getStudyPlanById(id: string, schoolId: string): Promise<AdminStudyPlan | undefined> {
  return qGet<AdminStudyPlan>(
    `SELECT ${STUDY_PLAN_COLUMNS}
     FROM study_plans
     WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

function getDeleteResult(id: string): AdminStudentGrowthDeleteResult {
  return { id };
}

function buildGeneratedWeeks(
  subject: string,
  goals: string,
  durationWeeks: number,
): GeneratedWeek[] {
  const focusAreas = goals
    .split(",")
    .map((goal) => goal.trim())
    .filter((goal) => goal.length > 0);

  return Array.from({ length: durationWeeks }, (_, index) => {
    const week = index + 1;
    const focus = focusAreas.length > 0 ? focusAreas[index % focusAreas.length] : subject;
    return {
      week,
      focus,
      tasks: [
        `Review ${subject} fundamentals for ${focus}`,
        `Complete practice exercises (Week ${week})`,
        `Self-assessment quiz on ${focus}`,
      ],
      milestones: week === durationWeeks ? "Final assessment" : `Week ${week} checkpoint`,
    };
  });
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

router.get(
  "/",
  validate(studyPlanListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const queryFilters = parseStudyPlanList(req);
    let query = `SELECT ${STUDY_PLAN_COLUMNS} FROM study_plans WHERE school_id = ?`;
    const params: string[] = [schoolId];

    if (queryFilters.student_id) {
      await assertStudentBelongsToSchool(queryFilters.student_id, schoolId);
      query += " AND student_id = ?";
      params.push(queryFilters.student_id);
    }
    if (queryFilters.status) {
      query += " AND status = ?";
      params.push(queryFilters.status);
    }

    query += " ORDER BY created_at DESC";
    const data = await qAll<AdminStudyPlan>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(studyPlanIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getStudyPlanById(req.params.id, schoolId);
    if (!data) throw new AppError("Study plan not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(studyPlanCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = parseStudyPlanCreate(req);
    await assertStudentBelongsToSchool(body.student_id, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO study_plans (
         id, student_id, title, description, goals, start_date, end_date,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.student_id,
        body.title,
        normalizeOptionalText(body.description),
        body.goals,
        body.start_date,
        normalizeOptionalDate(body.end_date),
        schoolId,
      ],
    );

    const data = await getStudyPlanById(id, schoolId);
    if (!data) throw new AppError("Created study plan could not be loaded", 500);
    res.status(201).json({ status: "success", data });
  }),
);

router.post(
  "/generate",
  validate(generateStudyPlanSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = parseStudyPlanGenerate(req);
    const student = await assertStudentBelongsToSchool(body.student_id, schoolId);

    const grades = await qAll<GradeSummaryRow>(
      "SELECT id, student_id, course_id, grade FROM grades WHERE student_id = ? AND school_id = ?",
      [body.student_id, schoolId],
    );
    const skills = await qAll<SkillSummaryRow>(
      "SELECT id, name, level FROM skills WHERE student_id = ? AND school_id = ?",
      [body.student_id, schoolId],
    );

    const weeks = buildGeneratedWeeks(body.subject, body.goals, body.duration_weeks);
    const avgGrade =
      grades.length > 0
        ? grades.reduce((sum, gradeRow) => sum + (parseFloat(gradeRow.grade) || 0), 0) /
          grades.length
        : 0;
    const skillSummary =
      skills.map((skill) => `${skill.name} (${skill.level})`).join(", ") || "None recorded";
    const aiFeedback =
      `Personalized study plan for ${student.name} in ${body.subject}. ` +
      `Based on ${grades.length} grade records (avg: ${avgGrade.toFixed(1)}) and skills: ${skillSummary}. ` +
      `This ${body.duration_weeks}-week plan focuses on: ${body.goals}. ` +
      "Recommended approach: Start with foundational concepts, progress to advanced topics, and include regular self-assessment checkpoints.";

    const id = uuidv4();
    const now = new Date();
    const startDate = now.toISOString().split("T")[0];
    const endDate = addDays(now, body.duration_weeks * 7)
      .toISOString()
      .split("T")[0];

    await qRun(
      `INSERT INTO study_plans (
         id, student_id, title, description, goals, schedule_json, ai_feedback,
         start_date, end_date, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.student_id,
        `${body.subject} Study Plan`,
        `AI-generated study plan for ${body.subject}`,
        body.goals,
        JSON.stringify(weeks),
        aiFeedback,
        startDate,
        endDate,
        schoolId,
      ],
    );

    const data = await getStudyPlanById(id, schoolId);
    if (!data) {
      throw new AppError("Generated study plan could not be loaded", 500);
    }
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(studyPlanUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getStudyPlanById(req.params.id, schoolId);
    if (!existing) throw new AppError("Study plan not found", 404);

    const body = parseStudyPlanUpdate(req);
    const studentId = body.student_id ?? existing.student_id;
    await assertStudentBelongsToSchool(studentId, schoolId);

    await qRun(
      `UPDATE study_plans
       SET student_id = ?,
           title = ?,
           description = ?,
           goals = ?,
           start_date = ?,
           end_date = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        studentId,
        body.title ?? existing.title,
        body.description !== undefined
          ? normalizeOptionalText(body.description)
          : existing.description,
        body.goals ?? existing.goals,
        body.start_date ?? existing.start_date,
        body.end_date !== undefined ? normalizeOptionalDate(body.end_date) : existing.end_date,
        req.params.id,
        schoolId,
      ],
    );

    const data = await getStudyPlanById(req.params.id, schoolId);
    if (!data) throw new AppError("Updated study plan could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/progress",
  validate(studyPlanProgressSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getStudyPlanById(req.params.id, schoolId);
    if (!existing) throw new AppError("Study plan not found", 404);

    const body = parseStudyPlanProgress(req);
    await qRun(
      `UPDATE study_plans
       SET progress = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [body.progress ?? existing.progress, body.status ?? existing.status, req.params.id, schoolId],
    );

    const data = await getStudyPlanById(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Updated study plan progress could not be loaded", 500);
    }
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(studyPlanIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getStudyPlanById(req.params.id, schoolId);
    if (!existing) throw new AppError("Study plan not found", 404);

    await qRun("DELETE FROM study_plans WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: getDeleteResult(req.params.id) });
  }),
);

export default router;
