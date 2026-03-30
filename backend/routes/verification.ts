import { NextFunction, Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import type { CertificateRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

// List all certificates with verification status
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const certs = db
      .prepare(
        "SELECT c.id, c.student_id, c.title, c.type, c.issue_date, c.expiry_date, c.status, c.school_id, c.created_at, c.updated_at, s.name as student_name FROM certificates c LEFT JOIN students s ON c.student_id = s.id WHERE c.school_id = ?",
      )
      .all(req.user.school_id) as CertificateRow[];
    const data = certs.map((c) => ({
      ...c,
      verified:
        c.status === "active" &&
        (!c.expiry_date || new Date(String(c.expiry_date)) >= new Date()),
    }));
    res.json({ status: "success", results: data.length, data });
  }),
);

// Verify a certificate by ID
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const cert = db
      .prepare(
        "SELECT c.id, c.student_id, c.title, c.type, c.issue_date, c.expiry_date, c.status, c.school_id, c.created_at, c.updated_at, s.name as student_name FROM certificates c LEFT JOIN students s ON c.student_id = s.id WHERE c.id = ? AND c.school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as CertificateRow | undefined;
    if (!cert) return next(new AppError("Certificate not found", 404));
    const isValid =
      cert.status === "active" &&
      (!cert.expiry_date || new Date(cert.expiry_date) >= new Date());
    res.json({
      status: "success",
      data: {
        certificate_id: cert.id,
        student_name: cert.student_name,
        type: cert.type,
        issue_date: cert.issue_date,
        expiry_date: cert.expiry_date,
        verified: isValid,
        verification_status: isValid ? "valid" : "expired_or_revoked",
      },
    });
  }),
);

export default router;
