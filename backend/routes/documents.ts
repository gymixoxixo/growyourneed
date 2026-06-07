import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  DocumentCreatePayload,
  DocumentRecord,
  DocumentStatus,
  DocumentUpdatePayload,
} from "../../shared/documents";
import { getSafeInternalOrHttpUrl } from "../../shared/platform";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import * as conciergeProvider from "../services/concierge-provider";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  buildOwnershipWhere,
  getOwnershipScope,
  type OwnershipScope,
} from "../utils/ownership";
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
  count: number;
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

const toSafeDocumentRecord = (document: DocumentRecord): DocumentRecord => ({
  ...document,
  file_url: getSafeInternalOrHttpUrl(document.file_url),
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

const readScopedDocument = (
  id: string,
  ownership: ReturnType<typeof buildOwnershipWhere>,
): DocumentRecord | undefined => {
  const document = db
    .prepare(
      `SELECT ${COLS} FROM documents WHERE id = ? AND ${ownership.clause}`,
    )
    .get(id, ...ownership.params) as DocumentRecord | undefined;
  return document ? toSafeDocumentRecord(document) : undefined;
};

const countScopedRows = (
  table: "document_chunks" | "document_summaries",
  documentId: string,
  ownership: ReturnType<typeof buildOwnershipWhere>,
) =>
  (
    db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM ${table}
         WHERE document_id = ? AND ${ownership.clause}`,
      )
      .get(documentId, ...ownership.params) as CountRow | undefined
  )?.count ?? 0;

const hasIndexedDocumentState = (
  document: DocumentRecord,
  ownership: ReturnType<typeof buildOwnershipWhere>,
) =>
  document.chunk_count > 0 ||
  document.embedded > 0 ||
  countScopedRows("document_chunks", document.id, ownership) > 0 ||
  countScopedRows("document_summaries", document.id, ownership) > 0;

const removeDocumentKnowledgeState = (
  documentId: string,
  ownership: ReturnType<typeof buildOwnershipWhere>,
  resetDocument: boolean,
) => {
  db.prepare(
    `DELETE FROM document_chunks WHERE document_id = ? AND ${ownership.clause}`,
  ).run(documentId, ...ownership.params);
  db.prepare(
    `DELETE FROM document_summaries WHERE document_id = ? AND ${ownership.clause}`,
  ).run(documentId, ...ownership.params);

  if (resetDocument) {
    db.prepare(
      `UPDATE documents
       SET chunk_count = 0,
           embedded = 0,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND ${ownership.clause}`,
    ).run(documentId, ...ownership.params);
  }
};

router.get(
  "/",
  validate(documentListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const type =
      typeof req.query.type === "string" ? req.query.type : undefined;
    const status =
      typeof req.query.status === "string"
        ? (req.query.status as DocumentStatus)
        : undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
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
    const data = (db.prepare(query).all(...params) as DocumentRecord[]).map(
      toSafeDocumentRecord,
    );
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(documentParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const ownership = requireDocumentOwnership(req);
    const data = readScopedDocument(req.params.id, ownership);
    if (!data) return next(new AppError("Document not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(documentSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { title, content, type, file_url, status } =
      req.body as DocumentCreatePayload;
    const id = uuidv4();
    const scope = requireDocumentScope(req);
    db.prepare(
      "INSERT INTO documents (id, title, content, type, status, file_url, uploaded_by, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      normalizeRequiredText(title ?? ""),
      normalizeOptionalText(content),
      normalizeOptionalText(type),
      status ?? "active",
      normalizeDocumentFileUrl(file_url),
      req.user.id,
      scope.schoolId,
      scope.individualAccountId,
    );
    const ownership = requireDocumentOwnership(req);
    const document = readScopedDocument(id, ownership);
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

    const existing = readScopedDocument(req.params.id, ownership);
    if (!existing) return next(new AppError("Document not found", 404));
    const { title, content, type, file_url, status } =
      req.body as Omit<DocumentUpdatePayload, "id">;
    const nextTitle =
      title === undefined ? existing.title : normalizeRequiredText(title);
    const nextContent =
      content === undefined ? existing.content : normalizeOptionalText(content);
    const nextType =
      type === undefined ? existing.type : normalizeOptionalText(type);
    const nextFileUrl =
      file_url === undefined
        ? existing.file_url
        : normalizeDocumentFileUrl(file_url);
    const nextStatus = status ?? existing.status;
    const indexedStateExists = hasIndexedDocumentState(existing, ownership);
    const indexedFieldsChanged =
      nextTitle !== existing.title ||
      nextContent !== existing.content ||
      nextType !== existing.type;

    if (indexedStateExists && indexedFieldsChanged && nextContent) {
      await conciergeProvider.assertConciergeTrainingReady();
    }

    db.prepare(
      "UPDATE documents SET title = ?, content = ?, type = ?, status = ?, file_url = ?, school_id = ?, individual_account_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND " +
        ownership.clause,
    ).run(
      nextTitle,
      nextContent,
      nextType,
      nextStatus,
      nextFileUrl,
      scope.schoolId,
      scope.individualAccountId,
      req.params.id,
      ...ownership.params,
    );

    if (indexedStateExists && indexedFieldsChanged) {
      if (nextContent) {
        await ingestDocument(req.params.id, nextContent, scope.scopeId);
      } else {
        removeDocumentKnowledgeState(req.params.id, ownership, true);
      }
    }

    const data = readScopedDocument(req.params.id, ownership);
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

    const existing = readScopedDocument(req.params.id, ownership);
    if (!existing) return next(new AppError("Document not found", 404));

    const content = normalizeOptionalText(existing.content);
    if (!content) {
      return next(
        new AppError("Document content is required before ingestion", 400),
      );
    }

    await conciergeProvider.assertConciergeTrainingReady();
    const result = await ingestDocument(existing.id, content, scope.scopeId);
    const data = readScopedDocument(existing.id, ownership);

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
    const existing = db
      .prepare(`SELECT id FROM documents WHERE id = ? AND ${ownership.clause}`)
      .get(req.params.id, ...ownership.params) as { id: string } | undefined;
    if (!existing) return next(new AppError("Document not found", 404));

    const deleteDocument = db.transaction(() => {
      removeDocumentKnowledgeState(req.params.id, ownership, false);
      db.prepare(`DELETE FROM documents WHERE id = ? AND ${ownership.clause}`).run(
        req.params.id,
        ...ownership.params,
      );
    });

    deleteDocument();
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
