import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";
import type {
  Assignment,
  AssignmentStatus,
  CreateAssignmentPayload,
  Student,
  UpdateAssignmentPayload,
} from "../../types";

export interface AssignmentFilters {
  course_id?: string;
  status?: AssignmentStatus;
  due_before?: string;
  due_after?: string;
}

const TEACHER_ASSIGNMENTS_QUERY_KEY = ["teacher-assignments"] as const;
const TEACHER_ASSIGNMENT_LIVE_EVENTS = [
  "assignment:created",
  "assignment:updated",
  "assignment:deleted",
  "submission:created",
  "submission:graded",
] as const;
const TEACHER_ASSIGNMENT_LIVE_QUERY_KEYS = [
  TEACHER_ASSIGNMENTS_QUERY_KEY,
] as const;

export function useTeacherAssignments(filters?: AssignmentFilters) {
  useSchoolLiveUpdates(
    TEACHER_ASSIGNMENT_LIVE_EVENTS,
    TEACHER_ASSIGNMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<Assignment[]>({
    queryKey: [...TEACHER_ASSIGNMENTS_QUERY_KEY, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.course_id) params.set("course_id", filters.course_id);
      if (filters?.status) params.set("status", filters.status);
      if (filters?.due_before) params.set("due_before", filters.due_before);
      if (filters?.due_after) params.set("due_after", filters.due_after);
      const q = params.toString();
      const { data } = await apiClient.get(
        `/teacher/assignments${q ? `?${q}` : ""}`,
      );
      return data.data as Assignment[];
    },
    staleTime: 3 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useTeacherAssignment(id: string) {
  useSchoolLiveUpdates(
    TEACHER_ASSIGNMENT_LIVE_EVENTS,
    TEACHER_ASSIGNMENT_LIVE_QUERY_KEYS,
  );

  return useQuery<Assignment>({
    queryKey: [...TEACHER_ASSIGNMENTS_QUERY_KEY, id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/teacher/assignments/${id}`);
      return data.data as Assignment;
    },
    enabled: !!id,
  });
}

export function useTeacherAssignmentStudents(id: string) {
  return useQuery<Student[]>({
    queryKey: [...TEACHER_ASSIGNMENTS_QUERY_KEY, id, "students"],
    queryFn: async () => {
      const { data } = await apiClient.get(
        `/teacher/assignments/${id}/students`,
      );
      return data.data as Student[];
    },
    enabled: !!id,
    staleTime: 3 * 60 * 1000,
  });
}

export function useCreateTeacherAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateAssignmentPayload) => {
      const { data } = await apiClient.post("/teacher/assignments", payload);
      return data.data as Assignment;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: TEACHER_ASSIGNMENTS_QUERY_KEY }),
  });
}

export function useUpdateTeacherAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateAssignmentPayload) => {
      const { data } = await apiClient.put(
        `/teacher/assignments/${id}`,
        payload,
      );
      return data.data as Assignment;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: TEACHER_ASSIGNMENTS_QUERY_KEY }),
  });
}

export function useDeleteTeacherAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/assignments/${id}`);
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: TEACHER_ASSIGNMENTS_QUERY_KEY }),
  });
}

export function usePublishAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put(
        `/teacher/assignments/${id}/publish`,
      );
      return data.data as Assignment;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: TEACHER_ASSIGNMENTS_QUERY_KEY }),
  });
}

export function useCloseAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put(`/teacher/assignments/${id}/close`);
      return data.data as Assignment;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: TEACHER_ASSIGNMENTS_QUERY_KEY }),
  });
}
