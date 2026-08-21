import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface PtcSlot {
  id: string;
  teacher_id: string;
  school_id: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  status: "available" | "booked" | "cancelled";
  notes: string | null;
}

interface PtcBooking {
  id: string;
  slot_id: string;
  parent_id: string;
  student_id: string;
  status: "pending" | "confirmed" | "cancelled" | "completed";
  parent_notes: string | null;
  slot_date?: string;
  start_time?: string;
  end_time?: string;
  student_name?: string;
  parent_name?: string;
}

interface CreateSlotsPayload {
  dates: string[];
  start_time: string;
  end_time: string;
  slot_duration_minutes?: number;
  notes?: string;
}

interface CreateSlotsResponseData {
  created: number | string[];
  created_count?: number;
  created_ids?: string[];
  ids?: string[];
}

interface CreateSlotsResult {
  created: number;
  ids: string[];
}

interface UpdateBookingPayload {
  id: string;
  status: "confirmed" | "cancelled" | "completed";
}

function normalizeCreateSlotsResult(data: CreateSlotsResponseData): CreateSlotsResult {
  const ids = Array.isArray(data.created) ? data.created : (data.ids ?? data.created_ids ?? []);
  return {
    created: typeof data.created === "number" ? data.created : (data.created_count ?? ids.length),
    ids,
  };
}

export function usePtcSlots(filters?: { date?: string; status?: string }) {
  const params = new URLSearchParams();
  if (filters?.date) params.set("date", filters.date);
  if (filters?.status) params.set("status", filters.status);
  return useQuery({
    queryKey: ["ptc-slots", filters],
    queryFn: async () => {
      const { data } = await apiClient.get<{ status: string; data: PtcSlot[] }>(
        `/teacher/ptc/slots?${params.toString()}`,
      );
      return data.data ?? [];
    },
  });
}

export function usePtcBookings() {
  return useQuery({
    queryKey: ["ptc-bookings"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: PtcBooking[];
      }>("/teacher/ptc/bookings");
      return data.data ?? [];
    },
  });
}

export function useCreatePtcSlots() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateSlotsPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: CreateSlotsResponseData;
      }>("/teacher/ptc/slots", payload);
      return normalizeCreateSlotsResult(data.data);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ptc-slots"] }),
  });
}

export function useDeletePtcSlot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/ptc/slots/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ptc-slots"] }),
  });
}

export function useUpdateBookingStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: UpdateBookingPayload) => {
      await apiClient.patch(`/teacher/ptc/bookings/${id}`, { status });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ptc-bookings"] }),
  });
}
