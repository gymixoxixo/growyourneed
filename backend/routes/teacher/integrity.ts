import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import {
  assertExamStudentEligible,
  assertManageableExam,
  requireExamSchoolId,
} from "../../services/exam-access";
import { AppError, catchAsync } from "../../utils/error-handler";

type ExamSessionStatus = "pending" | "active" | "ended";

interface ExamSessionRow {
  id: string;
  exam_id: string;
  teacher_id: string;
  student_ids_json: string;
  status: ExamSessionStatus;
  integrity_events_json: string;
  school_id: string;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
  exam_title: string | null;
}

interface IntegrityEvent {
  id: string;
  session_id: string;
  student_id: string;
  event_type: string;
  detail: string | null;
  description: string | null;
  occurred_at: string;
  timestamp: string;
  student_name?: string | null;
}

interface StudentNameRow {
  id: string;
  name: string;
}

interface StartSessionPayload {
  exam_id?: unknown;
  student_ids?: unknown;
}

interface LogEventPayload {
  student_id?: unknown;
  event_type?: unknown;
  detail?: unknown;
  description?: unknown;
}

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseRequiredText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AppError(`${field} is required`, 400);
  }
  return value.trim();
}

function parseOptionalText(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new AppError(`${field} must be text`, 400);
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseStringArrayJson(value: string, field: string): string[] {
  const parsed: unknown = JSON.parse(value || "[]");
  if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "string")) {
    throw new AppError(`${field} is not valid`, 500);
  }
  return parsed;
}

function parseStudentIds(value: unknown): string[] | undefined {
  if (value === undefined) return;
  if (!Array.isArray(value)) {
    throw new AppError("student_ids must be an array", 400);
  }
  const unique = [...new Set(value.map((studentId) => parseRequiredText(studentId, "student_id")))];
  if (unique.length === 0) {
    throw new AppError("student_ids must contain at least one student", 400);
  }
  return unique;
}

function parseStoredEvents(value: string, sessionId: string): IntegrityEvent[] {
  const parsed: unknown = JSON.parse(value || "[]");
  if (!Array.isArray(parsed)) {
    throw new AppError("integrity_events_json is not valid", 500);
  }

  return parsed.map((event, index) => {
    if (!isRecord(event)) {
      throw new AppError(`integrity event ${index} is not valid`, 500);
    }
    const studentId = parseRequiredText(event.student_id, "student_id");
    const eventType = parseRequiredText(event.event_type, "event_type");
    const occurredAt =
      typeof event.occurred_at === "string"
        ? event.occurred_at
        : parseRequiredText(event.timestamp, "timestamp");
    const detail = parseOptionalText(event.detail ?? event.description, "detail");
    return {
      description: detail,
      detail,
      event_type: eventType,
      id: typeof event.id === "string" ? event.id : `${sessionId}:${index}`,
      occurred_at: occurredAt,
      session_id: sessionId,
      student_id: studentId,
      timestamp: occurredAt,
    };
  });
}

async function getAccessibleSession(
  req: AuthRequest,
  sessionId: string,
  schoolId: string,
): Promise<ExamSessionRow> {
  const session = await qGet<ExamSessionRow>(
    `SELECT es.id, es.exam_id, es.teacher_id, es.student_ids_json, es.status,
            es.integrity_events_json, es.school_id, es.started_at, es.ended_at,
            es.created_at, e.title AS exam_title
     FROM exam_sessions es
     LEFT JOIN exams e
       ON e.id = es.exam_id
      AND e.school_id = es.school_id
     WHERE es.id = ?
       AND es.school_id = ?`,
    [sessionId, schoolId],
  );

  if (!(session && (req.user.role === "admin" || session.teacher_id === req.user.id))) {
    throw new AppError("Session not found", 404);
  }
  return session;
}

async function getExamAttendeeStudentIds(examId: string, schoolId: string): Promise<string[]> {
  const rows = await qAll<{ student_id: string }>(
    `SELECT student_id
     FROM exam_attendees
     WHERE exam_id = ?
       AND school_id = ?
       AND attendance_status != 'excused'
     ORDER BY student_id`,
    [examId, schoolId],
  );
  return rows.map((row) => row.student_id);
}

async function getStudentNameMap(studentIds: string[], schoolId: string) {
  if (studentIds.length === 0) return new Map<string, string>();
  const placeholders = studentIds.map(() => "?").join(", ");
  const rows = await qAll<StudentNameRow>(
    `SELECT id, name
     FROM students
     WHERE school_id = ?
       AND id IN (${placeholders})`,
    [schoolId, ...studentIds],
  );
  return new Map(rows.map((row) => [row.id, row.name]));
}

function toSessionResponse(session: ExamSessionRow, events: IntegrityEvent[] = []) {
  const studentIds = parseStringArrayJson(session.student_ids_json, "student_ids_json");
  return {
    class_id: null,
    class_name: null,
    ended_at: session.ended_at,
    events,
    exam_id: session.exam_id,
    exam_title: session.exam_title,
    id: session.id,
    integrity_events_json: session.integrity_events_json,
    school_id: session.school_id,
    started_at: session.started_at,
    status: session.status,
    student_ids: studentIds,
    student_ids_json: session.student_ids_json,
    summary_json: null,
    teacher_id: session.teacher_id,
  };
}

async function startSession(req: AuthRequest, res: Response) {
  const schoolId = requireExamSchoolId(req.user);
  const payload = (isRecord(req.body) ? req.body : {}) as StartSessionPayload;
  const examId = parseRequiredText(payload.exam_id, "exam_id");
  const exam = await assertManageableExam(req.user, examId);
  const providedStudentIds = parseStudentIds(payload.student_ids);
  const studentIds = providedStudentIds ?? (await getExamAttendeeStudentIds(examId, schoolId));

  if (studentIds.length === 0) {
    throw new AppError("No eligible students are registered for this exam", 400);
  }
  for (const studentId of studentIds) {
    await assertExamStudentEligible(req.user, exam, studentId);
  }

  const id = uuidv4();
  await qRun(
    `INSERT INTO exam_sessions (
       id,
       exam_id,
       teacher_id,
       student_ids_json,
       status,
       integrity_events_json,
       school_id,
       started_at
     ) VALUES (?, ?, ?, ?, 'active', '[]', ?, CURRENT_TIMESTAMP)`,
    [id, examId, req.user.id, JSON.stringify(studentIds), schoolId],
  );

  const session = await getAccessibleSession(req, id, schoolId);
  res.status(201).json({ status: "success", data: toSessionResponse(session) });
}

// GET /api/teacher/integrity
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const params: unknown[] = [schoolId];
    let ownerClause = "";

    if (req.user.role !== "admin") {
      ownerClause = "AND es.teacher_id = ?";
      params.push(req.user.id);
    }

    const sessions = await qAll<ExamSessionRow>(
      `SELECT es.id, es.exam_id, es.teacher_id, es.student_ids_json, es.status,
              es.integrity_events_json, es.school_id, es.started_at, es.ended_at,
              es.created_at, e.title AS exam_title
       FROM exam_sessions es
       LEFT JOIN exams e
         ON e.id = es.exam_id
        AND e.school_id = es.school_id
       WHERE es.school_id = ?
         ${ownerClause}
       ORDER BY es.started_at DESC, es.created_at DESC`,
      params,
    );

    res.json({ status: "success", data: sessions.map((session) => toSessionResponse(session)) });
  }),
);

// GET /api/teacher/integrity/:id
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const session = await getAccessibleSession(req, req.params.id, schoolId);
    const events = parseStoredEvents(session.integrity_events_json, session.id);
    const names = await getStudentNameMap(
      [...new Set(events.map((event) => event.student_id))],
      schoolId,
    );

    res.json({
      status: "success",
      data: toSessionResponse(
        session,
        events.map((event) => ({ ...event, student_name: names.get(event.student_id) ?? null })),
      ),
    });
  }),
);

// POST /api/teacher/integrity/start
router.post("/start", catchAsync(startSession));

// POST /api/teacher/integrity
router.post("/", catchAsync(startSession));

// POST /api/teacher/integrity/:id/event
router.post(
  "/:id/event",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const payload = (isRecord(req.body) ? req.body : {}) as LogEventPayload;
    const session = await getAccessibleSession(req, req.params.id, schoolId);
    if (session.status !== "active") {
      throw new AppError("Cannot log events for an ended session", 400);
    }

    const studentId = parseRequiredText(payload.student_id, "student_id");
    const studentIds = parseStringArrayJson(session.student_ids_json, "student_ids_json");
    if (!studentIds.includes(studentId)) {
      throw new AppError("Student is not in this monitoring session", 403);
    }

    const now = new Date().toISOString();
    const detail = parseOptionalText(payload.detail ?? payload.description, "detail");
    const event: IntegrityEvent = {
      description: detail,
      detail,
      event_type: parseRequiredText(payload.event_type, "event_type"),
      id: uuidv4(),
      occurred_at: now,
      session_id: session.id,
      student_id: studentId,
      timestamp: now,
    };
    const events = [...parseStoredEvents(session.integrity_events_json, session.id), event];

    await qRun(
      `UPDATE exam_sessions
       SET integrity_events_json = ?
       WHERE id = ?
         AND school_id = ?`,
      [JSON.stringify(events), session.id, schoolId],
    );

    res.status(201).json({ status: "success", data: event });
  }),
);

// PATCH /api/teacher/integrity/:id/end
router.patch(
  "/:id/end",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireExamSchoolId(req.user);
    const session = await getAccessibleSession(req, req.params.id, schoolId);
    if (session.status === "ended") {
      res.json({ status: "success", data: null });
      return;
    }

    await qRun(
      `UPDATE exam_sessions
       SET status = 'ended',
           ended_at = CURRENT_TIMESTAMP
       WHERE id = ?
         AND school_id = ?`,
      [session.id, schoolId],
    );

    res.json({ status: "success", data: null });
  }),
);

export default router;
