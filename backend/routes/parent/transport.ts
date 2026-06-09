import { type Response, Router } from "express";
import type {
  ParentStudentTransport,
  ParentTransportListResponse,
  ParentTransportRoute,
  ParentTransportRoutesResponse,
} from "../../../shared/parent-transport";
import { qAll } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { listGuardianChildren } from "../../services/guardian-access";
import {
  listTransportAssignmentsForStudents,
  type StudentTransportAssignmentRow,
} from "../../services/school-transport";
import { AppError, catchAsync } from "../../utils/error-handler";
import { parentTransportListSchema, parentTransportRoutesListSchema } from "../../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("parent"));

interface TransportChildRow {
  id: string;
  name: string;
}

function buildParentStudentTransport(
  child: TransportChildRow,
  assignment: StudentTransportAssignmentRow | undefined,
): ParentStudentTransport {
  if (!assignment) {
    return {
      student_id: child.id,
      student_name: child.name,
      assignment_id: null,
      transport_id: null,
      route_name: null,
      vehicle_number: null,
      driver_name: null,
      driver_phone: null,
      stops: null,
      pickup_stop: null,
      dropoff_stop: null,
      pickup_time: null,
      dropoff_time: null,
      assignment_status: null,
      current_latitude: null,
      current_longitude: null,
      location_accuracy_meters: null,
      location_source: null,
      location_updated_at: null,
      status: null,
    };
  }

  return {
    student_id: child.id,
    student_name: child.name,
    assignment_id: assignment.assignment_id,
    transport_id: assignment.transport_id,
    route_name: assignment.route_name,
    vehicle_number: assignment.vehicle_number,
    driver_name: assignment.driver_name,
    driver_phone: assignment.driver_phone,
    stops: assignment.stops,
    pickup_stop: assignment.pickup_stop,
    dropoff_stop: assignment.dropoff_stop,
    pickup_time: assignment.pickup_time,
    dropoff_time: assignment.dropoff_time,
    assignment_status: assignment.assignment_status,
    current_latitude: assignment.current_latitude,
    current_longitude: assignment.current_longitude,
    location_accuracy_meters: assignment.location_accuracy_meters,
    location_source: assignment.location_source,
    location_updated_at: assignment.location_updated_at,
    status: assignment.status,
  };
}

// GET /api/parent/transport - transport assignments for this parent's children.
router.get(
  "/",
  validate(parentTransportListSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentTransportListResponse>) => {
    if (!req.user.school_id) {
      throw new AppError("School-scoped access required", 403);
    }

    const children = await listGuardianChildren<TransportChildRow>(
      req.user,
      "s.id, s.name",
      "transport",
    );

    if (children.length === 0) {
      return res.json({ status: "success", data: [] });
    }

    const assignments = await listTransportAssignmentsForStudents(
      req.user.school_id,
      children.map((child) => child.id),
    );
    const byStudent = new Map(assignments.map((assignment) => [assignment.student_id, assignment]));

    const rows = children.map((child) =>
      buildParentStudentTransport(child, byStudent.get(child.id)),
    );

    res.json({ status: "success", data: rows });
  }),
);

// GET /api/parent/transport/all-routes - all active routes for reference.
router.get(
  "/all-routes",
  validate(parentTransportRoutesListSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentTransportRoutesResponse>) => {
    if (!req.user.school_id) {
      throw new AppError("School-scoped access required", 403);
    }

    const rows = await qAll<ParentTransportRoute>(
      `SELECT id, route_name, vehicle_number, driver_name, driver_phone,
                capacity, stops, current_latitude, current_longitude,
                location_accuracy_meters, location_source, location_updated_at,
                status, school_id, created_at, updated_at
         FROM transportation
         WHERE school_id = ? AND status = 'active'
         ORDER BY route_name ASC`,
      [req.user.school_id],
    );
    res.json({ status: "success", data: rows });
  }),
);

export default router;
