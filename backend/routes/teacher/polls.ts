import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

type PollType = "exit-ticket" | "poll" | "quiz";
type PollStatus = "active" | "closed" | "draft";

interface PollRow {
  id: string;
  teacher_id: string;
  class_id: string;
  class_name: string | null;
  title: string;
  question: string;
  type: PollType;
  questions_json: string;
  response_count: number | string;
  status: PollStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface PollResponseRow {
  id: string;
  poll_id: string;
  student_id: string;
  answers_json: string;
  submitted_at: string;
  school_id: string;
  student_name: string;
}

interface PollResult {
  count: number;
  option: string;
  percentage: number;
}

interface PollQuestion {
  options?: string[];
  poll_type?: string;
  question?: string;
  title?: string;
}

interface CreatePollPayload {
  class_id?: unknown;
  options?: unknown;
  question?: unknown;
  questions?: unknown;
  title?: unknown;
  type?: unknown;
}

interface ClassAccessRow {
  id: string;
}

interface PollIdRow {
  id: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

const pollTypes: PollType[] = ["poll", "exit-ticket", "quiz"];
const pollStatuses: PollStatus[] = ["draft", "active", "closed"];

const POLL_COLUMNS = `p.id, p.teacher_id, p.class_id, co.name AS class_name, p.title,
  p.title AS question, p.type, p.questions_json, p.status, p.school_id, p.created_at, p.updated_at,
  (SELECT COUNT(*) FROM poll_responses r WHERE r.poll_id = p.id AND r.school_id = p.school_id) AS response_count`;

function requirePollSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped poll access required", 403);
  }
  return req.user.school_id;
}

function isPollType(value: unknown): value is PollType {
  return typeof value === "string" && pollTypes.some((type) => type === value);
}

function isPollStatus(value: unknown): value is PollStatus {
  return typeof value === "string" && pollStatuses.some((status) => status === value);
}

function requiredText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AppError(`${field} is required`, 400);
  }
  return value.trim();
}

function parseStringList(value: unknown, field: string): string[] {
  if (!Array.isArray(value)) {
    throw new AppError(`${field} must be an array`, 400);
  }
  const parsed: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") {
      throw new AppError(`${field} must contain only strings`, 400);
    }
    const trimmed = item.trim();
    if (trimmed) parsed.push(trimmed);
  }
  return parsed;
}

function parsePollQuestion(value: unknown, index: number): PollQuestion {
  if (!value || typeof value !== "object") {
    throw new AppError(`questions[${index}] must be an object`, 400);
  }
  const record = value as Record<string, unknown>;
  const question = requiredText(record.question ?? record.title, `questions[${index}].question`);
  const parsed: PollQuestion = { question };
  if (typeof record.poll_type === "string" && record.poll_type.trim()) {
    parsed.poll_type = record.poll_type.trim();
  }
  if (record.options !== undefined) {
    parsed.options = parseStringList(record.options, `questions[${index}].options`);
  }
  return parsed;
}

function parseQuestions(payload: CreatePollPayload, title: string): PollQuestion[] {
  if (Array.isArray(payload.questions) && payload.questions.length > 0) {
    return payload.questions.map((question, index) => parsePollQuestion(question, index));
  }

  if (payload.options !== undefined) {
    return [
      {
        options: parseStringList(payload.options, "options"),
        question: title,
      },
    ];
  }

  throw new AppError("questions are required", 400);
}

function parseFirstQuestionOptions(questionsJson: string): string[] {
  try {
    const parsed: unknown = JSON.parse(questionsJson);
    if (!Array.isArray(parsed)) return [];
    const first = parsed[0] as PollQuestion | undefined;
    if (!(first && Array.isArray(first.options))) return [];
    return first.options.filter((option): option is string => typeof option === "string");
  } catch {
    return [];
  }
}

function extractAnswers(answersJson: string): string[] {
  try {
    const parsed: unknown = JSON.parse(answersJson);
    if (typeof parsed === "string") return [parsed];
    if (Array.isArray(parsed)) {
      return parsed.filter((answer): answer is string => typeof answer === "string");
    }
    if (parsed && typeof parsed === "object") {
      const record = parsed as Record<string, unknown>;
      const answer = record.answer ?? record.option ?? record.selected;
      return typeof answer === "string" ? [answer] : [];
    }
    return [];
  } catch {
    return [];
  }
}

function buildPollResults(poll: PollRow, responses: PollResponseRow[]): PollResult[] {
  const counts = new Map<string, number>();
  for (const option of parseFirstQuestionOptions(poll.questions_json)) {
    counts.set(option, 0);
  }

  for (const response of responses) {
    for (const answer of extractAnswers(response.answers_json)) {
      counts.set(answer, (counts.get(answer) ?? 0) + 1);
    }
  }

  const totalResponses = responses.length;
  return [...counts.entries()].map(([option, count]) => ({
    option,
    count,
    percentage: totalResponses > 0 ? Math.round((count / totalResponses) * 100) : 0,
  }));
}

async function assertClassAccess(req: AuthRequest, classId: string, schoolId: string) {
  let sql = `SELECT c.id
             FROM classes c
             JOIN courses co
               ON co.id = c.course_id
              AND co.school_id = c.school_id
             WHERE c.id = ?
               AND c.school_id = ?`;
  const params = [classId, schoolId];

  if (req.user.role !== "admin") {
    sql += " AND co.teacher_id = ?";
    params.push(req.user.id);
  }

  const row = await qGet<ClassAccessRow>(sql, params);
  if (!row) {
    throw new AppError("Class not found or not yours", 403);
  }
}

async function getPoll(req: AuthRequest, pollId: string, schoolId: string): Promise<PollRow> {
  let sql = `SELECT ${POLL_COLUMNS}
             FROM classroom_polls p
             LEFT JOIN classes c
               ON c.id = p.class_id
              AND c.school_id = p.school_id
             LEFT JOIN courses co
               ON co.id = c.course_id
              AND co.school_id = c.school_id
             WHERE p.id = ?
               AND p.school_id = ?`;
  const params = [pollId, schoolId];

  if (req.user.role !== "admin") {
    sql += " AND p.teacher_id = ?";
    params.push(req.user.id);
  }

  const poll = await qGet<PollRow>(sql, params);
  if (!poll) {
    throw new AppError("Poll not found", 404);
  }
  return poll;
}

// GET /api/teacher/polls
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requirePollSchoolId(req);
    const { class_id, status } = req.query as {
      class_id?: string;
      status?: string;
    };
    let sql = `SELECT ${POLL_COLUMNS}
               FROM classroom_polls p
               LEFT JOIN classes c
                 ON c.id = p.class_id
                AND c.school_id = p.school_id
               LEFT JOIN courses co
                 ON co.id = c.course_id
                AND co.school_id = c.school_id
               WHERE p.school_id = ?`;
    const params: string[] = [schoolId];
    if (req.user.role !== "admin") {
      sql += " AND p.teacher_id = ?";
      params.push(req.user.id);
    }
    if (class_id) {
      sql += ` AND p.class_id = ?`;
      params.push(class_id);
    }
    if (status) {
      if (!isPollStatus(status)) throw new AppError("Invalid status", 400);
      sql += ` AND p.status = ?`;
      params.push(status);
    }
    sql += ` ORDER BY p.created_at DESC`;
    const polls = await qAll<PollRow>(sql, params);
    res.json({ status: "success", data: polls });
  }),
);

// GET /api/teacher/polls/:id/results
router.get(
  "/:id/results",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requirePollSchoolId(req);
    const poll = await getPoll(req, req.params.id, schoolId);
    const responses = await qAll<PollResponseRow>(
      `SELECT r.id, r.poll_id, r.student_id, r.answers_json, r.submitted_at, r.school_id,
              s.name AS student_name
       FROM poll_responses r
       JOIN students s
         ON s.id = r.student_id
        AND s.school_id = r.school_id
       WHERE r.poll_id = ?
         AND r.school_id = ?
       ORDER BY r.submitted_at`,
      [req.params.id, schoolId],
    );
    const results = buildPollResults(poll, responses);

    res.json({
      status: "success",
      data: { poll, responses, results, total_responses: responses.length },
    });
  }),
);

// POST /api/teacher/polls — create poll
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requirePollSchoolId(req);
    const payload = req.body as CreatePollPayload;
    const classId = requiredText(payload.class_id, "class_id");
    const title = requiredText(payload.title ?? payload.question, "title");
    const type = payload.type ?? "poll";
    if (!isPollType(type)) throw new AppError("Invalid type", 400);
    const questions = parseQuestions(payload, title);
    await assertClassAccess(req, classId, schoolId);

    const id = uuidv4();
    await qRun(
      `INSERT INTO classroom_polls (id, teacher_id, class_id, title, type, questions_json, status, school_id)
       VALUES (?, ?, ?, ?, ?, ?, 'draft', ?)`,
      [id, req.user.id, classId, title, type, JSON.stringify(questions), schoolId],
    );

    const poll = await getPoll(req, id, schoolId);
    res.status(201).json({ status: "success", data: poll });
  }),
);

// PATCH /api/teacher/polls/:id/status — activate or close
router.patch(
  "/:id/status",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requirePollSchoolId(req);
    const { status } = req.body as { status: PollStatus };
    if (!isPollStatus(status)) throw new AppError("Invalid status", 400);

    const poll = await qGet<PollIdRow>(
      `SELECT id FROM classroom_polls
       WHERE id = ?
         AND school_id = ?
         AND (? = 'admin' OR teacher_id = ?)`,
      [req.params.id, schoolId, req.user.role, req.user.id],
    );
    if (!poll) throw new AppError("Poll not found", 404);

    await qRun(
      `UPDATE classroom_polls
       SET status = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [status, req.params.id, schoolId],
    );
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/teacher/polls/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requirePollSchoolId(req);
    const poll = await qGet<PollIdRow>(
      `SELECT id FROM classroom_polls
       WHERE id = ?
         AND school_id = ?
         AND (? = 'admin' OR teacher_id = ?)`,
      [req.params.id, schoolId, req.user.role, req.user.id],
    );
    if (!poll) throw new AppError("Poll not found", 404);
    await qRun(`DELETE FROM classroom_polls WHERE id = ? AND school_id = ?`, [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: null });
  }),
);

export default router;
