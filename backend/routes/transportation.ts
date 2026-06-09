import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminTransportationAssignmentCreatePayload,
  AdminTransportationAssignmentStatus,
  AdminTransportationAssignmentUpdateBody,
  AdminTransportationLocationBody,
  AdminTransportationRoute,
  AdminTransportationRouteCreatePayload,
  AdminTransportationRouteUpdateBody,
} from "../../shared/admin-transportation";
import { knex, qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { listTransportAssignmentsForSchool } from "../services/school-transport";
import { emitToSchool, emitTransportLocationUpdated } from "../socket";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  transportationAssignmentIdSchema,
  transportationAssignmentQuerySchema,
  transportationAssignmentSchema,
  transportationAssignmentUpdateSchema,
  transportationIdSchema,
  transportationListQuerySchema,
  transportationLocationSchema,
  transportationSchema,
  transportationUpdateSchema,
} from "../validations";

const COLS = `id, route_name, driver_name, driver_phone, vehicle_number, capacity, stops,
   current_latitude, current_longitude, location_accuracy_meters, location_source,
   location_updated_at, status, school_id, created_at, updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

interface IdRow {
  id: string;
}

interface ExistingAssignmentRow {
  id: string;
  student_id: string;
  transport_id: string;
  pickup_stop: string | null;
  dropoff_stop: string | null;
  pickup_time: string | null;
  dropoff_time: string | null;
  status: AdminTransportationAssignmentStatus | null;
}

interface AssignmentIdentityRow {
  id: string;
  student_id: string;
  transport_id: string;
}

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

async function assertStudentAndRouteBelongToSchool(
  schoolId: string,
  studentId: string,
  transportId: string,
) {
  const student = await qGet<IdRow>("SELECT id FROM students WHERE id = ? AND school_id = ?", [
    studentId,
    schoolId,
  ]);
  if (!student) {
    throw new AppError("Student not found", 404);
  }

  const route = await qGet<IdRow>("SELECT id FROM transportation WHERE id = ? AND school_id = ?", [
    transportId,
    schoolId,
  ]);
  if (!route) {
    throw new AppError("Transportation route not found", 404);
  }
}

function normalizeRequiredText(value: string) {
  return value.trim();
}

function normalizeOptionalText(value: string | undefined) {
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextOptionalText(value: string | undefined, fallback: string | null) {
  if (value === undefined) return fallback;
  return normalizeOptionalText(value);
}

async function getRouteById(id: string, schoolId: string) {
  return qGet<AdminTransportationRoute>(
    `SELECT ${COLS} FROM transportation WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

async function deleteRouteWithAssignments(id: string, schoolId: string) {
  await knex.transaction(async (trx) => {
    await trx("student_transport_assignments")
      .where({ transport_id: id, school_id: schoolId })
      .del();
    await trx("transportation").where({ id, school_id: schoolId }).del();
  });
}

router.get(
  "/",
  validate(transportationListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${COLS} FROM transportation WHERE school_id = ?`;
    const params: (string | number)[] = [schoolId];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    query += " ORDER BY route_name ASC";
    const data = await qAll<AdminTransportationRoute>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/assignments",
  validate(transportationAssignmentQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const studentId = typeof req.query.student_id === "string" ? req.query.student_id : undefined;
    const transportId =
      typeof req.query.transport_id === "string" ? req.query.transport_id : undefined;
    const data = await listTransportAssignmentsForSchool(schoolId, {
      studentId,
      transportId,
    });
    res.json({ status: "success", data });
  }),
);

router.post(
  "/assignments",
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
    } = req.body as AdminTransportationAssignmentCreatePayload;

    await assertStudentAndRouteBelongToSchool(schoolId, student_id, transport_id);

    const existing = await qGet<IdRow>(
      "SELECT id FROM student_transport_assignments WHERE student_id = ? AND school_id = ?",
      [student_id, schoolId],
    );
    if (existing) {
      throw new AppError("Student already has a transport assignment", 409);
    }

    const id = uuidv4();
    await qRun(
      `INSERT INTO student_transport_assignments (
         id, student_id, transport_id, pickup_stop, dropoff_stop,
         pickup_time, dropoff_time, status, school_id
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        student_id,
        transport_id,
        normalizeOptionalText(pickup_stop) ?? null,
        normalizeOptionalText(dropoff_stop) ?? null,
        normalizeOptionalText(pickup_time) ?? null,
        normalizeOptionalText(dropoff_time) ?? null,
        status ?? "active",
        schoolId,
      ],
    );

    const data = (
      await listTransportAssignmentsForSchool(schoolId, {
        studentId: student_id,
      })
    )[0];
    if (!data) {
      throw new AppError("Transport assignment could not be loaded", 500);
    }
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
  validate(transportationAssignmentUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<ExistingAssignmentRow>(
      `SELECT id, student_id, transport_id, pickup_stop, dropoff_stop,
              pickup_time, dropoff_time, status
       FROM student_transport_assignments
       WHERE id = ? AND school_id = ?`,
      [req.params.assignmentId, schoolId],
    );
    if (!existing) {
      throw new AppError("Transport assignment not found", 404);
    }

    const payload = req.body as AdminTransportationAssignmentUpdateBody;
    const nextStudentId = payload.student_id ?? existing.student_id;
    const nextTransportId = payload.transport_id ?? existing.transport_id;
    await assertStudentAndRouteBelongToSchool(schoolId, nextStudentId, nextTransportId);

    if (nextStudentId !== existing.student_id) {
      const conflict = await qGet<IdRow>(
        "SELECT id FROM student_transport_assignments WHERE student_id = ? AND school_id = ? AND id != ?",
        [nextStudentId, schoolId, existing.id],
      );
      if (conflict) {
        throw new AppError("Student already has a transport assignment", 409);
      }
    }

    await qRun(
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
      [
        nextStudentId,
        nextTransportId,
        nextOptionalText(payload.pickup_stop, existing.pickup_stop),
        nextOptionalText(payload.dropoff_stop, existing.dropoff_stop),
        nextOptionalText(payload.pickup_time, existing.pickup_time),
        nextOptionalText(payload.dropoff_time, existing.dropoff_time),
        payload.status ?? existing.status ?? "active",
        existing.id,
        schoolId,
      ],
    );

    const data = (
      await listTransportAssignmentsForSchool(schoolId, {
        studentId: nextStudentId,
      })
    ).find((item) => item.assignment_id === existing.id);
    if (!data) {
      throw new AppError("Transport assignment could not be loaded", 500);
    }
    emitToSchool(schoolId, "transport.assignment.updated", {
      id: existing.id,
      student_id: nextStudentId,
      transport_id: nextTransportId,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/assignments/:assignmentId",
  validate(transportationAssignmentIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<AssignmentIdentityRow>(
      "SELECT id, student_id, transport_id FROM student_transport_assignments WHERE id = ? AND school_id = ?",
      [req.params.assignmentId, schoolId],
    );
    if (!existing) {
      throw new AppError("Transport assignment not found", 404);
    }
    await qRun("DELETE FROM student_transport_assignments WHERE id = ? AND school_id = ?", [
      req.params.assignmentId,
      schoolId,
    ]);
    emitToSchool(schoolId, "transport.assignment.updated", {
      id: existing.id,
      student_id: existing.student_id,
      transport_id: existing.transport_id,
      action: "deleted",
    });
    res.json({ status: "success", data: { id: existing.id } });
  }),
);

router.get(
  "/:id",
  validate(transportationIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getRouteById(req.params.id, schoolId);
    if (!data) throw new AppError("Transportation route not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(transportationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { route_name, driver_name, driver_phone, vehicle_number, capacity, stops, status } =
      req.body as AdminTransportationRouteCreatePayload;
    const id = uuidv4();
    await qRun(
      `INSERT INTO transportation (
         id, route_name, driver_name, driver_phone, vehicle_number, capacity,
         stops, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        normalizeRequiredText(route_name),
        normalizeOptionalText(driver_name) ?? null,
        normalizeOptionalText(driver_phone) ?? null,
        normalizeOptionalText(vehicle_number) ?? null,
        capacity ?? 0,
        normalizeOptionalText(stops) ?? null,
        status ?? "active",
        schoolId,
      ],
    );
    const record = await getRouteById(id, schoolId);
    if (!record) throw new AppError("Transportation route could not be loaded", 500);
    emitToSchool(schoolId, "transport.route.updated", {
      id,
      action: "created",
    });
    res.status(201).json({ status: "success", data: record });
  }),
);

router.put(
  "/:id/location",
  validate(transportationLocationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<IdRow>(
      "SELECT id FROM transportation WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (!existing) {
      throw new AppError("Transportation route not found", 404);
    }

    const {
      current_latitude,
      current_longitude,
      location_accuracy_meters,
      location_source,
      location_updated_at,
    } = req.body as AdminTransportationLocationBody;

    const reportedAt =
      location_updated_at && !Number.isNaN(new Date(location_updated_at).getTime())
        ? location_updated_at
        : new Date().toISOString();
    const normalizedSource = location_source?.trim() || "manual";

    await qRun(
      `UPDATE transportation
       SET current_latitude = ?,
           current_longitude = ?,
           location_accuracy_meters = ?,
           location_source = ?,
           location_updated_at = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        current_latitude,
        current_longitude,
        location_accuracy_meters ?? null,
        normalizedSource,
        reportedAt,
        req.params.id,
        schoolId,
      ],
    );

    const data = await getRouteById(req.params.id, schoolId);
    if (!data) throw new AppError("Transportation route could not be loaded", 500);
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
    res.json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(transportationUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getRouteById(req.params.id, schoolId);
    if (!existing) throw new AppError("Transportation route not found", 404);
    const { route_name, driver_name, driver_phone, vehicle_number, capacity, stops, status } =
      req.body as AdminTransportationRouteUpdateBody;
    await qRun(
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
      [
        route_name === undefined ? existing.route_name : normalizeRequiredText(route_name),
        nextOptionalText(driver_name, existing.driver_name),
        nextOptionalText(driver_phone, existing.driver_phone),
        nextOptionalText(vehicle_number, existing.vehicle_number),
        capacity ?? existing.capacity ?? 0,
        nextOptionalText(stops, existing.stops),
        status ?? existing.status,
        req.params.id,
        schoolId,
      ],
    );
    const data = await getRouteById(req.params.id, schoolId);
    if (!data) throw new AppError("Transportation route could not be loaded", 500);
    emitToSchool(schoolId, "transport.route.updated", {
      id: req.params.id,
      action: "updated",
    });
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(transportationIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await qGet<IdRow>(
      "SELECT id FROM transportation WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (!existing) throw new AppError("Transportation route not found", 404);
    await deleteRouteWithAssignments(req.params.id, schoolId);
    emitToSchool(schoolId, "transport.route.updated", {
      id: req.params.id,
      action: "deleted",
    });
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

export default router;
