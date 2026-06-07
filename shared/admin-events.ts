export type AdminEventSuccessResponse<T> = {
  status: "success";
  data: T;
};

export const adminEventTypes = [
  "academic",
  "cultural",
  "sports",
  "holiday",
  "meeting",
  "exam",
  "other",
] as const;

export type AdminEventType = (typeof adminEventTypes)[number];

export const adminEventTargetAudiences = [
  "all",
  "teachers",
  "parents",
  "students",
  "staff",
] as const;

export type AdminEventTargetAudience =
  (typeof adminEventTargetAudiences)[number];

export type AdminSchoolEvent = {
  id: string;
  title: string;
  description: string | null;
  event_type: AdminEventType;
  start_date: string;
  start_time: string | null;
  end_date: string | null;
  end_time: string | null;
  location: string | null;
  organizer_id: string | null;
  target_audience: AdminEventTargetAudience;
  is_holiday: number;
  color: string;
  school_id: string;
  created_at: string;
  updated_at: string;
};

export type AdminEventBaseFilters = {
  event_type?: AdminEventType;
  is_holiday?: boolean;
};

export type AdminEventDateFilters =
  | {
      month?: undefined;
      year?: number;
    }
  | {
      month: number;
      year: number;
    };

export type AdminEventFilters = AdminEventBaseFilters & AdminEventDateFilters;

export type AdminEventCreatePayload = {
  title: string;
  description?: string;
  event_type?: AdminEventType;
  start_date: string;
  start_time?: string;
  end_date?: string;
  end_time?: string;
  location?: string;
  organizer_id?: string;
  target_audience?: AdminEventTargetAudience;
  is_holiday?: boolean;
  color?: string;
};

export type AdminEventUpdatePayload = Partial<AdminEventCreatePayload>;

export type AdminEventDeleteResult = {
  id: string;
};

export type AdminEventListResponse =
  AdminEventSuccessResponse<AdminSchoolEvent[]>;
export type AdminEventResponse = AdminEventSuccessResponse<AdminSchoolEvent>;
export type AdminEventDeleteResponse =
  AdminEventSuccessResponse<AdminEventDeleteResult>;
