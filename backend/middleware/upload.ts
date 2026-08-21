import fs from "node:fs";
import path from "node:path";
import type { Request } from "express";
import config from "../config";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";
import { AppError } from "../utils/error-handler";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

// Ensure upload directories exist
const subdirs = ["documents", "avatars", "general"];
for (const dir of subdirs) {
  const full = path.join(UPLOAD_DIR, dir);
  if (!fs.existsSync(full)) fs.mkdirSync(full, { recursive: true });
}

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/csv",
  "text/plain",
  "text/markdown",
  "text/x-markdown",
]);

const ALLOWED_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".csv",
  ".txt",
  ".md",
]);

const APPEARANCE_ASSET_MIME = new Set([
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/svg+xml",
  "image/vnd.microsoft.icon",
  "image/webp",
  "image/x-icon",
]);

const APPEARANCE_ASSET_EXTENSIONS = new Set([
  ".gif",
  ".ico",
  ".jpeg",
  ".jpg",
  ".png",
  ".svg",
  ".webp",
]);

const MAX_FILE_SIZE = Math.max(1024, config.maxUploadSize); // use configured maxUploadSize (fallback safe minimum)

function makeStorage(subdir: string) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, path.join(UPLOAD_DIR, subdir));
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${uuidv4()}${ext}`);
    },
  });
}

function fileFilter(_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_MIME.has(file.mimetype) || ALLOWED_EXTENSIONS.has(ext)) {
    cb(null, true);
  } else {
    cb(new AppError(`File type "${file.mimetype}" is not allowed.`, 400));
  }
}

function appearanceAssetFileFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (APPEARANCE_ASSET_MIME.has(file.mimetype) || APPEARANCE_ASSET_EXTENSIONS.has(ext)) {
    cb(null, true);
  } else {
    cb(new AppError(`Appearance asset type "${file.mimetype}" is not allowed.`, 400));
  }
}

export const uploadDocument = multer({
  storage: makeStorage("documents"),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter,
});

export const uploadAvatar = multer({
  storage: makeStorage("avatars"),
  limits: { fileSize: Math.min(2 * 1024 * 1024, MAX_FILE_SIZE) }, // 2 MB or config cap for avatars
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new AppError("Only image files are allowed for avatars.", 400));
  },
});

export const uploadGeneral = multer({
  storage: makeStorage("general"),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter,
});

export const uploadAppearanceAsset = multer({
  storage: makeStorage("general"),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: appearanceAssetFileFilter,
});

export { UPLOAD_DIR };
