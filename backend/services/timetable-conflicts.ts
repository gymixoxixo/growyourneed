import db from "../db";
import type { AuthUser } from "../middleware/auth";
import { AppError } from "../utils/error-handler";

export type DayOfWeek =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export interface TimetableSlotPayload {
  course_id?: string | null;
  teacher_id?: string | null;
  room?: string | null;
  day_of_week: string | number;
  period?: number | null;
  start_time: string;
  end_time: string;
}

export interface NormalizedTimetableSlotPayload {
  course_id: string | null;
  teacher_id: string | null;
  room: string | null;
  normalized_room: string | null;
  day_of_week: DayOfWeek;
  period: number | null;
  start_time: string;
  end_time: string;
  start_minutes: number;
  end_minutes: number;
}

interface ExistingSlotRow {
  id: string;
  course_id: string | null;
  teacher_id: string | null;
  room: string | null;
  day_of_week: string;
  period?: number | null;
  start_time: string;
  end_time: string;
}

interface CourseRow {
  id: string;
  teacher_id: string | null;
}

const DAY_NAMES: DayOfWeek[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

export function requireTimetableSchoolId(user: AuthUser): string {
  if (!user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return user.school_id;
}

export function normalizeDayOfWeek(value: string | number): DayOfWeek {
  if (typeof value === "number" && Number.isInteger(value)) {
    const day = DAY_NAMES[value];
    if (day) return day;
  }

  const raw = String(value).trim().toLowerCase();
  if (/^\d+$/.test(raw)) {
    const day = DAY_NAMES[Number(raw)];
    if (day) return day;
  }

  if ((DAY_NAMES as string[]).includes(raw)) {
    return raw as DayOfWeek;
  }

  throw new AppError("Invalid day of week", 400);
}

export function normalizeRoom(room: string | null | undefined): string | null {
  const trimmed = room?.trim();
  return trimmed ? trimmed : null;
}

function normalizeRoomKey(room: string | null): string | null {
  return room ? room.trim().toLowerCase() : null;
}

function parseTimeToMinutes(value: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) {
    throw new AppError("Use HH:MM time format", 400);
  }

  return Number(match[1]) * 60 + Number(match[2]);
}

function tryParseTimeToMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function rangesOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && endA > startB;
}

export function normalizeTimetableSlotPayload(
  user: AuthUser,
  payload: TimetableSlotPayload,
  options: { requirePeriod: boolean },
): NormalizedTimetableSlotPayload {
  const teacherId =
    payload.teacher_id === undefined || payload.teacher_id === null
      ? user.role === "teacher"
        ? user.id
        : null
      : payload.teacher_id;
  const room = normalizeRoom(payload.room);
  const startMinutes = parseTimeToMinutes(payload.start_time);
  const endMinutes = parseTimeToMinutes(payload.end_time);

  if (endMinutes <= startMinutes) {
    throw new AppError("End time must be after start time", 400);
  }

  const period =
    payload.period === undefined || payload.period === null
      ? null
      : Number(payload.period);
  if (options.requirePeriod && (!Number.isInteger(period) || period < 1)) {
    throw new AppError("Period is required", 400);
  }
  if (period !== null && (!Number.isInteger(period) || period < 1)) {
    throw new AppError("Period must be a positive integer", 400);
  }

  return {
    course_id: payload.course_id?.trim() || null,
    teacher_id: teacherId,
    room,
    normalized_room: normalizeRoomKey(room),
    day_of_week: normalizeDayOfWeek(payload.day_of_week),
    period,
    start_time: payload.start_time,
    end_time: payload.end_time,
    start_minutes: startMinutes,
    end_minutes: endMinutes,
  };
}

export function assertTimetableReferences(
  user: AuthUser,
  slot: NormalizedTimetableSlotPayload,
) {
  const schoolId = requireTimetableSchoolId(user);
  let course: CourseRow | undefined;

  if (slot.course_id) {
    course = db
      .prepare("SELECT id, teacher_id FROM courses WHERE id = ? AND school_id = ?")
      .get(slot.course_id, schoolId) as CourseRow | undefined;
    if (!course) {
      throw new AppError("Course not found", 404);
    }
  }

  if (slot.teacher_id) {
    const teacher = db
      .prepare(
        "SELECT id FROM users WHERE id = ? AND school_id = ? AND role = 'teacher'",
      )
      .get(slot.teacher_id, schoolId) as { id: string } | undefined;
    if (!teacher) {
      throw new AppError("Teacher not found", 404);
    }
  }

  if (user.role === "teacher") {
    if (slot.teacher_id !== user.id) {
      throw new AppError("Teachers can only manage their own timetable", 403);
    }
    if (course?.teacher_id && course.teacher_id !== user.id) {
      throw new AppError("Course not found or not yours", 403);
    }
  }
}

function samePeriodOrTimeOverlap(
  existing: ExistingSlotRow,
  next: NormalizedTimetableSlotPayload,
): boolean {
  if (
    existing.period !== undefined &&
    existing.period !== null &&
    next.period !== null &&
    existing.period === next.period
  ) {
    return true;
  }

  const start = tryParseTimeToMinutes(existing.start_time);
  const end = tryParseTimeToMinutes(existing.end_time);
  return (
    start !== null &&
    end !== null &&
    rangesOverlap(start, end, next.start_minutes, next.end_minutes)
  );
}

export function assertNoTimetableConflicts(
  table: "timetable_slots" | "schedule",
  schoolId: string,
  next: NormalizedTimetableSlotPayload,
  excludeId?: string,
) {
  const rows = db
    .prepare(
      `SELECT id, course_id, teacher_id, room, day_of_week,
              ${table === "timetable_slots" ? "period," : "NULL AS period,"}
              start_time, end_time
         FROM ${table}
        WHERE school_id = ?
          AND day_of_week = ?
          ${excludeId ? "AND id != ?" : ""}`,
    )
    .all(
      ...(excludeId
        ? [schoolId, next.day_of_week, excludeId]
        : [schoolId, next.day_of_week]),
    ) as ExistingSlotRow[];

  for (const row of rows) {
    if (!samePeriodOrTimeOverlap(row, next)) continue;

    if (next.teacher_id && row.teacher_id === next.teacher_id) {
      throw new AppError(
        "Teacher already has a class in this period or time range",
        409,
      );
    }

    if (next.course_id && row.course_id === next.course_id) {
      throw new AppError(
        "Course already has a class in this period or time range",
        409,
      );
    }

    if (
      next.normalized_room &&
      normalizeRoomKey(row.room) === next.normalized_room
    ) {
      throw new AppError(
        "Room already booked in this period or time range",
        409,
      );
    }
  }
}

export function assertCanManageTimetableSlot(
  user: AuthUser,
  table: "timetable_slots" | "schedule",
  id: string,
): ExistingSlotRow {
  const schoolId = requireTimetableSchoolId(user);
  const row = db
    .prepare(
      `SELECT id, course_id, teacher_id, room, day_of_week,
              ${table === "timetable_slots" ? "period," : "NULL AS period,"}
              start_time, end_time
         FROM ${table}
        WHERE id = ? AND school_id = ?`,
    )
    .get(id, schoolId) as ExistingSlotRow | undefined;

  if (!row) {
    throw new AppError("Timetable slot not found", 404);
  }
  if (user.role === "teacher" && row.teacher_id !== user.id) {
    throw new AppError("Timetable slot not found", 404);
  }

  return row;
}
