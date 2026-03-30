import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface DisciplineRecord {
  id: string;
  student_id: string;
  incident_type: string;
  category: string;
  title: string;
  description: string | null;
  action_taken: string | null;
  reported_by: string;
  date: string;
  parent_notified: number;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateBehaviorNotePayload {
  student_id: string;
  incident_type?: string;
  category?: string;
  title: string;
  description?: string;
  action_taken?: string;
  date?: string;
  parent_notified?: boolean;
}

export interface BehaviorFilters {
  student_id?: string;
  category?: string;
  status?: string;
}

export interface TeacherBehaviorStats {
  total: number;
  positive: number;
  negative: number;
  thisMonth: number;
}

export function useTeacherBehaviorLog(filters?: BehaviorFilters) {
  return useQuery<DisciplineRecord[]>({
    queryKey: ["teacher-behavior", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.student_id) params.set("student_id", filters.student_id);
      if (filters?.category) params.set("category", filters.category);
      if (filters?.status) params.set("status", filters.status);
      const q = params.toString();
      const { data } = await apiClient.get(
        `/teacher/behavior${q ? `?${q}` : ""}`,
      );
      return data.data as DisciplineRecord[];
    },
  });
}

/** Convenience: get all positive-category records (praise board). */
export function usePraiseRecords() {
  return useTeacherBehaviorLog({ category: "positive" });
}

export function useCreateBehaviorNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateBehaviorNotePayload) => {
      const { data } = await apiClient.post("/teacher/behavior", payload);
      return data.data as DisciplineRecord;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-behavior"] }),
  });
}

export function useUpdateBehaviorNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...payload
    }: { id: string } & Partial<
      CreateBehaviorNotePayload & { status: string }
    >) => {
      const { data } = await apiClient.put(`/teacher/behavior/${id}`, payload);
      return data.data as DisciplineRecord;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-behavior"] }),
  });
}

export function useDeleteBehaviorNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/behavior/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teacher-behavior"] }),
  });
}

/** Computed stats derived from the full behavior log. */
export function useTeacherBehaviorStats(): {
  stats: TeacherBehaviorStats;
  isLoading: boolean;
  isError: boolean;
} {
  const query = useTeacherBehaviorLog();
  const records = query.data ?? [];
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const positive = records.filter((r) => r.category === "positive").length;
  const negative = records.filter((r) => r.category !== "positive").length;
  const thisMonth = records.filter((r) => {
    const d = new Date(r.date);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  }).length;

  return {
    stats: {
      total: records.length,
      positive,
      negative,
      thisMonth,
    },
    isLoading: query.isLoading,
    isError: query.isError,
  };
}
