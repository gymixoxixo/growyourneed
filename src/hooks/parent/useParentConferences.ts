import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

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

export function useConferenceSlots() {
  return useQuery({
    queryKey: ["conference-slots"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ConferenceSlot[];
      }>("/parent/conferences/slots");
      return data.data ?? [];
    },
  });
}

export function useMyConferenceBookings() {
  return useQuery({
    queryKey: ["conference-bookings"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ConferenceBooking[];
      }>("/parent/conferences/bookings");
      return data.data ?? [];
    },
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
      queryClient.invalidateQueries({ queryKey: ["conference-slots"] });
      queryClient.invalidateQueries({ queryKey: ["conference-bookings"] });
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
      queryClient.invalidateQueries({ queryKey: ["conference-slots"] });
      queryClient.invalidateQueries({ queryKey: ["conference-bookings"] });
    },
  });
}
