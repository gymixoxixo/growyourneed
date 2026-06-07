import { GoogleGenAI } from "@google/genai";
import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  StudentAiTutorChatResponse,
  StudentAiTutorChatReply,
  StudentAiTutorConversation,
  StudentAiTutorConversationCreatePayload,
  StudentAiTutorConversationListResponse,
  StudentAiTutorConversationResponse,
  StudentAiTutorConversationUpdatePayload,
  StudentAiTutorEmptyResponse,
  StudentAiTutorMessage,
  StudentAiTutorMessageListResponse,
  StudentAiTutorMessageRole,
} from "../../../shared/student-ai-tutor";
import { studentAiTutorDefaultConversationTitle } from "../../../shared/student-ai-tutor";
import config from "../../config";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import type { ActiveStudentIdentity } from "../../utils/student-identity";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import {
  studentAiTutorChatSchema,
  studentAiTutorConversationCreateSchema,
  studentAiTutorConversationListQuerySchema,
  studentAiTutorConversationParamsSchema,
  studentAiTutorConversationUpdateSchema,
} from "../../validations";

interface ConversationIdentityRow {
  id: string;
}

interface TutorHistoryMessage {
  role: StudentAiTutorMessageRole;
  content: string;
}

interface OllamaGenerateResponse {
  response?: string | null;
}

function requireActiveStudent(req: AuthRequest): ActiveStudentIdentity {
  const student = getActiveStudentIdentity(req);
  if (!student) {
    throw new AppError("Student profile not found", 404);
  }

  return student;
}

function requireOwnedConversation(
  conversationId: string,
  userId: string,
  schoolId: string,
): ConversationIdentityRow {
  const conversation = db
    .prepare(
      `SELECT id
       FROM conversations
       WHERE id = ? AND user_id = ? AND school_id = ?
       LIMIT 1`,
    )
    .get(conversationId, userId, schoolId) as
    | ConversationIdentityRow
    | undefined;

  if (!conversation) {
    throw new AppError("Conversation not found", 404);
  }

  return conversation;
}

function getConversationDto(
  conversationId: string,
  userId: string,
  schoolId: string,
): StudentAiTutorConversation {
  const conversation = db
    .prepare(
      `SELECT id, title, school_id, created_at, updated_at
       FROM conversations
       WHERE id = ? AND user_id = ? AND school_id = ?
       LIMIT 1`,
    )
    .get(conversationId, userId, schoolId) as
    | StudentAiTutorConversation
    | undefined;

  if (!conversation) {
    throw new AppError("Conversation not found", 404);
  }

  return conversation;
}

function getMessageDto(
  messageId: string,
  conversationId: string,
  schoolId: string,
): StudentAiTutorMessage {
  const message = db
    .prepare(
      `SELECT id, conversation_id, role, content, school_id, created_at
       FROM chat_messages
       WHERE id = ?
         AND conversation_id = ?
         AND school_id = ?
       LIMIT 1`,
    )
    .get(messageId, conversationId, schoolId) as
    | StudentAiTutorMessage
    | undefined;

  if (!message) {
    throw new AppError("Tutor message could not be loaded", 500);
  }

  return message;
}

function normalizeTutorResponse(response: string | null | undefined): string {
  const trimmed = response?.trim();
  if (!trimmed) {
    throw new AppError("Tutor response provider returned an empty response.", 503);
  }

  return trimmed;
}

async function generateTutorResponse(
  history: TutorHistoryMessage[],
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
    try {
      const genAI = new GoogleGenAI({ apiKey: config.geminiApiKey });
      const result = await genAI.models.generateContent({
        model: "gemini-1.5-flash",
        contents: prompt,
      });
      return normalizeTutorResponse(result.text);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError("Tutor response provider is unavailable.", 503);
    }
  }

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
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) {
      throw new AppError("Tutor response provider is unavailable.", 503);
    }

    const json = (await res.json()) as OllamaGenerateResponse;
    return normalizeTutorResponse(json.response);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError("Tutor response provider is unavailable.", 503);
  }
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

// GET /api/student/ai-tutor/conversations — list student's conversations
router.get(
  "/conversations",
  validate(studentAiTutorConversationListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentAiTutorConversationListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      const response: StudentAiTutorConversationListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const conversations = db
      .prepare(
        `SELECT id, title, school_id, created_at, updated_at
         FROM conversations
         WHERE user_id = ? AND school_id = ?
         ORDER BY updated_at DESC LIMIT 50`,
      )
      .all(req.user.id, schoolId) as StudentAiTutorConversation[];
    const response: StudentAiTutorConversationListResponse = {
      status: "success",
      data: conversations,
    };
    res.json(response);
  }),
);

// POST /api/student/ai-tutor/conversations — start a new chat session
router.post(
  "/conversations",
  validate(studentAiTutorConversationCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentAiTutorConversationResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    requireActiveStudent(req);

    const payload = req.body as StudentAiTutorConversationCreatePayload;
    const title =
      payload.title?.trim() || studentAiTutorDefaultConversationTitle;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO conversations (id, user_id, title, school_id) VALUES (?, ?, ?, ?)`,
    ).run(id, req.user.id, title, schoolId);

    const conversation = db
      .prepare(
        `SELECT id, title, school_id, created_at, updated_at
         FROM conversations
         WHERE id = ? AND user_id = ? AND school_id = ?
         LIMIT 1`,
      )
      .get(id, req.user.id, schoolId) as StudentAiTutorConversation;

    const response: StudentAiTutorConversationResponse = {
      status: "success",
      data: conversation,
    };
    res.status(201).json(response);
  }),
);

// PATCH /api/student/ai-tutor/conversations/:id — rename a chat session
router.patch(
  "/conversations/:id",
  validate(studentAiTutorConversationUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentAiTutorConversationResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    requireActiveStudent(req);
    requireOwnedConversation(req.params.id, req.user.id, schoolId);

    const payload = req.body as StudentAiTutorConversationUpdatePayload;
    db.prepare(
      `UPDATE conversations
       SET title = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND user_id = ? AND school_id = ?`,
    ).run(payload.title.trim(), req.params.id, req.user.id, schoolId);

    const conversation = db
      .prepare(
        `SELECT id, title, school_id, created_at, updated_at
         FROM conversations
         WHERE id = ? AND user_id = ? AND school_id = ?
         LIMIT 1`,
      )
      .get(req.params.id, req.user.id, schoolId) as
      | StudentAiTutorConversation
      | undefined;

    if (!conversation) {
      throw new AppError("Conversation not found", 404);
    }

    const response: StudentAiTutorConversationResponse = {
      status: "success",
      data: conversation,
    };
    res.json(response);
  }),
);

// GET /api/student/ai-tutor/conversations/:id/messages
router.get(
  "/conversations/:id/messages",
  validate(studentAiTutorConversationParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentAiTutorMessageListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    requireActiveStudent(req);
    requireOwnedConversation(req.params.id, req.user.id, schoolId);

    const messages = db
      .prepare(
        `SELECT id, conversation_id, role, content, school_id, created_at
         FROM chat_messages WHERE conversation_id = ? AND school_id = ?
         ORDER BY created_at ASC`,
      )
      .all(req.params.id, schoolId) as StudentAiTutorMessage[];
    const response: StudentAiTutorMessageListResponse = {
      status: "success",
      data: messages,
    };
    res.json(response);
  }),
);

// POST /api/student/ai-tutor/conversations/:id/chat
router.post(
  "/conversations/:id/chat",
  validate(studentAiTutorChatSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentAiTutorChatResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    requireActiveStudent(req);
    requireOwnedConversation(req.params.id, req.user.id, schoolId);

    const message = String(req.body.message).trim();
    const history = db
      .prepare(
        `SELECT role, content
         FROM (
           SELECT id, role, content, created_at
           FROM chat_messages
           WHERE conversation_id = ?
             AND school_id = ?
             AND role IN ('user','assistant')
           ORDER BY created_at DESC, id DESC
           LIMIT 12
         )
         ORDER BY created_at ASC, id ASC`,
      )
      .all(req.params.id, schoolId) as TutorHistoryMessage[];

    const aiResponse = await generateTutorResponse(history, message);

    const userMsgId = uuidv4();
    const asstMsgId = uuidv4();
    const saveChatTurn = db.transaction(() => {
      db.prepare(
        `INSERT INTO chat_messages (id, conversation_id, role, content, school_id)
         VALUES (?, ?, 'user', ?, ?)`,
      ).run(userMsgId, req.params.id, message, schoolId);
      db.prepare(
        `INSERT INTO chat_messages (id, conversation_id, role, content, school_id)
         VALUES (?, ?, 'assistant', ?, ?)`,
      ).run(asstMsgId, req.params.id, aiResponse, schoolId);
      db.prepare(
        `UPDATE conversations
         SET updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND user_id = ? AND school_id = ?`,
      ).run(req.params.id, req.user.id, schoolId);
    });
    saveChatTurn();

    const userMessage = getMessageDto(userMsgId, req.params.id, schoolId);
    const assistantMessage = getMessageDto(asstMsgId, req.params.id, schoolId);
    const conversation = getConversationDto(req.params.id, req.user.id, schoolId);

    const chatReply: StudentAiTutorChatReply = {
      userMessageId: userMsgId,
      reply: aiResponse,
      id: asstMsgId,
      userMessage,
      assistantMessage,
      conversation,
    };
    const response: StudentAiTutorChatResponse = {
      status: "success",
      data: chatReply,
    };
    res.json(response);
  }),
);

// DELETE /api/student/ai-tutor/conversations/:id
router.delete(
  "/conversations/:id",
  validate(studentAiTutorConversationParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentAiTutorEmptyResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    requireActiveStudent(req);
    requireOwnedConversation(req.params.id, req.user.id, schoolId);

    const deleteConversation = db.transaction(() => {
      db.prepare(
        `DELETE FROM chat_messages
         WHERE conversation_id = ? AND school_id = ?`,
      ).run(req.params.id, schoolId);
      db.prepare(
        `DELETE FROM conversations
         WHERE id = ? AND user_id = ? AND school_id = ?`,
      ).run(req.params.id, req.user.id, schoolId);
    });
    deleteConversation();

    const response: StudentAiTutorEmptyResponse = {
      status: "success",
      data: null,
    };
    res.json(response);
  }),
);

export default router;
