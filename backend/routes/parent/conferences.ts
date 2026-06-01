import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { emitToSchool } from "../../socket";
import { AppError, catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);

// GET /api/parent/conferences — redirect info or combined data
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    // Return available slots and parent's bookings in one call
    const slots = db
      .prepare(
        `SELECT cs.*, u.name as teacher_name
         FROM conference_slots cs
         LEFT JOIN users u ON cs.teacher_id = u.id
         WHERE cs.school_id = ? AND cs.status = 'available' AND cs.slot_date >= date('now')
         ORDER BY cs.slot_date ASC, cs.start_time ASC`,
      )
      .all(req.user.school_id) as ConferenceSlotRow[];

    const bookings = db
      .prepare(
        `SELECT cb.*,
                cs.slot_date, cs.start_time, cs.end_time,
                u.name as teacher_name,
                s.name as student_name
         FROM conference_bookings cb
         LEFT JOIN conference_slots cs ON cb.slot_id = cs.id
         LEFT JOIN users u ON cs.teacher_id = u.id
         LEFT JOIN students s ON cb.student_id = s.id
         WHERE cb.parent_id = ? AND cb.school_id = ?
         ORDER BY cs.slot_date DESC, cs.start_time DESC`,
      )
      .all(req.user.id, req.user.school_id) as ConferenceBookingRow[];

    res.json({
      status: "success",
      data: { availableSlots: slots, myBookings: bookings },
    });
  }),
);

interface ConferenceSlotRow {
  id: string;
  teacher_id: string;
  teacher_name: string | null;
  slot_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: "available" | "booked" | "cancelled";
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface ConferenceBookingRow {
  id: string;
  slot_id: string;
  slot_date: string | null;
  start_time: string | null;
  end_time: string | null;
  teacher_name: string | null;
  parent_id: string;
  student_id: string | null;
  student_name: string | null;
  notes: string | null;
  status: "booked" | "cancelled" | "completed";
  school_id: string;
  created_at: string;
  updated_at: string;
}

const bookSlotBodySchema = z.object({
  slot_id: z.string().min(1),
  student_id: z.string().optional(),
  notes: z.string().max(500).optional(),
});
const bookSlotSchema = z.object({
  body: bookSlotBodySchema,
});

// GET /api/parent/conferences/slots — all available slots
router.get(
  "/slots",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT cs.*, u.name as teacher_name
         FROM conference_slots cs
         LEFT JOIN users u ON cs.teacher_id = u.id
         WHERE cs.school_id = ? AND cs.status = 'available' AND cs.slot_date >= date('now')
         ORDER BY cs.slot_date ASC, cs.start_time ASC`,
      )
      .all(req.user.school_id) as ConferenceSlotRow[];
    res.json({ status: "success", data: rows });
  }),
);

// GET /api/parent/conferences/bookings — parent's own bookings
router.get(
  "/bookings",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT cb.*,
                cs.slot_date, cs.start_time, cs.end_time,
                u.name as teacher_name,
                s.name as student_name
         FROM conference_bookings cb
         LEFT JOIN conference_slots cs ON cb.slot_id = cs.id
         LEFT JOIN users u ON cs.teacher_id = u.id
         LEFT JOIN students s ON cb.student_id = s.id
         WHERE cb.parent_id = ? AND cb.school_id = ?
         ORDER BY cs.slot_date DESC, cs.start_time DESC`,
      )
      .all(req.user.id, req.user.school_id) as ConferenceBookingRow[];
    res.json({ status: "success", data: rows });
  }),
);

// POST /api/parent/conferences/bookings — book a slot
router.post(
  "/bookings",
  validate(bookSlotSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { slot_id, student_id, notes } = req.body as z.infer<
      typeof bookSlotBodySchema
    >;

    const slot = db
      .prepare(
        `SELECT id, teacher_id, slot_date, start_time, end_time, duration_minutes, status, school_id, created_at, updated_at FROM conference_slots WHERE id = ? AND school_id = ? AND status = 'available'`,
      )
      .get(slot_id, req.user.school_id) as ConferenceSlotRow | undefined;
    if (!slot) return next(new AppError("Slot not available", 404));

    // Prevent double-booking same slot
    const existing = db
      .prepare(
        `SELECT id FROM conference_bookings WHERE slot_id = ? AND status = 'booked' AND school_id = ?`,
      )
      .get(slot_id, req.user.school_id);
    if (existing) return next(new AppError("Slot already booked", 409));

    const id = uuidv4();
    db.prepare(
      `INSERT INTO conference_bookings (id, slot_id, parent_id, student_id, notes, status, school_id)
       VALUES (?, ?, ?, ?, ?, 'booked', ?)`,
    ).run(
      id,
      slot_id,
      req.user.id,
      student_id ?? null,
      notes ?? null,
      req.user.school_id,
    );

    db.prepare(
      `UPDATE conference_slots SET status = 'booked', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?`,
    ).run(slot_id, req.user.school_id);

    emitToSchool(req.user.school_id, "conference-booking:updated", {
      id,
      slot_id,
      parent_id: req.user.id,
      student_id: student_id ?? null,
      action: "booked",
    });

    res.status(201).json({ status: "success", data: { id } });
  }),
);

// DELETE /api/parent/conferences/bookings/:id — cancel booking
router.delete(
  "/bookings/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const booking = db
      .prepare(
        `SELECT cb.*, cs.slot_date FROM conference_bookings cb
         LEFT JOIN conference_slots cs ON cb.slot_id = cs.id
         WHERE cb.id = ? AND cb.parent_id = ? AND cb.school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | (ConferenceBookingRow & { slot_date: string })
      | undefined;

    if (!booking) return next(new AppError("Booking not found", 404));
    if (booking.status !== "booked")
      return next(new AppError("Booking cannot be cancelled", 400));

    db.prepare(
      `UPDATE conference_bookings SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?`,
    ).run(req.params.id, req.user.school_id);

    db.prepare(
      `UPDATE conference_slots SET status = 'available', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?`,
    ).run(booking.slot_id, req.user.school_id);

    emitToSchool(req.user.school_id, "conference-booking:updated", {
      id: booking.id,
      slot_id: booking.slot_id,
      parent_id: booking.parent_id,
      student_id: booking.student_id,
      action: "cancelled",
    });

    res.json({ status: "success", data: null });
  }),
);

export default router;
