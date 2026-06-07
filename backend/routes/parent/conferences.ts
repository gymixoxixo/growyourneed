import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { parentCanAccessStudent } from "../../services/guardian-access";
import { emitToSchool } from "../../socket";
import {
  parentConferenceNotesMaxLength,
  type ParentConferenceBookPayload,
  type ParentConferenceBooking,
  type ParentConferenceBookingEmptyResponse,
  type ParentConferenceBookingResponse,
  type ParentConferenceBookingsResponse,
  type ParentConferenceOverviewResponse,
  type ParentConferenceSlot,
  type ParentConferenceSlotsResponse,
} from "../../../shared/parent-conferences";
import { AppError, catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);

const conferenceBookingParamSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1),
  }),
});

const bookSlotBodySchema = z.object({
  slot_id: z.string().trim().min(1),
  student_id: z.string().trim().min(1).optional(),
  notes: z.string().trim().max(parentConferenceNotesMaxLength).optional(),
});

const bookSlotSchema = z.object({
  body: bookSlotBodySchema,
});

interface ParentConferenceScope {
  parentId: string;
  schoolId: string;
}

function getParentConferenceScope(req: AuthRequest): ParentConferenceScope {
  if (req.user.role !== "parent" || !req.user.school_id) {
    throw new AppError("Parent access required", 403);
  }

  return {
    parentId: req.user.id,
    schoolId: req.user.school_id,
  };
}

const slotColumns = `
  cs.id,
  cs.teacher_id,
  u.name AS teacher_name,
  cs.slot_date,
  cs.start_time,
  cs.end_time,
  cs.duration_minutes,
  cs.status,
  cs.school_id,
  cs.created_at,
  cs.updated_at
`;

const bookingColumns = `
  cb.id,
  cb.slot_id,
  cs.slot_date,
  cs.start_time,
  cs.end_time,
  u.name AS teacher_name,
  cb.parent_id,
  cb.student_id,
  s.name AS student_name,
  cb.notes,
  cb.status,
  cb.school_id,
  cb.created_at,
  cb.updated_at
`;

function listAvailableSlots(schoolId: string): ParentConferenceSlot[] {
  return db
    .prepare(
      `SELECT ${slotColumns}
       FROM conference_slots cs
       LEFT JOIN users u
         ON u.id = cs.teacher_id
        AND u.school_id = cs.school_id
       WHERE cs.school_id = ?
         AND cs.status = 'available'
         AND cs.slot_date >= date('now')
       ORDER BY cs.slot_date ASC, cs.start_time ASC`,
    )
    .all(schoolId) as ParentConferenceSlot[];
}

function listParentBookings(
  parentId: string,
  schoolId: string,
): ParentConferenceBooking[] {
  return db
    .prepare(
      `SELECT ${bookingColumns}
       FROM conference_bookings cb
       LEFT JOIN conference_slots cs
         ON cs.id = cb.slot_id
        AND cs.school_id = cb.school_id
       LEFT JOIN users u
         ON u.id = cs.teacher_id
        AND u.school_id = cs.school_id
       LEFT JOIN students s
         ON s.id = cb.student_id
        AND s.school_id = cb.school_id
       WHERE cb.parent_id = ?
         AND cb.school_id = ?
       ORDER BY cs.slot_date DESC, cs.start_time DESC, cb.created_at DESC`,
    )
    .all(parentId, schoolId) as ParentConferenceBooking[];
}

function getParentBooking(
  bookingId: string,
  parentId: string,
  schoolId: string,
): ParentConferenceBooking {
  const booking = db
    .prepare(
      `SELECT ${bookingColumns}
       FROM conference_bookings cb
       LEFT JOIN conference_slots cs
         ON cs.id = cb.slot_id
        AND cs.school_id = cb.school_id
       LEFT JOIN users u
         ON u.id = cs.teacher_id
        AND u.school_id = cs.school_id
       LEFT JOIN students s
         ON s.id = cb.student_id
        AND s.school_id = cb.school_id
       WHERE cb.id = ?
         AND cb.parent_id = ?
         AND cb.school_id = ?`,
    )
    .get(bookingId, parentId, schoolId) as
    | ParentConferenceBooking
    | undefined;

  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  return booking;
}

function normalizeOptionalText(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

router.get(
  "/",
  catchAsync(
    async (req: AuthRequest, res: Response<ParentConferenceOverviewResponse>) => {
      const { parentId, schoolId } = getParentConferenceScope(req);

      res.json({
        status: "success",
        data: {
          availableSlots: listAvailableSlots(schoolId),
          myBookings: listParentBookings(parentId, schoolId),
        },
      });
    },
  ),
);

router.get(
  "/slots",
  catchAsync(
    async (req: AuthRequest, res: Response<ParentConferenceSlotsResponse>) => {
      const { schoolId } = getParentConferenceScope(req);
      res.json({ status: "success", data: listAvailableSlots(schoolId) });
    },
  ),
);

router.get(
  "/bookings",
  catchAsync(
    async (req: AuthRequest, res: Response<ParentConferenceBookingsResponse>) => {
      const { parentId, schoolId } = getParentConferenceScope(req);
      res.json({ status: "success", data: listParentBookings(parentId, schoolId) });
    },
  ),
);

router.post(
  "/bookings",
  validate(bookSlotSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<ParentConferenceBookingResponse>) => {
      const { parentId, schoolId } = getParentConferenceScope(req);
      const payload: ParentConferenceBookPayload =
        bookSlotBodySchema.parse(req.body);
      const studentId = normalizeOptionalText(payload.student_id);

      if (
        studentId &&
        !parentCanAccessStudent(req.user, studentId, "profile")
      ) {
        throw new AppError("Student not found or not your child", 403);
      }

      const bookConference = db.transaction(() => {
        const slot = db
          .prepare(
            `SELECT ${slotColumns}
             FROM conference_slots cs
             LEFT JOIN users u
               ON u.id = cs.teacher_id
              AND u.school_id = cs.school_id
             WHERE cs.id = ?
               AND cs.school_id = ?
               AND cs.status = 'available'
               AND cs.slot_date >= date('now')`,
          )
          .get(payload.slot_id, schoolId) as ParentConferenceSlot | undefined;

        if (!slot) {
          throw new AppError("Slot not available", 404);
        }

        const existing = db
          .prepare(
            `SELECT id
             FROM conference_bookings
             WHERE slot_id = ?
               AND status = 'booked'
               AND school_id = ?`,
          )
          .get(payload.slot_id, schoolId) as { id: string } | undefined;

        if (existing) {
          throw new AppError("Slot already booked", 409);
        }

        const id = uuidv4();
        db.prepare(
          `INSERT INTO conference_bookings (
             id,
             slot_id,
             parent_id,
             student_id,
             notes,
             status,
             school_id
           )
           VALUES (?, ?, ?, ?, ?, 'booked', ?)`,
        ).run(
          id,
          payload.slot_id,
          parentId,
          studentId,
          normalizeOptionalText(payload.notes),
          schoolId,
        );

        const update = db
          .prepare(
            `UPDATE conference_slots
             SET status = 'booked',
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?
               AND school_id = ?
               AND status = 'available'`,
          )
          .run(payload.slot_id, schoolId);

        if (update.changes !== 1) {
          throw new AppError("Slot already booked", 409);
        }

        return getParentBooking(id, parentId, schoolId);
      });

      const booking = bookConference();

      emitToSchool(schoolId, "conference-booking:updated", {
        id: booking.id,
        slot_id: booking.slot_id,
        parent_id: booking.parent_id,
        student_id: booking.student_id,
        action: "booked",
      });

      res.status(201).json({ status: "success", data: booking });
    },
  ),
);

router.delete(
  "/bookings/:id",
  validate(conferenceBookingParamSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<ParentConferenceBookingEmptyResponse>,
    ) => {
      const { parentId, schoolId } = getParentConferenceScope(req);
      const { id } = conferenceBookingParamSchema.shape.params.parse(
        req.params,
      );

      const cancelConference = db.transaction(() => {
        const booking = getParentBooking(id, parentId, schoolId);

        if (booking.status !== "booked") {
          throw new AppError("Booking cannot be cancelled", 400);
        }

        db.prepare(
          `UPDATE conference_bookings
           SET status = 'cancelled',
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?
             AND parent_id = ?
             AND school_id = ?`,
        ).run(id, parentId, schoolId);

        db.prepare(
          `UPDATE conference_slots
           SET status = 'available',
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?
             AND school_id = ?`,
        ).run(booking.slot_id, schoolId);

        return booking;
      });

      const booking = cancelConference();

      emitToSchool(schoolId, "conference-booking:updated", {
        id: booking.id,
        slot_id: booking.slot_id,
        parent_id: booking.parent_id,
        student_id: booking.student_id,
        action: "cancelled",
      });

      res.json({ status: "success", data: null });
    },
  ),
);

export default router;
