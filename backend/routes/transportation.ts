import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  listTransportAssignmentsForSchool,
  type StudentTransportAssignmentRow,
} from "../services/school-transport";
import { emitToSchool, emitTransportLocationUpdated } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  transportationAssignmentSchema,
  transportationAssignmentUpdateSchema,
  transportationAssignmentQuerySchema,
  transportationListQuerySchema,
  transportationLocationSchema,
  transportationSchema,
  transportationUpdateSchema,
} from "../validations";

const COLS =
  `id, route_name, driver_name, driver_phone, vehicle_number, capacity, stops,
   current_latitude, current_longitude, location_accuracy_meters, location_source,
   location_updated_at, status, school_id, created_at, updated_at`;

const router = Router();
router.use(protect);

interface TransportationAssignmentPayload {
  student_id: string;
  transport_id: string;
  pickup_stop?: string;
  dropoff_stop?: string;
  pickup_time?: string;
  dropoff_time?: string;
  status?: "active" | "paused" | "inactive";
}

interface TransportationAssignmentUpdatePayload {
  student_id?: string;
  transport_id?: string;
  pickup_stop?: string;
  dropoff_stop?: string;
  pickup_time?: string;
  dropoff_time?: string;
  status?: "active" | "paused" | "inactive";
}

interface TransportationRoutePayload {
  route_name: string;
  driver_name?: string;
  driver_phone?: string;
  vehicle_number?: string;
  capacity?: number;
  stops?: string;
  status?: "active" | "inactive" | "maintenance";
}

interface TransportationRouteUpdatePayload {
  route_name?: string;
  driver_name?: string;
  driver_phone?: string;
  vehicle_number?: string;
  capacity?: number;
  stops?: string;
  status?: "active" | "inactive" | "maintenance";
}

interface TransportationRouteRow {
  id: string;
  route_name: string;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_number: string | null;
  capacity: number | null;
  stops: string | null;
  current_latitude: number | null;
  current_longitude: number | null;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string | null;
  status: "active" | "inactive" | "maintenance";
  school_id: string;
  created_at: string;
  updated_at: string;
}

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return req.user.school_id;
}

function assertStudentAndRouteBelongToSchool(
  schoolId: string,
  studentId: string,
  transportId: string,
) {
  const student = db
    .prepare("SELECT id FROM students WHERE id = ? AND school_id = ?")
    .get(studentId, schoolId) as { id: string } | undefined;
  if (!student) {
    throw new AppError("Student not found", 404);
  }

  const route = db
    .prepare("SELECT id FROM transportation WHERE id = ? AND school_id = ?")
    .get(transportId, schoolId) as { id: string } | undefined;
  if (!route) {
    throw new AppError("Transportation route not found", 404);
  }
}

function normalizeRequiredText(value: string) {
  return value.trim();
}

function normalizeOptionalText(value: string | undefined) {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextOptionalText(value: string | undefined, fallback: string | null) {
  if (value === undefined) return fallback;
  return normalizeOptionalText(value);
}

function getRouteById(id: string, schoolId: string) {
  return db
    .prepare(`SELECT ${COLS} FROM transportation WHERE id = ? AND school_id = ?`)
    .get(id, schoolId) as TransportationRouteRow | undefined;
}

router.get(
  "/",
  restrictTo("admin", "staff"),
  validate(transportationListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${COLS} FROM transportation WHERE school_id = ?`;
    const params: (string | number)[] = [schoolId];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    query += " ORDER BY route_name ASC";
    const data = db.prepare(query).all(...params) as TransportationRouteRow[];
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/assignments",
  restrictTo("admin", "staff"),
  validate(transportationAssignmentQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const studentId =
      typeof req.query.student_id === "string" ? req.query.student_id : undefined;
    const transportId =
      typeof req.query.transport_id === "string"
        ? req.query.transport_id
        : undefined;
    const data = listTransportAssignmentsForSchool(schoolId, {
      studentId,
      transportId,
    });
    res.json({ status: "success", results: data.length, data });
  }),
);

router.post(
  "/assignments",
  restrictTo("admin"),
  validate(transportationAssignmentSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      student_id,
      transport_id,
      pickup_stop,
      dropoff_stop,
      pickup_time,
      dropoff_time,
      status,
    } = req.body as TransportationAssignmentPayload;

    assertStudentAndRouteBelongToSchool(schoolId, student_id, transport_id);

    const existing = db
      .prepare(
        "SELECT id FROM student_transport_assignments WHERE student_id = ? AND school_id = ?",
      )
      .get(student_id, schoolId) as { id: string } | undefined;
    if (existing) {
      throw new AppError("Student already has a transport assignment", 409);
    }

    const id = uuidv4();
    db.prepare(
      `INSERT INTO student_transport_assignments (
         id, student_id, transport_id, pickup_stop, dropoff_stop,
         pickup_time, dropoff_time, status, school_id
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      student_id,
      transport_id,
      normalizeOptionalText(pickup_stop) ?? null,
      normalizeOptionalText(dropoff_stop) ?? null,
      normalizeOptionalText(pickup_time) ?? null,
      normalizeOptionalText(dropoff_time) ?? null,
      status ?? "active",
      schoolId,
    );

    const data = listTransportAssignmentsForSchool(schoolId, { studentId: student_id })[0];
    emitToSchool(schoolId, "transport.assignment.updated", {
      id,
      student_id,
      transport_id,
      action: "created",
    });
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/assignments/:assignmentId",
  restrictTo("admin"),
  validate(transportationAssignmentUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare(
        `SELECT id, student_id, transport_id, pickup_stop, dropoff_stop,
                pickup_time, dropoff_time, status
         FROM student_transport_assignments
         WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.assignmentId, schoolId) as
      | (TransportationAssignmentPayload & { id: string })
      | undefined;
    if (!existing) {
      return next(new AppError("Transport assignment not found", 404));
    }

    const payload = req.body as TransportationAssignmentUpdatePayload;
    const nextStudentId = payload.student_id ?? existing.student_id;
    const nextTransportId = payload.transport_id ?? existing.transport_id;
    assertStudentAndRouteBelongToSchool(schoolId, nextStudentId, nextTransportId);

    if (nextStudentId !== existing.student_id) {
      const conflict = db
        .prepare(
          "SELECT id FROM student_transport_assignments WHERE student_id = ? AND school_id = ? AND id != ?",
        )
        .get(nextStudentId, schoolId, existing.id) as { id: string } | undefined;
      if (conflict) {
        throw new AppError("Student already has a transport assignment", 409);
      }
    }

    db.prepare(
      `UPDATE student_transport_assignments
       SET student_id = ?,
           transport_id = ?,
           pickup_stop = ?,
           dropoff_stop = ?,
           pickup_time = ?,
           dropoff_time = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      nextStudentId,
      nextTransportId,
      nextOptionalText(payload.pickup_stop, existing.pickup_stop ?? null),
      nextOptionalText(payload.dropoff_stop, existing.dropoff_stop ?? null),
      nextOptionalText(payload.pickup_time, existing.pickup_time ?? null),
      nextOptionalText(payload.dropoff_time, existing.dropoff_time ?? null),
      payload.status ?? existing.status ?? "active",
      existing.id,
      schoolId,
    );

    const data = listTransportAssignmentsForSchool(schoolId, {
      studentId: nextStudentId,
    }).find((item) => item.assignment_id === existing.id) as
      | StudentTransportAssignmentRow
      | undefined;
    emitToSchool(schoolId, "transport.assignment.updated", {
      id: existing.id,
      student_id: nextStudentId,
      transport_id: nextTransportId,
      action: "updated",
    });
    res.json({ status: "success", data: data ?? null });
  }),
);

router.delete(
  "/assignments/:assignmentId",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare(
        "SELECT id, student_id, transport_id FROM student_transport_assignments WHERE id = ? AND school_id = ?",
      )
      .get(req.params.assignmentId, schoolId) as
      | { id: string; student_id: string; transport_id: string }
      | undefined;
    if (!existing) {
      return next(new AppError("Transport assignment not found", 404));
    }
    db.prepare(
      "DELETE FROM student_transport_assignments WHERE id = ? AND school_id = ?",
    ).run(req.params.assignmentId, schoolId);
    emitToSchool(schoolId, "transport.assignment.updated", {
      id: existing.id,
      student_id: existing.student_id,
      transport_id: existing.transport_id,
      action: "deleted",
    });
    res.json({ status: "success", message: "Transport assignment deleted" });
  }),
);

router.get(
  "/:id",
  restrictTo("admin", "staff"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const data = getRouteById(req.params.id, schoolId);
    if (!data) return next(new AppError("Transportation route not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(transportationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const {
      route_name,
      driver_name,
      driver_phone,
      vehicle_number,
      capacity,
      stops,
      status,
    } = req.body as TransportationRoutePayload;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO transportation (
         id, route_name, driver_name, driver_phone, vehicle_number, capacity,
         stops, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      normalizeRequiredText(route_name),
      normalizeOptionalText(driver_name) ?? null,
      normalizeOptionalText(driver_phone) ?? null,
      normalizeOptionalText(vehicle_number) ?? null,
      capacity ?? 0,
      normalizeOptionalText(stops) ?? null,
      status ?? "active",
      schoolId,
    );
    const record = getRouteById(id, schoolId);
    emitToSchool(schoolId, "transport.route.updated", {
      id,
      action: "created",
    });
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id/location",
  restrictTo("admin"),
  validate(transportationLocationSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare("SELECT id FROM transportation WHERE id = ? AND school_id = ?")
      .get(req.params.id, schoolId);
    if (!existing) {
      return next(new AppError("Transportation route not found", 404));
    }

    const {
      current_latitude,
      current_longitude,
      location_accuracy_meters,
      location_source,
      location_updated_at,
    } = req.body as {
      current_latitude: number;
      current_longitude: number;
      location_accuracy_meters?: number;
      location_source?: string;
      location_updated_at?: string;
    };

    const reportedAt =
      location_updated_at && !Number.isNaN(new Date(location_updated_at).getTime())
        ? location_updated_at
        : new Date().toISOString();
    const normalizedSource = location_source?.trim() || "manual";

    db.prepare(
      `UPDATE transportation
       SET current_latitude = ?,
           current_longitude = ?,
           location_accuracy_meters = ?,
           location_source = ?,
           location_updated_at = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      current_latitude,
      current_longitude,
      location_accuracy_meters ?? null,
      normalizedSource,
      reportedAt,
      req.params.id,
      schoolId,
    );

    const data = getRouteById(req.params.id, schoolId);
    if (data) {
      emitTransportLocationUpdated(schoolId, {
        school_id: schoolId,
        route_id: data.id,
        route_name: data.route_name,
        current_latitude,
        current_longitude,
        location_accuracy_meters: data.location_accuracy_meters,
        location_source: data.location_source ?? normalizedSource,
        location_updated_at: data.location_updated_at ?? reportedAt,
        updated_at: data.updated_at,
      });
    }
    res.json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(transportationUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = getRouteById(req.params.id, schoolId);
    if (!existing)
      return next(new AppError("Transportation route not found", 404));
    const {
      route_name,
      driver_name,
      driver_phone,
      vehicle_number,
      capacity,
      stops,
      status,
    } = req.body as TransportationRouteUpdatePayload;
    db.prepare(
      `UPDATE transportation
       SET route_name = ?,
           driver_name = ?,
           driver_phone = ?,
           vehicle_number = ?,
           capacity = ?,
           stops = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      route_name === undefined
        ? existing.route_name
        : normalizeRequiredText(route_name),
      nextOptionalText(driver_name, existing.driver_name),
      nextOptionalText(driver_phone, existing.driver_phone),
      nextOptionalText(vehicle_number, existing.vehicle_number),
      capacity ?? existing.capacity ?? 0,
      nextOptionalText(stops, existing.stops),
      status ?? existing.status,
      req.params.id,
      schoolId,
    );
    const data = getRouteById(req.params.id, schoolId);
    emitToSchool(schoolId, "transport.route.updated", {
      id: req.params.id,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const schoolId = requireSchoolId(req);
    const existing = db
      .prepare("SELECT id FROM transportation WHERE id = ? AND school_id = ?")
      .get(req.params.id, schoolId);
    if (!existing)
      return next(new AppError("Transportation route not found", 404));
    db.prepare(
      "DELETE FROM student_transport_assignments WHERE transport_id = ? AND school_id = ?",
    ).run(req.params.id, schoolId);
    db.prepare("DELETE FROM transportation WHERE id = ? AND school_id = ?").run(
      req.params.id,
      schoolId,
    );
    emitToSchool(schoolId, "transport.route.updated", {
      id: req.params.id,
      action: "deleted",
    });
    res.json({ status: "success", message: "Transportation route deleted" });
  }),
);

export default router;
