import db from "../db";
import type { AuthRequest } from "../middleware/auth";
import { AppError } from "./error-handler";

export interface ActiveStudentIdentity {
  id: string;
  name: string;
  email: string;
  grade: string | null;
  school_id: string;
  status: "active";
}

export function requireStudentSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("Student workspace requires a school id.", 404);
  }

  return req.user.school_id;
}

export function getActiveStudentIdentity(
  req: AuthRequest,
): ActiveStudentIdentity | null {
  const schoolId = requireStudentSchoolId(req);
  const student = db
    .prepare(
      `SELECT id, name, email, grade, school_id, status
       FROM students
       WHERE email = ? AND school_id = ? AND status = 'active'
       LIMIT 1`,
    )
    .get(req.user.email, schoolId) as ActiveStudentIdentity | undefined;

  return student ?? null;
}
