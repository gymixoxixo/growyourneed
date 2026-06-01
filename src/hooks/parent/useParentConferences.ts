import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export interface ConferenceSlot {
  id: string;
  teacher_id: string;
  teacher_name: string | null;
  slot_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  status: "available" | "booked" | "cancelled";
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ConferenceBooking {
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
  status: "booked" | "cancelled" | "completed";
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface BookConferencePayload {
  slot_id: string;
  student_id?: string;
  notes?: string;
}

const CONFERENCE_SLOTS_QUERY_KEY = ["conference-slots"] as const;
const CONFERENCE_BOOKINGS_QUERY_KEY = ["conference-bookings"] as const;
const CONFERENCE_LIVE_EVENTS = ["conference-booking:updated"] as const;
const CONFERENCE_LIVE_QUERY_KEYS = [
  CONFERENCE_SLOTS_QUERY_KEY,
  CONFERENCE_BOOKINGS_QUERY_KEY,
] as const;

export function useConferenceSlots() {
  useSchoolLiveUpdates(CONFERENCE_LIVE_EVENTS, CONFERENCE_LIVE_QUERY_KEYS);

  return useQuery({
    queryKey: CONFERENCE_SLOTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ConferenceSlot[];
      }>("/parent/conferences/slots");
      return data.data ?? [];
    },
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useMyConferenceBookings() {
  useSchoolLiveUpdates(CONFERENCE_LIVE_EVENTS, CONFERENCE_LIVE_QUERY_KEYS);

  return useQuery({
    queryKey: CONFERENCE_BOOKINGS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ConferenceBooking[];
      }>("/parent/conferences/bookings");
      return data.data ?? [];
    },
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useBookConference() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: BookConferencePayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/parent/conferences/bookings", payload);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CONFERENCE_SLOTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: CONFERENCE_BOOKINGS_QUERY_KEY });
    },
  });
}

export function useCancelConference() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/parent/conferences/bookings/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CONFERENCE_SLOTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: CONFERENCE_BOOKINGS_QUERY_KEY });
    },
  });
}
