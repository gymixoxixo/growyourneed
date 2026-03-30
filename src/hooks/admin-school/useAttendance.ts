import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type {
  ApiError,
  AttendanceRecord,
  CreateAttendancePayload,
  UpdateAttendancePayload,
} from "../../types";
import { getSocket } from "./useNotifications";

export function useAttendance() {
  return useQuery<AttendanceRecord[]>({
    queryKey: ["attendance"],
    queryFn: async () => {
      const { data } = await apiClient.get("/attendance");
      return data.data;
    },
  });
}

export function useRecordAttendance() {
  const queryClient = useQueryClient();
  return useMutation<AttendanceRecord, ApiError, CreateAttendancePayload>({
    mutationFn: async (record) => {
      const { data } = await apiClient.post("/attendance", record);
      return data.data as AttendanceRecord;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      toast.success("Attendance recorded successfully");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || "Failed to record attendance",
      );
    },
  });
}

export function useUpdateAttendance() {
  const queryClient = useQueryClient();
  return useMutation<AttendanceRecord, ApiError, UpdateAttendancePayload>({
    mutationFn: async ({ id, ...record }) => {
      const { data } = await apiClient.put(`/attendance/${id}`, record);
      return data.data as AttendanceRecord;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      toast.success("Attendance updated successfully");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || "Failed to update attendance",
      );
    },
  });
}

export function useDeleteAttendance() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: async (id) => {
      await apiClient.delete(`/attendance/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      toast.success("Attendance record deleted");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || "Failed to delete attendance record",
      );
    },
  });
}

/** Listen for real-time attendance events and auto-refresh the query cache */
export function useRealtimeAttendance() {
  const queryClient = useQueryClient();
  const socket = getSocket();

  const handler = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["attendance"] });
  }, [queryClient]);

  useEffect(() => {
    if (!socket) return;
    socket.on("attendance:update", handler);
    return () => {
      socket.off("attendance:update", handler);
    };
  }, [socket, handler]);
}
