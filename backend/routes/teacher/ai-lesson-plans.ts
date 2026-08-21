import { GoogleGenAI } from "@google/genai";
import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import config from "../../config";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

type AiLessonPlanStatus = "draft" | "active" | "archived";

interface AiLessonPlanRow {
  id: string;
  teacher_id: string;
  course_id: string | null;
  title: string;
  subject: string | null;
  grade_level: string | null;
  objectives: string | null;
  content: string;
  duration_minutes: number | null;
  status: AiLessonPlanStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface LessonPlanPayload {
  title?: unknown;
  subject?: unknown;
  grade_level?: unknown;
  topic?: unknown;
  objectives?: unknown;
  content?: unknown;
  duration_minutes?: unknown;
  course_id?: unknown;
  status?: unknown;
}

const PLAN_STATUSES = new Set<AiLessonPlanStatus>(["draft", "active", "archived"]);

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireLessonSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped lesson plan access required", 403);
  }
  return req.user.school_id;
}

function parseRequiredText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AppError(`${field} is required`, 400);
  }
  return value.trim();
}

function parseOptionalText(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new AppError(`${field} must be text`, 400);
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseOptionalDuration(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 480) {
    throw new AppError("duration_minutes must be an integer between 1 and 480", 400);
  }
  return value;
}

function parseStatus(value: unknown, fallback: AiLessonPlanStatus): AiLessonPlanStatus {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value !== "string" || !PLAN_STATUSES.has(value as AiLessonPlanStatus)) {
    throw new AppError("Invalid lesson plan status", 400);
  }
  return value as AiLessonPlanStatus;
}

function toPlanResponse(row: AiLessonPlanRow) {
  return { ...row, materials: null };
}

async function assertTeacherCourse(req: AuthRequest, courseId: string | null, schoolId: string) {
  if (!courseId) return;
  const course = await qGet<{ id: string; teacher_id: string | null }>(
    "SELECT id, teacher_id FROM courses WHERE id = ? AND school_id = ?",
    [courseId, schoolId],
  );
  if (!course) throw new AppError("Course not found", 404);
  if (req.user.role === "teacher" && course.teacher_id !== req.user.id) {
    throw new AppError("Course not found or not yours", 403);
  }
}

async function getAccessiblePlan(
  req: AuthRequest,
  id: string,
  schoolId: string,
): Promise<AiLessonPlanRow> {
  const plan = await qGet<AiLessonPlanRow>(
    `SELECT id, teacher_id, course_id, title, subject, grade_level, objectives,
            content, duration_minutes, status, school_id, created_at, updated_at
     FROM ai_lesson_plans
     WHERE id = ?
       AND school_id = ?`,
    [id, schoolId],
  );
  if (!(plan && (req.user.role === "admin" || plan.teacher_id === req.user.id))) {
    throw new AppError("Lesson plan not found", 404);
  }
  return plan;
}

async function generateAiText(prompt: string, emptyMessage: string): Promise<string> {
  if (config.aiProvider === "gemini" && config.geminiApiKey) {
    const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
    const response = await ai.models.generateContent({
      contents: [{ parts: [{ text: prompt }], role: "user" }],
      model: "gemini-1.5-flash",
    });
    const text = response.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) throw new AppError(emptyMessage, 502);
    return text;
  }

  const ollamaRes = await fetch(`${config.ollamaBaseUrl}/api/generate`, {
    body: JSON.stringify({
      model: config.ollamaModel,
      prompt,
      stream: false,
    }),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  if (!ollamaRes.ok) throw new AppError("AI generation failed", 502);
  const ollamaData = (await ollamaRes.json()) as { response?: unknown };
  if (typeof ollamaData.response !== "string" || ollamaData.response.trim().length === 0) {
    throw new AppError(emptyMessage, 502);
  }
  return ollamaData.response.trim();
}

// GET /api/teacher/ai-lesson-plans
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireLessonSchoolId(req);
    const params: unknown[] = [schoolId];
    let ownerClause = "";
    if (req.user.role !== "admin") {
      ownerClause = "AND teacher_id = ?";
      params.push(req.user.id);
    }

    const plans = await qAll<AiLessonPlanRow>(
      `SELECT id, teacher_id, course_id, title, subject, grade_level, objectives,
              content, duration_minutes, status, school_id, created_at, updated_at
       FROM ai_lesson_plans
       WHERE school_id = ?
         ${ownerClause}
       ORDER BY created_at DESC`,
      params,
    );
    res.json({ status: "success", data: plans.map(toPlanResponse) });
  }),
);

// GET /api/teacher/ai-lesson-plans/:id
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireLessonSchoolId(req);
    const plan = await getAccessiblePlan(req, req.params.id, schoolId);
    res.json({ status: "success", data: toPlanResponse(plan) });
  }),
);

// POST /api/teacher/ai-lesson-plans/generate
router.post(
  "/generate",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireLessonSchoolId(req);
    const payload = (isRecord(req.body) ? req.body : {}) as LessonPlanPayload;
    const subject = parseRequiredText(payload.subject, "subject");
    const gradeLevel = parseRequiredText(payload.grade_level, "grade_level");
    const objectives = parseOptionalText(payload.objectives, "objectives");
    const topic = parseOptionalText(payload.topic, "topic");
    const courseId = parseOptionalText(payload.course_id, "course_id");
    const durationMinutes = parseOptionalDuration(payload.duration_minutes) ?? 45;
    if (!(topic || objectives)) {
      throw new AppError("topic or objectives are required", 400);
    }
    await assertTeacherCourse(req, courseId, schoolId);

    const focus = topic ?? objectives ?? subject;
    const prompt = `Generate a detailed lesson plan for:
Subject: ${subject}
Grade Level: ${gradeLevel}
Focus: ${focus}
Duration: ${durationMinutes} minutes
${objectives ? `Learning Objectives: ${objectives}` : ""}

Provide:
1. Learning Objectives
2. Materials/Resources needed
3. Introduction/Hook
4. Direct Instruction
5. Guided Practice
6. Independent Practice
7. Assessment/Exit Ticket
8. Accommodations for diverse learners`;

    const content = await generateAiText(prompt, "AI lesson plan response was empty");
    res.status(201).json({
      status: "success",
      data: {
        content,
        course_id: courseId,
        duration_minutes: durationMinutes,
        grade_level: gradeLevel,
        materials: null,
        objectives: objectives ?? focus,
        status: "draft",
        subject,
        title: `${subject} - ${focus}`,
      },
    });
  }),
);

// POST /api/teacher/ai-lesson-plans
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireLessonSchoolId(req);
    const payload = (isRecord(req.body) ? req.body : {}) as LessonPlanPayload;
    const title = parseRequiredText(payload.title, "title");
    const content = parseRequiredText(payload.content, "content");
    const subject = parseOptionalText(payload.subject, "subject");
    const gradeLevel = parseOptionalText(payload.grade_level, "grade_level");
    const objectives = parseOptionalText(payload.objectives, "objectives");
    const courseId = parseOptionalText(payload.course_id, "course_id");
    const durationMinutes = parseOptionalDuration(payload.duration_minutes);
    const status = parseStatus(payload.status, "draft");
    await assertTeacherCourse(req, courseId, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO ai_lesson_plans (
         id, teacher_id, course_id, title, subject, grade_level, objectives,
         content, duration_minutes, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.user.id,
        courseId,
        title,
        subject,
        gradeLevel,
        objectives,
        content,
        durationMinutes,
        status,
        schoolId,
      ],
    );

    const plan = await getAccessiblePlan(req, id, schoolId);
    res.status(201).json({ status: "success", data: toPlanResponse(plan) });
  }),
);

// PUT /api/teacher/ai-lesson-plans/:id
router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireLessonSchoolId(req);
    const existing = await getAccessiblePlan(req, req.params.id, schoolId);
    const payload = (isRecord(req.body) ? req.body : {}) as LessonPlanPayload;
    const courseId = parseOptionalText(payload.course_id, "course_id") ?? existing.course_id;
    await assertTeacherCourse(req, courseId, schoolId);

    await qRun(
      `UPDATE ai_lesson_plans
       SET title = ?,
           content = ?,
           objectives = ?,
           subject = ?,
           grade_level = ?,
           course_id = ?,
           duration_minutes = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?
         AND school_id = ?`,
      [
        parseOptionalText(payload.title, "title") ?? existing.title,
        parseOptionalText(payload.content, "content") ?? existing.content,
        parseOptionalText(payload.objectives, "objectives") ?? existing.objectives,
        parseOptionalText(payload.subject, "subject") ?? existing.subject,
        parseOptionalText(payload.grade_level, "grade_level") ?? existing.grade_level,
        courseId,
        parseOptionalDuration(payload.duration_minutes) ?? existing.duration_minutes,
        parseStatus(payload.status, existing.status),
        existing.id,
        schoolId,
      ],
    );

    const updated = await getAccessiblePlan(req, existing.id, schoolId);
    res.json({ status: "success", data: toPlanResponse(updated) });
  }),
);

// DELETE /api/teacher/ai-lesson-plans/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireLessonSchoolId(req);
    const existing = await getAccessiblePlan(req, req.params.id, schoolId);
    await qRun("DELETE FROM ai_lesson_plans WHERE id = ? AND school_id = ?", [
      existing.id,
      schoolId,
    ]);
    res.json({ status: "success", data: null });
  }),
);

export default router;
