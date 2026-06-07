import type { StudentTransportAssignment } from "./student-transport";

export type TeacherTransportAssignment = StudentTransportAssignment;

export interface TeacherTransportFilters {
  student_id?: string;
}

export interface TeacherTransportResponse {
  status: "success";
  results: number;
  data: TeacherTransportAssignment[];
}
