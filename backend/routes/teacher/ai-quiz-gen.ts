import { GoogleGenAI } from "@google/genai";
import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import config from "../../config";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

type QuizDifficulty = "easy" | "medium" | "hard";

interface AiQuizRow {
  id: string;
  teacher_id: string;
  course_id: string | null;
  title: string;
  topic: string | null;
  questions_json: string;
  difficulty: QuizDifficulty;
  school_id: string;
  created_at: string;
}

interface AiQuizPayload {
  topic?: unknown;
  subject?: unknown;
  grade_level?: unknown;
  question_count?: unknown;
  num_questions?: unknown;
  difficulty?: unknown;
  course_id?: unknown;
  question_types?: unknown;
}

const DIFFICULTIES = new Set<QuizDifficulty>(["easy", "medium", "hard"]);

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireQuizSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped quiz access required", 403);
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

function parseDifficulty(value: unknown): QuizDifficulty {
  if (value === undefined || value === null || value === "") return "medium";
  if (typeof value !== "string" || !DIFFICULTIES.has(value as QuizDifficulty)) {
    throw new AppError("Invalid difficulty", 400);
  }
  return value as QuizDifficulty;
}

function parseQuestionCount(value: unknown): number {
  if (value === undefined || value === null || value === "") return 10;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 50) {
    throw new AppError("question_count must be an integer between 1 and 50", 400);
  }
  return value;
}

function parseQuestionTypes(value: unknown): string {
  if (value === undefined) return "multiple choice, true/false, short answer";
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new AppError("question_types must be an array of text values", 400);
  }
  const types = value.map((item) => item.trim()).filter(Boolean);
  return types.length ? types.join(", ") : "multiple choice, true/false, short answer";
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

async function getAccessibleQuiz(req: AuthRequest, id: string, schoolId: string) {
  const quiz = await qGet<AiQuizRow>(
    `SELECT id, teacher_id, course_id, title, topic, questions_json,
            difficulty, school_id, created_at
     FROM ai_quiz_questions
     WHERE id = ?
       AND school_id = ?`,
    [id, schoolId],
  );
  if (!(quiz && (req.user.role === "admin" || quiz.teacher_id === req.user.id))) {
    throw new AppError("Quiz not found", 404);
  }
  return quiz;
}

function parseQuestionsJson(value: string): unknown[] {
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed)) {
    throw new AppError("AI response did not contain a question array", 502);
  }
  return parsed;
}

function extractQuestionsJson(generatedText: string): string {
  const jsonMatch = generatedText.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    throw new AppError("AI response did not contain quiz JSON", 502);
  }
  const questions = parseQuestionsJson(jsonMatch[0]);
  if (questions.length === 0) {
    throw new AppError("AI response did not contain any questions", 502);
  }
  return JSON.stringify(questions);
}

function toQuizResponse(row: AiQuizRow) {
  return {
    ...row,
    question_count: parseQuestionsJson(row.questions_json).length,
  };
}

async function generateAiText(prompt: string): Promise<string> {
  if (config.aiProvider === "gemini" && config.geminiApiKey) {
    const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
    const response = await ai.models.generateContent({
      contents: [{ parts: [{ text: prompt }], role: "user" }],
      model: "gemini-1.5-flash",
    });
    const text = response.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) throw new AppError("AI generation response was empty", 502);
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
    throw new AppError("AI generation response was empty", 502);
  }
  return ollamaData.response.trim();
}

// GET /api/teacher/ai-quiz-gen
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireQuizSchoolId(req);
    const params: unknown[] = [schoolId];
    let ownerClause = "";
    if (req.user.role !== "admin") {
      ownerClause = "AND teacher_id = ?";
      params.push(req.user.id);
    }

    const quizzes = await qAll<AiQuizRow>(
      `SELECT id, teacher_id, course_id, title, topic, questions_json,
              difficulty, school_id, created_at
       FROM ai_quiz_questions
       WHERE school_id = ?
         ${ownerClause}
       ORDER BY created_at DESC`,
      params,
    );
    res.json({ status: "success", data: quizzes.map(toQuizResponse) });
  }),
);

// POST /api/teacher/ai-quiz-gen/generate
router.post(
  "/generate",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireQuizSchoolId(req);
    const payload = (isRecord(req.body) ? req.body : {}) as AiQuizPayload;
    const topic = parseRequiredText(payload.topic, "topic");
    const subject = parseRequiredText(payload.subject, "subject");
    const gradeLevel = parseOptionalText(payload.grade_level, "grade_level");
    const courseId = parseOptionalText(payload.course_id, "course_id");
    const count = parseQuestionCount(payload.num_questions ?? payload.question_count);
    const difficulty = parseDifficulty(payload.difficulty);
    const types = parseQuestionTypes(payload.question_types);
    await assertTeacherCourse(req, courseId, schoolId);

    const prompt = `Generate ${count} ${difficulty} difficulty assessment questions for:
Topic: ${topic}
Subject: ${subject}
${gradeLevel ? `Grade Level: ${gradeLevel}` : ""}
Question Types: ${types}

Return only a JSON array of question objects with this structure:
[{
  "type": "multiple-choice" | "true-false" | "short-answer",
  "question": "question text",
  "options": ["A", "B", "C", "D"],
  "correct_answer": "correct answer",
  "explanation": "why this is correct",
  "points": 1
}]`;

    const generatedText = await generateAiText(prompt);
    const questionsJson = extractQuestionsJson(generatedText);
    const id = uuidv4();
    await qRun(
      `INSERT INTO ai_quiz_questions (
         id, teacher_id, course_id, title, topic, questions_json,
         difficulty, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.user.id,
        courseId,
        `${subject}${gradeLevel ? ` ${gradeLevel}` : ""} ${topic} Quiz`,
        topic,
        questionsJson,
        difficulty,
        schoolId,
      ],
    );

    const quiz = await getAccessibleQuiz(req, id, schoolId);
    res.status(201).json({ status: "success", data: toQuizResponse(quiz) });
  }),
);

// DELETE /api/teacher/ai-quiz-gen/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireQuizSchoolId(req);
    const quiz = await getAccessibleQuiz(req, req.params.id, schoolId);
    await qRun("DELETE FROM ai_quiz_questions WHERE id = ? AND school_id = ?", [quiz.id, schoolId]);
    res.json({ status: "success", data: null });
  }),
);

export default router;
