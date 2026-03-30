import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface PtcSlotRow {
  id: string;
  teacher_id: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  is_booked: number;
  school_id: string;
  created_at: string;
}

interface PtcBookingRow {
  id: string;
  slot_id: string;
  parent_id: string;
  student_id: string;
  notes: string | null;
  status: "confirmed" | "cancelled" | "completed";
  school_id: string;
  created_at: string;
}

const router = Router();
router.use(protect);

// GET /api/teacher/ptc/slots — teacher's available slots
router.get(
  "/slots",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { date_from, date_to } = req.query as {
      date_from?: string;
      date_to?: string;
    };
    let sql = `SELECT s.*, b.id AS booking_id, b.student_id, b.parent_id, b.notes AS booking_notes, b.status AS booking_status,
               st.name AS student_name
               FROM ptc_slots s
               LEFT JOIN ptc_bookings b ON b.slot_id = s.id AND b.status != 'cancelled'
               LEFT JOIN students st ON st.id = b.student_id
               WHERE s.teacher_id = ? AND s.school_id = ?`;
    const params: string[] = [req.user.id, req.user.school_id];

    if (date_from) {
      sql += ` AND s.slot_date >= ?`;
      params.push(date_from);
    }
    if (date_to) {
      sql += ` AND s.slot_date <= ?`;
      params.push(date_to);
    }
    sql += ` ORDER BY s.slot_date, s.start_time`;

    const slots = db.prepare(sql).all(...params);
    res.json({ status: "success", data: slots });
  }),
);

// POST /api/teacher/ptc/slots — create one or many slots
router.post(
  "/slots",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      slot_date,
      slots: slotList,
      duration_minutes,
    } = req.body as {
      slot_date?: string;
      duration_minutes?: number;
      slots?: Array<{
        slot_date: string;
        start_time: string;
        end_time: string;
        duration_minutes?: number;
      }>;
    };

    if (!slotList && !slot_date)
      throw new AppError("slot_date or slots array required", 400);

    const insert = db.prepare(
      `INSERT INTO ptc_slots (id, teacher_id, slot_date, start_time, end_time, duration_minutes, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    const created: string[] = [];

    if (slotList && Array.isArray(slotList)) {
      for (const s of slotList) {
        const id = uuidv4();
        insert.run(
          id,
          req.user.id,
          s.slot_date,
          s.start_time,
          s.end_time,
          s.duration_minutes ?? duration_minutes ?? 15,
          req.user.school_id,
        );
        created.push(id);
      }
    } else if (req.body.start_time && req.body.end_time) {
      const id = uuidv4();
      insert.run(
        id,
        req.user.id,
        slot_date,
        req.body.start_time,
        req.body.end_time,
        duration_minutes ?? 15,
        req.user.school_id,
      );
      created.push(id);
    }

    res.status(201).json({ status: "success", data: { created } });
  }),
);

// DELETE /api/teacher/ptc/slots/:id
router.delete(
  "/slots/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const slot = db
      .prepare(
        `SELECT id, is_booked FROM ptc_slots WHERE id = ? AND teacher_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | PtcSlotRow
      | undefined;
    if (!slot) throw new AppError("Slot not found", 404);
    if (slot.is_booked) throw new AppError("Cannot delete a booked slot", 400);
    db.prepare(`DELETE FROM ptc_slots WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

// GET /api/teacher/ptc/bookings — booked conferences for this teacher
router.get(
  "/bookings",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const bookings = db
      .prepare(
        `SELECT b.*, s.slot_date, s.start_time, s.end_time, st.name AS student_name
         FROM ptc_bookings b
         JOIN ptc_slots s ON s.id = b.slot_id
         JOIN students st ON st.id = b.student_id
         WHERE s.teacher_id = ? AND b.school_id = ?
         ORDER BY s.slot_date, s.start_time`,
      )
      .all(req.user.id, req.user.school_id) as (PtcBookingRow & {
      slot_date: string;
      start_time: string;
      end_time: string;
      student_name: string;
    })[];
    res.json({ status: "success", data: bookings });
  }),
);

// PATCH /api/teacher/ptc/bookings/:id — update status
router.patch(
  "/bookings/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { status } = req.body as {
      status: "confirmed" | "cancelled" | "completed";
    };
    const valid = ["confirmed", "cancelled", "completed"];
    if (!valid.includes(status)) throw new AppError("Invalid status", 400);

    const booking = db
      .prepare(
        `SELECT b.id, s.teacher_id FROM ptc_bookings b JOIN ptc_slots s ON s.id = b.slot_id WHERE b.id = ? AND b.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as
      | { id: string; teacher_id: string }
      | undefined;
    if (!booking || booking.teacher_id !== req.user.id)
      throw new AppError("Booking not found", 404);

    db.prepare(`UPDATE ptc_bookings SET status = ? WHERE id = ?`).run(
      status,
      req.params.id,
    );
    if (status === "cancelled") {
      db.prepare(
        `UPDATE ptc_slots SET is_booked = 0 WHERE id = (SELECT slot_id FROM ptc_bookings WHERE id = ?)`,
      ).run(req.params.id);
    }
    res.json({ status: "success", data: null });
  }),
);

export default router;
