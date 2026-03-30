import { Response, Router } from "express";
import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import {
  UPLOAD_DIR,
  uploadAvatar,
  uploadDocument,
  uploadGeneral,
} from "../middleware/upload";
import { AppError, catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

// Upload a document file
router.post(
  "/documents",
  uploadDocument.single("file"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    if (!req.file) throw new AppError("No file uploaded", 400);

    const id = uuidv4();
    const fileUrl = `/uploads/documents/${req.file.filename}`;

    db.prepare(
      "INSERT INTO uploaded_files (id, original_name, stored_name, mime_type, size, category, file_url, uploaded_by, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      req.file.originalname,
      req.file.filename,
      req.file.mimetype,
      req.file.size,
      "document",
      fileUrl,
      req.user.id,
      req.user.school_id,
    );

    res.status(201).json({
      status: "success",
      data: {
        id,
        url: fileUrl,
        originalName: req.file.originalname,
        size: req.file.size,
      },
    });
  }),
);

// Upload an avatar
router.post(
  "/avatars",
  uploadAvatar.single("file"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    if (!req.file) throw new AppError("No file uploaded", 400);

    const id = uuidv4();
    const fileUrl = `/uploads/avatars/${req.file.filename}`;

    db.prepare(
      "INSERT INTO uploaded_files (id, original_name, stored_name, mime_type, size, category, file_url, uploaded_by, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      req.file.originalname,
      req.file.filename,
      req.file.mimetype,
      req.file.size,
      "avatar",
      fileUrl,
      req.user.id,
      req.user.school_id,
    );

    res.status(201).json({ status: "success", data: { id, url: fileUrl } });
  }),
);

// Upload a general file (attachments, etc.)
router.post(
  "/general",
  uploadGeneral.single("file"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    if (!req.file) throw new AppError("No file uploaded", 400);

    const id = uuidv4();
    const fileUrl = `/uploads/general/${req.file.filename}`;

    db.prepare(
      "INSERT INTO uploaded_files (id, original_name, stored_name, mime_type, size, category, file_url, uploaded_by, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      req.file.originalname,
      req.file.filename,
      req.file.mimetype,
      req.file.size,
      "general",
      fileUrl,
      req.user.id,
      req.user.school_id,
    );

    res.status(201).json({
      status: "success",
      data: {
        id,
        url: fileUrl,
        originalName: req.file.originalname,
        size: req.file.size,
      },
    });
  }),
);

// List uploaded files for current school
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const category = req.query.category;
    let data;
    if (category) {
      data = db
        .prepare(
          "SELECT id, original_name, mime_type, size, category, file_url, created_at FROM uploaded_files WHERE school_id = ? AND category = ? ORDER BY created_at DESC",
        )
        .all(req.user.school_id, category);
    } else {
      data = db
        .prepare(
          "SELECT id, original_name, mime_type, size, category, file_url, created_at FROM uploaded_files WHERE school_id = ? ORDER BY created_at DESC",
        )
        .all(req.user.school_id);
    }
    res.json({ status: "success", data });
  }),
);

// Delete a file
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const file = db
      .prepare(
        "SELECT id, stored_name, category FROM uploaded_files WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as
      | { id: string; stored_name: string; category: string }
      | undefined;
    if (!file) throw new AppError("File not found", 404);

    // Remove from disk
    const diskPath = path.join(UPLOAD_DIR, file.category, file.stored_name);
    if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);

    db.prepare("DELETE FROM uploaded_files WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success" });
  }),
);

export default router;
