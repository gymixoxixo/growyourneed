import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface SeatingChartRow {
  id: string;
  class_id: string;
  teacher_id: string;
  name: string;
  rows: number;
  cols: number;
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
}

const router = Router();
router.use(protect);

// GET /api/teacher/seating — all charts for this teacher
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const charts = db
      .prepare(
        `SELECT sc.*, co.name AS class_name FROM seating_charts sc
         LEFT JOIN classes c ON c.id = sc.class_id
         LEFT JOIN courses co ON co.id = c.course_id
         WHERE sc.teacher_id = ? AND sc.school_id = ? ORDER BY sc.updated_at DESC`,
      )
      .all(req.user.id, req.user.school_id) as (SeatingChartRow & {
      class_name: string;
    })[];
    res.json({ status: "success", data: charts });
  }),
);

// GET /api/teacher/seating/:id — chart with seat assignments
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const chart = db
      .prepare(
        `SELECT sc.*, co.name AS class_name FROM seating_charts sc
         LEFT JOIN classes c ON c.id = sc.class_id
         LEFT JOIN courses co ON co.id = c.course_id
         WHERE sc.id = ? AND sc.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as
      | (SeatingChartRow & { class_name: string })
      | undefined;
    if (!chart) throw new AppError("Seating chart not found", 404);

    const seats = db
      .prepare(
        `SELECT ss.*, s.name AS student_name
         FROM seating_seats ss
         LEFT JOIN students s ON s.id = ss.student_id
         WHERE ss.chart_id = ? AND ss.school_id = ? ORDER BY ss.row_index, ss.col_index`,
      )
      .all(req.params.id, req.user.school_id) as (SeatRow & {
      student_name: string | null;
    })[];

    res.json({ status: "success", data: { ...chart, seats } });
  }),
);

// POST /api/teacher/seating — create chart
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { class_id, name, rows, cols } = req.body as {
      class_id: string;
      name?: string;
      rows?: number;
      cols?: number;
    };
    if (!class_id) throw new AppError("class_id is required", 400);
    const id = uuidv4();
    db.prepare(
      `INSERT INTO seating_charts (id, class_id, teacher_id, name, rows, cols, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      class_id,
      req.user.id,
      name ?? "Default Layout",
      rows ?? 5,
      cols ?? 6,
      req.user.school_id,
    );
    const chart = db
      .prepare(
        `SELECT id, class_id, teacher_id, name, rows, cols, school_id, created_at, updated_at FROM seating_charts WHERE id = ?`,
      )
      .get(id) as SeatingChartRow;
    res.status(201).json({ status: "success", data: chart });
  }),
);

// PUT /api/teacher/seating/:id/seats — bulk save seat assignments
router.put(
  "/:id/seats",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const chart = db
      .prepare(
        `SELECT id FROM seating_charts WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id);
    if (!chart) throw new AppError("Seating chart not found", 404);

    const { seats } = req.body as {
      seats: Array<{
        row_index: number;
        col_index: number;
        student_id: string | null;
      }>;
    };
    if (!Array.isArray(seats))
      throw new AppError("seats array is required", 400);

    // Replace all seats for this chart
    db.prepare(`DELETE FROM seating_seats WHERE chart_id = ?`).run(
      req.params.id,
    );
    const insertSeat = db.prepare(
      `INSERT INTO seating_seats (id, chart_id, student_id, row_index, col_index, school_id) VALUES (?, ?, ?, ?, ?, ?)`,
    );
    for (const seat of seats) {
      insertSeat.run(
        uuidv4(),
        req.params.id,
        seat.student_id ?? null,
        seat.row_index,
        seat.col_index,
        req.user.school_id,
      );
    }
    db.prepare(
      `UPDATE seating_charts SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

// DELETE /api/teacher/seating/:id
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const chart = db
      .prepare(
        `SELECT id FROM seating_charts WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id);
    if (!chart) throw new AppError("Seating chart not found", 404);
    db.prepare(`DELETE FROM seating_charts WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
