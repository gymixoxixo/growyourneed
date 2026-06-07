import { GoogleGenAI } from "@google/genai";
import { Response, Router } from "express";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import config from "../config";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { uploadDocument } from "../middleware/upload";
import * as conciergeProvider from "../services/concierge-provider";
import { validate } from "../middleware/validate";
import type { AvgRow, ConversationRow, CountCRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import logger from "../utils/logger";
import { getOwnershipScope, isIndividualRole } from "../utils/ownership";
import { canExtract, extractText } from "../utils/text-extractor";
import type { Citation, SearchResult } from "../utils/vector-engine";
import {
  buildCitations,
  calculateConfidence,
  getKnowledgeStats,
  ingestDocument,
  semanticSearch,
} from "../utils/vector-engine";
import {
  chatSchema,
  conciergeDocumentParamsSchema,
  conciergeEmptyRequestSchema,
  conversationParamsSchema,
  conversationSchema,
  conversationUpdateSchema,
  feedbackSchema,
  ingestDocSchema,
} from "../validations";

const router = Router();

const getConciergeScope = (req: AuthRequest) => {
  const ownership = getOwnershipScope(req.user);
  if (!ownership.scopeId) {
    throw new AppError("Missing ownership scope", 400);
  }

  return {
    ownership,
    scopeId: ownership.scopeId,
    schoolId: ownership.schoolId,
    scopeColumn: isIndividualRole(req.user.role)
      ? ("individual_account_id" as const)
      : ("school_id" as const),
    individualAccountId: ownership.individualAccountId,
  };
};

// ── AI provider helpers ─────────────────────────────

type ConciergeScope = ReturnType<typeof getConciergeScope>;

const assertConversationBelongsToScope = (
  conversationId: string,
  req: AuthRequest,
  scope: ConciergeScope,
) => {
  const conversation = db
    .prepare(
      `SELECT id
       FROM conversations
       WHERE id = ? AND user_id = ? AND ${scope.scopeColumn} = ?`,
    )
    .get(conversationId, req.user.id, scope.scopeId) as
    | { id: string }
    | undefined;

  if (!conversation) {
    throw new AppError("Conversation not found", 404);
  }
};

function buildPrompt(
  context: string,
  historyContext: string,
  message: string,
  citations: Citation[],
  audience: "school" | "individual",
): string {
  const parts: string[] = [
    audience === "individual"
      ? "You are a personal workspace assistant for one direct customer. Keep answers under 150 words. Be direct. Use markdown. Cite sources as [1]. If no context is provided, say you do not have that information in this workspace yet and suggest adding a note, file, or training source."
      : "You are a school assistant. Keep answers under 150 words. Be direct. Use markdown. Cite sources as [1]. If no context is provided, say you don't have that information and suggest asking an administrator.",
  ];

  if (context) parts.push(`Context:\n${context}`);
  if (historyContext) parts.push(`Recent chat:\n${historyContext}`);
  parts.push(`Question: ${message}\n\nAnswer (brief):`);

  return parts.join("\n\n");
}

async function generateWithGemini(prompt: string): Promise<string> {
  const genAI = new GoogleGenAI({ apiKey: config.geminiApiKey });
  const result = await genAI.models.generateContent({
    model: "gemini-1.5-flash",
    contents: prompt,
  });
  return result.text ?? "";
}

async function* streamWithGemini(prompt: string): AsyncGenerator<string> {
  const genAI = new GoogleGenAI({ apiKey: config.geminiApiKey });
  const result = await genAI.models.generateContentStream({
    model: "gemini-1.5-flash",
    contents: prompt,
  });
  for await (const chunk of result) {
    const text = chunk.text;
    if (text) yield text;
  }
}

async function generateWithOllama(prompt: string): Promise<string> {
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
        options: {
          num_predict: 256,
          temperature: 0.4,
          top_p: 0.9,
          num_ctx: 1536,
        },
        keep_alive: "10m",
      }),
      signal: controller.signal,
    });
    if (!res.ok)
      throw new Error(`Ollama error: ${res.status} ${res.statusText}`);
    const json = await res.json();
    return json.response;
  } finally {
    clearTimeout(timer);
  }
}

async function* streamWithOllama(
  prompt: string,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120_000);
  // Chain external abort signal
  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }
  try {
    const res = await fetch(`${config.ollamaBaseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.ollamaModel,
        prompt,
        stream: true,
        options: {
          num_predict: 256,
          temperature: 0.4,
          top_p: 0.9,
          num_ctx: 1536,
        },
        keep_alive: "10m",
      }),
      signal: controller.signal,
    });
    if (!res.ok)
      throw new Error(`Ollama error: ${res.status} ${res.statusText}`);
    if (!res.body) throw new Error("Ollama returned no body");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const json = JSON.parse(line);
        if (json.response) yield json.response;
      }
    }
    if (buffer.trim()) {
      const json = JSON.parse(buffer);
      if (json.response) yield json.response;
    }
  } finally {
    clearTimeout(timer);
  }
}

/** Generate a complete response using the configured AI provider */
async function aiGenerate(prompt: string): Promise<string> {
  if (config.aiProvider === "gemini") return generateWithGemini(prompt);
  return generateWithOllama(prompt);
}

/** Stream a response token-by-token using the configured AI provider */
function aiStream(
  prompt: string,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  if (config.aiProvider === "gemini") return streamWithGemini(prompt);
  return streamWithOllama(prompt, signal);
}

// ── Conversations ───────────────────────────────────

// List conversations for current user
router.get(
  "/conversations",
  protect,
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const data = db
      .prepare(
        `SELECT id, user_id, title, school_id, individual_account_id, created_at, updated_at
         FROM conversations
         WHERE user_id = ? AND ${scope.scopeColumn} = ?
         ORDER BY updated_at DESC`,
      )
      .all(req.user.id, scope.scopeId);
    res.json({ status: "success", data });
  }),
);

// Get messages for a conversation (includes metadata)
router.get(
  "/conversations/:id/messages",
  protect,
  validate(conversationParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const conv = db
      .prepare(
        `SELECT id, user_id, title, school_id, individual_account_id, created_at, updated_at
         FROM conversations
         WHERE id = ? AND user_id = ? AND ${scope.scopeColumn} = ?`,
      )
      .get(req.params.id, req.user.id, scope.scopeId);
    if (!conv)
      return res
        .status(404)
        .json({ status: "error", message: "Conversation not found" });
    const messages = db
      .prepare(
        `SELECT id, role, content, confidence_json, citations_json, search_method, attachment_json, created_at
         FROM chat_messages
         WHERE conversation_id = ? AND ${scope.scopeColumn} = ?
         ORDER BY created_at ASC`,
      )
      .all(req.params.id, scope.scopeId);
    res.json({ status: "success", data: messages });
  }),
);

// Create a new conversation
router.post(
  "/conversations",
  protect,
  validate(conversationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const id = uuidv4();
    db.prepare(
      "INSERT INTO conversations (id, user_id, title, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?)",
    ).run(
      id,
      req.user.id,
      req.body.title || "New Chat",
      scope.schoolId,
      scope.individualAccountId,
    );
    const conv = db
      .prepare(
        "SELECT id, user_id, title, school_id, individual_account_id, created_at, updated_at FROM conversations WHERE id = ?",
      )
      .get(id);
    res.status(201).json({ status: "success", data: conv });
  }),
);

// Delete a conversation
router.delete(
  "/conversations/:id",
  protect,
  validate(conversationParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    assertConversationBelongsToScope(req.params.id, req, scope);

    const deleteConversation = db.transaction(() => {
      db.prepare(
        `DELETE FROM chat_messages WHERE conversation_id = ? AND ${scope.scopeColumn} = ?`,
      ).run(req.params.id, scope.scopeId);
      db.prepare(
        `DELETE FROM conversations WHERE id = ? AND user_id = ? AND ${scope.scopeColumn} = ?`,
      ).run(req.params.id, req.user.id, scope.scopeId);
    });

    deleteConversation();
    res.json({ status: "success" });
  }),
);

// Rename a conversation
router.put(
  "/conversations/:id",
  protect,
  validate(conversationUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const conv = db
      .prepare(
        `SELECT id FROM conversations WHERE id = ? AND user_id = ? AND ${scope.scopeColumn} = ?`,
      )
      .get(req.params.id, req.user.id, scope.scopeId);
    if (!conv)
      return res
        .status(404)
        .json({ status: "error", message: "Conversation not found" });
    db.prepare(
      `UPDATE conversations
       SET title = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND ${scope.scopeColumn} = ?`,
    ).run(req.body.title || "Untitled", req.params.id, scope.scopeId);
    const updated = db
      .prepare(
        `SELECT id, user_id, title, school_id, individual_account_id, created_at, updated_at
         FROM conversations
         WHERE id = ? AND ${scope.scopeColumn} = ?`,
      )
      .get(req.params.id, scope.scopeId);
    res.json({ status: "success", data: updated });
  }),
);

// Export a conversation (all messages)
router.get(
  "/conversations/:id/export",
  protect,
  validate(conversationParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const conv = db
      .prepare(
        `SELECT id, user_id, title, school_id, individual_account_id, created_at, updated_at
         FROM conversations
         WHERE id = ? AND user_id = ? AND ${scope.scopeColumn} = ?`,
      )
      .get(req.params.id, req.user.id, scope.scopeId) as
      | ConversationRow
      | undefined;
    if (!conv)
      return res
        .status(404)
        .json({ status: "error", message: "Conversation not found" });
    const messages = db
      .prepare(
        `SELECT role, content, created_at
         FROM chat_messages
         WHERE conversation_id = ? AND ${scope.scopeColumn} = ?
         ORDER BY created_at ASC`,
      )
      .all(req.params.id, scope.scopeId);
    res.json({ status: "success", data: { conversation: conv, messages } });
  }),
);

// ── Documents ───────────────────────────────────

// Get all ingested documents
router.get(
  "/documents",
  protect,
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const docs = db
      .prepare(
        `SELECT id, title, type, created_at FROM documents WHERE ${scope.scopeColumn} = ?`,
      )
      .all(scope.scopeId);
    res.json({ status: "success", data: docs });
  }),
);

// Delete a document
router.delete(
  "/documents/:id",
  protect,
  restrictTo("admin", "individual"),
  validate(conciergeDocumentParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    db.prepare(`DELETE FROM documents WHERE id = ? AND ${scope.scopeColumn} = ?`).run(
      req.params.id,
      scope.scopeId,
    );
    res.json({ status: "success" });
  }),
);

// Endpoint to "ingest" a document (store + chunk + embed)
router.post(
  "/ingest",
  protect,
  restrictTo("admin", "individual"),
  validate(ingestDocSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const { title, content, type } = req.body;
    const id = uuidv4();

    db.prepare(
      "INSERT INTO documents (id, title, content, type, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      title,
      content,
      type || "general",
      scope.schoolId,
      scope.individualAccountId,
    );

    // Chunk and embed the document
    const result = await ingestDocument(id, content, scope.scopeId);

    res.status(201).json({
      status: "success",
      data: {
        id,
        title,
        chunkCount: result.chunkCount,
        embeddedCount: result.embeddedCount,
      },
    });
  }),
);

// Upload a file, extract text, and ingest into knowledge base
router.post(
  "/ingest/file",
  protect,
  restrictTo("admin", "individual"),
  uploadDocument.single("file"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    if (!req.file) throw new AppError("No file uploaded.", 400);

    const file = req.file as Express.Multer.File;
    const originalName = file.originalname;

    if (!canExtract(originalName)) {
      // Clean up the uploaded file
      fs.unlinkSync(file.path);
      throw new AppError(
        `Cannot extract text from "${originalName}". Supported: PDF, DOCX, DOC, TXT, CSV, MD.`,
        400,
      );
    }

    const extraction = await extractText(file.path);

    if (!extraction.text || extraction.text.length < 10) {
      fs.unlinkSync(file.path);
      throw new AppError(
        "Could not extract meaningful text from the uploaded file.",
        400,
      );
    }

    const title = req.body.title || originalName.replace(/\.[^.]+$/, "");
    const type = req.body.type || "document";
    const id = uuidv4();

    db.prepare(
      "INSERT INTO documents (id, title, content, type, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      title,
      extraction.text,
      type,
      scope.schoolId,
      scope.individualAccountId,
    );

    const result = await ingestDocument(id, extraction.text, scope.scopeId);

    res.status(201).json({
      status: "success",
      data: {
        id,
        title,
        wordCount: extraction.wordCount,
        pageCount: extraction.pageCount,
        chunkCount: result.chunkCount,
        embeddedCount: result.embeddedCount,
      },
    });
  }),
);

// ── AI Provider info ────────────────────────────────

router.get(
  "/provider",
  protect,
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await conciergeProvider.probeConciergeProvider();
    res.json({
      status: "success",
      data,
    });
  }),
);

router.post(
  "/provider/start",
  protect,
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await conciergeProvider.startConciergeProvider();
    res.json({
      status: "success",
      data,
    });
  }),
);

// ── Knowledge Base Stats ────────────────────────────

router.get(
  "/knowledge/stats",
  protect,
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const stats = getKnowledgeStats(scope.scopeId);
    res.json({ status: "success", data: stats });
  }),
);

// ── Chat with RAG ───────────────────────────────────

/** Shared: prepare a conversation, save user message, build RAG prompt with hybrid vector search */
async function prepareChatContext(
  req: AuthRequest,
  message: string,
  conversationId?: string,
) {
  const scope = getConciergeScope(req);
  let convId = conversationId;
  if (!convId) {
    convId = uuidv4();
    const title =
      message.length > 50 ? message.substring(0, 50) + "..." : message;
    db.prepare(
      "INSERT INTO conversations (id, user_id, title, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?)",
    ).run(
      convId,
      req.user.id,
      title,
      scope.schoolId,
      scope.individualAccountId,
    );
  } else {
    assertConversationBelongsToScope(convId, req, scope);
  }

  const userMsgId = uuidv4();
  db.prepare(
    "INSERT INTO chat_messages (id, conversation_id, role, content, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(
    userMsgId,
    convId,
    "user",
    message,
    scope.schoolId,
    scope.individualAccountId,
  );

  const history = db
    .prepare(
      `SELECT role, content
       FROM chat_messages
       WHERE conversation_id = ? AND ${scope.scopeColumn} = ?
       ORDER BY created_at DESC LIMIT 4`,
    )
    .all(convId, scope.scopeId) as { role: string; content: string }[];
  const historyContext = history
    .reverse()
    .map((m) => `${m.role}: ${m.content.substring(0, 300)}`)
    .join("\n");

  // Fast hybrid search — skip query expansion and reranking for real-time chat
  // Skip entirely if no knowledge base has been indexed yet
  const { embeddedChunks } = getKnowledgeStats(scope.scopeId);
  let searchResults: SearchResult[] = [];
  if (embeddedChunks > 0) {
    try {
      searchResults = await semanticSearch(message, scope.scopeId, 3, {
        useQueryExpansion: false,
        useHybrid: true,
        useReranking: false,
        includeMetadata: false,
      });
    } catch (error) {
      logger.warn("Semantic search failed during concierge chat", {
        error: error instanceof Error ? error.message : String(error),
        scopeId: scope.scopeId,
      });
    }
  }

  // Build citations from search results
  const citations = buildCitations(searchResults);

  // Calculate confidence
  const confidence = calculateConfidence(searchResults, message);

  const context =
    searchResults.length > 0
      ? searchResults
          .map((r, i) => `[${i + 1}] ${r.content.substring(0, 500)}`)
          .join("\n\n")
      : "";

  const prompt = buildPrompt(
    context,
    historyContext,
    message,
    citations,
    isIndividualRole(req.user.role) ? "individual" : "school",
  );

  return {
    convId,
    context,
    prompt,
    searchResults,
    citations,
    confidence,
    userMsgId,
  };
}

router.post(
  "/chat",
  protect,
  validate(chatSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    await conciergeProvider.assertConciergeChatReady();
    const scope = getConciergeScope(req);
    const { message, conversationId } = req.body;
    const { convId, context, prompt, searchResults, citations, confidence } =
      await prepareChatContext(req, message, conversationId);

    let reply: string;
    try {
      reply = await aiGenerate(prompt);
    } catch (error) {
      logger.error("AI Error:", {
        error: error instanceof Error ? error.message : String(error),
      });
      // If we have context from the knowledge base, provide it; otherwise 503
      if (context) {
        reply =
          "I'm currently having trouble reaching my AI core, but I found some relevant information: " +
          context.substring(0, 500) +
          "...";
      } else {
        return res.status(503).json({
          status: "error",
          message:
            "AI service is temporarily unavailable. Please try again later.",
        });
      }
    }

    const assistMsgId = uuidv4();
    db.prepare(
      "INSERT INTO chat_messages (id, conversation_id, role, content, school_id, individual_account_id, confidence_json, citations_json, search_method) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      assistMsgId,
      convId,
      "assistant",
      reply,
      scope.schoolId,
      scope.individualAccountId,
      JSON.stringify(confidence),
      JSON.stringify(citations),
      searchResults[0]?.searchMethod || "none",
    );
    db.prepare(
      `UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND ${scope.scopeColumn} = ?`,
    ).run(convId, scope.scopeId);

    res.json({
      status: "success",
      reply,
      conversationId: convId,
      messageId: assistMsgId,
      confidence,
      citations,
      searchMethod: searchResults[0]?.searchMethod || "none",
    });
  }),
);

// ── Streaming Chat (SSE) ────────────────────────────

router.post(
  "/chat/stream",
  protect,
  validate(chatSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    await conciergeProvider.assertConciergeChatReady();
    const scope = getConciergeScope(req);
    const { message, conversationId } = req.body;
    const { convId, prompt, searchResults, citations, confidence } =
      await prepareChatContext(req, message, conversationId);

    // Abort controller for client disconnect
    const abortController = new AbortController();
    let clientDisconnected = false;

    res.on("close", () => {
      clientDisconnected = true;
      abortController.abort();
    });

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Conversation-Id": convId,
    });

    // Send metadata first (citations, confidence, search method)
    res.write(
      `data: ${JSON.stringify({
        type: "meta",
        conversationId: convId,
        confidence,
        citations,
        searchMethod: searchResults[0]?.searchMethod || "none",
      })}\n\n`,
    );

    let fullReply = "";

    try {
      for await (const text of aiStream(prompt, abortController.signal)) {
        if (clientDisconnected) break;
        fullReply += text;
        const ok = res.write(
          `data: ${JSON.stringify({ type: "chunk", text })}\n\n`,
        );
        // Backpressure: if buffer is full, wait for drain
        if (!ok && !clientDisconnected) {
          await new Promise<void>((resolve) => res.once("drain", resolve));
        }
      }
    } catch (error) {
      if (clientDisconnected) {
        // Client left, just save what we have
      } else {
        logger.error("AI Streaming Error:", {
          error: error instanceof Error ? error.message : String(error),
        });
        fullReply =
          "I'm currently having trouble reaching my AI core. Please try again later.";
        res.write(
          `data: ${JSON.stringify({ type: "chunk", text: fullReply })}\n\n`,
        );
      }
    }

    // Save the message even if client disconnected (so conversation is consistent)
    const assistMsgId = uuidv4();
    if (fullReply) {
      db.prepare(
        "INSERT INTO chat_messages (id, conversation_id, role, content, school_id, individual_account_id, confidence_json, citations_json, search_method) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).run(
        assistMsgId,
        convId,
        "assistant",
        fullReply,
        scope.schoolId,
        scope.individualAccountId,
        JSON.stringify(confidence),
        JSON.stringify(citations),
        searchResults[0]?.searchMethod || "none",
      );
      db.prepare(
        `UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND ${scope.scopeColumn} = ?`,
      ).run(convId, scope.scopeId);
    }

    if (!clientDisconnected) {
      res.write(
        `data: ${JSON.stringify({ type: "done", messageId: assistMsgId })}\n\n`,
      );
      res.end();
    }
  }),
);

// ── Streaming Chat with File Attachment (SSE) ───────

interface AttachmentMeta {
  name: string;
  type: string;
  size: number;
  url: string;
  extractedPreview?: string;
}

router.post(
  "/chat/stream-with-file",
  protect,
  uploadDocument.single("file"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const message: string = (req.body.message || "").trim();
    const rawConvId: string | undefined = req.body.conversationId || undefined;

    const file = req.file;
    if (!file) throw new AppError("No file uploaded", 400);

    try {
      await conciergeProvider.assertConciergeChatReady();
    } catch (error) {
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
      throw error;
    }

    // Build attachment meta
    const fileUrl = `/uploads/documents/${file.filename}`;
    const attachmentMeta: AttachmentMeta = {
      name: file.originalname,
      type: file.mimetype,
      size: file.size,
      url: fileUrl,
    };

    // Extract text from supported file types
    let extractedText = "";
    const isImage = file.mimetype.startsWith("image/");
    if (!isImage && canExtract(file.originalname)) {
      try {
        const result = await extractText(file.path);
        extractedText = result.text;
        // Keep a preview for the attachment display
        attachmentMeta.extractedPreview = extractedText.substring(0, 200);
      } catch (err) {
        logger.warn("Text extraction failed for attachment:", {
          file: file.originalname,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    // For images, describe them in the prompt
    const fileContext = isImage
      ? `[The user attached an image file: "${file.originalname}" (${(file.size / 1024).toFixed(1)} KB). Acknowledge the image and respond helpfully based on the user's message.]`
      : extractedText
        ? `[The user attached a file: "${file.originalname}". Here is the extracted content (${extractedText.split(/\s+/).length} words):\n---\n${extractedText.substring(0, 4000)}\n---\nUse this content to answer the user's question.]`
        : `[The user attached a file: "${file.originalname}" (${file.mimetype}, ${(file.size / 1024).toFixed(1)} KB). The file content could not be extracted. Acknowledge the attachment.]`;

    // Combine user message with file context
    const fullMessage = message
      ? `${message}\n\n${fileContext}`
      : `Please analyze this file.\n\n${fileContext}`;

    // Use the normal chat context pipeline
    const { convId, prompt, searchResults, citations, confidence, userMsgId } =
      await prepareChatContext(req, fullMessage, rawConvId);

    // Update the user message with attachment metadata
    db.prepare("UPDATE chat_messages SET attachment_json = ? WHERE id = ?").run(
      JSON.stringify(attachmentMeta),
      userMsgId,
    );

    // SSE streaming (same as /chat/stream)
    const abortController = new AbortController();
    let clientDisconnected = false;
    res.on("close", () => {
      clientDisconnected = true;
      abortController.abort();
    });

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Conversation-Id": convId,
    });

    res.write(
      `data: ${JSON.stringify({
        type: "meta",
        conversationId: convId,
        confidence,
        citations,
        searchMethod: searchResults[0]?.searchMethod || "none",
        attachment: attachmentMeta,
      })}\n\n`,
    );

    let fullReply = "";

    try {
      for await (const text of aiStream(prompt, abortController.signal)) {
        if (clientDisconnected) break;
        fullReply += text;
        const ok = res.write(
          `data: ${JSON.stringify({ type: "chunk", text })}\n\n`,
        );
        if (!ok && !clientDisconnected) {
          await new Promise<void>((resolve) => res.once("drain", resolve));
        }
      }
    } catch (error) {
      if (clientDisconnected) {
        // Client left
      } else {
        logger.error("AI Streaming Error (with file):", {
          error: error instanceof Error ? error.message : String(error),
        });
        fullReply =
          "I'm currently having trouble reaching my AI core. Please try again later.";
        res.write(
          `data: ${JSON.stringify({ type: "chunk", text: fullReply })}\n\n`,
        );
      }
    }

    const assistMsgId = uuidv4();
    if (fullReply) {
      db.prepare(
        "INSERT INTO chat_messages (id, conversation_id, role, content, school_id, individual_account_id, confidence_json, citations_json, search_method) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).run(
        assistMsgId,
        convId,
        "assistant",
        fullReply,
        scope.schoolId,
        scope.individualAccountId,
        JSON.stringify(confidence),
        JSON.stringify(citations),
        searchResults[0]?.searchMethod || "none",
      );
      db.prepare(
        `UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND ${scope.scopeColumn} = ?`,
      ).run(convId, scope.scopeId);
    }

    if (!clientDisconnected) {
      res.write(
        `data: ${JSON.stringify({ type: "done", messageId: assistMsgId })}\n\n`,
      );
      res.end();
    }
  }),
);

// ── Feedback ────────────────────────────────────────

// Submit feedback for a message (thumbs up/down)
router.post(
  "/feedback",
  protect,
  validate(feedbackSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const { messageId, conversationId, rating, comment } = req.body;

    const id = uuidv4();
    db.prepare(
      "INSERT INTO chat_feedback (id, message_id, conversation_id, user_id, school_id, individual_account_id, rating, comment) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      messageId,
      conversationId || null,
      req.user.id,
      scope.schoolId,
      scope.individualAccountId,
      rating,
      comment || null,
    );

    res.status(201).json({ status: "success", data: { id } });
  }),
);

// Get feedback stats
router.get(
  "/feedback/stats",
  protect,
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const total = (
      db
        .prepare(`SELECT COUNT(*) as c FROM chat_feedback WHERE ${scope.scopeColumn} = ?`)
        .get(scope.scopeId) as CountCRow
    ).c;
    const thumbsUp = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM chat_feedback WHERE ${scope.scopeColumn} = ? AND rating = 'up'`,
        )
        .get(scope.scopeId) as CountCRow
    ).c;
    const thumbsDown = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM chat_feedback WHERE ${scope.scopeColumn} = ? AND rating = 'down'`,
        )
        .get(scope.scopeId) as CountCRow
    ).c;
    const satisfaction = total > 0 ? Math.round((thumbsUp / total) * 100) : 0;

    res.json({
      status: "success",
      data: { total, thumbsUp, thumbsDown, satisfaction },
    });
  }),
);

// ── Knowledge Entities ──────────────────────────────

// Get extracted entities
router.get(
  "/knowledge/entities",
  protect,
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const entities = db
      .prepare(
        `SELECT id, name, entity_type, description, mentions, school_id, individual_account_id, created_at
         FROM knowledge_entities
         WHERE ${scope.scopeColumn} = ?
         ORDER BY mentions DESC LIMIT 100`,
      )
      .all(scope.scopeId);
    res.json({ status: "success", data: entities });
  }),
);

// Get entity relations for knowledge graph
router.get(
  "/knowledge/graph",
  protect,
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const entities = db
      .prepare(
        `SELECT id, name, entity_type, description, mentions
         FROM knowledge_entities
         WHERE ${scope.scopeColumn} = ?
         ORDER BY mentions DESC LIMIT 50`,
      )
      .all(scope.scopeId);

    const relations = db
      .prepare(
        `SELECT
           er.id,
           er.source_entity_id,
           er.target_entity_id,
           er.relation_type,
           COALESCE(er.confidence, 1.0) as weight,
           er.school_id,
           er.individual_account_id,
           ke1.name as source_name,
           ke2.name as target_name
         FROM entity_relations er
         JOIN knowledge_entities ke1 ON er.source_entity_id = ke1.id
         JOIN knowledge_entities ke2 ON er.target_entity_id = ke2.id
         WHERE er.${scope.scopeColumn} = ?`,
      )
      .all(scope.scopeId);

    res.json({ status: "success", data: { entities, relations } });
  }),
);

// ── Search Analytics ────────────────────────────────

router.get(
  "/knowledge/analytics",
  protect,
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const recent = db
      .prepare(
        `SELECT id, query, response_time_ms, top_score, results_count as result_count, search_method, school_id, individual_account_id, created_at
         FROM search_analytics
         WHERE ${scope.scopeColumn} = ?
         ORDER BY created_at DESC LIMIT 50`,
      )
      .all(scope.scopeId);

    const avgTime =
      (
        db
          .prepare(
            `SELECT AVG(response_time_ms) as avg FROM search_analytics WHERE ${scope.scopeColumn} = ?`,
          )
          .get(scope.scopeId) as AvgRow | undefined
      )?.avg || 0;
    const avgScore =
      (
        db
          .prepare(
            `SELECT AVG(top_score) as avg FROM search_analytics WHERE ${scope.scopeColumn} = ?`,
          )
          .get(scope.scopeId) as AvgRow | undefined
      )?.avg || 0;
    const totalSearches = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM search_analytics WHERE ${scope.scopeColumn} = ?`,
        )
        .get(scope.scopeId) as CountCRow
    ).c;

    res.json({
      status: "success",
      data: {
        recent,
        summary: {
          avgResponseTimeMs: Math.round(avgTime),
          avgTopScore: Math.round(avgScore * 100),
          totalSearches,
        },
      },
    });
  }),
);

export default router;
