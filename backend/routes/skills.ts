import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import type { AdminSkill, AdminStudentGrowthDeleteResult } from "../../shared/admin-student-growth";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  skillCreateSchema,
  skillIdSchema,
  skillListSchema,
  skillUpdateSchema,
} from "../validations";

const SKILL_COLUMNS =
  "id, student_id, name, category, level, progress, verified, verified_by, notes, school_id, created_at, updated_at";

type SkillListQuery = NonNullable<z.infer<typeof skillListSchema>["query"]>;
type SkillCreateBody = z.infer<typeof skillCreateSchema>["body"];
type SkillUpdateBody = z.infer<typeof skillUpdateSchema>["body"];

interface StudentIdentityRow {
  id: string;
}

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function parseSkillList(req: AuthRequest): SkillListQuery {
  return (
    skillListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseSkillCreate(req: AuthRequest): SkillCreateBody {
  return skillCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseSkillUpdate(req: AuthRequest): SkillUpdateBody {
  return skillUpdateSchema.parse({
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

async function assertStudentBelongsToSchool(studentId: string, schoolId: string): Promise<void> {
  const student = await qGet<StudentIdentityRow>(
    "SELECT id FROM students WHERE id = ? AND school_id = ?",
    [studentId, schoolId],
  );
  if (!student) {
    throw new AppError("Student not found", 404);
  }
}

function getSkillById(id: string, schoolId: string): Promise<AdminSkill | undefined> {
  return qGet<AdminSkill>(`SELECT ${SKILL_COLUMNS} FROM skills WHERE id = ? AND school_id = ?`, [
    id,
    schoolId,
  ]);
}

function getDeleteResult(id: string): AdminStudentGrowthDeleteResult {
  return { id };
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

router.get(
  "/",
  validate(skillListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const queryFilters = parseSkillList(req);
    let query = `SELECT ${SKILL_COLUMNS} FROM skills WHERE school_id = ?`;
    const params: Array<string | number> = [schoolId];

    if (queryFilters.student_id) {
      await assertStudentBelongsToSchool(queryFilters.student_id, schoolId);
      query += " AND student_id = ?";
      params.push(queryFilters.student_id);
    }
    if (queryFilters.category) {
      query += " AND category = ?";
      params.push(queryFilters.category);
    }
    if (queryFilters.search) {
      query += " AND name LIKE ?";
      params.push(`%${queryFilters.search}%`);
    }

    query += " ORDER BY created_at DESC";
    const data = await qAll<AdminSkill>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(skillIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getSkillById(req.params.id, schoolId);
    if (!data) throw new AppError("Skill not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(skillCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = parseSkillCreate(req);
    await assertStudentBelongsToSchool(body.student_id, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO skills (
         id, student_id, name, category, level, progress, notes, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.student_id,
        body.name,
        body.category ?? "academic",
        body.level ?? "beginner",
        body.progress ?? 0,
        normalizeOptionalText(body.notes),
        schoolId,
      ],
    );

    const data = await getSkillById(id, schoolId);
    if (!data) throw new AppError("Created skill could not be loaded", 500);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(skillUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getSkillById(req.params.id, schoolId);
    if (!existing) throw new AppError("Skill not found", 404);

    const body = parseSkillUpdate(req);
    const studentId = body.student_id ?? existing.student_id;
    await assertStudentBelongsToSchool(studentId, schoolId);

    await qRun(
      `UPDATE skills
       SET student_id = ?,
           name = ?,
           category = ?,
           level = ?,
           progress = ?,
           notes = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        studentId,
        body.name ?? existing.name,
        body.category ?? existing.category,
        body.level ?? existing.level,
        body.progress ?? existing.progress,
        body.notes !== undefined ? normalizeOptionalText(body.notes) : existing.notes,
        req.params.id,
        schoolId,
      ],
    );

    const data = await getSkillById(req.params.id, schoolId);
    if (!data) throw new AppError("Updated skill could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/verify",
  validate(skillIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getSkillById(req.params.id, schoolId);
    if (!existing) throw new AppError("Skill not found", 404);

    await qRun(
      `UPDATE skills
       SET verified = 1,
           verified_by = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [req.user.id, req.params.id, schoolId],
    );

    const data = await getSkillById(req.params.id, schoolId);
    if (!data) throw new AppError("Verified skill could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(skillIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getSkillById(req.params.id, schoolId);
    if (!existing) throw new AppError("Skill not found", 404);

    await qRun("DELETE FROM skills WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: getDeleteResult(req.params.id) });
  }),
);

export default router;
