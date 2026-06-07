export const parentConferenceSlotStatuses = [
  "available",
  "booked",
  "cancelled",
] as const;

export type ParentConferenceSlotStatus =
  (typeof parentConferenceSlotStatuses)[number];

export const parentConferenceBookingStatuses = [
  "booked",
  "cancelled",
  "completed",
] as const;

export type ParentConferenceBookingStatus =
  (typeof parentConferenceBookingStatuses)[number];

export const parentConferenceNotesMaxLength = 500;

export interface ParentConferenceSlot {
  id: string;
  teacher_id: string;
  teacher_name: string | null;
  slot_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: ParentConferenceSlotStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentConferenceBooking {
  id: string;
  slot_id: string;
  slot_date: string | null;
  start_time: string | null;
  end_time: string | null;
  teacher_name: string | null;
  parent_id: string;
  student_id: string | null;
  student_name: string | null;
  notes: string | null;
  status: ParentConferenceBookingStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentConferenceOverview {
  availableSlots: ParentConferenceSlot[];
  myBookings: ParentConferenceBooking[];
}

export interface ParentConferenceOverviewResponse {
  status: "success";
  data: ParentConferenceOverview;
}

export interface ParentConferenceSlotsResponse {
  status: "success";
  data: ParentConferenceSlot[];
}

export interface ParentConferenceBookingsResponse {
  status: "success";
  data: ParentConferenceBooking[];
}

export interface ParentConferenceBookingResponse {
  status: "success";
  data: ParentConferenceBooking;
}

export interface ParentConferenceBookingEmptyResponse {
  status: "success";
  data: null;
}

export interface ParentConferenceBookPayload {
  slot_id: string;
  student_id?: string;
  notes?: string;
}
