import fs from "node:fs";
import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { knex, qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { uploadDocument } from "../middleware/upload";
import { validate } from "../middleware/validate";
import * as conciergeProvider from "../services/concierge-provider";
import { generateConciergeResponse, streamConciergeResponse } from "../services/concierge-runtime";
import type { ConversationRow } from "../types/db-rows";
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

interface IdRow {
  id: string;
}

interface NumericCountRow {
  c: number | string | null;
}

interface NumericAvgRow {
  avg: number | string | null;
}

interface ChatMessageRow {
  id: string;
  role: string;
  content: string;
  confidence_json: string | null;
  citations_json: string | null;
  search_method: string | null;
  attachment_json: string | null;
  created_at: string;
}

interface ExportMessageRow {
  role: string;
  content: string;
  created_at: string;
}

interface DocumentListRow {
  id: string;
  title: string;
  type: string;
  created_at: string;
}

interface KnowledgeEntityRow {
  id: string;
  name: string;
  entity_type: string;
  description: string | null;
  mentions: number;
  school_id?: string | null;
  individual_account_id?: string | null;
  created_at?: string;
}

interface KnowledgeRelationRow {
  id: string;
  source_entity_id: string;
  target_entity_id: string;
  relation_type: string;
  weight: number;
  school_id: string | null;
  individual_account_id: string | null;
  source_name: string;
  target_name: string;
}

interface SearchAnalyticsRow {
  id: string;
  query: string;
  response_time_ms: number | null;
  top_score: number | null;
  result_count: number;
  search_method: string | null;
  school_id: string | null;
  individual_account_id: string | null;
  created_at: string;
}

interface ChatHistoryRow {
  role: string;
  content: string;
}

interface PromptInput {
  context: string;
  historyContext: string;
  message: string;
  audience: "school" | "individual";
}

type ConciergeConfidence = ReturnType<typeof calculateConfidence>;

interface PreparedChatContext {
  convId: string;
  context: string;
  prompt: string;
  searchResults: SearchResult[];
  citations: Citation[];
  confidence: ConciergeConfidence;
  userMsgId: string;
}

interface SseSession {
  signal: AbortSignal;
  isDisconnected: () => boolean;
}

interface AssistantMessageInput {
  scope: ConciergeScope;
  convId: string;
  content: string;
  confidence: ConciergeConfidence;
  citations: Citation[];
  method: string;
}

interface StreamedAssistantResponseInput {
  res: Response;
  scope: ConciergeScope;
  convId: string;
  prompt: string;
  searchResults: SearchResult[];
  citations: Citation[];
  confidence: ConciergeConfidence;
  errorLogLabel: string;
  metaExtra?: object;
}

interface AttachmentMeta {
  name: string;
  type: string;
  size: number;
  url: string;
  extractedPreview?: string;
}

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

function numericCount(row: NumericCountRow | undefined): number {
  const value = Number(row?.c ?? 0);
  if (!Number.isFinite(value)) {
    throw new AppError("Concierge count could not be calculated", 500);
  }
  return value;
}

function numericAverage(row: NumericAvgRow | undefined): number {
  const value = Number(row?.avg ?? 0);
  if (!Number.isFinite(value)) {
    throw new AppError("Concierge analytics could not be calculated", 500);
  }
  return value;
}

const assertConversationBelongsToScope = async (
  conversationId: string,
  req: AuthRequest,
  scope: ConciergeScope,
): Promise<void> => {
  const conversation = await qGet<IdRow>(
    `SELECT id
       FROM conversations
       WHERE id = ? AND user_id = ? AND ${scope.scopeColumn} = ?`,
    [conversationId, req.user.id, scope.scopeId],
  );

  if (!conversation) {
    throw new AppError("Conversation not found", 404);
  }
};

function buildPrompt({ context, historyContext, message, audience }: PromptInput): string {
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

function searchMethod(searchResults: SearchResult[]): string {
  return searchResults[0]?.searchMethod || "none";
}

async function saveAssistantMessage({
  scope,
  convId,
  content,
  confidence,
  citations,
  method,
}: AssistantMessageInput): Promise<string> {
  const assistMsgId = uuidv4();
  await qRun(
    "INSERT INTO chat_messages (id, conversation_id, role, content, school_id, individual_account_id, confidence_json, citations_json, search_method) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      assistMsgId,
      convId,
      "assistant",
      content,
      scope.schoolId,
      scope.individualAccountId,
      JSON.stringify(confidence),
      JSON.stringify(citations),
      method,
    ],
  );
  await qRun(
    `UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND ${scope.scopeColumn} = ?`,
    [convId, scope.scopeId],
  );
  return assistMsgId;
}

function createSseSession(res: Response): SseSession {
  const abortController = new AbortController();
  let clientDisconnected = false;
  res.on("close", () => {
    clientDisconnected = true;
    abortController.abort();
  });
  return {
    signal: abortController.signal,
    isDisconnected: () => clientDisconnected,
  };
}

function writeSseEvent(res: Response, payload: object): void {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function startSseResponse(res: Response, convId: string): void {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Conversation-Id": convId,
  });
}

async function streamReplyToResponse(
  prompt: string,
  res: Response,
  session: SseSession,
  errorLogLabel: string,
): Promise<string> {
  let fullReply = "";
  try {
    for await (const text of streamConciergeResponse(prompt, session.signal)) {
      if (session.isDisconnected()) break;
      fullReply += text;
      const ok = res.write(`data: ${JSON.stringify({ type: "chunk", text })}\n\n`);
      if (!(ok || session.isDisconnected())) {
        await new Promise<void>((resolve) => res.once("drain", resolve));
      }
    }
  } catch (error) {
    if (!session.isDisconnected()) {
      logger.error(errorLogLabel, {
        error: error instanceof Error ? error.message : String(error),
      });
      fullReply = "I'm currently having trouble reaching my AI core. Please try again later.";
      writeSseEvent(res, { type: "chunk", text: fullReply });
    }
  }
  return fullReply;
}

async function sendStreamedAssistantResponse({
  res,
  scope,
  convId,
  prompt,
  searchResults,
  citations,
  confidence,
  errorLogLabel,
  metaExtra,
}: StreamedAssistantResponseInput): Promise<void> {
  const method = searchMethod(searchResults);
  const session = createSseSession(res);
  startSseResponse(res, convId);
  writeSseEvent(res, {
    type: "meta",
    conversationId: convId,
    confidence,
    citations,
    searchMethod: method,
    ...metaExtra,
  });

  const fullReply = await streamReplyToResponse(prompt, res, session, errorLogLabel);
  const messageId = fullReply
    ? await saveAssistantMessage({
        scope,
        convId,
        content: fullReply,
        confidence,
        citations,
        method,
      })
    : uuidv4();

  if (!session.isDisconnected()) {
    writeSseEvent(res, { type: "done", messageId });
    res.end();
  }
}

function requireUploadedDocumentFile(req: AuthRequest): Express.Multer.File {
  const file = req.file;
  if (!file) {
    throw new AppError("No file uploaded", 400);
  }
  return file;
}

async function assertFileChatReady(file: Express.Multer.File): Promise<void> {
  try {
    await conciergeProvider.assertConciergeChatReady();
  } catch (error) {
    if (fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    throw error;
  }
}

function buildAttachmentMeta(file: Express.Multer.File): AttachmentMeta {
  return {
    name: file.originalname,
    type: file.mimetype,
    size: file.size,
    url: `/uploads/documents/${file.filename}`,
  };
}

async function buildAttachmentFileContext(
  file: Express.Multer.File,
  attachmentMeta: AttachmentMeta,
): Promise<string> {
  const isImage = file.mimetype.startsWith("image/");
  if (isImage) {
    return `[The user attached an image file: "${file.originalname}" (${(file.size / 1024).toFixed(1)} KB). Acknowledge the image and respond helpfully based on the user's message.]`;
  }

  if (!canExtract(file.originalname)) {
    return `[The user attached a file: "${file.originalname}" (${file.mimetype}, ${(file.size / 1024).toFixed(1)} KB). The file content could not be extracted. Acknowledge the attachment.]`;
  }

  try {
    const result = await extractText(file.path);
    attachmentMeta.extractedPreview = result.text.substring(0, 200);
    const wordCount = result.text.split(/\s+/).length;
    return `[The user attached a file: "${file.originalname}". Here is the extracted content (${wordCount} words):\n---\n${result.text.substring(0, 4000)}\n---\nUse this content to answer the user's question.]`;
  } catch (error) {
    logger.warn("Text extraction failed for attachment:", {
      file: file.originalname,
      error: error instanceof Error ? error.message : String(error),
    });
    return `[The user attached a file: "${file.originalname}" (${file.mimetype}, ${(file.size / 1024).toFixed(1)} KB). The file content could not be extracted. Acknowledge the attachment.]`;
  }
}

function buildFullAttachmentMessage(message: string, fileContext: string): string {
  return message ? `${message}\n\n${fileContext}` : `Please analyze this file.\n\n${fileContext}`;
}

// ── Conversations ───────────────────────────────────

// List conversations for current user
router.get(
  "/conversations",
  protect,
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const data = await qAll<ConversationRow>(
      `SELECT id, user_id, title, school_id, individual_account_id, created_at, updated_at
         FROM conversations
         WHERE user_id = ? AND ${scope.scopeColumn} = ?
         ORDER BY updated_at DESC`,
      [req.user.id, scope.scopeId],
    );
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
    const conv = await qGet<ConversationRow>(
      `SELECT id, user_id, title, school_id, individual_account_id, created_at, updated_at
         FROM conversations
         WHERE id = ? AND user_id = ? AND ${scope.scopeColumn} = ?`,
      [req.params.id, req.user.id, scope.scopeId],
    );
    if (!conv) return res.status(404).json({ status: "error", message: "Conversation not found" });
    const messages = await qAll<ChatMessageRow>(
      `SELECT id, role, content, confidence_json, citations_json, search_method, attachment_json, created_at
         FROM chat_messages
         WHERE conversation_id = ? AND ${scope.scopeColumn} = ?
         ORDER BY created_at ASC`,
      [req.params.id, scope.scopeId],
    );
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
    await qRun(
      "INSERT INTO conversations (id, user_id, title, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?)",
      [id, req.user.id, req.body.title || "New Chat", scope.schoolId, scope.individualAccountId],
    );
    const conv = await qGet<ConversationRow>(
      "SELECT id, user_id, title, school_id, individual_account_id, created_at, updated_at FROM conversations WHERE id = ?",
      [id],
    );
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
    await assertConversationBelongsToScope(req.params.id, req, scope);

    await knex.transaction(async (trx) => {
      await trx.raw(
        `DELETE FROM chat_messages WHERE conversation_id = ? AND ${scope.scopeColumn} = ?`,
        [req.params.id, scope.scopeId],
      );
      await trx.raw(
        `DELETE FROM conversations WHERE id = ? AND user_id = ? AND ${scope.scopeColumn} = ?`,
        [req.params.id, req.user.id, scope.scopeId],
      );
    });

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
    const conv = await qGet<IdRow>(
      `SELECT id FROM conversations WHERE id = ? AND user_id = ? AND ${scope.scopeColumn} = ?`,
      [req.params.id, req.user.id, scope.scopeId],
    );
    if (!conv) return res.status(404).json({ status: "error", message: "Conversation not found" });
    await qRun(
      `UPDATE conversations
       SET title = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND ${scope.scopeColumn} = ?`,
      [req.body.title || "Untitled", req.params.id, scope.scopeId],
    );
    const updated = await qGet<ConversationRow>(
      `SELECT id, user_id, title, school_id, individual_account_id, created_at, updated_at
         FROM conversations
         WHERE id = ? AND ${scope.scopeColumn} = ?`,
      [req.params.id, scope.scopeId],
    );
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
    const conv = await qGet<ConversationRow>(
      `SELECT id, user_id, title, school_id, individual_account_id, created_at, updated_at
         FROM conversations
         WHERE id = ? AND user_id = ? AND ${scope.scopeColumn} = ?`,
      [req.params.id, req.user.id, scope.scopeId],
    );
    if (!conv) return res.status(404).json({ status: "error", message: "Conversation not found" });
    const messages = await qAll<ExportMessageRow>(
      `SELECT role, content, created_at
         FROM chat_messages
         WHERE conversation_id = ? AND ${scope.scopeColumn} = ?
         ORDER BY created_at ASC`,
      [req.params.id, scope.scopeId],
    );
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
    const docs = await qAll<DocumentListRow>(
      `SELECT id, title, type, created_at FROM documents WHERE ${scope.scopeColumn} = ?`,
      [scope.scopeId],
    );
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
    await qRun(`DELETE FROM documents WHERE id = ? AND ${scope.scopeColumn} = ?`, [
      req.params.id,
      scope.scopeId,
    ]);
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

    await qRun(
      "INSERT INTO documents (id, title, content, type, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?, ?)",
      [id, title, content, type || "general", scope.schoolId, scope.individualAccountId],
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
      throw new AppError("Could not extract meaningful text from the uploaded file.", 400);
    }

    const title = req.body.title || originalName.replace(/\.[^.]+$/, "");
    const type = req.body.type || "document";
    const id = uuidv4();

    await qRun(
      "INSERT INTO documents (id, title, content, type, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?, ?)",
      [id, title, extraction.text, type, scope.schoolId, scope.individualAccountId],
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
  catchAsync(async (_req: AuthRequest, res: Response) => {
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
  catchAsync(async (_req: AuthRequest, res: Response) => {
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
    const stats = await getKnowledgeStats(scope.scopeId);
    res.json({ status: "success", data: stats });
  }),
);

// ── Chat with RAG ───────────────────────────────────

async function resolveConversationId(
  req: AuthRequest,
  scope: ConciergeScope,
  message: string,
  conversationId?: string,
): Promise<string> {
  if (conversationId) {
    await assertConversationBelongsToScope(conversationId, req, scope);
    return conversationId;
  }

  const convId = uuidv4();
  const title = message.length > 50 ? `${message.substring(0, 50)}...` : message;
  await qRun(
    "INSERT INTO conversations (id, user_id, title, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?)",
    [convId, req.user.id, title, scope.schoolId, scope.individualAccountId],
  );
  return convId;
}

async function saveUserMessage(
  scope: ConciergeScope,
  convId: string,
  message: string,
): Promise<string> {
  const userMsgId = await saveUserMessage(scope, convId, message);
  return userMsgId;
}

async function loadHistoryContext(scope: ConciergeScope, convId: string): Promise<string> {
  const history = await qAll<ChatHistoryRow>(
    `SELECT role, content
       FROM chat_messages
       WHERE conversation_id = ? AND ${scope.scopeColumn} = ?
       ORDER BY created_at DESC LIMIT 4`,
    [convId, scope.scopeId],
  );
  return history
    .reverse()
    .map((message) => `${message.role}: ${message.content.substring(0, 300)}`)
    .join("\n");
}

async function searchKnowledgeForMessage(
  scope: ConciergeScope,
  message: string,
): Promise<SearchResult[]> {
  const { embeddedChunks } = await getKnowledgeStats(scope.scopeId);
  if (embeddedChunks <= 0) return [];

  try {
    return await semanticSearch(message, scope.scopeId, 3, {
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
    return [];
  }
}

function buildSearchContext(searchResults: SearchResult[]): string {
  return searchResults.length > 0
    ? searchResults
        .map((result, index) => `[${index + 1}] ${result.content.substring(0, 500)}`)
        .join("\n\n")
    : "";
}

/** Shared: prepare a conversation, save user message, build RAG prompt with hybrid vector search */
async function prepareChatContext(
  req: AuthRequest,
  message: string,
  conversationId?: string,
): Promise<PreparedChatContext> {
  const scope = getConciergeScope(req);
  const convId = await resolveConversationId(req, scope, message, conversationId);

  const userMsgId = await saveUserMessage(scope, convId, message);

  const historyContext = await loadHistoryContext(scope, convId);

  // Fast hybrid search — skip query expansion and reranking for real-time chat
  // Skip entirely if no knowledge base has been indexed yet
  const searchResults = await searchKnowledgeForMessage(scope, message);

  // Build citations from search results
  const citations = buildCitations(searchResults);

  // Calculate confidence
  const confidence = calculateConfidence(searchResults, message);

  const context = buildSearchContext(searchResults);

  const prompt = buildPrompt({
    context,
    historyContext,
    message,
    audience: isIndividualRole(req.user.role) ? "individual" : "school",
  });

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
      reply = await generateConciergeResponse(prompt);
    } catch (error) {
      logger.error("AI Error:", {
        error: error instanceof Error ? error.message : String(error),
      });
      // If we have context from the knowledge base, provide it; otherwise 503
      if (context) {
        reply = `I'm currently having trouble reaching my AI core, but I found some relevant information: ${context.substring(0, 500)}...`;
      } else {
        return res.status(503).json({
          status: "error",
          message: "AI service is temporarily unavailable. Please try again later.",
        });
      }
    }

    const method = searchMethod(searchResults);
    const assistMsgId = await saveAssistantMessage({
      scope,
      convId,
      content: reply,
      confidence,
      citations,
      method,
    });

    res.json({
      status: "success",
      reply,
      conversationId: convId,
      messageId: assistMsgId,
      confidence,
      citations,
      searchMethod: method,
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
    const { convId, prompt, searchResults, citations, confidence } = await prepareChatContext(
      req,
      message,
      conversationId,
    );
    await sendStreamedAssistantResponse({
      res,
      scope,
      convId,
      prompt,
      searchResults,
      citations,
      confidence,
      errorLogLabel: "AI Streaming Error:",
    });
  }),
);

// ── Streaming Chat with File Attachment (SSE) ───────

router.post(
  "/chat/stream-with-file",
  protect,
  uploadDocument.single("file"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getConciergeScope(req);
    const message: string = (req.body.message || "").trim();
    const rawConvId: string | undefined = req.body.conversationId || undefined;
    const file = requireUploadedDocumentFile(req);

    await assertFileChatReady(file);
    const attachmentMeta = buildAttachmentMeta(file);
    const fileContext = await buildAttachmentFileContext(file, attachmentMeta);
    const fullMessage = buildFullAttachmentMessage(message, fileContext);

    // Use the normal chat context pipeline
    const { convId, prompt, searchResults, citations, confidence, userMsgId } =
      await prepareChatContext(req, fullMessage, rawConvId);

    // Update the user message with attachment metadata
    await qRun("UPDATE chat_messages SET attachment_json = ? WHERE id = ?", [
      JSON.stringify(attachmentMeta),
      userMsgId,
    ]);
    await sendStreamedAssistantResponse({
      res,
      scope,
      convId,
      prompt,
      searchResults,
      citations,
      confidence,
      errorLogLabel: "AI Streaming Error (with file):",
      metaExtra: { attachment: attachmentMeta },
    });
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
    await qRun(
      "INSERT INTO chat_feedback (id, message_id, conversation_id, user_id, school_id, individual_account_id, rating, comment) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        messageId,
        conversationId || null,
        req.user.id,
        scope.schoolId,
        scope.individualAccountId,
        rating,
        comment || null,
      ],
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
    const total = numericCount(
      await qGet<NumericCountRow>(
        `SELECT COUNT(*) as c FROM chat_feedback WHERE ${scope.scopeColumn} = ?`,
        [scope.scopeId],
      ),
    );
    const thumbsUp = numericCount(
      await qGet<NumericCountRow>(
        `SELECT COUNT(*) as c FROM chat_feedback WHERE ${scope.scopeColumn} = ? AND rating = 'up'`,
        [scope.scopeId],
      ),
    );
    const thumbsDown = numericCount(
      await qGet<NumericCountRow>(
        `SELECT COUNT(*) as c FROM chat_feedback WHERE ${scope.scopeColumn} = ? AND rating = 'down'`,
        [scope.scopeId],
      ),
    );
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
    const entities = await qAll<KnowledgeEntityRow>(
      `SELECT id, name, entity_type, description, mentions, school_id, individual_account_id, created_at
         FROM knowledge_entities
         WHERE ${scope.scopeColumn} = ?
         ORDER BY mentions DESC LIMIT 100`,
      [scope.scopeId],
    );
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
    const entities = await qAll<KnowledgeEntityRow>(
      `SELECT id, name, entity_type, description, mentions
         FROM knowledge_entities
         WHERE ${scope.scopeColumn} = ?
         ORDER BY mentions DESC LIMIT 50`,
      [scope.scopeId],
    );

    const relations = await qAll<KnowledgeRelationRow>(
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
      [scope.scopeId],
    );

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
    const recent = await qAll<SearchAnalyticsRow>(
      `SELECT id, query, response_time_ms, top_score, results_count as result_count, search_method, school_id, individual_account_id, created_at
         FROM search_analytics
         WHERE ${scope.scopeColumn} = ?
         ORDER BY created_at DESC LIMIT 50`,
      [scope.scopeId],
    );

    const avgTime = numericAverage(
      await qGet<NumericAvgRow>(
        `SELECT AVG(response_time_ms) as avg FROM search_analytics WHERE ${scope.scopeColumn} = ?`,
        [scope.scopeId],
      ),
    );
    const avgScore = numericAverage(
      await qGet<NumericAvgRow>(
        `SELECT AVG(top_score) as avg FROM search_analytics WHERE ${scope.scopeColumn} = ?`,
        [scope.scopeId],
      ),
    );
    const totalSearches = numericCount(
      await qGet<NumericCountRow>(
        `SELECT COUNT(*) as c FROM search_analytics WHERE ${scope.scopeColumn} = ?`,
        [scope.scopeId],
      ),
    );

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
