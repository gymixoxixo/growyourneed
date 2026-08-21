import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface IntegritySession {
  id: string;
  teacher_id: string;
  school_id: string;
  exam_id: string;
  exam_title: string | null;
  student_ids: string[];
  student_ids_json: string;
  started_at: string | null;
  ended_at: string | null;
  status: "pending" | "active" | "ended";
  integrity_events_json: string;
  class_name?: string;
}

export interface IntegrityEvent {
  id: string;
  session_id: string;
  student_id: string;
  event_type: string;
  detail: string | null;
  description: string | null;
  occurred_at: string;
  timestamp: string;
  student_name?: string;
}

export interface IntegritySessionDetail extends IntegritySession {
  events: IntegrityEvent[];
}

interface StartSessionPayload {
  exam_id: string;
  student_ids?: string[];
}

interface LogEventPayload {
  sessionId: string;
  student_id: string;
  event_type: string;
  detail?: string;
}

export function useIntegritySessions() {
  return useQuery({
    queryKey: ["integrity-sessions"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: IntegritySession[];
      }>("/teacher/integrity");
      return data.data ?? [];
    },
  });
}

export function useIntegritySession(id: string) {
  return useQuery({
    queryKey: ["integrity-sessions", id],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: IntegritySessionDetail;
      }>(`/teacher/integrity/${id}`);
      return data.data;
    },
    enabled: Boolean(id),
    refetchInterval: (query) => (query.state.data?.status === "active" ? 5000 : false),
  });
}

export function useStartIntegritySession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: StartSessionPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: IntegritySession;
      }>("/teacher/integrity/start", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["integrity-sessions"] }),
  });
}

export function useLogIntegrityEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ sessionId, ...payload }: LogEventPayload) => {
      await apiClient.post(`/teacher/integrity/${sessionId}/event`, payload);
    },
    onSuccess: (_data, vars) =>
      qc.invalidateQueries({
        queryKey: ["integrity-sessions", vars.sessionId],
      }),
  });
}

export function useEndIntegritySession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/teacher/integrity/${id}/end`, {});
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["integrity-sessions"] }),
  });
}
