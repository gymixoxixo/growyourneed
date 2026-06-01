import db from "../db";

export interface StudentTransportAssignmentRow {
  assignment_id: string;
  student_id: string;
  student_name: string | null;
  transport_id: string;
  route_name: string | null;
  vehicle_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  capacity: number | null;
  stops: string | null;
  pickup_stop: string | null;
  dropoff_stop: string | null;
  pickup_time: string | null;
  dropoff_time: string | null;
  assignment_status: string;
  current_latitude: number | null;
  current_longitude: number | null;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string | null;
  status: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const ASSIGNMENT_SELECT = `
  a.id AS assignment_id,
  a.student_id,
  s.name AS student_name,
  a.transport_id,
  t.route_name,
  t.vehicle_number,
  t.driver_name,
  t.driver_phone,
  t.capacity,
  t.stops,
  a.pickup_stop,
  a.dropoff_stop,
  a.pickup_time,
  a.dropoff_time,
  a.status AS assignment_status,
  t.current_latitude,
  t.current_longitude,
  t.location_accuracy_meters,
  t.location_source,
  t.location_updated_at,
  t.status,
  a.school_id,
  a.created_at,
  a.updated_at
`;

export function listTransportAssignmentsForSchool(
  schoolId: string | null,
  filters: { studentId?: string; transportId?: string } = {},
): StudentTransportAssignmentRow[] {
  if (!schoolId) return [];
  let sql = `
    SELECT ${ASSIGNMENT_SELECT}
    FROM student_transport_assignments a
    INNER JOIN students s ON s.id = a.student_id AND s.school_id = a.school_id
    INNER JOIN transportation t ON t.id = a.transport_id AND t.school_id = a.school_id
    WHERE a.school_id = ?
  `;
  const params: string[] = [schoolId];

  if (filters.studentId) {
    sql += " AND a.student_id = ?";
    params.push(filters.studentId);
  }
  if (filters.transportId) {
    sql += " AND a.transport_id = ?";
    params.push(filters.transportId);
  }

  sql += " ORDER BY s.name ASC, t.route_name ASC";
  return db.prepare(sql).all(...params) as StudentTransportAssignmentRow[];
}

export function listTransportAssignmentsForStudents(
  schoolId: string | null,
  studentIds: string[],
): StudentTransportAssignmentRow[] {
  if (!schoolId || studentIds.length === 0) return [];
  const placeholders = studentIds.map(() => "?").join(", ");
  return db
    .prepare(
      `SELECT ${ASSIGNMENT_SELECT}
       FROM student_transport_assignments a
       INNER JOIN students s ON s.id = a.student_id AND s.school_id = a.school_id
       INNER JOIN transportation t ON t.id = a.transport_id AND t.school_id = a.school_id
       WHERE a.school_id = ?
         AND a.student_id IN (${placeholders})
       ORDER BY s.name ASC, t.route_name ASC`,
    )
    .all(schoolId, ...studentIds) as StudentTransportAssignmentRow[];
}

export function getTransportAssignmentForStudent(
  schoolId: string | null,
  studentId: string,
): StudentTransportAssignmentRow | null {
  if (!schoolId) return null;
  const row = db
    .prepare(
      `SELECT ${ASSIGNMENT_SELECT}
       FROM student_transport_assignments a
       INNER JOIN students s ON s.id = a.student_id AND s.school_id = a.school_id
       INNER JOIN transportation t ON t.id = a.transport_id AND t.school_id = a.school_id
       WHERE a.school_id = ?
         AND a.student_id = ?
       LIMIT 1`,
    )
    .get(schoolId, studentId) as StudentTransportAssignmentRow | undefined;
  return row ?? null;
}

