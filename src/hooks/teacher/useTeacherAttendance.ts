import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  AttendanceRecord,
  AttendanceStatus,
  CreateAttendancePayload,
  UpdateAttendancePayload,
} from "../../types";

export interface AttendanceFilters {
  student_id?: string;
  date?: string;
  date_from?: string;
  date_to?: string;
  status?: AttendanceStatus;
}

export interface BulkAttendanceEntry {
  student_id: string;
  status: AttendanceStatus;
  notes?: string;
}

export function useTeacherAttendance(filters?: AttendanceFilters) {
  return useQuery<AttendanceRecord[]>({
    queryKey: ["teacher-attendance", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.set("student_id", filters.student_id);
      if (filters?.date) params.set("date", filters.date);
      if (filters?.date_from) params.set("date_from", filters.date_from);
      if (filters?.date_to) params.set("date_to", filters.date_to);
      if (filters?.status) params.set("status", filters.status);
      const q = params.toString();
      const { data } = await apiClient.get(
        `/teacher/attendance${q ? `?${q}` : ""}`,
      );
      return data.data as AttendanceRecord[];
    },
  });
}

export function useRecordTeacherAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (record: CreateAttendancePayload) => {
      const { data } = await apiClient.post("/teacher/attendance", record);
      return data.data as AttendanceRecord;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-attendance"] }),
  });
}

/** Record attendance for an entire class in a single request loop. */
export function useBulkRecordAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      date,
      entries,
    }: {
      date: string;
      entries: BulkAttendanceEntry[];
    }) => {
      const results = await Promise.all(
        entries.map((entry) =>
          apiClient
            .post("/teacher/attendance", { ...entry, date })
            .then((r) => r.data.data as AttendanceRecord),
        ),
      );
      return results;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-attendance"] }),
  });
}

export function useUpdateTeacherAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...record }: UpdateAttendancePayload) => {
      const { data } = await apiClient.put(`/teacher/attendance/${id}`, record);
      return data.data as AttendanceRecord;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-attendance"] }),
  });
}

export function useDeleteTeacherAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/attendance/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-attendance"] }),
  });
}

/** Derived: attendance summary per student (present / absent / late counts). */
export interface StudentAttendanceSummary {
  student_id: string;
  total: number;
  present: number;
  absent: number;
  late: number;
  rate: number;
}

export function useAttendanceSummary(studentIds: string[]) {
  return useQuery<StudentAttendanceSummary[]>({
    queryKey: ["teacher-attendance-summary", studentIds],
    queryFn: async () => {
      const { data } = await apiClient.get("/teacher/attendance");
      const records = data.data as AttendanceRecord[];
      return studentIds.map((sid) => {
        const sRecords = records.filter((r) => r.student_id === sid);
        const present = sRecords.filter((r) => r.status === "present").length;
        const absent = sRecords.filter((r) => r.status === "absent").length;
        const late = sRecords.filter((r) => r.status === "late").length;
        const total = sRecords.length;
        return {
          student_id: sid,
          total,
          present,
          absent,
          late,
          rate: total ? Math.round((present / total) * 100) : 100,
        };
      });
    },
    enabled: studentIds.length > 0,
  });
}
