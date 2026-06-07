import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import * as conciergeProvider from "../services/concierge-provider";
import type { TrainingSourceRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import logger from "../utils/logger";
import {
  getKnowledgeStats,
  ingestDocument,
  runTrainingJob,
} from "../utils/vector-engine";
import {
  getOwnershipScope,
  isIndividualRole,
  type OwnershipScope,
} from "../utils/ownership";
import type { UpdateIndividualTrainingSourcePayload } from "../../shared/individual";
import {
  trainingSourceParamSchema,
  trainingSourceSchema,
  trainingSourceUpdateSchema,
} from "../validations";

const SRC_COLS =
  "id, school_id, individual_account_id, source_type, title, content, url, question, answer, status, chunk_count, embedded, created_at, updated_at";
const JOB_COLS =
  "id, school_id, individual_account_id, started_by, status, error_message, total_docs, processed_docs, total_chunks, embedded_chunks, model_name, created_at, completed_at";

const router = Router();
router.use(protect);

type TrainingScopeColumn = "school_id" | "individual_account_id";

interface TrainingScope {
  ownership: OwnershipScope;
  scopeId: string;
  scopeColumn: TrainingScopeColumn;
}

type TrainingSourcePatchBody = Omit<UpdateIndividualTrainingSourcePayload, "id">;

interface GeneratedTrainingDocument {
  id: string;
  title: string;
  content: string;
  type: "training_text" | "qa_pair";
}

const getTrainingScope = (req: AuthRequest): TrainingScope => {
  const ownership = getOwnershipScope(req.user);
  const isIndividual = isIndividualRole(req.user.role);
  if (!ownership.scopeId) {
    throw new AppError("Missing ownership scope", 400);
  }

  return {
    ownership,
    scopeId: ownership.scopeId,
    scopeColumn: isIndividual ? "individual_account_id" : "school_id",
  };
};

// ── Training Sources CRUD ───────────────────────────

const readTrainingSource = (
  id: string,
  scope: TrainingScope,
): TrainingSourceRow | undefined =>
  db
    .prepare(
      `SELECT ${SRC_COLS} FROM training_sources WHERE id = ? AND ${scope.scopeColumn} = ?`,
    )
    .get(id, scope.scopeId) as TrainingSourceRow | undefined;

const trimPatchField = (value: string | undefined) =>
  value === undefined ? undefined : value.trim();

const ensurePatchMatchesSourceType = (
  source: TrainingSourceRow,
  patch: TrainingSourcePatchBody,
) => {
  const hasUrlField = patch.url !== undefined;
  const hasQaField =
    patch.question !== undefined || patch.answer !== undefined;
  const hasTextField = patch.content !== undefined;

  if (
    (source.source_type === "text" || source.source_type === "document") &&
    (hasUrlField || hasQaField)
  ) {
    throw new AppError("Payload contains fields for a different source type", 400);
  }

  if (source.source_type === "qa_pair" && (hasUrlField || hasTextField)) {
    throw new AppError("Payload contains fields for a different source type", 400);
  }

  if (source.source_type === "url" && (hasTextField || hasQaField)) {
    throw new AppError("Payload contains fields for a different source type", 400);
  }
};

const applyTrainingSourcePatch = (
  source: TrainingSourceRow,
  patch: TrainingSourcePatchBody,
): TrainingSourceRow => ({
  ...source,
  title: trimPatchField(patch.title) ?? source.title,
  content:
    patch.content === undefined ? source.content : patch.content.trim() || null,
  url: patch.url === undefined ? source.url : patch.url.trim() || null,
  question:
    patch.question === undefined
      ? source.question
      : patch.question.trim() || null,
  answer:
    patch.answer === undefined ? source.answer : patch.answer.trim() || null,
  status: patch.status ?? source.status,
});

const validateMergedTrainingSource = (source: TrainingSourceRow) => {
  if (source.title.trim().length < 2) {
    throw new AppError("Title is required", 400);
  }

  if (source.status === "archived") {
    return;
  }

  if (
    (source.source_type === "text" || source.source_type === "document") &&
    !source.content?.trim()
  ) {
    throw new AppError("Content is required for this source type", 400);
  }

  if (
    source.source_type === "qa_pair" &&
    (!source.question?.trim() || !source.answer?.trim())
  ) {
    throw new AppError("Question and answer are required for Q&A sources", 400);
  }

  if (source.source_type === "url" && !source.url?.trim()) {
    throw new AppError("URL is required for URL sources", 400);
  }
};

const getGeneratedTrainingDocumentId = (
  source: Pick<TrainingSourceRow, "id" | "source_type">,
) => {
  if (source.source_type === "url") {
    return null;
  }

  return source.source_type === "qa_pair"
    ? `qa_${source.id}`
    : `src_${source.id}`;
};

const buildGeneratedTrainingDocument = (
  source: TrainingSourceRow,
): GeneratedTrainingDocument | null => {
  if (source.source_type === "url") {
    return null;
  }

  if (source.source_type === "qa_pair") {
    const question = source.question?.trim() ?? "";
    const answer = source.answer?.trim() ?? "";
    return {
      id: `qa_${source.id}`,
      title: `Q&A: ${question.substring(0, 50)}`,
      content: `Question: ${question}\nAnswer: ${answer}`,
      type: "qa_pair",
    };
  }

  return {
    id: `src_${source.id}`,
    title: source.title.trim(),
    content: source.content?.trim() ?? "",
    type: "training_text",
  };
};

const updateTrainingSourceRow = (
  source: TrainingSourceRow,
  scope: TrainingScope,
) => {
  db.prepare(
    `UPDATE training_sources
     SET title = ?,
         content = ?,
         url = ?,
         question = ?,
         answer = ?,
         status = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND ${scope.scopeColumn} = ?`,
  ).run(
    source.title.trim(),
    source.content,
    source.url,
    source.question,
    source.answer,
    source.status,
    source.id,
    scope.scopeId,
  );
};

const removeGeneratedTrainingDocument = (
  source: TrainingSourceRow,
  scope: TrainingScope,
  resetSourceCounts: boolean,
) => {
  const docId = getGeneratedTrainingDocumentId(source);

  if (docId) {
    db.prepare(
      `DELETE FROM document_chunks WHERE document_id = ? AND ${scope.scopeColumn} = ?`,
    ).run(docId, scope.scopeId);
    db.prepare(
      `DELETE FROM documents WHERE id = ? AND ${scope.scopeColumn} = ?`,
    ).run(docId, scope.scopeId);
  }

  if (resetSourceCounts) {
    db.prepare(
      `UPDATE training_sources
       SET chunk_count = 0,
           embedded = 0,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND ${scope.scopeColumn} = ?`,
    ).run(source.id, scope.scopeId);
  }
};

const syncGeneratedTrainingDocument = async (
  source: TrainingSourceRow,
  scope: TrainingScope,
) => {
  const generated = buildGeneratedTrainingDocument(source);

  if (!generated) {
    db.prepare(
      `UPDATE training_sources
       SET chunk_count = 0,
           embedded = 0,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND ${scope.scopeColumn} = ?`,
    ).run(source.id, scope.scopeId);
    return;
  }

  const existing = db
    .prepare(
      `SELECT id FROM documents WHERE id = ? AND ${scope.scopeColumn} = ?`,
    )
    .get(generated.id, scope.scopeId) as { id: string } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE documents
       SET title = ?,
           content = ?,
           type = ?,
           status = 'active',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND ${scope.scopeColumn} = ?`,
    ).run(
      generated.title,
      generated.content,
      generated.type,
      generated.id,
      scope.scopeId,
    );
  } else {
    db.prepare(
      "INSERT INTO documents (id, title, content, type, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      generated.id,
      generated.title,
      generated.content,
      generated.type,
      scope.ownership.schoolId,
      scope.ownership.individualAccountId,
    );
  }

  const result = await ingestDocument(
    generated.id,
    generated.content,
    scope.scopeId,
  );

  db.prepare(
    `UPDATE training_sources
     SET chunk_count = ?,
         embedded = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND ${scope.scopeColumn} = ?`,
  ).run(
    result.chunkCount,
    result.embeddedCount > 0 ? 1 : 0,
    source.id,
    scope.scopeId,
  );
};

// List all training sources
router.get(
  "/sources",
  restrictTo("admin", "individual"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { scopeId, scopeColumn } = getTrainingScope(req);
    const data = db
      .prepare(
        `SELECT ${SRC_COLS} FROM training_sources WHERE ${scopeColumn} = ? ORDER BY created_at DESC`,
      )
      .all(scopeId);
    res.json({ status: "success", data });
  }),
);

// Create a training source (document, Q&A pair, or raw text)
router.post(
  "/sources",
  restrictTo("admin", "individual"),
  validate(trainingSourceSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeId, scopeColumn } = getTrainingScope(req);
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

      const result = await ingestDocument(docId, content, scopeId);
      db.prepare(
        `UPDATE training_sources SET chunk_count = ?, embedded = ? WHERE id = ? AND ${scopeColumn} = ?`,
      ).run(
        result.chunkCount,
        result.embeddedCount > 0 ? 1 : 0,
        id,
        scopeId,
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

      const result = await ingestDocument(qaDocId, combined, scopeId);
      db.prepare(
        `UPDATE training_sources SET chunk_count = ?, embedded = ? WHERE id = ? AND ${scopeColumn} = ?`,
      ).run(
        result.chunkCount,
        result.embeddedCount > 0 ? 1 : 0,
        id,
        scopeId,
      );
    }

    const source = db
      .prepare(
        `SELECT ${SRC_COLS} FROM training_sources WHERE id = ? AND ${scopeColumn} = ?`,
      )
      .get(id, scopeId);
    res.status(201).json({ status: "success", data: source });
  }),
);

// Update a training source
router.patch(
  "/sources/:id",
  restrictTo("admin", "individual"),
  validate(trainingSourceUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getTrainingScope(req);
    const source = readTrainingSource(req.params.id, scope);

    if (!source) {
      throw new AppError("Training source not found", 404);
    }

    const patch = req.body as TrainingSourcePatchBody;
    ensurePatchMatchesSourceType(source, patch);

    const nextSource = applyTrainingSourcePatch(source, patch);
    validateMergedTrainingSource(nextSource);

    if (
      nextSource.status === "active" &&
      buildGeneratedTrainingDocument(nextSource)
    ) {
      await conciergeProvider.assertConciergeTrainingReady();
    }

    updateTrainingSourceRow(nextSource, scope);

    const persistedSource = readTrainingSource(nextSource.id, scope);
    if (!persistedSource) {
      throw new AppError("Training source not found", 404);
    }

    if (persistedSource.status === "archived") {
      removeGeneratedTrainingDocument(persistedSource, scope, true);
    } else {
      await syncGeneratedTrainingDocument(persistedSource, scope);
    }

    const updatedSource = readTrainingSource(nextSource.id, scope);
    if (!updatedSource) {
      throw new AppError("Training source not found", 404);
    }

    res.json({ status: "success", data: updatedSource });
  }),
);

// Delete a training source
router.delete(
  "/sources/:id",
  restrictTo("admin", "individual"),
  validate(trainingSourceParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = getTrainingScope(req);
    const source = readTrainingSource(req.params.id, scope);

    if (!source) {
      throw new AppError("Training source not found", 404);
    }

    removeGeneratedTrainingDocument(source, scope, false);
    db.prepare(
      `DELETE FROM training_sources WHERE id = ? AND ${scope.scopeColumn} = ?`,
    ).run(req.params.id, scope.scopeId);

    res.json({ status: "success" });
  }),
);

// ── Training Jobs ───────────────────────────────────

// List training jobs
router.get(
  "/jobs",
  restrictTo("admin", "individual"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { scopeId, scopeColumn } = getTrainingScope(req);
    const data = db
      .prepare(
        `SELECT ${JOB_COLS} FROM training_jobs WHERE ${scopeColumn} = ? ORDER BY created_at DESC LIMIT 20`,
      )
      .all(scopeId);
    res.json({ status: "success", data });
  }),
);

// Start a new training job (re-embed everything)
router.post(
  "/jobs",
  restrictTo("admin", "individual"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { ownership, scopeId, scopeColumn } = getTrainingScope(req);
    await conciergeProvider.assertConciergeTrainingReady();
    // Check if there's already a processing job
    const active = db
      .prepare(
        `SELECT id FROM training_jobs WHERE ${scopeColumn} = ? AND status = 'processing'`,
      )
      .get(scopeId);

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
    runTrainingJob(jobId, scopeId, req.user.id).catch((err) => {
      logger.error("Training job failed:", {
        error: err instanceof Error ? err.message : String(err),
      });
      db.prepare(
        `UPDATE training_jobs SET status = 'failed', error_message = ? WHERE id = ? AND ${scopeColumn} = ?`,
      ).run(String(err.message || err), jobId, scopeId);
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
  restrictTo("admin", "individual"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { scopeId, scopeColumn } = getTrainingScope(req);
    const job = db
      .prepare(
        `SELECT ${JOB_COLS} FROM training_jobs WHERE id = ? AND ${scopeColumn} = ?`,
      )
      .get(req.params.id, scopeId);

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
  restrictTo("admin", "individual"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { scopeId } = getTrainingScope(req);
    const stats = getKnowledgeStats(scopeId);
    res.json({ status: "success", data: stats });
  }),
);

export default router;
