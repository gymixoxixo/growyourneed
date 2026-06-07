export interface AdminTimetableSuccessResponse<T> {
  status: "success";
  data: T;
}

export const adminTimetableDays = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type AdminTimetableDay = (typeof adminTimetableDays)[number];

export const adminTimetableRoomMaxLength = 120;

export interface AdminTimetableSlot {
  id: string;
  course_id: string | null;
  teacher_id: string | null;
  room: string | null;
  day_of_week: AdminTimetableDay;
  period: number;
  start_time: string;
  end_time: string;
  school_id: string;
  created_at: string;
  updated_at: string;
  course_name: string | null;
  course_code: string | null;
  teacher_name: string | null;
}

export interface AdminTimetableFilters {
  day_of_week?: AdminTimetableDay;
  teacher_id?: string;
  room?: string;
}

export interface AdminTimetableCreatePayload {
  course_id?: string;
  teacher_id?: string;
  room?: string;
  day_of_week: AdminTimetableDay;
  period: number;
  start_time: string;
  end_time: string;
}

export interface AdminTimetableUpdatePayload
  extends Partial<AdminTimetableCreatePayload> {
  id: string;
}

export interface AdminTimetableDeleteResult {
  id: string;
}

export type AdminTimetableGrid = Record<
  AdminTimetableDay,
  AdminTimetableSlot[]
>;

export type AdminTimetableListResponse =
  AdminTimetableSuccessResponse<AdminTimetableSlot[]>;

export type AdminTimetableSlotResponse =
  AdminTimetableSuccessResponse<AdminTimetableSlot>;

export type AdminTimetableGridResponse =
  AdminTimetableSuccessResponse<AdminTimetableGrid>;

export type AdminTimetableDeleteResponse =
  AdminTimetableSuccessResponse<AdminTimetableDeleteResult>;
