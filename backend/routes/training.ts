import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import * as conciergeProvider from "../services/concierge-provider";
import type { TrainingSourceRow } from "../types/db-rows";
import { catchAsync } from "../utils/error-handler";
import logger from "../utils/logger";
import {
  getKnowledgeStats,
  ingestDocument,
  runTrainingJob,
} from "../utils/vector-engine";
import { getOwnershipScope, isIndividualRole } from "../utils/ownership";
import { trainingSourceSchema } from "../validations";

const SRC_COLS =
  "id, school_id, source_type, title, content, url, question, answer, chunk_count, embedded, created_at, updated_at";
const JOB_COLS =
  "id, school_id, individual_account_id, started_by, status, error_message, total_docs, processed_docs, total_chunks, embedded_chunks, model_name, created_at, completed_at";

const router = Router();
router.use(protect);

const getTrainingScope = (req: AuthRequest) => {
  const ownership = getOwnershipScope(req.user);
  const isIndividual = isIndividualRole(req.user.role);
  return {
    ownership,
    scopeColumn: isIndividual ? "individual_account_id" : "school_id",
  };
};

// ── Training Sources CRUD ───────────────────────────

// List all training sources
router.get(
  "/sources",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn } = getTrainingScope(req);
    const data = db
      .prepare(
        `SELECT ${SRC_COLS} FROM training_sources WHERE ${scopeColumn} = ? ORDER BY created_at DESC`,
      )
      .all(ownership.scopeId);
    res.json({ status: "success", data });
  }),
);

// Create a training source (document, Q&A pair, or raw text)
router.post(
  "/sources",
  restrictTo("admin", "individual"),
  validate(trainingSourceSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn } = getTrainingScope(req);
    const { source_type, title, content, url, question, answer } = req.body;
    const id = uuidv4();

    const shouldEmbedTextSource =
      (source_type === "document" || source_type === "text") && Boolean(content);
    const shouldEmbedQaSource =
      source_type === "qa_pair" && Boolean(question) && Boolean(answer);

    if (shouldEmbedTextSource || shouldEmbedQaSource) {
      await conciergeProvider.assertConciergeTrainingReady();
    }

    db.prepare(
      "INSERT INTO training_sources (id, school_id, individual_account_id, source_type, title, content, url, question, answer) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      ownership.schoolId,
      ownership.individualAccountId,
      source_type,
      title,
      content || null,
      url || null,
      question || null,
      answer || null,
    );

    // If it's a document or text, auto-ingest (chunk + embed)
    if ((source_type === "document" || source_type === "text") && content) {
      const docId = `src_${id}`;
      db.prepare(
        "INSERT INTO documents (id, title, content, type, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?, ?)",
      ).run(
        docId,
        title,
        content,
        "training_text",
        ownership.schoolId,
        ownership.individualAccountId,
      );

      const result = await ingestDocument(docId, content, ownership.scopeId!);
      db.prepare(
        `UPDATE training_sources SET chunk_count = ?, embedded = ? WHERE id = ? AND ${scopeColumn} = ?`,
      ).run(
        result.chunkCount,
        result.embeddedCount > 0 ? 1 : 0,
        id,
        ownership.scopeId,
      );
    }

    // If it's a Q&A pair, auto-ingest as well
    if (source_type === "qa_pair" && question && answer) {
      const combined = `Question: ${question}\nAnswer: ${answer}`;
      const qaDocId = `qa_${id}`;
      db.prepare(
        "INSERT INTO documents (id, title, content, type, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?, ?)",
      ).run(
        qaDocId,
        `Q&A: ${question.substring(0, 50)}`,
        combined,
        "qa_pair",
        ownership.schoolId,
        ownership.individualAccountId,
      );

      const result = await ingestDocument(qaDocId, combined, ownership.scopeId!);
      db.prepare(
        `UPDATE training_sources SET chunk_count = ?, embedded = ? WHERE id = ? AND ${scopeColumn} = ?`,
      ).run(
        result.chunkCount,
        result.embeddedCount > 0 ? 1 : 0,
        id,
        ownership.scopeId,
      );
    }

    const source = db
      .prepare(
        `SELECT ${SRC_COLS} FROM training_sources WHERE id = ? AND ${scopeColumn} = ?`,
      )
      .get(id, ownership.scopeId);
    res.status(201).json({ status: "success", data: source });
  }),
);

// Delete a training source
router.delete(
  "/sources/:id",
  restrictTo("admin", "individual"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn } = getTrainingScope(req);
    const source = db
      .prepare(
        `SELECT id, source_type FROM training_sources WHERE id = ? AND ${scopeColumn} = ?`,
      )
      .get(req.params.id, ownership.scopeId) as
      | Pick<TrainingSourceRow, "id" | "source_type">
      | undefined;

    if (!source)
      return res
        .status(404)
        .json({ status: "error", message: "Training source not found" });

    // Remove associated document and chunks
    const docId =
      source.source_type === "qa_pair" ? `qa_${source.id}` : `src_${source.id}`;
    db.prepare(
      `DELETE FROM document_chunks WHERE document_id = ? AND ${scopeColumn} = ?`,
    ).run(docId, ownership.scopeId);
    db.prepare(`DELETE FROM documents WHERE id = ? AND ${scopeColumn} = ?`).run(
      docId,
      ownership.scopeId,
    );
    db.prepare(
      `DELETE FROM training_sources WHERE id = ? AND ${scopeColumn} = ?`,
    ).run(req.params.id, ownership.scopeId);

    res.json({ status: "success" });
  }),
);

// ── Training Jobs ───────────────────────────────────

// List training jobs
router.get(
  "/jobs",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn } = getTrainingScope(req);
    const data = db
      .prepare(
        `SELECT ${JOB_COLS} FROM training_jobs WHERE ${scopeColumn} = ? ORDER BY created_at DESC LIMIT 20`,
      )
      .all(ownership.scopeId);
    res.json({ status: "success", data });
  }),
);

// Start a new training job (re-embed everything)
router.post(
  "/jobs",
  restrictTo("admin", "individual"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn } = getTrainingScope(req);
    await conciergeProvider.assertConciergeTrainingReady();
    // Check if there's already a processing job
    const active = db
      .prepare(
        `SELECT id FROM training_jobs WHERE ${scopeColumn} = ? AND status = 'processing'`,
      )
      .get(ownership.scopeId);

    if (active) {
      return res.status(409).json({
        status: "error",
        message: "A training job is already running",
      });
    }

    const jobId = uuidv4();
    db.prepare(
      "INSERT INTO training_jobs (id, school_id, individual_account_id, started_by) VALUES (?, ?, ?, ?)",
    ).run(jobId, ownership.schoolId, ownership.individualAccountId, req.user.id);

    // Run async (don't await — let the client poll status)
    runTrainingJob(jobId, ownership.scopeId!, req.user.id).catch((err) => {
      logger.error("Training job failed:", {
        error: err instanceof Error ? err.message : String(err),
      });
      db.prepare(
        `UPDATE training_jobs SET status = 'failed', error_message = ? WHERE id = ? AND ${scopeColumn} = ?`,
      ).run(String(err.message || err), jobId, ownership.scopeId);
    });

    res.status(201).json({
      status: "success",
      data: { jobId, status: "pending", message: "Training job started" },
    });
  }),
);

// Get a specific training job status
router.get(
  "/jobs/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeColumn } = getTrainingScope(req);
    const job = db
      .prepare(
        `SELECT ${JOB_COLS} FROM training_jobs WHERE id = ? AND ${scopeColumn} = ?`,
      )
      .get(req.params.id, ownership.scopeId);

    if (!job)
      return res
        .status(404)
        .json({ status: "error", message: "Training job not found" });
    res.json({ status: "success", data: job });
  }),
);

// ── Knowledge Stats ─────────────────────────────────

router.get(
  "/stats",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership } = getTrainingScope(req);
    const stats = getKnowledgeStats(ownership.scopeId!);
    res.json({ status: "success", data: stats });
  }),
);

export default router;
