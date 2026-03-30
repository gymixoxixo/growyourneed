import { GoogleGenAI } from "@google/genai";
import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import config from "../../config";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface ConversationRow {
  id: string;
  title: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface ChatMessageRow {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  school_id: string;
  created_at: string;
}

async function generateTutorResponse(
  history: { role: string; content: string }[],
  message: string,
): Promise<string> {
  const systemPrompt =
    "You are a friendly, encouraging school tutor. Explain concepts clearly for students. " +
    "Use simple language, concrete examples, and step-by-step explanations. " +
    "Keep answers focused and under 200 words unless a longer explanation is genuinely needed.";

  const historyContext =
    history
      .slice(-6)
      .map((m) => `${m.role === "user" ? "Student" : "Tutor"}: ${m.content}`)
      .join("\n") || "";

  const prompt = [
    systemPrompt,
    historyContext ? `Recent conversation:\n${historyContext}` : "",
    `Student: ${message}`,
    "Tutor:",
  ]
    .filter(Boolean)
    .join("\n\n");

  if (config.aiProvider === "gemini" && config.geminiApiKey) {
    const genAI = new GoogleGenAI({ apiKey: config.geminiApiKey });
    const result = await genAI.models.generateContent({
      model: "gemini-1.5-flash",
      contents: prompt,
    });
    return result.text ?? "I'm sorry, I could not generate a response.";
  }

  // Ollama fallback
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch(`${config.ollamaBaseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.ollamaModel,
        prompt,
        stream: false,
        options: { num_predict: 300, temperature: 0.5 },
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Ollama error: ${res.status}`);
    const json = (await res.json()) as { response: string };
    return json.response;
  } finally {
    clearTimeout(timer);
  }
}

const router = Router();
router.use(protect);

// GET /api/student/ai-tutor/conversations — list student's conversations
router.get(
  "/conversations",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const conversations = db
      .prepare(
        `SELECT id, title, school_id, created_at, updated_at
         FROM conversations
         WHERE user_id = ? AND school_id = ?
         ORDER BY updated_at DESC LIMIT 50`,
      )
      .all(req.user.id, req.user.school_id) as ConversationRow[];
    res.json({ status: "success", data: conversations });
  }),
);

// POST /api/student/ai-tutor/conversations — start a new chat session
router.post(
  "/conversations",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const title: string =
      typeof req.body.title === "string" && req.body.title.trim()
        ? req.body.title.trim().slice(0, 120)
        : "Study Session";
    const id = uuidv4();
    db.prepare(
      `INSERT INTO conversations (id, user_id, title, school_id) VALUES (?, ?, ?, ?)`,
    ).run(id, req.user.id, title, req.user.school_id);
    res.status(201).json({ status: "success", data: { id, title } });
  }),
);

// GET /api/student/ai-tutor/conversations/:id/messages
router.get(
  "/conversations/:id/messages",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const conv = db
      .prepare(
        `SELECT id FROM conversations WHERE id = ? AND user_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | { id: string }
      | undefined;
    if (!conv) throw new AppError("Conversation not found", 404);

    const messages = db
      .prepare(
        `SELECT id, conversation_id, role, content, school_id, created_at
         FROM chat_messages WHERE conversation_id = ? AND school_id = ?
         ORDER BY created_at ASC`,
      )
      .all(req.params.id, req.user.school_id) as ChatMessageRow[];
    res.json({ status: "success", data: messages });
  }),
);

// POST /api/student/ai-tutor/conversations/:id/chat
router.post(
  "/conversations/:id/chat",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const message: string =
      typeof req.body.message === "string" ? req.body.message.trim() : "";
    if (!message) throw new AppError("Message is required", 400);

    const conv = db
      .prepare(
        `SELECT id FROM conversations WHERE id = ? AND user_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | { id: string }
      | undefined;
    if (!conv) throw new AppError("Conversation not found", 404);

    // Save user message
    const userMsgId = uuidv4();
    db.prepare(
      `INSERT INTO chat_messages (id, conversation_id, role, content, school_id) VALUES (?, ?, 'user', ?, ?)`,
    ).run(userMsgId, req.params.id, message, req.user.school_id);

    // Fetch history for context
    const history = db
      .prepare(
        `SELECT role, content FROM chat_messages
         WHERE conversation_id = ? AND school_id = ? AND role IN ('user','assistant')
         ORDER BY created_at ASC LIMIT 12`,
      )
      .all(req.params.id, req.user.school_id) as {
      role: string;
      content: string;
    }[];

    const aiResponse = await generateTutorResponse(
      history.slice(0, -1),
      message,
    );

    // Save assistant message
    const asstMsgId = uuidv4();
    db.prepare(
      `INSERT INTO chat_messages (id, conversation_id, role, content, school_id) VALUES (?, ?, 'assistant', ?, ?)`,
    ).run(asstMsgId, req.params.id, aiResponse, req.user.school_id);

    // Update conversation timestamp
    db.prepare(
      `UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(req.params.id);

    res.json({
      status: "success",
      data: { userMessageId: userMsgId, reply: aiResponse, id: asstMsgId },
    });
  }),
);

// DELETE /api/student/ai-tutor/conversations/:id
router.delete(
  "/conversations/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const conv = db
      .prepare(
        `SELECT id FROM conversations WHERE id = ? AND user_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | { id: string }
      | undefined;
    if (!conv) throw new AppError("Conversation not found", 404);
    db.prepare(
      `DELETE FROM chat_messages WHERE conversation_id = ? AND school_id = ?`,
    ).run(req.params.id, req.user.school_id);
    db.prepare(`DELETE FROM conversations WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
