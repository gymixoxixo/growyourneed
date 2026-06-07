import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import toast from "react-hot-toast";
import type {
  AdminAttendanceBulkCreatePayload,
  AdminAttendanceBulkCreateResponse,
  AdminAttendanceCreatePayload,
  AdminAttendanceDeleteResponse,
  AdminAttendanceDeleteResult,
  AdminAttendanceFilters,
  AdminAttendanceListResponse,
  AdminAttendanceRecord,
  AdminAttendanceRecordResponse,
  AdminAttendanceUpdatePayload,
} from "../../../shared/admin-attendance";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";
import { getSocket } from "./useNotifications";

export const ADMIN_ATTENDANCE_QUERY_KEY = ["attendance"] as const;

interface AttendanceQueryParams {
  student_id?: string;
  date?: string;
  date_from?: string;
  date_to?: string;
  status?: AdminAttendanceFilters["status"];
  page?: number;
  limit?: number;
}

function buildAttendanceParams(
  filters?: AdminAttendanceFilters,
): AttendanceQueryParams | undefined {
  if (!filters) {
    return undefined;
  }

  const params: AttendanceQueryParams = {};
  if (filters.student_id) params.student_id = filters.student_id;
  if (filters.date) params.date = filters.date;
  if (filters.date_from) params.date_from = filters.date_from;
  if (filters.date_to) params.date_to = filters.date_to;
  if (filters.status) params.status = filters.status;
  if (filters.page !== undefined) params.page = filters.page;
  if (filters.limit !== undefined) params.limit = filters.limit;

  return Object.keys(params).length > 0 ? params : undefined;
}

export function useAttendance(
  filters?: AdminAttendanceFilters,
): UseQueryResult<AdminAttendanceRecord[]> {
  const params = buildAttendanceParams(filters);

  return useQuery<AdminAttendanceRecord[]>({
    queryKey: params
      ? [...ADMIN_ATTENDANCE_QUERY_KEY, params]
      : ADMIN_ATTENDANCE_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAttendanceListResponse>(
        "/attendance",
        { params },
      );
      return data.data;
    },
  });
}

export function useRecordAttendance(): UseMutationResult<
  AdminAttendanceRecord,
  ApiError,
  AdminAttendanceCreatePayload
> {
  const queryClient = useQueryClient();
  return useMutation<
    AdminAttendanceRecord,
    ApiError,
    AdminAttendanceCreatePayload
  >({
    mutationFn: async (record) => {
      const { data } = await apiClient.post<AdminAttendanceRecordResponse>(
        "/attendance",
        record,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_ATTENDANCE_QUERY_KEY });
      toast.success("Attendance recorded successfully");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || "Failed to record attendance",
      );
    },
  });
}

export function useRecordAttendanceBatch(): UseMutationResult<
  AdminAttendanceRecord[],
  ApiError,
  AdminAttendanceBulkCreatePayload
> {
  const queryClient = useQueryClient();
  return useMutation<
    AdminAttendanceRecord[],
    ApiError,
    AdminAttendanceBulkCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminAttendanceBulkCreateResponse>(
        "/attendance/bulk",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_ATTENDANCE_QUERY_KEY });
    },
  });
}

export function useUpdateAttendance(): UseMutationResult<
  AdminAttendanceRecord,
  ApiError,
  AdminAttendanceUpdatePayload
> {
  const queryClient = useQueryClient();
  return useMutation<
    AdminAttendanceRecord,
    ApiError,
    AdminAttendanceUpdatePayload
  >({
    mutationFn: async ({ id, ...record }) => {
      const { data } = await apiClient.put<AdminAttendanceRecordResponse>(
        `/attendance/${id}`,
        record,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_ATTENDANCE_QUERY_KEY });
      toast.success("Attendance updated successfully");
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || "Failed to update attendance",
      );
    },
  });
}

export function useDeleteAttendance(): UseMutationResult<
  AdminAttendanceDeleteResult,
  ApiError,
  string
> {
  const queryClient = useQueryClient();
  return useMutation<AdminAttendanceDeleteResult, ApiError, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminAttendanceDeleteResponse>(
        `/attendance/${id}`,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADMIN_ATTENDANCE_QUERY_KEY });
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
    queryClient.invalidateQueries({ queryKey: ADMIN_ATTENDANCE_QUERY_KEY });
  }, [queryClient]);

  useEffect(() => {
    if (!socket) return;
    socket.on("attendance:update", handler);
    return () => {
      socket.off("attendance:update", handler);
    };
  }, [socket, handler]);
}
