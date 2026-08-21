import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { knex, qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface SeatingChartRow {
  id: string;
  class_id: string;
  course_id: string;
  teacher_id: string;
  name: string;
  rows: number;
  cols: number;
  columns: number;
  class_name: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface SeatRow {
  id: string;
  chart_id: string;
  student_id: string | null;
  row_index: number;
  col_index: number;
  school_id: string;
  student_name: string | null;
  student_number: string | null;
  label: string | null;
}

interface CreateChartPayload {
  class_id?: unknown;
  cols?: unknown;
  columns?: unknown;
  name?: unknown;
  rows?: unknown;
}

interface SaveSeatsPayload {
  seats?: unknown;
}

interface SeatPayload {
  col_index: number;
  row_index: number;
  student_id: string | null;
}

interface ClassAccessRow {
  course_id: string;
  id: string;
}

interface IdRow {
  id: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

const CHART_COLUMNS = `sc.id, sc.class_id, sc.teacher_id, sc.name, sc.rows, sc.cols,
  sc.cols AS columns, sc.school_id, sc.created_at, sc.updated_at,
  c.course_id, co.name AS class_name`;

function requireSeatingSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped seating access required", 403);
  }
  return req.user.school_id;
}

function requiredText(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AppError(`${field} is required`, 400);
  }
  return value.trim();
}

function optionalText(value: unknown): string | undefined {
  if (value === undefined || value === null) return;
  if (typeof value !== "string") throw new AppError("name must be a string", 400);
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseDimension(value: unknown, field: string, fallback: number): number {
  const parsed = value === undefined || value === null ? fallback : Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 12) {
    throw new AppError(`${field} must be an integer between 1 and 12`, 400);
  }
  return parsed;
}

function parseSeatIndex(value: unknown, field: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new AppError(`${field} must be a non-negative integer`, 400);
  }
  return parsed;
}

function parseStudentId(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") throw new AppError("student_id must be a string or null", 400);
  return value.trim() || null;
}

function parseSeats(value: unknown, chart: SeatingChartRow): SeatPayload[] {
  if (!Array.isArray(value)) throw new AppError("seats array is required", 400);
  const seenPositions = new Set<string>();
  const seenStudents = new Set<string>();
  return value.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new AppError(`seats[${index}] must be an object`, 400);
    }
    const record = item as Record<string, unknown>;
    const rowIndex = parseSeatIndex(record.row_index, `seats[${index}].row_index`);
    const colIndex = parseSeatIndex(record.col_index, `seats[${index}].col_index`);
    if (rowIndex >= chart.rows || colIndex >= chart.cols) {
      throw new AppError(`seats[${index}] is outside the chart dimensions`, 400);
    }
    const positionKey = `${rowIndex}:${colIndex}`;
    if (seenPositions.has(positionKey)) {
      throw new AppError(
        `Duplicate seat position at row ${rowIndex + 1}, column ${colIndex + 1}`,
        400,
      );
    }
    seenPositions.add(positionKey);
    const studentId = parseStudentId(record.student_id);
    if (studentId) {
      if (seenStudents.has(studentId)) {
        throw new AppError("A student can only be assigned to one seat", 400);
      }
      seenStudents.add(studentId);
    }
    return { col_index: colIndex, row_index: rowIndex, student_id: studentId };
  });
}

async function assertClassAccess(
  req: AuthRequest,
  classId: string,
  schoolId: string,
): Promise<ClassAccessRow> {
  let sql = `SELECT c.id, c.course_id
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
  return row;
}

async function getChart(
  req: AuthRequest,
  chartId: string,
  schoolId: string,
): Promise<SeatingChartRow> {
  let sql = `SELECT ${CHART_COLUMNS}
             FROM seating_charts sc
             JOIN classes c
               ON c.id = sc.class_id
              AND c.school_id = sc.school_id
             JOIN courses co
               ON co.id = c.course_id
              AND co.school_id = c.school_id
             WHERE sc.id = ?
               AND sc.school_id = ?`;
  const params = [chartId, schoolId];

  if (req.user.role !== "admin") {
    sql += " AND sc.teacher_id = ?";
    params.push(req.user.id);
  }

  const chart = await qGet<SeatingChartRow>(sql, params);
  if (!chart) throw new AppError("Seating chart not found", 404);
  return chart;
}

async function assertStudentsBelongToChartClass(
  seats: SeatPayload[],
  chart: SeatingChartRow,
  schoolId: string,
) {
  const studentIds = [
    ...new Set(seats.map((seat) => seat.student_id).filter((id): id is string => Boolean(id))),
  ];
  for (const studentId of studentIds) {
    const row = await qGet<IdRow>(
      `SELECT s.id
       FROM students s
       JOIN enrollments e
         ON e.student_id = s.id
        AND e.school_id = s.school_id
       WHERE s.id = ?
         AND s.school_id = ?
         AND e.course_id = ?
         AND e.status = 'active'`,
      [studentId, schoolId, chart.course_id],
    );
    if (!row) {
      throw new AppError("Student not found in this class", 403);
    }
  }
}

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSeatingSchoolId(req);
    let sql = `SELECT ${CHART_COLUMNS}
               FROM seating_charts sc
               JOIN classes c
                 ON c.id = sc.class_id
                AND c.school_id = sc.school_id
               JOIN courses co
                 ON co.id = c.course_id
                AND co.school_id = c.school_id
               WHERE sc.school_id = ?`;
    const params = [schoolId];
    if (req.user.role !== "admin") {
      sql += " AND sc.teacher_id = ?";
      params.push(req.user.id);
    }
    sql += " ORDER BY sc.updated_at DESC";
    const charts = await qAll<SeatingChartRow>(sql, params);
    res.json({ status: "success", data: charts });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSeatingSchoolId(req);
    const chart = await getChart(req, req.params.id, schoolId);
    const seats = await qAll<SeatRow>(
      `SELECT ss.id, ss.chart_id, ss.student_id, ss.row_index, ss.col_index, ss.school_id,
              s.name AS student_name, NULL AS student_number, s.name AS label
       FROM seating_seats ss
       LEFT JOIN students s
         ON s.id = ss.student_id
        AND s.school_id = ss.school_id
       WHERE ss.chart_id = ?
         AND ss.school_id = ?
       ORDER BY ss.row_index, ss.col_index`,
      [req.params.id, schoolId],
    );

    res.json({ status: "success", data: { ...chart, seats } });
  }),
);

router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSeatingSchoolId(req);
    const payload = req.body as CreateChartPayload;
    const classId = requiredText(payload.class_id, "class_id");
    await assertClassAccess(req, classId, schoolId);

    const id = uuidv4();
    const name = optionalText(payload.name) ?? "Default Layout";
    const rows = parseDimension(payload.rows, "rows", 5);
    const cols = parseDimension(payload.columns ?? payload.cols, "columns", 6);
    await qRun(
      `INSERT INTO seating_charts (id, class_id, teacher_id, name, rows, cols, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, classId, req.user.id, name, rows, cols, schoolId],
    );

    const chart = await getChart(req, id, schoolId);
    res.status(201).json({ status: "success", data: chart });
  }),
);

router.put(
  "/:id/seats",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSeatingSchoolId(req);
    const chart = await getChart(req, req.params.id, schoolId);
    const payload = req.body as SaveSeatsPayload;
    const seats = parseSeats(payload.seats, chart);
    await assertStudentsBelongToChartClass(seats, chart, schoolId);

    await knex.transaction(async (trx) => {
      await trx.raw("DELETE FROM seating_seats WHERE chart_id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
      for (const seat of seats) {
        await trx.raw(
          `INSERT INTO seating_seats (id, chart_id, student_id, row_index, col_index, school_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [uuidv4(), req.params.id, seat.student_id, seat.row_index, seat.col_index, schoolId],
        );
      }
      await trx.raw(
        "UPDATE seating_charts SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
        [req.params.id, schoolId],
      );
    });

    res.json({ status: "success", data: null });
  }),
);

router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSeatingSchoolId(req);
    await getChart(req, req.params.id, schoolId);
    await knex.transaction(async (trx) => {
      await trx.raw("DELETE FROM seating_seats WHERE chart_id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
      await trx.raw("DELETE FROM seating_charts WHERE id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
    });
    res.json({ status: "success", data: null });
  }),
);

export default router;
