import db from "../db";
import type { AuthUser } from "../middleware/auth";
import { AppError } from "../utils/error-handler";

export type GuardianAccessScope =
  | "profile"
  | "attendance"
  | "grades"
  | "schedule"
  | "messages"
  | "assignments"
  | "exams"
  | "fees"
  | "forms"
  | "health"
  | "transport"
  | "absences"
  | "behavior"
  | "achievements";

interface ChildIdRow {
  id: string;
}

const permissionColumnByScope: Record<GuardianAccessScope, string> = {
  profile: "can_view_profile",
  attendance: "can_view_attendance",
  grades: "can_view_grades",
  schedule: "can_view_schedule",
  messages: "can_message",
  assignments: "can_view_assignments",
  exams: "can_view_exams",
  fees: "can_view_billing",
  forms: "can_sign_forms",
  health: "can_view_medical",
  transport: "can_view_transport",
  absences: "can_submit_absences",
  behavior: "can_view_behavior",
  achievements: "can_view_achievements",
};

function requireSchoolId(user: AuthUser): string {
  if (!user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return user.school_id;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function buildChildAccessWhere(user: AuthUser, scope: GuardianAccessScope) {
  const schoolId = requireSchoolId(user);
  const email = normalizeEmail(user.email);
  const permissionColumn = permissionColumnByScope[scope];
  const now = new Date().toISOString();

  return {
    sql: `s.school_id = ?
      AND (
        EXISTS (
          SELECT 1
          FROM guardian_student_relationships gsr
          WHERE gsr.school_id = s.school_id
            AND gsr.student_id = s.id
            AND (gsr.guardian_user_id = ? OR lower(trim(gsr.guardian_email)) = ?)
            AND gsr.status = 'active'
            AND gsr.${permissionColumn} = 1
            AND (gsr.starts_at IS NULL OR gsr.starts_at <= ?)
            AND (gsr.ends_at IS NULL OR gsr.ends_at >= ?)
        )
        OR (
          lower(trim(COALESCE(s.parent_email, ''))) = ?
          AND NOT EXISTS (
            SELECT 1
            FROM guardian_student_relationships gsr2
            WHERE gsr2.school_id = s.school_id
              AND gsr2.student_id = s.id
              AND (gsr2.guardian_user_id = ? OR lower(trim(gsr2.guardian_email)) = ?)
          )
        )
      )`,
    params: [schoolId, user.id, email, now, now, email, user.id, email],
  };
}

export function listGuardianChildIds(
  user: AuthUser,
  scope: GuardianAccessScope,
): string[] {
  const access = buildChildAccessWhere(user, scope);
  return (
    db
      .prepare(
        `SELECT DISTINCT s.id
         FROM students s
         WHERE ${access.sql}
         ORDER BY s.name ASC`,
      )
      .all(...access.params) as ChildIdRow[]
  ).map((child) => child.id);
}

export function listGuardianChildren<T extends object>(
  user: AuthUser,
  selectColumns: string,
  scope: GuardianAccessScope,
  orderBy = "s.name ASC",
): T[] {
  const access = buildChildAccessWhere(user, scope);
  return db
    .prepare(
      `SELECT DISTINCT ${selectColumns}
       FROM students s
       WHERE ${access.sql}
       ORDER BY ${orderBy}`,
    )
    .all(...access.params) as T[];
}

export function parentCanAccessStudent(
  user: AuthUser,
  studentId: string,
  scope: GuardianAccessScope,
): boolean {
  const access = buildChildAccessWhere(user, scope);
  const row = db
    .prepare(
      `SELECT s.id
       FROM students s
       WHERE s.id = ?
         AND ${access.sql}
       LIMIT 1`,
    )
    .get(studentId, ...access.params) as ChildIdRow | undefined;
  return Boolean(row);
}
