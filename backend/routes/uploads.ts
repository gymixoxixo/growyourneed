import { Response, Router } from "express";
import path from "path";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import {
  uploadAvatar,
  uploadDocument,
  uploadGeneral,
} from "../middleware/upload";
import { trackAnalyticsEvent } from "../services/analytics";
import { deleteFile, uploadMulterFile } from "../utils/storage";
import { AppError, catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

const uploadMetaSchema = z.object({
  purpose: z
    .enum(["general", "message-attachment", "broadcast-attachment", "profile-avatar"])
    .optional(),
  thread_id: z.string().uuid().optional(),
});

type UploadCategory = "document" | "avatar" | "general";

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
  file_purpose: "general" | "message-attachment" | "broadcast-attachment" | "profile-avatar";
  created_at: string;
}

function resolveUploadScope(user: AuthRequest["user"]): {
  schoolId: string | null;
  individualAccountId: string | null;
  ownerType: "school" | "individual" | "provider";
  ownerId: string | null;
} {
  if (user.role === "provider") {
    return {
      schoolId: "platform",
      individualAccountId: null,
      ownerType: "provider",
      ownerId: "platform",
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
  params: string[];
} {
  const scope = resolveUploadScope(req.user);
  if (scope.ownerType === "provider") {
    return {
      query: "owner_type = 'provider' AND owner_id = ?",
      params: [scope.ownerId ?? "platform"],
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

async function persistUpload(
  req: AuthRequest,
  category: UploadCategory,
  folder: string,
  purpose: "general" | "message-attachment" | "broadcast-attachment" | "profile-avatar",
): Promise<UploadRow> {
  if (!req.file) {
    throw new AppError("No file uploaded", 400);
  }

  const parsedMeta = uploadMetaSchema.safeParse(req.body ?? {});
  if (!parsedMeta.success) {
    throw new AppError(parsedMeta.error.issues[0]?.message || "Invalid upload metadata.", 400);
  }

  const scope = resolveUploadScope(req.user);
  const stored = await uploadMulterFile(req.file, folder);
  const id = uuidv4();
  const storedName = path.basename(stored.key);

  db.prepare(
    `INSERT INTO uploaded_files (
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
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
  ).run(
    id,
    req.file.originalname,
    storedName,
    req.file.mimetype,
    req.file.size,
    category,
    stored.url,
    stored.key,
    req.user.id,
    scope.schoolId,
    scope.individualAccountId,
    scope.ownerType,
    scope.ownerId,
    parsedMeta.data.thread_id ?? null,
    parsedMeta.data.purpose ?? purpose,
  );

  try {
    await trackAnalyticsEvent({
      event_name: "upload.completed",
      event_source: "server",
      user_id: req.user.id,
      school_id: req.user.school_id,
      individual_account_id: req.user.individual_account_id,
      route: `/uploads/${folder}`,
      entity_type: "uploaded_file",
      entity_id: id,
      metadata: {
        category,
        purpose: parsedMeta.data.purpose ?? purpose,
        bytes: req.file.size,
      },
    });
  } catch {
    // Uploads should not fail because analytics is unavailable.
  }

  return db
    .prepare(
      `SELECT id, original_name, stored_name, mime_type, size, category, file_url, storage_key, uploaded_by, school_id, individual_account_id, owner_type, owner_id, thread_id, message_id, file_purpose, created_at
       FROM uploaded_files WHERE id = ?`,
    )
    .get(id) as UploadRow;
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
    const category =
      typeof req.query.category === "string" ? req.query.category : undefined;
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
    const data = db.prepare(sql).all(...params);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const scope = buildScopeClause(req);
    const file = db
      .prepare(
        `SELECT id, storage_key, uploaded_by
         FROM uploaded_files
         WHERE id = ? AND ${scope.query}`,
      )
      .get(req.params.id, ...scope.params) as
      | { id: string; storage_key: string | null; uploaded_by: string | null }
      | undefined;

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

    db.prepare("DELETE FROM uploaded_files WHERE id = ?").run(req.params.id);
    res.json({ status: "success" });
  }),
);

export default router;
