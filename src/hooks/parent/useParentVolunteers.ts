import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ParentVolunteerOpportunitiesResponse,
  ParentVolunteerOpportunity,
  ParentVolunteerOpportunityStatus,
  ParentVolunteerSignup,
  ParentVolunteerSignupEmptyResponse,
  ParentVolunteerSignupPayload,
  ParentVolunteerSignupResponse,
  ParentVolunteerSignupStatus,
  ParentVolunteerSignupsResponse,
} from "../../../shared/parent-volunteers";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  ParentVolunteerOpportunity,
  ParentVolunteerOpportunityStatus,
  ParentVolunteerSignup,
  ParentVolunteerSignupPayload,
  ParentVolunteerSignupStatus,
};

export const PARENT_VOLUNTEER_OPPORTUNITIES_QUERY_KEY = [
  "parent-volunteers",
  "opportunities",
] as const;
export const PARENT_VOLUNTEER_SIGNUPS_QUERY_KEY = [
  "parent-volunteers",
  "signups",
] as const;

const PARENT_VOLUNTEER_LIVE_EVENTS = [
  "volunteer-opportunity:created",
  "volunteer-opportunity:updated",
  "volunteer-opportunity:deleted",
  "volunteer-signup:created",
  "volunteer-signup:updated",
] as const;

const PARENT_VOLUNTEER_LIVE_QUERY_KEYS = [
  PARENT_VOLUNTEER_OPPORTUNITIES_QUERY_KEY,
  PARENT_VOLUNTEER_SIGNUPS_QUERY_KEY,
] as const;

function useParentVolunteerLiveUpdates() {
  useSchoolLiveUpdates(
    PARENT_VOLUNTEER_LIVE_EVENTS,
    PARENT_VOLUNTEER_LIVE_QUERY_KEYS,
  );
}

export function useVolunteerOpportunities() {
  useParentVolunteerLiveUpdates();

  return useQuery<ParentVolunteerOpportunity[]>({
    queryKey: PARENT_VOLUNTEER_OPPORTUNITIES_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentVolunteerOpportunitiesResponse>(
          "/parent/volunteers",
        );
      return data.data;
    },
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useMyVolunteerSignups() {
  useParentVolunteerLiveUpdates();

  return useQuery<ParentVolunteerSignup[]>({
    queryKey: PARENT_VOLUNTEER_SIGNUPS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<ParentVolunteerSignupsResponse>(
        "/parent/volunteers/my-signups",
      );
      return data.data;
    },
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

function invalidateParentVolunteerQueries(
  queryClient: ReturnType<typeof useQueryClient>,
) {
  void queryClient.invalidateQueries({
    queryKey: PARENT_VOLUNTEER_OPPORTUNITIES_QUERY_KEY,
  });
  void queryClient.invalidateQueries({
    queryKey: PARENT_VOLUNTEER_SIGNUPS_QUERY_KEY,
  });
}

export function useSignUpVolunteer() {
  const queryClient = useQueryClient();

  return useMutation<
    ParentVolunteerSignup,
    Error,
    ParentVolunteerSignupPayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<ParentVolunteerSignupResponse>(
        "/parent/volunteers/signup",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      invalidateParentVolunteerQueries(queryClient);
    },
  });
}

export function useCancelVolunteerSignup() {
  const queryClient = useQueryClient();

  return useMutation<ParentVolunteerSignupEmptyResponse, Error, string>({
    mutationFn: async (id) => {
      const { data } =
        await apiClient.delete<ParentVolunteerSignupEmptyResponse>(
          `/parent/volunteers/signup/${id}`,
        );
      return data;
    },
    onSuccess: () => {
      invalidateParentVolunteerQueries(queryClient);
    },
  });
}
