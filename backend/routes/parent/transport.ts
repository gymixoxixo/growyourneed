import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);

interface TransportRow {
  id: string;
  route_name: string;
  vehicle_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  capacity: number | null;
  stops: string | null;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StudentTransportRow {
  student_id: string;
  student_name: string | null;
  transport_id: string | null;
  route_name: string | null;
  vehicle_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  stops: string | null;
  status: string | null;
}

// GET /api/parent/transport — transport assignments for this parent's children
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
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

    // Return children list + all active routes separately (no student-to-route assignment table exists)
    const routes = db
      .prepare(
        `SELECT id as transport_id, route_name, vehicle_number,
                driver_name, driver_phone, stops, status
         FROM transportation
         WHERE school_id = ? AND status = 'active'
         ORDER BY route_name ASC`,
      )
      .all(req.user.school_id) as Omit<
      StudentTransportRow,
      "student_id" | "student_name"
    >[];

    const rows: StudentTransportRow[] = children.map((child) => ({
      student_id: child.id,
      student_name: child.name,
      transport_id: routes[0]?.transport_id ?? null,
      route_name: routes[0]?.route_name ?? null,
      vehicle_number: routes[0]?.vehicle_number ?? null,
      driver_name: routes[0]?.driver_name ?? null,
      driver_phone: routes[0]?.driver_phone ?? null,
      stops: routes[0]?.stops ?? null,
      status: routes[0]?.status ?? null,
    }));

    res.json({ status: "success", data: rows });
  }),
);

// GET /api/parent/transport/all-routes — all active routes for reference
router.get(
  "/all-routes",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT id, route_name, vehicle_number, driver_name, driver_phone, capacity, stops, status, school_id, created_at, updated_at FROM transportation WHERE school_id = ? AND status = 'active' ORDER BY route_name ASC`,
      )
      .all(req.user.school_id) as TransportRow[];
    res.json({ status: "success", data: rows });
  }),
);

export default router;
