export interface AdminClassesSuccessResponse<T> {
  status: "success";
  data: T;
}

export const adminClassRoomMaxLength = 120;
export const adminClassScheduleMaxLength = 200;
export const adminClassMinCapacity = 0;
export const adminClassMaxCapacity = 500;
export const adminClassDefaultCapacity = 30;

export interface AdminClassRecord {
  id: string;
  course_id: string;
  room: string | null;
  schedule: string | null;
  capacity: number | null;
  school_id: string;
  created_at: string;
  updated_at: string;
  course_name: string | null;
  course_code: string | null;
}

export interface AdminClassCreatePayload {
  course_id: string;
  room?: string;
  schedule?: string;
  capacity?: number;
}

export interface AdminClassUpdatePayload
  extends Partial<AdminClassCreatePayload> {
  id: string;
}

export interface AdminClassDeleteResult {
  id: string;
}

export type AdminClassListResponse =
  AdminClassesSuccessResponse<AdminClassRecord[]>;

export type AdminClassResponse =
  AdminClassesSuccessResponse<AdminClassRecord>;

export type AdminClassDeleteResponse =
  AdminClassesSuccessResponse<AdminClassDeleteResult>;
