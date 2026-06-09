import path from "node:path";
import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect } from "../middleware/auth";
import { uploadAvatar, uploadDocument, uploadGeneral } from "../middleware/upload";
import { trackAnalyticsEvent } from "../services/analytics";
import { AppError, catchAsync } from "../utils/error-handler";
import logger from "../utils/logger";
import { deleteFile, type StoredFile, uploadMulterFile } from "../utils/storage";

const router = Router();
router.use(protect);

const uploadMetaSchema = z.object({
  purpose: z
    .enum(["general", "message-attachment", "broadcast-attachment", "profile-avatar"])
    .optional(),
  thread_id: z.string().uuid().optional(),
});
const uploadListQuerySchema = z
  .object({
    category: z.enum(["document", "avatar", "general"]).optional(),
  })
  .strict();
const uploadIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid upload ID"),
  })
  .strict();

type UploadCategory = "document" | "avatar" | "general";
type UploadPurpose = "general" | "message-attachment" | "broadcast-attachment" | "profile-avatar";

interface UploadScope {
  schoolId: string | null;
  individualAccountId: string | null;
  ownerType: "school" | "individual" | "provider";
  ownerId: string | null;
}

interface UploadRow {
  id: string;
  original_name: string;
  stored_name: string;
  mime_type: string;
  size: number;
  category: UploadCategory;
  file_url: string;
  storage_key: string | null;
  uploaded_by: string | null;
  school_id: string | null;
  individual_account_id: string | null;
  owner_type: "school" | "individual" | "provider";
  owner_id: string | null;
  thread_id: string | null;
  message_id: string | null;
  file_purpose: UploadPurpose;
  created_at: string;
}

type UploadListRow = Pick<
  UploadRow,
  | "id"
  | "original_name"
  | "mime_type"
  | "size"
  | "category"
  | "file_url"
  | "storage_key"
  | "thread_id"
  | "message_id"
  | "file_purpose"
  | "created_at"
>;

interface UploadDeleteRow {
  id: string;
  storage_key: string | null;
  uploaded_by: string | null;
}

interface UploadInsertInput {
  id: string;
  file: Express.Multer.File;
  stored: StoredFile;
  storedName: string;
  category: UploadCategory;
  scope: UploadScope;
  userId: string;
  threadId: string | null;
  purpose: UploadPurpose;
}

interface UploadAnalyticsInput {
  req: AuthRequest;
  id: string;
  folder: string;
  category: UploadCategory;
  purpose: UploadPurpose;
  bytes: number;
}

const insertUploadSql = `INSERT INTO uploaded_files (
  id,
  original_name,
  stored_name,
  mime_type,
  size,
  category,
  file_url,
  storage_key,
  uploaded_by,
  school_id,
  individual_account_id,
  owner_type,
  owner_id,
  thread_id,
  message_id,
  file_purpose
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`;

const uploadRowByIdSql = `SELECT id, original_name, stored_name, mime_type, size, category, file_url, storage_key, uploaded_by, school_id, individual_account_id, owner_type, owner_id, thread_id, message_id, file_purpose, created_at
  FROM uploaded_files WHERE id = ?`;

function resolveUploadScope(user: AuthRequest["user"]): UploadScope {
  if (user.role === "provider") {
    return {
      schoolId: null,
      individualAccountId: null,
      ownerType: "provider",
      ownerId: user.id,
    };
  }

  if (user.individual_account_id) {
    return {
      schoolId: null,
      individualAccountId: user.individual_account_id,
      ownerType: "individual",
      ownerId: user.individual_account_id,
    };
  }

  if (!user.school_id) {
    throw new AppError("Upload scope could not be resolved for this account.", 400);
  }

  return {
    schoolId: user.school_id,
    individualAccountId: null,
    ownerType: "school",
    ownerId: user.school_id,
  };
}

function buildScopeClause(req: AuthRequest): {
  query: string;
  params: Array<string | null>;
} {
  const scope = resolveUploadScope(req.user);
  if (scope.ownerType === "provider") {
    return {
      query: "owner_type = 'provider' AND owner_id = ?",
      params: [scope.ownerId],
    };
  }
  if (scope.ownerType === "individual") {
    return {
      query: "owner_type = 'individual' AND individual_account_id = ?",
      params: [scope.individualAccountId ?? ""],
    };
  }
  return {
    query: "owner_type = 'school' AND school_id = ?",
    params: [scope.schoolId],
  };
}

function validationMessage(error: z.ZodError): string {
  return error.issues[0]?.message || "Invalid upload request.";
}

async function insertUploadRow(input: UploadInsertInput): Promise<void> {
  await qRun(insertUploadSql, [
    input.id,
    input.file.originalname,
    input.storedName,
    input.file.mimetype,
    input.file.size,
    input.category,
    input.stored.url,
    input.stored.key,
    input.userId,
    input.scope.schoolId,
    input.scope.individualAccountId,
    input.scope.ownerType,
    input.scope.ownerId,
    input.threadId,
    input.purpose,
  ]);
}

async function trackUploadCompleted(input: UploadAnalyticsInput): Promise<void> {
  try {
    await trackAnalyticsEvent({
      event_name: "upload.completed",
      event_source: "server",
      user_id: input.req.user.id,
      school_id: input.req.user.school_id,
      individual_account_id: input.req.user.individual_account_id,
      route: `/uploads/${input.folder}`,
      entity_type: "uploaded_file",
      entity_id: input.id,
      metadata: {
        category: input.category,
        purpose: input.purpose,
        bytes: input.bytes,
      },
    });
  } catch (error) {
    logger.debug("Upload analytics tracking skipped", {
      error: error instanceof Error ? error.message : String(error),
      uploadId: input.id,
    });
  }
}

async function loadUploadRow(id: string): Promise<UploadRow> {
  const uploaded = await qGet<UploadRow>(uploadRowByIdSql, [id]);

  if (!uploaded) {
    throw new AppError("Uploaded file metadata could not be loaded.", 500);
  }

  return uploaded;
}

async function persistUpload(
  req: AuthRequest,
  category: UploadCategory,
  folder: string,
  purpose: UploadPurpose,
): Promise<UploadRow> {
  if (!req.file) {
    throw new AppError("No file uploaded", 400);
  }

  const parsedMeta = uploadMetaSchema.safeParse(req.body ?? {});
  if (!parsedMeta.success) {
    throw new AppError(validationMessage(parsedMeta.error), 400);
  }

  const scope = resolveUploadScope(req.user);
  const stored = await uploadMulterFile(req.file, folder);
  const id = uuidv4();
  const storedName = path.basename(stored.key);
  const uploadPurpose = parsedMeta.data.purpose ?? purpose;

  await insertUploadRow({
    id,
    file: req.file,
    stored,
    storedName,
    category,
    scope,
    userId: req.user.id,
    threadId: parsedMeta.data.thread_id ?? null,
    purpose: uploadPurpose,
  });

  await trackUploadCompleted({
    req,
    id,
    folder,
    category,
    purpose: uploadPurpose,
    bytes: req.file.size,
  });

  return loadUploadRow(id);
}

router.post(
  "/documents",
  uploadDocument.single("file"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const file = await persistUpload(req, "document", "documents", "general");
    res.status(201).json({
      status: "success",
      data: {
        id: file.id,
        url: file.file_url,
        originalName: file.original_name,
        size: file.size,
        purpose: file.file_purpose,
      },
    });
  }),
);

router.post(
  "/avatars",
  uploadAvatar.single("file"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const file = await persistUpload(req, "avatar", "avatars", "profile-avatar");
    res.status(201).json({ status: "success", data: { id: file.id, url: file.file_url } });
  }),
);

router.post(
  "/general",
  uploadGeneral.single("file"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const file = await persistUpload(req, "general", "general", "general");
    res.status(201).json({
      status: "success",
      data: {
        id: file.id,
        url: file.file_url,
        originalName: file.original_name,
        size: file.size,
        purpose: file.file_purpose,
      },
    });
  }),
);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const parsedQuery = uploadListQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      throw new AppError(validationMessage(parsedQuery.error), 400);
    }
    const category = parsedQuery.data.category;
    const scope = buildScopeClause(req);
    const sql = category
      ? `SELECT id, original_name, mime_type, size, category, file_url, storage_key, thread_id, message_id, file_purpose, created_at
         FROM uploaded_files
         WHERE ${scope.query} AND category = ?
         ORDER BY created_at DESC`
      : `SELECT id, original_name, mime_type, size, category, file_url, storage_key, thread_id, message_id, file_purpose, created_at
         FROM uploaded_files
         WHERE ${scope.query}
         ORDER BY created_at DESC`;
    const params = category ? [...scope.params, category] : scope.params;
    const data = await qAll<UploadListRow>(sql, params);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const parsedParams = uploadIdParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
      throw new AppError(validationMessage(parsedParams.error), 400);
    }
    const uploadId = parsedParams.data.id;
    const scope = buildScopeClause(req);
    const file = await qGet<UploadDeleteRow>(
      `SELECT id, storage_key, uploaded_by
         FROM uploaded_files
         WHERE id = ? AND ${scope.query}`,
      [uploadId, ...scope.params],
    );

    if (!file) {
      throw new AppError("File not found", 404);
    }

    const canDelete =
      file.uploaded_by === req.user.id ||
      req.user.role === "admin" ||
      req.user.role === "provider" ||
      req.user.role === "individual";
    if (!canDelete) {
      throw new AppError("You are not allowed to delete this file.", 403);
    }

    if (file.storage_key) {
      await deleteFile(file.storage_key);
    }

    await qRun("DELETE FROM uploaded_files WHERE id = ?", [uploadId]);
    res.json({ status: "success", data: { id: uploadId } });
  }),
);

export default router;
