import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { knex, qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

type PtcSlotStatus = "available" | "booked" | "cancelled";
type PtcBookingStatus = "confirmed" | "cancelled" | "completed";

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

interface PtcSlotWithBookingRow extends PtcSlotRow {
  status: PtcSlotStatus;
  booking_id: string | null;
  student_id: string | null;
  parent_id: string | null;
  booking_notes: string | null;
  booking_status: PtcBookingStatus | null;
  student_name: string | null;
  parent_name: string | null;
  notes: null;
}

interface PtcBookingWithSlotRow {
  id: string;
  slot_id: string;
  parent_id: string;
  student_id: string;
  notes: string | null;
  status: PtcBookingStatus;
  school_id: string;
  created_at: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  student_name: string | null;
  parent_name: string | null;
}

interface BookingAccessRow {
  id: string;
  slot_id: string;
  teacher_id: string;
}

interface NormalizedSlotInput {
  slot_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
}

const BOOKING_STATUSES = new Set<PtcBookingStatus>(["confirmed", "cancelled", "completed"]);
const SLOT_STATUSES = new Set<PtcSlotStatus>(["available", "booked", "cancelled"]);
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const router = Router();
router.use(protect);
router.use(restrictTo("teacher", "admin"));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requirePtcSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped conference access required", 403);
  }
  return req.user.school_id;
}

function parseQueryString(value: unknown, field: string): string | undefined {
  if (value === undefined) return;
  if (typeof value !== "string") {
    throw new AppError(`${field} must be a single string value`, 400);
  }
  return value.trim() || undefined;
}

function parseDate(value: unknown, field: string): string {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    throw new AppError(`${field} must be a valid YYYY-MM-DD date`, 400);
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new AppError(`${field} must be a valid calendar date`, 400);
  }
  return value;
}

function parseTimeMinutes(value: unknown, field: string): number {
  if (typeof value !== "string" || !TIME_PATTERN.test(value)) {
    throw new AppError(`${field} must be a valid HH:MM time`, 400);
  }
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function formatTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60)
    .toString()
    .padStart(2, "0");
  const minutes = (totalMinutes % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

function parseDuration(value: unknown, field: string): number {
  if (value === undefined || value === null || value === "") return 15;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 480) {
    throw new AppError(`${field} must be an integer between 1 and 480 minutes`, 400);
  }
  return value;
}

function parseSlotDuration(value: unknown, fallbackDuration: number): number {
  if (value === undefined || value === null || value === "") return fallbackDuration;
  return parseDuration(value, "duration_minutes");
}

function ensureTimeRange(startMinutes: number, endMinutes: number) {
  if (endMinutes <= startMinutes) {
    throw new AppError("end_time must be after start_time", 400);
  }
}

function parseSlotStatus(value: unknown): PtcSlotStatus | undefined {
  const status = parseQueryString(value, "status");
  if (status === undefined) return;
  if (!SLOT_STATUSES.has(status as PtcSlotStatus)) {
    throw new AppError("Invalid slot status", 400);
  }
  return status as PtcSlotStatus;
}

function parseBookingStatus(value: unknown): PtcBookingStatus {
  if (typeof value !== "string" || !BOOKING_STATUSES.has(value as PtcBookingStatus)) {
    throw new AppError("Invalid status", 400);
  }
  return value as PtcBookingStatus;
}

function normalizeExactSlot(record: Record<string, unknown>, fallbackDuration: number) {
  const slotDate = parseDate(record.slot_date, "slot_date");
  const startMinutes = parseTimeMinutes(record.start_time, "start_time");
  const endMinutes = parseTimeMinutes(record.end_time, "end_time");
  ensureTimeRange(startMinutes, endMinutes);
  return {
    duration_minutes: parseSlotDuration(record.duration_minutes, fallbackDuration),
    end_time: formatTime(endMinutes),
    slot_date: slotDate,
    start_time: formatTime(startMinutes),
  };
}

function generateDurationSlots(
  slotDate: string,
  startMinutes: number,
  endMinutes: number,
  durationMinutes: number,
): NormalizedSlotInput[] {
  const slots: NormalizedSlotInput[] = [];
  for (
    let cursor = startMinutes;
    cursor + durationMinutes <= endMinutes;
    cursor += durationMinutes
  ) {
    slots.push({
      duration_minutes: durationMinutes,
      end_time: formatTime(cursor + durationMinutes),
      slot_date: slotDate,
      start_time: formatTime(cursor),
    });
  }
  return slots;
}

function normalizeGeneratedSlots(
  dates: unknown,
  payload: Record<string, unknown>,
  durationMinutes: number,
) {
  if (!Array.isArray(dates) || dates.length === 0) {
    throw new AppError("dates must contain at least one date", 400);
  }
  const startMinutes = parseTimeMinutes(payload.start_time, "start_time");
  const endMinutes = parseTimeMinutes(payload.end_time, "end_time");
  ensureTimeRange(startMinutes, endMinutes);

  const slots = dates.flatMap((dateValue, index) =>
    generateDurationSlots(
      parseDate(dateValue, `dates[${index}]`),
      startMinutes,
      endMinutes,
      durationMinutes,
    ),
  );

  if (slots.length === 0) {
    throw new AppError("No slots fit inside the provided time range", 400);
  }
  return slots;
}

function normalizeSlotInputs(payload: Record<string, unknown>): NormalizedSlotInput[] {
  const duration = parseDuration(
    payload.slot_duration_minutes ?? payload.duration_minutes,
    "duration_minutes",
  );

  if (Array.isArray(payload.slots)) {
    if (payload.slots.length === 0) throw new AppError("slots must not be empty", 400);
    return payload.slots.map((slot, index) => {
      if (!isRecord(slot)) throw new AppError(`slots[${index}] must be an object`, 400);
      return normalizeExactSlot(slot, duration);
    });
  }

  if (payload.dates !== undefined) {
    return normalizeGeneratedSlots(payload.dates, payload, duration);
  }

  if (payload.slot_date !== undefined) {
    return [normalizeExactSlot(payload, duration)];
  }

  throw new AppError("slot_date, dates, or slots array required", 400);
}

function createSlotIds(count: number) {
  return Array.from({ length: count }, () => uuidv4());
}

// GET /api/teacher/ptc/slots
router.get(
  "/slots",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requirePtcSchoolId(req);
    const date = parseQueryString(req.query.date, "date");
    const dateFrom = parseQueryString(req.query.date_from, "date_from");
    const dateTo = parseQueryString(req.query.date_to, "date_to");
    const status = parseSlotStatus(req.query.status);
    const clauses = ["s.teacher_id = ?", "s.school_id = ?"];
    const params: unknown[] = [req.user.id, schoolId];

    if (date) {
      clauses.push("s.slot_date = ?");
      params.push(parseDate(date, "date"));
    }
    if (dateFrom) {
      clauses.push("s.slot_date >= ?");
      params.push(parseDate(dateFrom, "date_from"));
    }
    if (dateTo) {
      clauses.push("s.slot_date <= ?");
      params.push(parseDate(dateTo, "date_to"));
    }
    if (status === "available") clauses.push("s.is_booked = 0");
    if (status === "booked") clauses.push("s.is_booked = 1");
    if (status === "cancelled") clauses.push("1 = 0");

    const slots = await qAll<PtcSlotWithBookingRow>(
      `SELECT s.id, s.teacher_id, s.slot_date, s.start_time, s.end_time,
              s.duration_minutes, s.is_booked, s.school_id, s.created_at,
              CASE WHEN s.is_booked = 1 THEN 'booked' ELSE 'available' END AS status,
              NULL AS notes,
              b.id AS booking_id,
              b.student_id,
              b.parent_id,
              b.notes AS booking_notes,
              b.status AS booking_status,
              st.name AS student_name,
              p.name AS parent_name
       FROM ptc_slots s
       LEFT JOIN ptc_bookings b
         ON b.slot_id = s.id
        AND b.school_id = s.school_id
        AND b.status != 'cancelled'
       LEFT JOIN students st
         ON st.id = b.student_id
        AND st.school_id = b.school_id
       LEFT JOIN users p
         ON p.id = b.parent_id
        AND p.school_id = b.school_id
       WHERE ${clauses.join(" AND ")}
       ORDER BY s.slot_date, s.start_time`,
      params,
    );

    res.json({ status: "success", data: slots });
  }),
);

// POST /api/teacher/ptc/slots
router.post(
  "/slots",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requirePtcSchoolId(req);
    const payload = isRecord(req.body) ? req.body : {};
    const slots = normalizeSlotInputs(payload);
    const ids = createSlotIds(slots.length);

    await knex.transaction(async (trx) => {
      for (const [index, slot] of slots.entries()) {
        await trx("ptc_slots").insert({
          duration_minutes: slot.duration_minutes,
          end_time: slot.end_time,
          id: ids[index],
          school_id: schoolId,
          slot_date: slot.slot_date,
          start_time: slot.start_time,
          teacher_id: req.user.id,
        });
      }
    });

    res.status(201).json({
      status: "success",
      data: { created: ids, created_count: ids.length, ids },
    });
  }),
);

// DELETE /api/teacher/ptc/slots/:id
router.delete(
  "/slots/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requirePtcSchoolId(req);
    const slot = await qGet<PtcSlotRow>(
      `SELECT id, teacher_id, slot_date, start_time, end_time, duration_minutes,
              is_booked, school_id, created_at
       FROM ptc_slots
       WHERE id = ?
         AND teacher_id = ?
         AND school_id = ?`,
      [req.params.id, req.user.id, schoolId],
    );
    if (!slot) throw new AppError("Slot not found", 404);
    if (Number(slot.is_booked) !== 0) throw new AppError("Cannot delete a booked slot", 400);

    await qRun("DELETE FROM ptc_slots WHERE id = ? AND teacher_id = ? AND school_id = ?", [
      req.params.id,
      req.user.id,
      schoolId,
    ]);

    res.json({ status: "success", data: null });
  }),
);

// GET /api/teacher/ptc/bookings
router.get(
  "/bookings",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requirePtcSchoolId(req);
    const bookings = await qAll<PtcBookingWithSlotRow>(
      `SELECT b.id, b.slot_id, b.parent_id, b.student_id, b.notes, b.status,
              b.school_id, b.created_at, s.slot_date, s.start_time, s.end_time,
              st.name AS student_name, p.name AS parent_name
       FROM ptc_bookings b
       JOIN ptc_slots s
         ON s.id = b.slot_id
        AND s.school_id = b.school_id
       LEFT JOIN students st
         ON st.id = b.student_id
        AND st.school_id = b.school_id
       LEFT JOIN users p
         ON p.id = b.parent_id
        AND p.school_id = b.school_id
       WHERE s.teacher_id = ?
         AND b.school_id = ?
       ORDER BY s.slot_date, s.start_time`,
      [req.user.id, schoolId],
    );

    res.json({ status: "success", data: bookings });
  }),
);

// PATCH /api/teacher/ptc/bookings/:id
router.patch(
  "/bookings/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requirePtcSchoolId(req);
    const payload = isRecord(req.body) ? req.body : {};
    const status = parseBookingStatus(payload.status);

    await knex.transaction(async (trx) => {
      const booking = (await trx("ptc_bookings as b")
        .join("ptc_slots as s", "s.id", "b.slot_id")
        .select("b.id", "b.slot_id", "s.teacher_id")
        .whereRaw("s.school_id = b.school_id")
        .where("b.id", req.params.id)
        .andWhere("b.school_id", schoolId)
        .first()) as BookingAccessRow | undefined;

      if (!(booking && booking.teacher_id === req.user.id)) {
        throw new AppError("Booking not found", 404);
      }

      await trx("ptc_bookings").where({ id: req.params.id, school_id: schoolId }).update({
        status,
      });
      await trx("ptc_slots")
        .where({ id: booking.slot_id, school_id: schoolId })
        .update({
          is_booked: status === "cancelled" ? 0 : 1,
        });
    });

    res.json({ status: "success", data: null });
  }),
);

export default router;
