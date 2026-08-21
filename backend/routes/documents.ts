import { type NextFunction, type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  DocumentCreatePayload,
  DocumentRecord,
  DocumentStatus,
  DocumentUpdatePayload,
} from "../../shared/documents";
import { documentStatuses } from "../../shared/documents";
import { getSafeInternalOrHttpUrl } from "../../shared/platform";
import { knex, qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import * as conciergeProvider from "../services/concierge-provider";
import { AppError, catchAsync } from "../utils/error-handler";
import { buildOwnershipWhere, getOwnershipScope, type OwnershipScope } from "../utils/ownership";
import { ingestDocument } from "../utils/vector-engine";
import {
  documentListQuerySchema,
  documentParamsSchema,
  documentSchema,
  documentUpdateSchema,
} from "../validations";

const COLS =
  "id, title, content, type, status, file_url, uploaded_by, chunk_count, embedded, school_id, individual_account_id, created_at, updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "teacher", "individual"));

interface CountRow {
  count: number | string;
}

type DocumentRow = Omit<DocumentRecord, "chunk_count" | "embedded" | "status"> & {
  chunk_count: number | string | null;
  embedded: number | string | null;
  status: string;
};

interface DocumentIdRow {
  id: string;
}

interface RawMutationExecutor {
  raw(sql: string, bindings?: readonly unknown[]): unknown;
}

const normalizeOptionalText = (value: string | null | undefined) => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const normalizeRequiredText = (value: string) => value.trim();

const normalizeDocumentFileUrl = (value: string | null | undefined) => {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const safeUrl = getSafeInternalOrHttpUrl(trimmed);
  if (!safeUrl) {
    throw new AppError("file_url must be an internal path or http(s) URL.", 400);
  }
  return safeUrl;
};

function toNumber(value: number | string | null | undefined, label: string): number {
  const numericValue = Number(value ?? 0);
  if (!Number.isFinite(numericValue)) {
    throw new AppError(`${label} is invalid`, 422);
  }
  return numericValue;
}

function normalizeDocumentStatus(value: string): DocumentStatus {
  if ((documentStatuses as readonly string[]).includes(value)) {
    return value as DocumentStatus;
  }
  throw new AppError("Document status is invalid", 422);
}

const toSafeDocumentRecord = (document: DocumentRow): DocumentRecord => ({
  ...document,
  status: normalizeDocumentStatus(document.status),
  file_url: getSafeInternalOrHttpUrl(document.file_url),
  chunk_count: toNumber(document.chunk_count, "Document chunk count"),
  embedded: toNumber(document.embedded, "Document embedded state"),
});

function requireDocumentOwnership(req: AuthRequest) {
  try {
    return buildOwnershipWhere(req.user);
  } catch {
    throw new AppError("Document scope not found", 403);
  }
}

function requireDocumentScope(req: AuthRequest): OwnershipScope {
  const scope = getOwnershipScope(req.user);
  if (!scope.scopeId) {
    throw new AppError("Document scope not found", 403);
  }
  return scope;
}

const readScopedDocument = async (
  id: string,
  ownership: ReturnType<typeof buildOwnershipWhere>,
): Promise<DocumentRecord | undefined> => {
  const document = await qGet<DocumentRow>(
    `SELECT ${COLS} FROM documents WHERE id = ? AND ${ownership.clause}`,
    [id, ...ownership.params],
  );
  return document ? toSafeDocumentRecord(document) : undefined;
};

const countScopedRows = async (
  table: "document_chunks" | "document_summaries",
  documentId: string,
  ownership: ReturnType<typeof buildOwnershipWhere>,
): Promise<number> => {
  const row = await qGet<CountRow>(
    `SELECT COUNT(*) AS count
         FROM ${table}
         WHERE document_id = ? AND ${ownership.clause}`,
    [documentId, ...ownership.params],
  );
  return toNumber(row?.count, "Document indexed state count");
};

const hasIndexedDocumentState = async (
  document: DocumentRecord,
  ownership: ReturnType<typeof buildOwnershipWhere>,
): Promise<boolean> => {
  if (document.chunk_count > 0 || document.embedded > 0) {
    return true;
  }
  return (
    (await countScopedRows("document_chunks", document.id, ownership)) > 0 ||
    (await countScopedRows("document_summaries", document.id, ownership)) > 0
  );
};

const removeDocumentKnowledgeState = async (
  documentId: string,
  ownership: ReturnType<typeof buildOwnershipWhere>,
  resetDocument: boolean,
  executor: RawMutationExecutor = knex,
) => {
  await executor.raw(`DELETE FROM document_chunks WHERE document_id = ? AND ${ownership.clause}`, [
    documentId,
    ...ownership.params,
  ]);
  await executor.raw(
    `DELETE FROM document_summaries WHERE document_id = ? AND ${ownership.clause}`,
    [documentId, ...ownership.params],
  );

  if (resetDocument) {
    await executor.raw(
      `UPDATE documents
       SET chunk_count = 0,
           embedded = 0,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND ${ownership.clause}`,
      [documentId, ...ownership.params],
    );
  }
};

router.get(
  "/",
  validate(documentListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const type = typeof req.query.type === "string" ? req.query.type : undefined;
    const status =
      typeof req.query.status === "string" ? (req.query.status as DocumentStatus) : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const ownership = requireDocumentOwnership(req);
    let query = `SELECT ${COLS} FROM documents WHERE ${ownership.clause}`;
    const params: (string | number | null)[] = [...ownership.params];
    if (type) {
      query += " AND type = ?";
      params.push(type);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (search) {
      query += " AND title LIKE ?";
      params.push(`%${search}%`);
    }
    query += " ORDER BY created_at DESC";
    const data = (await qAll<DocumentRow>(query, params)).map(toSafeDocumentRecord);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(documentParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const ownership = requireDocumentOwnership(req);
    const data = await readScopedDocument(req.params.id, ownership);
    if (!data) return next(new AppError("Document not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(documentSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { title, content, type, file_url, status } = req.body as DocumentCreatePayload;
    const id = uuidv4();
    const scope = requireDocumentScope(req);
    await qRun(
      "INSERT INTO documents (id, title, content, type, status, file_url, uploaded_by, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        normalizeRequiredText(title ?? ""),
        normalizeOptionalText(content),
        normalizeOptionalText(type),
        status ?? "active",
        normalizeDocumentFileUrl(file_url),
        req.user.id,
        scope.schoolId,
        scope.individualAccountId,
      ],
    );
    const ownership = requireDocumentOwnership(req);
    const document = await readScopedDocument(id, ownership);
    if (!document) {
      throw new AppError("Document not found after creation", 500);
    }
    res.status(201).json({ status: "success", data: document });
  }),
);

router.put(
  "/:id",
  validate(documentUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const ownership = requireDocumentOwnership(req);
    const scope = requireDocumentScope(req);

    const existing = await readScopedDocument(req.params.id, ownership);
    if (!existing) return next(new AppError("Document not found", 404));
    const { title, content, type, file_url, status } = req.body as Omit<
      DocumentUpdatePayload,
      "id"
    >;
    const nextTitle = title === undefined ? existing.title : normalizeRequiredText(title);
    const nextContent = content === undefined ? existing.content : normalizeOptionalText(content);
    const nextType = type === undefined ? existing.type : normalizeOptionalText(type);
    const nextFileUrl =
      file_url === undefined ? existing.file_url : normalizeDocumentFileUrl(file_url);
    const nextStatus = status ?? existing.status;
    const indexedStateExists = await hasIndexedDocumentState(existing, ownership);
    const indexedFieldsChanged =
      nextTitle !== existing.title ||
      nextContent !== existing.content ||
      nextType !== existing.type;

    if (indexedStateExists && indexedFieldsChanged && nextContent) {
      await conciergeProvider.assertConciergeTrainingReady();
    }

    await qRun(
      "UPDATE documents SET title = ?, content = ?, type = ?, status = ?, file_url = ?, school_id = ?, individual_account_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND " +
        ownership.clause,
      [
        nextTitle,
        nextContent,
        nextType,
        nextStatus,
        nextFileUrl,
        scope.schoolId,
        scope.individualAccountId,
        req.params.id,
        ...ownership.params,
      ],
    );

    if (indexedStateExists && indexedFieldsChanged) {
      if (nextContent) {
        await ingestDocument(req.params.id, nextContent, scope.scopeId);
      } else {
        await removeDocumentKnowledgeState(req.params.id, ownership, true);
      }
    }

    const data = await readScopedDocument(req.params.id, ownership);
    if (!data) {
      throw new AppError("Document not found after update", 500);
    }
    res.json({ status: "success", data });
  }),
);

router.post(
  "/:id/ingest",
  validate(documentParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const ownership = requireDocumentOwnership(req);
    const scope = requireDocumentScope(req);

    const existing = await readScopedDocument(req.params.id, ownership);
    if (!existing) return next(new AppError("Document not found", 404));

    const content = normalizeOptionalText(existing.content);
    if (!content) {
      return next(new AppError("Document content is required before ingestion", 400));
    }

    await conciergeProvider.assertConciergeTrainingReady();
    const result = await ingestDocument(existing.id, content, scope.scopeId);
    const data = await readScopedDocument(existing.id, ownership);

    res.json({
      status: "success",
      data: {
        id: existing.id,
        title: existing.title,
        chunkCount: result.chunkCount,
        embeddedCount: result.embeddedCount,
        document: data,
      },
    });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin", "individual"),
  validate(documentParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const ownership = requireDocumentOwnership(req);
    const existing = await qGet<DocumentIdRow>(
      `SELECT id FROM documents WHERE id = ? AND ${ownership.clause}`,
      [req.params.id, ...ownership.params],
    );
    if (!existing) return next(new AppError("Document not found", 404));

    await knex.transaction(async (trx) => {
      await removeDocumentKnowledgeState(req.params.id, ownership, false, trx);
      await trx.raw(`DELETE FROM documents WHERE id = ? AND ${ownership.clause}`, [
        req.params.id,
        ...ownership.params,
      ]);
    });

    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
