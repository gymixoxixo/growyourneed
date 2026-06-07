import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ParentConferenceBookPayload,
  ParentConferenceBooking,
  ParentConferenceBookingEmptyResponse,
  ParentConferenceBookingResponse,
  ParentConferenceBookingsResponse,
  ParentConferenceBookingStatus,
  ParentConferenceOverview,
  ParentConferenceOverviewResponse,
  ParentConferenceSlot,
  ParentConferenceSlotsResponse,
  ParentConferenceSlotStatus,
} from "../../../shared/parent-conferences";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  ParentConferenceBookPayload,
  ParentConferenceBooking,
  ParentConferenceBookingStatus,
  ParentConferenceSlot,
  ParentConferenceSlotStatus,
};

export const PARENT_CONFERENCE_OVERVIEW_QUERY_KEY = [
  "parent-conferences",
  "overview",
] as const;
export const PARENT_CONFERENCE_SLOTS_QUERY_KEY = [
  "parent-conferences",
  "slots",
] as const;
export const PARENT_CONFERENCE_BOOKINGS_QUERY_KEY = [
  "parent-conferences",
  "bookings",
] as const;

const CONFERENCE_LIVE_EVENTS = ["conference-booking:updated"] as const;
const CONFERENCE_LIVE_QUERY_KEYS = [
  PARENT_CONFERENCE_OVERVIEW_QUERY_KEY,
  PARENT_CONFERENCE_SLOTS_QUERY_KEY,
  PARENT_CONFERENCE_BOOKINGS_QUERY_KEY,
] as const;

function useParentConferenceLiveUpdates() {
  useSchoolLiveUpdates(CONFERENCE_LIVE_EVENTS, CONFERENCE_LIVE_QUERY_KEYS);
}

export function useParentConferenceOverview() {
  useParentConferenceLiveUpdates();

  return useQuery<ParentConferenceOverview>({
    queryKey: PARENT_CONFERENCE_OVERVIEW_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentConferenceOverviewResponse>(
          "/parent/conferences",
        );
      return data.data;
    },
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useConferenceSlots() {
  useParentConferenceLiveUpdates();

  return useQuery<ParentConferenceSlot[]>({
    queryKey: PARENT_CONFERENCE_SLOTS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<ParentConferenceSlotsResponse>(
        "/parent/conferences/slots",
      );
      return data.data;
    },
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useMyConferenceBookings() {
  useParentConferenceLiveUpdates();

  return useQuery<ParentConferenceBooking[]>({
    queryKey: PARENT_CONFERENCE_BOOKINGS_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<ParentConferenceBookingsResponse>(
        "/parent/conferences/bookings",
      );
      return data.data;
    },
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

function invalidateParentConferenceQueries(
  queryClient: ReturnType<typeof useQueryClient>,
) {
  void queryClient.invalidateQueries({
    queryKey: PARENT_CONFERENCE_OVERVIEW_QUERY_KEY,
  });
  void queryClient.invalidateQueries({
    queryKey: PARENT_CONFERENCE_SLOTS_QUERY_KEY,
  });
  void queryClient.invalidateQueries({
    queryKey: PARENT_CONFERENCE_BOOKINGS_QUERY_KEY,
  });
}

export function useBookConference() {
  const queryClient = useQueryClient();

  return useMutation<
    ParentConferenceBooking,
    Error,
    ParentConferenceBookPayload
  >({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<ParentConferenceBookingResponse>(
        "/parent/conferences/bookings",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      invalidateParentConferenceQueries(queryClient);
    },
  });
}

export function useCancelConference() {
  const queryClient = useQueryClient();

  return useMutation<ParentConferenceBookingEmptyResponse, Error, string>({
    mutationFn: async (id) => {
      const { data } =
        await apiClient.delete<ParentConferenceBookingEmptyResponse>(
          `/parent/conferences/bookings/${id}`,
        );
      return data;
    },
    onSuccess: () => {
      invalidateParentConferenceQueries(queryClient);
    },
  });
}
