import type { StudentTransportAssignment } from "../../shared/student-transport";
import { qAll, qGet } from "../db-query";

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

export async function listTransportAssignmentsForSchool(
  schoolId: string | null,
  filters: { studentId?: string; transportId?: string } = {},
): Promise<StudentTransportAssignmentRow[]> {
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
  return qAll<StudentTransportAssignmentRow>(sql, params);
}

export async function listTransportAssignmentsForStudents(
  schoolId: string | null,
  studentIds: string[],
): Promise<StudentTransportAssignmentRow[]> {
  if (!schoolId || studentIds.length === 0) return [];
  const placeholders = studentIds.map(() => "?").join(", ");
  return qAll<StudentTransportAssignmentRow>(
    `SELECT ${ASSIGNMENT_SELECT}
       FROM student_transport_assignments a
       INNER JOIN students s ON s.id = a.student_id AND s.school_id = a.school_id
       INNER JOIN transportation t ON t.id = a.transport_id AND t.school_id = a.school_id
       WHERE a.school_id = ?
         AND a.student_id IN (${placeholders})
       ORDER BY s.name ASC, t.route_name ASC`,
    [schoolId, ...studentIds],
  );
}

export async function getTransportAssignmentForStudent(
  schoolId: string | null,
  studentId: string,
): Promise<StudentTransportAssignmentRow | null> {
  if (!schoolId) return null;
  const row = await qGet<StudentTransportAssignmentRow>(
    `SELECT ${ASSIGNMENT_SELECT}
       FROM student_transport_assignments a
       INNER JOIN students s ON s.id = a.student_id AND s.school_id = a.school_id
       INNER JOIN transportation t ON t.id = a.transport_id AND t.school_id = a.school_id
       WHERE a.school_id = ?
         AND a.student_id = ?
       LIMIT 1`,
    [schoolId, studentId],
  );
  return row ?? null;
}
