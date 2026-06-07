import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ParentAbsenceReport,
  ParentAbsenceReportCreatePayload,
  ParentAbsenceReportEmptyResponse,
  ParentAbsenceReportResponse,
  ParentAbsenceReportsResponse,
  ParentAbsenceReason,
  ParentAbsenceStatus,
} from "../../../shared/parent-absences";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  ParentAbsenceReport,
  ParentAbsenceReportCreatePayload,
  ParentAbsenceReason,
  ParentAbsenceStatus,
};

export const PARENT_ABSENCES_QUERY_KEY = ["parent-absences"] as const;

const PARENT_ABSENCE_LIVE_EVENTS = [
  "parent-absence:created",
  "parent-absence:updated",
  "parent-absence:deleted",
  "attendance:created",
  "attendance:updated",
] as const;

const PARENT_ABSENCE_LIVE_QUERY_KEYS = [PARENT_ABSENCES_QUERY_KEY] as const;

export function useParentAbsences() {
  useSchoolLiveUpdates(
    PARENT_ABSENCE_LIVE_EVENTS,
    PARENT_ABSENCE_LIVE_QUERY_KEYS,
  );

  return useQuery<ParentAbsenceReport[]>({
    queryKey: PARENT_ABSENCES_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentAbsenceReportsResponse>("/parent/absences");
      return data.data;
    },
    staleTime: 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useReportAbsence() {
  const queryClient = useQueryClient();

  return useMutation<
    ParentAbsenceReport,
    Error,
    ParentAbsenceReportCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<ParentAbsenceReportResponse>(
        "/parent/absences",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: PARENT_ABSENCES_QUERY_KEY,
      });
    },
  });
}

export function useCancelAbsence() {
  const queryClient = useQueryClient();

  return useMutation<ParentAbsenceReportEmptyResponse, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<ParentAbsenceReportEmptyResponse>(
        `/parent/absences/${id}`,
      );
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: PARENT_ABSENCES_QUERY_KEY,
      });
    },
  });
}
