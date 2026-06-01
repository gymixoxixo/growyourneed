import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { listTransportAssignmentsForStudents } from "../../services/school-transport";
import { AppError, catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

interface TransportRow {
  id: string;
  route_name: string;
  vehicle_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  capacity: number | null;
  stops: string | null;
  current_latitude: number | null;
  current_longitude: number | null;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string | null;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StudentTransportRow {
  student_id: string;
  student_name: string | null;
  assignment_id: string | null;
  transport_id: string | null;
  route_name: string | null;
  vehicle_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  stops: string | null;
  pickup_stop: string | null;
  dropoff_stop: string | null;
  pickup_time: string | null;
  dropoff_time: string | null;
  assignment_status: string | null;
  current_latitude: number | null;
  current_longitude: number | null;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string | null;
  status: string | null;
}

// GET /api/parent/transport - transport assignments for this parent's children.
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    if (!req.user.school_id) {
      throw new AppError("School-scoped access required", 403);
    }

    // Get all children linked to this parent
    const children = db
      .prepare(
        `SELECT id, name FROM students WHERE parent_email = ? AND school_id = ?`,
      )
      .all(req.user.email, req.user.school_id) as {
      id: string;
      name: string;
    }[];

    if (children.length === 0) {
      return res.json({ status: "success", data: [] });
    }

    const assignments = listTransportAssignmentsForStudents(
      req.user.school_id,
      children.map((child) => child.id),
    );
    const byStudent = new Map(
      assignments.map((assignment) => [assignment.student_id, assignment]),
    );

    const rows: StudentTransportRow[] = children.map((child) => ({
      student_id: child.id,
      student_name: child.name,
      assignment_id: byStudent.get(child.id)?.assignment_id ?? null,
      transport_id: byStudent.get(child.id)?.transport_id ?? null,
      route_name: byStudent.get(child.id)?.route_name ?? null,
      vehicle_number: byStudent.get(child.id)?.vehicle_number ?? null,
      driver_name: byStudent.get(child.id)?.driver_name ?? null,
      driver_phone: byStudent.get(child.id)?.driver_phone ?? null,
      stops: byStudent.get(child.id)?.stops ?? null,
      pickup_stop: byStudent.get(child.id)?.pickup_stop ?? null,
      dropoff_stop: byStudent.get(child.id)?.dropoff_stop ?? null,
      pickup_time: byStudent.get(child.id)?.pickup_time ?? null,
      dropoff_time: byStudent.get(child.id)?.dropoff_time ?? null,
      assignment_status: byStudent.get(child.id)?.assignment_status ?? null,
      current_latitude: byStudent.get(child.id)?.current_latitude ?? null,
      current_longitude: byStudent.get(child.id)?.current_longitude ?? null,
      location_accuracy_meters:
        byStudent.get(child.id)?.location_accuracy_meters ?? null,
      location_source: byStudent.get(child.id)?.location_source ?? null,
      location_updated_at: byStudent.get(child.id)?.location_updated_at ?? null,
      status: byStudent.get(child.id)?.status ?? null,
    }));

    res.json({ status: "success", data: rows });
  }),
);

// GET /api/parent/transport/all-routes - all active routes for reference.
router.get(
  "/all-routes",
  catchAsync(async (req: AuthRequest, res: Response) => {
    if (!req.user.school_id) {
      throw new AppError("School-scoped access required", 403);
    }

    const rows = db
      .prepare(
        `SELECT id, route_name, vehicle_number, driver_name, driver_phone,
                capacity, stops, current_latitude, current_longitude,
                location_accuracy_meters, location_source, location_updated_at,
                status, school_id, created_at, updated_at
         FROM transportation
         WHERE school_id = ? AND status = 'active'
         ORDER BY route_name ASC`,
      )
      .all(req.user.school_id) as TransportRow[];
    res.json({ status: "success", data: rows });
  }),
);

export default router;
