import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { catchAsync } from "../utils/error-handler";
import { hostelAllocationSchema, hostelRoomSchema } from "../validations";

const ROOM_COLS =
  "id, building_name, room_number, floor, room_type, capacity, occupied, gender, amenities, monthly_fee, status, school_id, created_at, updated_at";
const ALLOC_JOIN_COLS =
  "a.id, a.room_id, a.student_id, a.bed_number, a.check_in, a.check_out, a.meal_plan, a.status, a.school_id, a.created_at, a.updated_at, r.building_name, r.room_number, s.name as student_name";

const router = Router();
router.use(protect);

// ---- Rooms ----
router.get(
  "/rooms",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const building_name =
      typeof req.query.building_name === "string"
        ? req.query.building_name
        : undefined;
    const gender =
      typeof req.query.gender === "string" ? req.query.gender : undefined;
    let sql = `SELECT ${ROOM_COLS} FROM hostel_rooms WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      sql += " AND status = ?";
      params.push(status);
    }
    if (building_name) {
      sql += " AND building_name = ?";
      params.push(building_name);
    }
    if (gender) {
      sql += " AND gender = ?";
      params.push(gender);
    }
    sql += " ORDER BY building_name, room_number";
    const data = db.prepare(sql).all(...params);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/rooms",
  restrictTo("admin"),
  validate(hostelRoomSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      building_name,
      room_number,
      floor,
      room_type,
      capacity,
      gender,
      amenities,
      monthly_fee,
    } = req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO hostel_rooms (id, building_name, room_number, floor, room_type, capacity, gender, amenities, monthly_fee, school_id) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      building_name,
      room_number,
      floor || 0,
      room_type || "shared",
      capacity || 1,
      gender || "any",
      amenities || null,
      monthly_fee || 0,
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

router.put(
  "/rooms/:id",
  restrictTo("admin"),
  validate(hostelRoomSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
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
    } = req.body;
    db.prepare(
      `UPDATE hostel_rooms SET building_name=COALESCE(?,building_name), room_number=COALESCE(?,room_number), floor=COALESCE(?,floor), room_type=COALESCE(?,room_type), capacity=COALESCE(?,capacity), gender=COALESCE(?,gender), amenities=COALESCE(?,amenities), monthly_fee=COALESCE(?,monthly_fee), status=COALESCE(?,status), updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      building_name,
      room_number,
      floor,
      room_type,
      capacity,
      gender,
      amenities,
      monthly_fee,
      status,
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

router.delete(
  "/rooms/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare("SELECT id FROM hostel_rooms WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id) as { id: string } | undefined;
    if (!existing)
      return res
        .status(404)
        .json({ status: "error", message: "Room not found" });
    db.prepare("DELETE FROM hostel_rooms WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", data: null });
  }),
);

// ---- Allocations ----
router.get(
  "/allocations",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const room_id =
      typeof req.query.room_id === "string" ? req.query.room_id : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let sql = `SELECT ${ALLOC_JOIN_COLS} FROM hostel_allocations a LEFT JOIN hostel_rooms r ON a.room_id = r.id LEFT JOIN students s ON a.student_id = s.id WHERE a.school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (room_id) {
      sql += " AND a.room_id = ?";
      params.push(room_id);
    }
    if (status) {
      sql += " AND a.status = ?";
      params.push(status);
    }
    sql += " ORDER BY a.created_at DESC";
    const data = db.prepare(sql).all(...params);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/allocations",
  restrictTo("admin"),
  validate(hostelAllocationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { room_id, student_id, bed_number, check_in, meal_plan } = req.body;
    const room = db
      .prepare(
        "SELECT id, capacity, occupied FROM hostel_rooms WHERE id = ? AND school_id = ?",
      )
      .get(room_id, req.user.school_id) as
      | { id: string; capacity: number; occupied: number }
      | undefined;
    if (!room)
      return res
        .status(404)
        .json({ status: "error", message: "Room not found" });
    if (room.occupied >= room.capacity)
      return res.status(400).json({ status: "error", message: "Room is full" });
    const id = uuidv4();
    db.prepare(
      `INSERT INTO hostel_allocations (id, room_id, student_id, bed_number, check_in, meal_plan, school_id) VALUES (?,?,?,?,?,?,?)`,
    ).run(
      id,
      room_id,
      student_id,
      bed_number || null,
      check_in,
      meal_plan || "full",
      req.user.school_id,
    );
    // Update room occupancy
    db.prepare(
      "UPDATE hostel_rooms SET occupied = occupied + 1, status = CASE WHEN occupied + 1 >= capacity THEN 'full' ELSE 'available' END WHERE id = ? AND school_id = ?",
    ).run(room_id, req.user.school_id);
    res.status(201).json({ status: "success", data: { id } });
  }),
);

router.put(
  "/allocations/:id/vacate",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const alloc = db
      .prepare(
        "SELECT id, room_id FROM hostel_allocations WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as
      | { id: string; room_id: string }
      | undefined;
    if (!alloc)
      return res.status(404).json({ status: "error", message: "Not found" });
    db.prepare(
      `UPDATE hostel_allocations SET status='vacated', check_out=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(req.params.id, req.user.school_id);
    db.prepare(
      "UPDATE hostel_rooms SET occupied = MAX(0, occupied - 1), status = 'available' WHERE id = ? AND school_id = ?",
    ).run(alloc.room_id, req.user.school_id);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

// ---- Stats ----
router.get(
  "/stats",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const totalRooms = db
      .prepare("SELECT COUNT(*) as cnt FROM hostel_rooms WHERE school_id = ?")
      .get(req.user.school_id);
    const totalBeds = db
      .prepare(
        "SELECT COALESCE(SUM(capacity),0) as cnt FROM hostel_rooms WHERE school_id = ?",
      )
      .get(req.user.school_id);
    const occupied = db
      .prepare(
        "SELECT COALESCE(SUM(occupied),0) as cnt FROM hostel_rooms WHERE school_id = ?",
      )
      .get(req.user.school_id);
    const activeAlloc = db
      .prepare(
        "SELECT COUNT(*) as cnt FROM hostel_allocations WHERE school_id = ? AND status='active'",
      )
      .get(req.user.school_id);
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
