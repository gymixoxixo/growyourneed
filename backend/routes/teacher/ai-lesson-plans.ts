import { GoogleGenAI } from "@google/genai";
import { Response as ExpressResponse, Router as ExpressRouter } from "express";
import { v4 as uuidv4 } from "uuid";
import config from "../../config";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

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
  status: "draft" | "active" | "archived";
  school_id: string;
  created_at: string;
  updated_at: string;
}

const router = ExpressRouter();
router.use(protect);

// GET /api/teacher/ai-lesson-plans
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: ExpressResponse) => {
    const plans = db
      .prepare(
        `SELECT id, teacher_id, course_id, title, subject, grade_level, objectives, content, duration_minutes, status, school_id, created_at, updated_at FROM ai_lesson_plans WHERE teacher_id = ? AND school_id = ? ORDER BY created_at DESC`,
      )
      .all(req.user.id, req.user.school_id) as AiLessonPlanRow[];
    res.json({ status: "success", data: plans });
  }),
);

// GET /api/teacher/ai-lesson-plans/:id
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: ExpressResponse) => {
    const plan = db
      .prepare(
        `SELECT id, teacher_id, course_id, title, subject, grade_level, objectives, content, duration_minutes, status, school_id, created_at, updated_at FROM ai_lesson_plans WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as AiLessonPlanRow | undefined;
    if (!plan) throw new AppError("Lesson plan not found", 404);
    res.json({ status: "success", data: plan });
  }),
);

// POST /api/teacher/ai-lesson-plans/generate — AI generation
router.post(
  "/generate",
  catchAsync(async (req: AuthRequest, res: ExpressResponse) => {
    const {
      subject,
      grade_level,
      topic,
      objectives,
      duration_minutes,
      course_id,
    } = req.body as {
      subject: string;
      grade_level: string;
      topic: string;
      objectives?: string;
      duration_minutes?: number;
      course_id?: string;
    };
    if (!subject || !grade_level || !topic)
      throw new AppError("subject, grade_level, and topic are required", 400);

    const prompt = `Generate a detailed lesson plan for:
Subject: ${subject}
Grade Level: ${grade_level}
Topic: ${topic}
Duration: ${duration_minutes ?? 45} minutes
${objectives ? `Learning Objectives: ${objectives}` : ""}

Provide:
1. Learning Objectives (3-5 bullet points)
2. Materials/Resources needed
3. Introduction/Hook (5 min)
4. Direct Instruction (explain key concepts)
5. Guided Practice (activity with class)
6. Independent Practice (student activity)
7. Assessment/Exit Ticket
8. Accommodations for diverse learners

Format as structured JSON with keys: objectives, materials, introduction, direct_instruction, guided_practice, independent_practice, assessment, accommodations`;

    let generatedContent = "";

    if (config.aiProvider === "gemini" && config.geminiApiKey) {
      const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
      const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });
      generatedContent =
        response.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    } else {
      const ollamaRes = await fetch(`${config.ollamaBaseUrl}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: config.ollamaModel,
          prompt,
          stream: false,
        }),
      });
      if (!ollamaRes.ok) throw new AppError("AI generation failed", 500);
      const ollamaData = (await ollamaRes.json()) as { response: string };
      generatedContent = ollamaData.response;
    }

    const id = uuidv4();
    db.prepare(
      `INSERT INTO ai_lesson_plans (id, teacher_id, course_id, title, subject, grade_level, objectives, content, duration_minutes, status, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)`,
    ).run(
      id,
      req.user.id,
      course_id ?? null,
      `${subject} – ${topic}`,
      subject,
      grade_level,
      objectives ?? null,
      generatedContent,
      duration_minutes ?? 45,
      req.user.school_id,
    );

    const plan = db
      .prepare(
        `SELECT id, teacher_id, course_id, title, subject, grade_level, objectives, content, duration_minutes, status, school_id, created_at, updated_at FROM ai_lesson_plans WHERE id = ?`,
      )
      .get(id) as AiLessonPlanRow;
    res.status(201).json({ status: "success", data: plan });
  }),
);

// POST /api/teacher/ai-lesson-plans — save manually
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: ExpressResponse) => {
    const {
      title,
      subject,
      grade_level,
      content,
      objectives,
      duration_minutes,
      course_id,
      status,
    } = req.body as {
      title: string;
      subject?: string;
      grade_level?: string;
      content: string;
      objectives?: string;
      duration_minutes?: number;
      course_id?: string;
      status?: string;
    };
    if (!title || !content)
      throw new AppError("title and content are required", 400);
    const id = uuidv4();
    db.prepare(
      `INSERT INTO ai_lesson_plans (id, teacher_id, course_id, title, subject, grade_level, objectives, content, duration_minutes, status, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      req.user.id,
      course_id ?? null,
      title,
      subject ?? null,
      grade_level ?? null,
      objectives ?? null,
      content,
      duration_minutes ?? null,
      status ?? "draft",
      req.user.school_id,
    );
    const plan = db
      .prepare(
        `SELECT id, teacher_id, course_id, title, subject, grade_level, objectives, content, duration_minutes, status, school_id, created_at, updated_at FROM ai_lesson_plans WHERE id = ?`,
      )
      .get(id) as AiLessonPlanRow;
    res.status(201).json({ status: "success", data: plan });
  }),
);

// PUT /api/teacher/ai-lesson-plans/:id
router.put(
  "/:id",
  catchAsync(async (req: AuthRequest, res: ExpressResponse) => {
    const existing = db
      .prepare(
        `SELECT id, teacher_id, course_id, title, subject, grade_level, objectives, content, duration_minutes, status, school_id, created_at, updated_at FROM ai_lesson_plans WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | AiLessonPlanRow
      | undefined;
    if (!existing) throw new AppError("Lesson plan not found", 404);
    const { title, content, objectives, status } = req.body as {
      title?: string;
      content?: string;
      objectives?: string;
      status?: string;
    };
    db.prepare(
      `UPDATE ai_lesson_plans SET title = ?, content = ?, objectives = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(
      title ?? existing.title,
      content ?? existing.content,
      objectives ?? existing.objectives,
      status ?? existing.status,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/teacher/ai-lesson-plans/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: ExpressResponse) => {
    const existing = db
      .prepare(
        `SELECT id FROM ai_lesson_plans WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id);
    if (!existing) throw new AppError("Lesson plan not found", 404);
    db.prepare(`DELETE FROM ai_lesson_plans WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
