import { type Response, Router } from "express";
import type { Knex } from "knex";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import {
  type ParentConferenceBooking,
  type ParentConferenceBookingEmptyResponse,
  type ParentConferenceBookingResponse,
  type ParentConferenceBookingsResponse,
  type ParentConferenceBookPayload,
  type ParentConferenceOverviewResponse,
  type ParentConferenceSlot,
  type ParentConferenceSlotsResponse,
  parentConferenceNotesMaxLength,
} from "../../../shared/parent-conferences";
import { knex, qAll, qGet } from "../../db-query";
import { type AuthRequest, protect } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { parentCanAccessStudent } from "../../services/guardian-access";
import { emitToSchool } from "../../socket";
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

interface BookConferenceInput {
  parentId: string;
  schoolId: string;
  payload: ParentConferenceBookPayload;
  studentId: string | null;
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

function extractRows<T extends object>(result: unknown): T[] {
  if (result !== null && typeof result === "object" && "rows" in result) {
    return (result as { rows: T[] }).rows;
  }

  if (Array.isArray(result)) {
    const first = result[0];
    if (Array.isArray(first)) {
      return first as T[];
    }
    return result as T[];
  }

  return [];
}

async function transactionAll<T extends object>(
  trx: Knex.Transaction,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await trx.raw(sql, params);
  return extractRows<T>(result);
}

async function transactionGet<T extends object>(
  trx: Knex.Transaction,
  sql: string,
  params: unknown[] = [],
): Promise<T | undefined> {
  const rows = await transactionAll<T>(trx, sql, params);
  return rows[0];
}

function requireParentBooking(
  booking: ParentConferenceBooking | undefined,
): ParentConferenceBooking {
  if (!booking) {
    throw new AppError("Booking not found", 404);
  }

  return booking;
}

async function listAvailableSlots(schoolId: string): Promise<ParentConferenceSlot[]> {
  return qAll<ParentConferenceSlot>(
    `SELECT ${slotColumns}
       FROM conference_slots cs
       LEFT JOIN users u
         ON u.id = cs.teacher_id
        AND u.school_id = cs.school_id
       WHERE cs.school_id = ?
         AND cs.status = 'available'
         AND cs.slot_date >= CURRENT_DATE
       ORDER BY cs.slot_date ASC, cs.start_time ASC`,
    [schoolId],
  );
}

async function listParentBookings(
  parentId: string,
  schoolId: string,
): Promise<ParentConferenceBooking[]> {
  return qAll<ParentConferenceBooking>(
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
    [parentId, schoolId],
  );
}

async function getParentBooking(
  bookingId: string,
  parentId: string,
  schoolId: string,
): Promise<ParentConferenceBooking> {
  const booking = await qGet<ParentConferenceBooking>(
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
    [bookingId, parentId, schoolId],
  );

  return requireParentBooking(booking);
}

async function getParentBookingInTransaction(
  trx: Knex.Transaction,
  bookingId: string,
  parentId: string,
  schoolId: string,
): Promise<ParentConferenceBooking> {
  const booking = await transactionGet<ParentConferenceBooking>(
    trx,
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
    [bookingId, parentId, schoolId],
  );

  return requireParentBooking(booking);
}

function normalizeOptionalText(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

async function bookConferenceSlot({
  parentId,
  schoolId,
  payload,
  studentId,
}: BookConferenceInput): Promise<ParentConferenceBooking> {
  const bookingId = await knex.transaction(async (trx) => {
    const slot = await transactionGet<ParentConferenceSlot>(
      trx,
      `SELECT ${slotColumns}
             FROM conference_slots cs
             LEFT JOIN users u
               ON u.id = cs.teacher_id
              AND u.school_id = cs.school_id
             WHERE cs.id = ?
               AND cs.school_id = ?
               AND cs.status = 'available'
               AND cs.slot_date >= CURRENT_DATE`,
      [payload.slot_id, schoolId],
    );

    if (!slot) {
      throw new AppError("Slot not available", 404);
    }

    const existing = await transactionGet<{ id: string }>(
      trx,
      `SELECT id
             FROM conference_bookings
             WHERE slot_id = ?
               AND status = 'booked'
               AND school_id = ?`,
      [payload.slot_id, schoolId],
    );

    if (existing) {
      throw new AppError("Slot already booked", 409);
    }

    const id = uuidv4();
    await trx("conference_bookings").insert({
      id,
      slot_id: payload.slot_id,
      parent_id: parentId,
      student_id: studentId,
      notes: normalizeOptionalText(payload.notes),
      status: "booked",
      school_id: schoolId,
    });

    const updateCount = Number(
      await trx("conference_slots")
        .where({
          id: payload.slot_id,
          school_id: schoolId,
          status: "available",
        })
        .update({
          status: "booked",
          updated_at: knex.fn.now(),
        }),
    );

    if (updateCount !== 1) {
      throw new AppError("Slot already booked", 409);
    }

    return id;
  });

  return getParentBooking(bookingId, parentId, schoolId);
}

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response<ParentConferenceOverviewResponse>) => {
    const { parentId, schoolId } = getParentConferenceScope(req);

    const [availableSlots, myBookings] = await Promise.all([
      listAvailableSlots(schoolId),
      listParentBookings(parentId, schoolId),
    ]);

    res.json({
      status: "success",
      data: {
        availableSlots,
        myBookings,
      },
    });
  }),
);

router.get(
  "/slots",
  catchAsync(async (req: AuthRequest, res: Response<ParentConferenceSlotsResponse>) => {
    const { schoolId } = getParentConferenceScope(req);
    res.json({ status: "success", data: await listAvailableSlots(schoolId) });
  }),
);

router.get(
  "/bookings",
  catchAsync(async (req: AuthRequest, res: Response<ParentConferenceBookingsResponse>) => {
    const { parentId, schoolId } = getParentConferenceScope(req);
    res.json({ status: "success", data: await listParentBookings(parentId, schoolId) });
  }),
);

router.post(
  "/bookings",
  validate(bookSlotSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentConferenceBookingResponse>) => {
    const { parentId, schoolId } = getParentConferenceScope(req);
    const payload: ParentConferenceBookPayload = bookSlotBodySchema.parse(req.body);
    const studentId = normalizeOptionalText(payload.student_id);

    if (studentId && !(await parentCanAccessStudent(req.user, studentId, "profile"))) {
      throw new AppError("Student not found or not your child", 403);
    }

    const booking = await bookConferenceSlot({
      parentId,
      schoolId,
      payload,
      studentId,
    });

    emitToSchool(schoolId, "conference-booking:updated", {
      id: booking.id,
      slot_id: booking.slot_id,
      parent_id: booking.parent_id,
      student_id: booking.student_id,
      action: "booked",
    });

    res.status(201).json({ status: "success", data: booking });
  }),
);

router.delete(
  "/bookings/:id",
  validate(conferenceBookingParamSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentConferenceBookingEmptyResponse>) => {
    const { parentId, schoolId } = getParentConferenceScope(req);
    const { id } = conferenceBookingParamSchema.shape.params.parse(req.params);

    const booking = await knex.transaction(async (trx) => {
      const booking = await getParentBookingInTransaction(trx, id, parentId, schoolId);

      if (booking.status !== "booked") {
        throw new AppError("Booking cannot be cancelled", 400);
      }

      await trx("conference_bookings")
        .where({ id, parent_id: parentId, school_id: schoolId })
        .update({
          status: "cancelled",
          updated_at: knex.fn.now(),
        });

      await trx("conference_slots").where({ id: booking.slot_id, school_id: schoolId }).update({
        status: "available",
        updated_at: knex.fn.now(),
      });

      return booking;
    });

    emitToSchool(schoolId, "conference-booking:updated", {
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
