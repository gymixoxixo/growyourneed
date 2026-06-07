export interface AdminStrategicSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminStrategicDeleteResult {
  id: string;
}

export const adminObjectiveStatuses = [
  "active",
  "completed",
  "cancelled",
  "on-hold",
] as const;

export type AdminObjectiveStatus = (typeof adminObjectiveStatuses)[number];

export const adminMilestoneStatuses = [
  "pending",
  "in-progress",
  "completed",
  "cancelled",
] as const;

export type AdminMilestoneStatus = (typeof adminMilestoneStatuses)[number];

export const adminStrategicTitleMaxLength = 160;
export const adminStrategicDescriptionMaxLength = 2000;
export const adminKpiNameMaxLength = 160;
export const adminKpiTextMaxLength = 80;

export interface AdminObjective {
  id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  status: AdminObjectiveStatus;
  progress: number;
  owner_id: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminObjectiveFilters {
  status?: AdminObjectiveStatus;
}

export interface AdminObjectiveCreatePayload {
  title: string;
  description?: string;
  target_date?: string;
  status?: AdminObjectiveStatus;
  progress?: number;
  owner_id?: string;
}

export interface AdminObjectiveUpdatePayload
  extends Partial<AdminObjectiveCreatePayload> {
  id: string;
}

export interface AdminKpi {
  id: string;
  name: string;
  value: number | null;
  target: number | null;
  unit: string | null;
  category: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminKpiFilters {
  category?: string;
}

export interface AdminKpiCreatePayload {
  name: string;
  value?: number;
  target?: number;
  unit?: string;
  category?: string;
}

export interface AdminKpiUpdatePayload extends Partial<AdminKpiCreatePayload> {
  id: string;
}

export interface AdminMilestone {
  id: string;
  objective_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  status: AdminMilestoneStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminMilestoneFilters {
  status?: AdminMilestoneStatus;
  objective_id?: string;
}

export interface AdminMilestoneCreatePayload {
  objective_id?: string;
  title: string;
  description?: string;
  due_date?: string;
  status?: AdminMilestoneStatus;
}

export interface AdminMilestoneUpdatePayload {
  id: string;
  objective_id?: string | null;
  title?: string;
  description?: string;
  due_date?: string;
  status?: AdminMilestoneStatus;
}

export interface AdminCoursePerformance {
  name: string | null;
  avg_grade: number | null;
  student_count: number;
}

export interface AdminAttendanceRate {
  attendance_rate: number | null;
}

export interface AdminObjectiveProgress {
  id: string;
  title: string;
  progress: number;
  status: AdminObjectiveStatus;
}

export interface AdminSchoolProgressData {
  course_performance: AdminCoursePerformance[];
  attendance_rate: AdminAttendanceRate | null;
  objectives: AdminObjectiveProgress[];
}

export interface AdminProgressGrade {
  id: string;
  student_id: string;
  course_id: string;
  grade: string;
  semester: string | null;
  comments: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
  course_name: string | null;
}

export interface AdminProgressAttendanceCount {
  status: string;
  count: number;
}

export interface AdminProgressAssignment {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  max_score: number | null;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
  course_name: string | null;
}

export interface AdminStudentProgressData {
  grades: AdminProgressGrade[];
  attendance: AdminProgressAttendanceCount[];
  assignments: AdminProgressAssignment[];
}

export interface AdminProgressFilters {
  student_id?: string;
}

export type AdminObjectiveListResponse =
  AdminStrategicSuccessResponse<AdminObjective[]>;
export type AdminObjectiveResponse =
  AdminStrategicSuccessResponse<AdminObjective>;
export type AdminObjectiveDeleteResponse =
  AdminStrategicSuccessResponse<AdminStrategicDeleteResult>;

export type AdminKpiListResponse = AdminStrategicSuccessResponse<AdminKpi[]>;
export type AdminKpiResponse = AdminStrategicSuccessResponse<AdminKpi>;
export type AdminKpiDeleteResponse =
  AdminStrategicSuccessResponse<AdminStrategicDeleteResult>;

export type AdminMilestoneListResponse =
  AdminStrategicSuccessResponse<AdminMilestone[]>;
export type AdminMilestoneResponse =
  AdminStrategicSuccessResponse<AdminMilestone>;
export type AdminMilestoneDeleteResponse =
  AdminStrategicSuccessResponse<AdminStrategicDeleteResult>;

export type AdminSchoolProgressResponse =
  AdminStrategicSuccessResponse<AdminSchoolProgressData>;
export type AdminStudentProgressResponse =
  AdminStrategicSuccessResponse<AdminStudentProgressData>;
