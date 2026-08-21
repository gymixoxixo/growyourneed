import { type NextFunction, type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { AdminTimetableGrid, AdminTimetableSlot } from "../../shared/admin-timetable";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  assertCanManageTimetableSlot,
  assertNoTimetableConflicts,
  assertTimetableReferences,
  normalizeDayOfWeek,
  normalizeRoom,
  normalizeTimetableSlotPayload,
  requireTimetableSchoolId,
} from "../services/timetable-conflicts";
import { emitToSchool } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  timetableCreateSchema,
  timetableGridSchema,
  timetableIdSchema,
  timetableListSchema,
  timetableUpdateSchema,
} from "../validations";

const SLOT_SELECT = `ts.id, ts.course_id, ts.teacher_id, ts.room,
  ts.day_of_week, ts.period, ts.start_time, ts.end_time,
  ts.school_id, ts.created_at, ts.updated_at,
  c.name AS course_name, c.code AS course_code, u.name AS teacher_name`;

const SLOT_JOINS = `FROM timetable_slots ts
  LEFT JOIN courses c ON ts.course_id = c.id AND ts.school_id = c.school_id
  LEFT JOIN users u ON ts.teacher_id = u.id AND ts.school_id = u.school_id`;

const SLOT_ORDER = `ORDER BY CASE ts.day_of_week
  WHEN 'monday' THEN 1
  WHEN 'tuesday' THEN 2
  WHEN 'wednesday' THEN 3
  WHEN 'thursday' THEN 4
  WHEN 'friday' THEN 5
  WHEN 'saturday' THEN 6
  WHEN 'sunday' THEN 7
  ELSE 8
END, ts.period ASC`;

type NumericValue = number | string;
type DbTimetableSlot = Omit<AdminTimetableSlot, "period"> & {
  period: NumericValue;
};

function toNumber(value: NumericValue): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeTimetableSlot(row: DbTimetableSlot): AdminTimetableSlot {
  return {
    ...row,
    period: toNumber(row.period),
  };
}

function normalizeOptionalTimetableSlot(
  row: DbTimetableSlot | undefined,
): AdminTimetableSlot | undefined {
  return row ? normalizeTimetableSlot(row) : undefined;
}

function selectTimetableSlot(
  id: string,
  schoolId: string,
  teacherId?: string,
): Promise<AdminTimetableSlot | undefined> {
  const teacherWhere = teacherId ? " AND ts.teacher_id = ?" : "";
  const params = teacherId ? [id, schoolId, teacherId] : [id, schoolId];
  return qGet<DbTimetableSlot>(
    `SELECT ${SLOT_SELECT}
     ${SLOT_JOINS}
     WHERE ts.id = ? AND ts.school_id = ?${teacherWhere}`,
    params,
  ).then(normalizeOptionalTimetableSlot);
}

function emptyTimetableGrid(): AdminTimetableGrid {
  return {
    monday: [],
    tuesday: [],
    wednesday: [],
    thursday: [],
    friday: [],
    saturday: [],
    sunday: [],
  };
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "teacher"));

// GET timetable (all slots)
router.get(
  "/",
  validate(timetableListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const day_of_week =
      typeof req.query.day_of_week === "string"
        ? normalizeDayOfWeek(req.query.day_of_week)
        : undefined;
    const teacher_id = typeof req.query.teacher_id === "string" ? req.query.teacher_id : undefined;
    const room = typeof req.query.room === "string" ? normalizeRoom(req.query.room) : undefined;
    let query = `SELECT ${SLOT_SELECT} ${SLOT_JOINS} WHERE ts.school_id = ?`;
    const params: (string | number)[] = [schoolId];
    if (req.user.role === "teacher") {
      query += " AND ts.teacher_id = ?";
      params.push(req.user.id);
    }
    if (day_of_week) {
      query += " AND ts.day_of_week = ?";
      params.push(day_of_week);
    }
    if (teacher_id) {
      query += " AND ts.teacher_id = ?";
      params.push(teacher_id);
    }
    if (room) {
      query += " AND LOWER(TRIM(ts.room)) = LOWER(?)";
      params.push(room);
    }
    query += ` ${SLOT_ORDER}`;
    const rows = await qAll<DbTimetableSlot>(query, params);
    const data = rows.map(normalizeTimetableSlot);
    res.json({ status: "success", data });
  }),
);

// GET timetable grid (organized by day/period)
router.get(
  "/grid/view",
  validate(timetableGridSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    let query = `SELECT ${SLOT_SELECT} ${SLOT_JOINS} WHERE ts.school_id = ?`;
    const params: string[] = [schoolId];
    if (req.user.role === "teacher") {
      query += " AND ts.teacher_id = ?";
      params.push(req.user.id);
    }
    query += ` ${SLOT_ORDER}`;
    const rows = await qAll<DbTimetableSlot>(query, params);
    const slots = rows.map(normalizeTimetableSlot);
    const grid = emptyTimetableGrid();
    for (const slot of slots) {
      grid[slot.day_of_week].push(slot);
    }
    res.json({ status: "success", data: grid });
  }),
);

// GET single slot
router.get(
  "/:id",
  validate(timetableIdSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const data = await selectTimetableSlot(
      req.params.id,
      schoolId,
      req.user.role === "teacher" ? req.user.id : undefined,
    );
    if (!data) return next(new AppError("Timetable slot not found", 404));
    res.json({ status: "success", data });
  }),
);

// POST create slot (with conflict check)
router.post(
  "/",
  validate(timetableCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const slot = normalizeTimetableSlotPayload(req.user, req.body, {
      requirePeriod: true,
    });
    await assertTimetableReferences(req.user, slot);
    await assertNoTimetableConflicts("timetable_slots", schoolId, slot);

    const id = uuidv4();
    await qRun(
      `INSERT INTO timetable_slots (id, course_id, teacher_id, room, day_of_week, period, start_time, end_time, school_id) VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        id,
        slot.course_id,
        slot.teacher_id,
        slot.room,
        slot.day_of_week,
        slot.period,
        slot.start_time,
        slot.end_time,
        schoolId,
      ],
    );
    const data = await selectTimetableSlot(id, schoolId);
    if (!data) {
      throw new AppError("Timetable slot not found", 404);
    }
    emitToSchool(schoolId, "timetable:updated", {
      id: data.id,
      course_id: data.course_id,
      teacher_id: data.teacher_id,
      day_of_week: data.day_of_week,
      period: data.period,
      action: "created",
    });
    res.status(201).json({ status: "success", data });
  }),
);

// PUT update slot
router.put(
  "/:id",
  validate(timetableUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const existing = await assertCanManageTimetableSlot(req.user, "timetable_slots", req.params.id);
    const slot = normalizeTimetableSlotPayload(
      req.user,
      {
        course_id: req.body.course_id ?? existing.course_id,
        teacher_id: req.body.teacher_id ?? existing.teacher_id,
        room: req.body.room ?? existing.room,
        day_of_week: req.body.day_of_week ?? existing.day_of_week,
        period: req.body.period ?? existing.period,
        start_time: req.body.start_time ?? existing.start_time,
        end_time: req.body.end_time ?? existing.end_time,
      },
      {
        requirePeriod: true,
      },
    );
    await assertTimetableReferences(req.user, slot);
    await assertNoTimetableConflicts("timetable_slots", schoolId, slot, req.params.id);

    await qRun(
      `UPDATE timetable_slots SET course_id=?, teacher_id=?, room=?, day_of_week=?, period=?, start_time=?, end_time=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
      [
        slot.course_id,
        slot.teacher_id,
        slot.room,
        slot.day_of_week,
        slot.period,
        slot.start_time,
        slot.end_time,
        req.params.id,
        schoolId,
      ],
    );
    const data = await selectTimetableSlot(req.params.id, schoolId);
    if (!data) {
      return next(new AppError("Timetable slot not found", 404));
    }
    emitToSchool(schoolId, "timetable:updated", {
      id: data.id,
      course_id: data.course_id,
      teacher_id: data.teacher_id,
      day_of_week: data.day_of_week,
      period: data.period,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

// DELETE slot
router.delete(
  "/:id",
  validate(timetableIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    await assertCanManageTimetableSlot(req.user, "timetable_slots", req.params.id);
    await qRun("DELETE FROM timetable_slots WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    emitToSchool(schoolId, "timetable:updated", {
      id: req.params.id,
      action: "deleted",
    });
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
