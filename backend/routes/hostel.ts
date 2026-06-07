import { Response, Router } from "express";
import type { Query } from "express-serve-static-core";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminHostelAllocation,
  AdminHostelAllocationCreatePayload,
  AdminHostelAllocationStatus,
  AdminHostelRoom,
  AdminHostelRoomCreatePayload,
  AdminHostelRoomGender,
  AdminHostelRoomStatus,
  AdminHostelRoomUpdatePayload,
} from "../../shared/admin-hostel";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  hostelAllocationCreateSchema,
  hostelAllocationListSchema,
  hostelAllocationVacateSchema,
  hostelRoomCreateSchema,
  hostelRoomIdSchema,
  hostelRoomListSchema,
  hostelRoomUpdateSchema,
  hostelStatsSchema,
} from "../validations";

const ROOM_COLS =
  "id, building_name, room_number, floor, room_type, capacity, occupied, gender, amenities, monthly_fee, status, school_id, created_at, updated_at";
const ALLOC_JOIN_COLS =
  "a.id, a.room_id, a.student_id, a.bed_number, a.check_in, a.check_out, a.meal_plan, a.status, a.school_id, a.created_at, a.updated_at, r.building_name, r.room_number, s.name as student_name";

interface CountRow {
  cnt: number;
}

interface StudentIdentityRow {
  id: string;
  name: string;
}

interface RoomCapacityRow {
  id: string;
  capacity: number;
  occupied: number;
  status: AdminHostelRoomStatus;
}

interface AllocationRoomRow {
  id: string;
  room_id: string;
  status: AdminHostelAllocationStatus;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped hostel access required", 403);
  }
  return req.user.school_id;
}

function normalizeOptionalText(value: string | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextOptionalText(
  value: string | undefined,
  fallback: string | null,
): string | null {
  const normalized = normalizeOptionalText(value);
  return normalized === undefined ? fallback : normalized;
}

function nextRequiredText(value: string | undefined, fallback: string): string {
  return value === undefined ? fallback : value.trim();
}

function queryText(value: Query[string]): string | undefined {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" && candidate.trim().length > 0
    ? candidate.trim()
    : undefined;
}

function getRoom(id: string, schoolId: string): AdminHostelRoom | undefined {
  return db
    .prepare(
      `SELECT ${ROOM_COLS}
       FROM hostel_rooms
       WHERE id = ? AND school_id = ?`,
    )
    .get(id, schoolId) as AdminHostelRoom | undefined;
}

function fetchRoom(id: string, schoolId: string): AdminHostelRoom {
  const room = getRoom(id, schoolId);
  if (!room) {
    throw new AppError("Room not found", 404);
  }
  return room;
}

function getAllocation(
  id: string,
  schoolId: string,
): AdminHostelAllocation | undefined {
  return db
    .prepare(
      `SELECT ${ALLOC_JOIN_COLS}
       FROM hostel_allocations a
       LEFT JOIN hostel_rooms r
         ON a.room_id = r.id AND r.school_id = a.school_id
       LEFT JOIN students s
         ON a.student_id = s.id AND s.school_id = a.school_id
       WHERE a.id = ? AND a.school_id = ?`,
    )
    .get(id, schoolId) as AdminHostelAllocation | undefined;
}

function fetchAllocation(id: string, schoolId: string): AdminHostelAllocation {
  const allocation = getAllocation(id, schoolId);
  if (!allocation) {
    throw new AppError("Allocation not found", 404);
  }
  return allocation;
}

function getStudent(studentId: string, schoolId: string): StudentIdentityRow {
  const student = db
    .prepare(
      `SELECT id, name
       FROM students
       WHERE id = ? AND school_id = ?`,
    )
    .get(studentId, schoolId) as StudentIdentityRow | undefined;
  if (!student) {
    throw new AppError("Student not found", 404);
  }
  return student;
}

function statusAfterCapacityChange(
  existing: AdminHostelRoom,
  nextCapacity: number,
  requestedStatus: AdminHostelRoomStatus | undefined,
): AdminHostelRoomStatus {
  if (requestedStatus) {
    return requestedStatus;
  }
  if (nextCapacity === existing.capacity) {
    return existing.status;
  }
  if (existing.status === "maintenance" || existing.status === "closed") {
    return existing.status;
  }
  return existing.occupied >= nextCapacity ? "full" : "available";
}

// ---- Rooms ----
router.get(
  "/rooms",
  validate(hostelRoomListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status =
      typeof req.query.status === "string"
        ? (req.query.status as AdminHostelRoomStatus)
        : undefined;
    const buildingName = queryText(req.query.building_name);
    const gender =
      typeof req.query.gender === "string"
        ? (req.query.gender as AdminHostelRoomGender)
        : undefined;
    const search = queryText(req.query.search);

    let sql = `SELECT ${ROOM_COLS} FROM hostel_rooms WHERE school_id = ?`;
    const params: (string | number)[] = [schoolId];
    if (status) {
      sql += " AND status = ?";
      params.push(status);
    }
    if (buildingName) {
      sql += " AND building_name = ?";
      params.push(buildingName);
    }
    if (gender) {
      sql += " AND gender = ?";
      params.push(gender);
    }
    if (search) {
      sql += " AND (building_name LIKE ? OR room_number LIKE ?)";
      const pattern = `%${search}%`;
      params.push(pattern, pattern);
    }
    sql += " ORDER BY building_name, room_number";

    const data = db.prepare(sql).all(...params) as AdminHostelRoom[];
    res.json({ status: "success", data });
  }),
);

router.post(
  "/rooms",
  validate(hostelRoomCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      building_name,
      room_number,
      floor,
      room_type,
      capacity,
      gender,
      amenities,
      monthly_fee,
      status,
    } = req.body as AdminHostelRoomCreatePayload;
    const id = uuidv4();

    db.prepare(
      `INSERT INTO hostel_rooms (
         id, building_name, room_number, floor, room_type, capacity, occupied,
         gender, amenities, monthly_fee, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      building_name.trim(),
      room_number.trim(),
      floor ?? 0,
      room_type ?? "shared",
      capacity ?? 1,
      gender ?? "any",
      normalizeOptionalText(amenities) ?? null,
      monthly_fee ?? 0,
      status ?? "available",
      schoolId,
    );

    res.status(201).json({ status: "success", data: fetchRoom(id, schoolId) });
  }),
);

router.put(
  "/rooms/:id",
  validate(hostelRoomUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = fetchRoom(req.params.id, schoolId);
    const {
      building_name,
      room_number,
      floor,
      room_type,
      capacity,
      gender,
      amenities,
      monthly_fee,
      status,
    } = req.body as Omit<AdminHostelRoomUpdatePayload, "id">;

    const nextCapacity = capacity ?? existing.capacity;
    if (nextCapacity < existing.occupied) {
      throw new AppError("Capacity cannot be less than occupied beds", 400);
    }

    db.prepare(
      `UPDATE hostel_rooms SET
         building_name = ?,
         room_number = ?,
         floor = ?,
         room_type = ?,
         capacity = ?,
         gender = ?,
         amenities = ?,
         monthly_fee = ?,
         status = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      nextRequiredText(building_name, existing.building_name),
      nextRequiredText(room_number, existing.room_number),
      floor ?? existing.floor,
      room_type ?? existing.room_type,
      nextCapacity,
      gender ?? existing.gender,
      nextOptionalText(amenities, existing.amenities),
      monthly_fee ?? existing.monthly_fee,
      statusAfterCapacityChange(existing, nextCapacity, status),
      req.params.id,
      schoolId,
    );

    res.json({ status: "success", data: fetchRoom(req.params.id, schoolId) });
  }),
);

router.delete(
  "/rooms/:id",
  validate(hostelRoomIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = fetchRoom(req.params.id, schoolId);
    const activeAllocation = db
      .prepare(
        `SELECT id
         FROM hostel_allocations
         WHERE room_id = ? AND school_id = ? AND status = 'active'
         LIMIT 1`,
      )
      .get(existing.id, schoolId) as { id: string } | undefined;
    if (activeAllocation) {
      throw new AppError("Cannot delete a room with active allocations", 400);
    }

    db.prepare("DELETE FROM hostel_rooms WHERE id = ? AND school_id = ?").run(
      existing.id,
      schoolId,
    );
    res.json({ status: "success", data: { id: existing.id } });
  }),
);

// ---- Allocations ----
router.get(
  "/allocations",
  validate(hostelAllocationListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const roomId = queryText(req.query.room_id);
    const studentId = queryText(req.query.student_id);
    const status =
      typeof req.query.status === "string"
        ? (req.query.status as AdminHostelAllocationStatus)
        : undefined;

    let sql = `SELECT ${ALLOC_JOIN_COLS}
      FROM hostel_allocations a
      LEFT JOIN hostel_rooms r
        ON a.room_id = r.id AND r.school_id = a.school_id
      LEFT JOIN students s
        ON a.student_id = s.id AND s.school_id = a.school_id
      WHERE a.school_id = ?`;
    const params: (string | number)[] = [schoolId];
    if (roomId) {
      sql += " AND a.room_id = ?";
      params.push(roomId);
    }
    if (studentId) {
      sql += " AND a.student_id = ?";
      params.push(studentId);
    }
    if (status) {
      sql += " AND a.status = ?";
      params.push(status);
    }
    sql += " ORDER BY a.created_at DESC";

    const data = db.prepare(sql).all(...params) as AdminHostelAllocation[];
    res.json({ status: "success", data });
  }),
);

router.post(
  "/allocations",
  validate(hostelAllocationCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { room_id, student_id, bed_number, check_in, meal_plan } =
      req.body as AdminHostelAllocationCreatePayload;

    const room = db
      .prepare(
        `SELECT id, capacity, occupied, status
         FROM hostel_rooms
         WHERE id = ? AND school_id = ?`,
      )
      .get(room_id, schoolId) as RoomCapacityRow | undefined;
    if (!room) {
      throw new AppError("Room not found", 404);
    }
    if (room.status !== "available") {
      throw new AppError("Room is not available", 400);
    }
    if (room.occupied >= room.capacity) {
      throw new AppError("Room is full", 400);
    }

    getStudent(student_id, schoolId);

    const activeStudentAllocation = db
      .prepare(
        `SELECT id
         FROM hostel_allocations
         WHERE student_id = ? AND school_id = ? AND status = 'active'
         LIMIT 1`,
      )
      .get(student_id, schoolId) as { id: string } | undefined;
    if (activeStudentAllocation) {
      throw new AppError("Student already has an active hostel allocation", 409);
    }

    const normalizedBedNumber = normalizeOptionalText(bed_number) ?? null;
    if (normalizedBedNumber) {
      const bedConflict = db
        .prepare(
          `SELECT id
           FROM hostel_allocations
           WHERE room_id = ? AND bed_number = ? AND school_id = ? AND status = 'active'
           LIMIT 1`,
        )
        .get(room_id, normalizedBedNumber, schoolId) as { id: string } | undefined;
      if (bedConflict) {
        throw new AppError("Bed is already allocated", 409);
      }
    }

    const id = uuidv4();
    const createAllocation = db.transaction(() => {
      db.prepare(
        `INSERT INTO hostel_allocations (
           id, room_id, student_id, bed_number, check_in, meal_plan, school_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        room_id,
        student_id,
        normalizedBedNumber,
        check_in,
        meal_plan ?? "full",
        schoolId,
      );
      db.prepare(
        `UPDATE hostel_rooms
         SET occupied = occupied + 1,
             status = CASE
               WHEN occupied + 1 >= capacity THEN 'full'
               ELSE 'available'
             END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
      ).run(room_id, schoolId);
    });
    createAllocation();

    res
      .status(201)
      .json({ status: "success", data: fetchAllocation(id, schoolId) });
  }),
);

router.put(
  "/allocations/:id/vacate",
  validate(hostelAllocationVacateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const allocation = db
      .prepare(
        `SELECT id, room_id, status
         FROM hostel_allocations
         WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, schoolId) as AllocationRoomRow | undefined;
    if (!allocation) {
      throw new AppError("Allocation not found", 404);
    }
    if (allocation.status !== "active") {
      throw new AppError("Only active allocations can be vacated", 400);
    }

    const vacateAllocation = db.transaction(() => {
      db.prepare(
        `UPDATE hostel_allocations
         SET status = 'vacated',
             check_out = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
      ).run(allocation.id, schoolId);
      db.prepare(
        `UPDATE hostel_rooms
         SET occupied = MAX(0, occupied - 1),
             status = CASE
               WHEN status IN ('maintenance', 'closed') THEN status
               WHEN MAX(0, occupied - 1) >= capacity THEN 'full'
               ELSE 'available'
             END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
      ).run(allocation.room_id, schoolId);
    });
    vacateAllocation();

    res.json({
      status: "success",
      data: fetchAllocation(allocation.id, schoolId),
    });
  }),
);

// ---- Stats ----
router.get(
  "/stats",
  validate(hostelStatsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const totalRooms = db
      .prepare("SELECT COUNT(*) as cnt FROM hostel_rooms WHERE school_id = ?")
      .get(schoolId) as CountRow;
    const totalBeds = db
      .prepare(
        "SELECT COALESCE(SUM(capacity), 0) as cnt FROM hostel_rooms WHERE school_id = ?",
      )
      .get(schoolId) as CountRow;
    const occupied = db
      .prepare(
        "SELECT COALESCE(SUM(occupied), 0) as cnt FROM hostel_rooms WHERE school_id = ?",
      )
      .get(schoolId) as CountRow;
    const activeAlloc = db
      .prepare(
        "SELECT COUNT(*) as cnt FROM hostel_allocations WHERE school_id = ? AND status = 'active'",
      )
      .get(schoolId) as CountRow;

    res.json({
      status: "success",
      data: {
        total_rooms: totalRooms.cnt,
        total_beds: totalBeds.cnt,
        occupied_beds: occupied.cnt,
        active_allocations: activeAlloc.cnt,
      },
    });
  }),
);

export default router;
