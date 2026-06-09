import { type Response, Router } from "express";
import type {
  AdminCertificateVerificationResult,
  AdminVerifiedCertificate,
} from "../../shared/admin-credentials";
import db from "../db";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { certificateVerificationIdSchema, certificateVerificationListSchema } from "../validations";

const VERIFIED_CERTIFICATE_SELECT = `
  c.id,
  c.student_id,
  s.name AS student_name,
  c.title,
  c.type,
  c.issue_date,
  c.expiry_date,
  c.status,
  c.school_id,
  c.created_at,
  c.updated_at
`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped credential access required", 403);
  }
  return req.user.school_id;
}

function isVerified(certificate: Pick<AdminVerifiedCertificate, "status" | "expiry_date">) {
  return (
    certificate.status === "active" &&
    (!certificate.expiry_date || new Date(certificate.expiry_date) >= new Date())
  );
}

router.get(
  "/",
  validate(certificateVerificationListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const certs = db
      .prepare(
        `SELECT ${VERIFIED_CERTIFICATE_SELECT}
         FROM certificates c
         LEFT JOIN students s ON s.id = c.student_id AND s.school_id = c.school_id
         WHERE c.school_id = ?
         ORDER BY c.created_at DESC`,
      )
      .all(schoolId) as AdminVerifiedCertificate[];
    const data = certs.map((certificate) => ({
      ...certificate,
      verified: isVerified(certificate),
    }));
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(certificateVerificationIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const cert = db
      .prepare(
        `SELECT ${VERIFIED_CERTIFICATE_SELECT}
         FROM certificates c
         LEFT JOIN students s ON s.id = c.student_id AND s.school_id = c.school_id
         WHERE c.id = ? AND c.school_id = ?`,
      )
      .get(req.params.id, schoolId) as AdminVerifiedCertificate | undefined;
    if (!cert) {
      throw new AppError("Certificate not found", 404);
    }
    const verified = isVerified(cert);
    const data: AdminCertificateVerificationResult = {
      certificate_id: cert.id,
      student_name: cert.student_name,
      type: cert.type,
      issue_date: cert.issue_date,
      expiry_date: cert.expiry_date,
      verified,
      verification_status: verified ? "valid" : "expired_or_revoked",
    };
    res.json({ status: "success", data });
  }),
);

export default router;
