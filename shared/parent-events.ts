import type {
  AdminEventTargetAudience,
  AdminEventType,
} from "./admin-events";

export type ParentEventTargetAudience = Extract<
  AdminEventTargetAudience,
  "all" | "parents"
>;

export interface ParentEvent {
  id: string;
  title: string;
  description: string | null;
  event_type: AdminEventType;
  start_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  organizer_id: string | null;
  target_audience: ParentEventTargetAudience;
  is_holiday: number;
  color: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentEventListResponse {
  status: "success";
  data: ParentEvent[];
}
