import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { catchAsync } from "../../utils/error-handler";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import { studentVirtualSessionListQuerySchema } from "../../validations";
import type {
  StudentVirtualSession,
  StudentVirtualSessionListResponse,
  StudentVirtualSessionStatus,
} from "../../../shared/student-virtual-sessions";
import { getSafeStudentVirtualSessionUrl } from "../../../shared/student-virtual-sessions";

interface VirtualSessionRow
  extends Omit<StudentVirtualSession, "session_url" | "has_join_url"> {
  session_url: string | null;
  status: StudentVirtualSessionStatus;
}

const VIRTUAL_SESSION_COLS = `vs.id,
  vs.course_id,
  c.name AS course_name,
  vs.teacher_id,
  u.name AS teacher_name,
  vs.title,
  vs.session_url,
  vs.scheduled_at,
  vs.duration_minutes,
  vs.status,
  vs.school_id,
  vs.created_at,
  vs.updated_at`;

function listStudentVirtualSessions(
  studentId: string,
  schoolId: string,
  statuses?: Array<"upcoming" | "live">,
  limit = 100,
): StudentVirtualSession[] {
  const statusClause = statuses?.length
    ? ` AND vs.status IN (${statuses.map(() => "?").join(",")})`
    : "";

  const sessions = db
    .prepare(
      `SELECT ${VIRTUAL_SESSION_COLS}
       FROM virtual_sessions vs
       INNER JOIN enrollments e
         ON e.course_id = vs.course_id
        AND e.school_id = vs.school_id
        AND e.student_id = ?
        AND e.status = 'active'
       LEFT JOIN courses c
         ON c.id = vs.course_id
        AND c.school_id = vs.school_id
       LEFT JOIN users u
         ON u.id = vs.teacher_id
        AND u.school_id = vs.school_id
       WHERE vs.school_id = ?
         ${statusClause}
       ORDER BY vs.scheduled_at ${statuses?.length ? "ASC" : "DESC"},
                vs.created_at DESC
       LIMIT ?`,
    )
    .all(studentId, schoolId, ...(statuses ?? []), limit) as VirtualSessionRow[];

  return sessions.map(serializeVirtualSession);
}

function serializeVirtualSession(
  session: VirtualSessionRow,
): StudentVirtualSession {
  const safeSessionUrl = getSafeStudentVirtualSessionUrl(session.session_url);
  return {
    id: session.id,
    course_id: session.course_id,
    course_name: session.course_name,
    teacher_id: session.teacher_id,
    teacher_name: session.teacher_name,
    title: session.title,
    session_url: safeSessionUrl,
    has_join_url: safeSessionUrl !== null,
    scheduled_at: session.scheduled_at,
    duration_minutes: session.duration_minutes,
    status: session.status,
    school_id: session.school_id,
    created_at: session.created_at,
    updated_at: session.updated_at,
  };
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

// GET /api/student/virtual-sessions - upcoming/live sessions for active enrollments
router.get(
  "/",
  validate(studentVirtualSessionListQuerySchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentVirtualSessionListResponse>,
    ) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        res.json({ status: "success", data: [] });
        return;
      }

      res.json({
        status: "success",
        data: listStudentVirtualSessions(
          student.id,
          schoolId,
          ["upcoming", "live"],
          50,
        ),
      });
    },
  ),
);

// GET /api/student/virtual-sessions/all - all sessions for active enrollments
router.get(
  "/all",
  validate(studentVirtualSessionListQuerySchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentVirtualSessionListResponse>,
    ) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        res.json({ status: "success", data: [] });
        return;
      }

      res.json({
        status: "success",
        data: listStudentVirtualSessions(student.id, schoolId),
      });
    },
  ),
);

export default router;
