import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminScheduleCreatePayload,
  AdminScheduleDay,
  AdminScheduleEntry,
  AdminScheduleUpdatePayload,
} from "../../shared/admin-course-schedule";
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
import { AppError, catchAsync } from "../utils/error-handler";
import {
  scheduleCreateSchema,
  scheduleDeleteSchema,
  scheduleIdSchema,
  scheduleListSchema,
  scheduleUpdateSchema,
} from "../validations";

const JOIN_COLS =
  "s.id, s.course_id, s.teacher_id, s.room, s.day_of_week, s.start_time, s.end_time, s.school_id, s.created_at, s.updated_at, c.name as course_name, u.name as teacher_name";

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "teacher"));

function getScheduleEntry(
  id: string,
  schoolId: string,
  teacherId?: string,
): Promise<AdminScheduleEntry | undefined> {
  const where = teacherId
    ? "WHERE s.id = ? AND s.school_id = ? AND s.teacher_id = ?"
    : "WHERE s.id = ? AND s.school_id = ?";
  const params = teacherId ? [id, schoolId, teacherId] : [id, schoolId];
  return qGet<AdminScheduleEntry>(
    `SELECT ${JOIN_COLS}
     FROM schedule s
     LEFT JOIN courses c ON s.course_id = c.id AND s.school_id = c.school_id
     LEFT JOIN users u ON s.teacher_id = u.id AND s.school_id = u.school_id
     ${where}`,
    params,
  );
}

router.get(
  "/",
  validate(scheduleListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const day_of_week =
      typeof req.query.day_of_week === "string"
        ? (normalizeDayOfWeek(req.query.day_of_week) as AdminScheduleDay)
        : undefined;
    const teacher_id = typeof req.query.teacher_id === "string" ? req.query.teacher_id : undefined;
    const course_id = typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    const room = typeof req.query.room === "string" ? normalizeRoom(req.query.room) : undefined;
    let query = `SELECT ${JOIN_COLS}
    FROM schedule s
    LEFT JOIN courses c ON s.course_id = c.id AND s.school_id = c.school_id
    LEFT JOIN users u ON s.teacher_id = u.id AND s.school_id = u.school_id
    WHERE s.school_id = ?`;
    const params: (string | number)[] = [schoolId];
    if (req.user.role === "teacher") {
      query += " AND s.teacher_id = ?";
      params.push(req.user.id);
    }
    if (day_of_week) {
      query += " AND s.day_of_week = ?";
      params.push(day_of_week);
    }
    if (teacher_id) {
      query += " AND s.teacher_id = ?";
      params.push(teacher_id);
    }
    if (course_id) {
      query += " AND s.course_id = ?";
      params.push(course_id);
    }
    if (room) {
      query += " AND LOWER(TRIM(s.room)) = LOWER(?)";
      params.push(room);
    }
    query += " ORDER BY s.day_of_week, s.start_time";
    const data = await qAll<AdminScheduleEntry>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(scheduleIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const data = await getScheduleEntry(
      req.params.id,
      schoolId,
      req.user.role === "teacher" ? req.user.id : undefined,
    );
    if (!data) throw new AppError("Schedule entry not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(scheduleCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const body = req.body as AdminScheduleCreatePayload;
    const slot = normalizeTimetableSlotPayload(req.user, body, {
      requirePeriod: false,
    });
    await assertTimetableReferences(req.user, slot);
    await assertNoTimetableConflicts("schedule", schoolId, slot);

    const id = uuidv4();
    await qRun(
      "INSERT INTO schedule (id, course_id, teacher_id, room, day_of_week, start_time, end_time, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        slot.course_id,
        slot.teacher_id,
        slot.room,
        slot.day_of_week,
        slot.start_time,
        slot.end_time,
        schoolId,
      ],
    );
    const entry = await getScheduleEntry(
      id,
      schoolId,
      req.user.role === "teacher" ? req.user.id : undefined,
    );
    if (!entry) throw new AppError("Schedule entry could not be loaded", 500);
    res.status(201).json({ status: "success", data: entry });
  }),
);

router.put(
  "/:id",
  validate(scheduleUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    const existing = await assertCanManageTimetableSlot(req.user, "schedule", req.params.id);
    const body = req.body as Omit<AdminScheduleUpdatePayload, "id">;
    const slot = normalizeTimetableSlotPayload(
      req.user,
      {
        course_id: body.course_id ?? existing.course_id,
        teacher_id: body.teacher_id ?? existing.teacher_id,
        room: body.room ?? existing.room,
        day_of_week: body.day_of_week ?? existing.day_of_week,
        start_time: body.start_time ?? existing.start_time,
        end_time: body.end_time ?? existing.end_time,
      },
      {
        requirePeriod: false,
      },
    );
    await assertTimetableReferences(req.user, slot);
    await assertNoTimetableConflicts("schedule", schoolId, slot, req.params.id);

    await qRun(
      "UPDATE schedule SET course_id = ?, teacher_id = ?, room = ?, day_of_week = ?, start_time = ?, end_time = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [
        slot.course_id,
        slot.teacher_id,
        slot.room,
        slot.day_of_week,
        slot.start_time,
        slot.end_time,
        req.params.id,
        schoolId,
      ],
    );
    const data = await getScheduleEntry(
      req.params.id,
      schoolId,
      req.user.role === "teacher" ? req.user.id : undefined,
    );
    if (!data) throw new AppError("Updated schedule entry could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(scheduleDeleteSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireTimetableSchoolId(req.user);
    await assertCanManageTimetableSlot(req.user, "schedule", req.params.id);
    await qRun("DELETE FROM schedule WHERE id = ? AND school_id = ?", [req.params.id, schoolId]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
