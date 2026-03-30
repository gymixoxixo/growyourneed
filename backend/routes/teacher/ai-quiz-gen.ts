import { GoogleGenAI } from "@google/genai";
import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import config from "../../config";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface AiQuizRow {
  id: string;
  teacher_id: string;
  course_id: string | null;
  title: string;
  topic: string | null;
  questions_json: string;
  difficulty: "easy" | "medium" | "hard";
  school_id: string;
  created_at: string;
}

const router = Router();
router.use(protect);

// GET /api/teacher/ai-quiz-gen
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const quizzes = db
      .prepare(
        `SELECT id, teacher_id, course_id, title, topic, questions_json, difficulty, school_id, created_at FROM ai_quiz_questions WHERE teacher_id = ? AND school_id = ? ORDER BY created_at DESC`,
      )
      .all(req.user.id, req.user.school_id) as AiQuizRow[];
    res.json({ status: "success", data: quizzes });
  }),
);

// POST /api/teacher/ai-quiz-gen/generate — AI generation
router.post(
  "/generate",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      topic,
      subject,
      grade_level,
      question_count,
      difficulty,
      course_id,
      question_types,
    } = req.body as {
      topic: string;
      subject?: string;
      grade_level?: string;
      question_count?: number;
      difficulty?: "easy" | "medium" | "hard";
      course_id?: string;
      question_types?: string[];
    };
    if (!topic) throw new AppError("topic is required", 400);

    const count = question_count ?? 10;
    const diff = difficulty ?? "medium";
    const types =
      question_types?.join(", ") ?? "multiple choice, true/false, short answer";

    const prompt = `Generate ${count} ${diff} difficulty assessment questions for:
Topic: ${topic}
${subject ? `Subject: ${subject}` : ""}
${grade_level ? `Grade Level: ${grade_level}` : ""}
Question Types: ${types}

Return a JSON array of question objects with this structure:
[{
  "type": "multiple-choice" | "true-false" | "short-answer",
  "question": "question text",
  "options": ["A", "B", "C", "D"] (for multiple choice only),
  "correct_answer": "correct answer or index",
  "explanation": "why this is correct",
  "points": 1
}]

Only return the JSON array, no other text.`;

    let generatedText = "";

    if (config.aiProvider === "gemini" && config.geminiApiKey) {
      const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
      const response = await ai.models.generateContent({
        model: "gemini-1.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });
      generatedText =
        response.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";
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
      generatedText = ollamaData.response;
    }

    // Try to extract JSON from the response
    const jsonMatch = generatedText.match(/\[[\s\S]*\]/);
    const questionsJson = jsonMatch ? jsonMatch[0] : "[]";

    const id = uuidv4();
    db.prepare(
      `INSERT INTO ai_quiz_questions (id, teacher_id, course_id, title, topic, questions_json, difficulty, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      req.user.id,
      course_id ?? null,
      `${subject ?? topic} Quiz`,
      topic,
      questionsJson,
      diff,
      req.user.school_id,
    );

    const quiz = db
      .prepare(
        `SELECT id, teacher_id, course_id, title, topic, questions_json, difficulty, school_id, created_at FROM ai_quiz_questions WHERE id = ?`,
      )
      .get(id) as AiQuizRow;
    res.status(201).json({ status: "success", data: quiz });
  }),
);

// DELETE /api/teacher/ai-quiz-gen/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id FROM ai_quiz_questions WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id);
    if (!existing) throw new AppError("Quiz not found", 404);
    db.prepare(`DELETE FROM ai_quiz_questions WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
