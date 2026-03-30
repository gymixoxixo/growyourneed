import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface TranscriptRequestRow {
  id: string;
  student_id: string;
  student_name: string | null;
  purpose: string;
  status: "pending" | "processing" | "ready" | "delivered";
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StudentRow {
  id: string;
  name: string;
}

function getStudent(email: string, schoolId: string): StudentRow | undefined {
  return db
    .prepare(
      "SELECT id, name FROM students WHERE email = ? AND school_id = ? AND status = 'active'",
    )
    .get(email, schoolId) as StudentRow | undefined;
}

const router = Router();
router.use(protect);

// GET /api/student/transcript-requests — list my requests
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }
    const requests = db
      .prepare(
        `SELECT tr.*, s.name AS student_name
         FROM transcript_requests tr
         LEFT JOIN students s ON tr.student_id = s.id
         WHERE tr.student_id = ? AND tr.school_id = ?
         ORDER BY tr.created_at DESC`,
      )
      .all(student.id, req.user.school_id) as TranscriptRequestRow[];
    res.json({ status: "success", data: requests });
  }),
);

// POST /api/student/transcript-requests — submit new request
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const { purpose, notes } = req.body as { purpose: string; notes?: string };
    if (!purpose?.trim()) throw new AppError("Purpose is required", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO transcript_requests (id, student_id, purpose, notes, school_id)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(
      id,
      student.id,
      purpose.trim().slice(0, 500),
      notes?.trim() || null,
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

export default router;
