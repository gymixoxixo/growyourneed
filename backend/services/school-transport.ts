import db from "../db";
import type { StudentTransportAssignment } from "../../shared/student-transport";

export type StudentTransportAssignmentRow = StudentTransportAssignment;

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
