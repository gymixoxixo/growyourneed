import { useQuery } from "@tanstack/react-query";
import type {
  ParentStudentTransport,
  ParentTransportListResponse,
  ParentTransportRoute,
  ParentTransportRoutesResponse,
} from "../../../shared/parent-transport";
import apiClient from "../../lib/api-client";
import {
  TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
  useTransportLiveUpdates,
} from "../transport-live";

export type {
  ParentStudentTransport,
  ParentTransportListResponse,
  ParentTransportRoute,
  ParentTransportRoutesResponse,
};

export const PARENT_TRANSPORT_QUERY_KEY = ["parent-transport"] as const;
export const PARENT_ALL_TRANSPORT_ROUTES_QUERY_KEY = [
  "transport-all-routes",
] as const;
const PARENT_TRANSPORT_LIVE_QUERY_KEYS = [
  PARENT_TRANSPORT_QUERY_KEY,
  PARENT_ALL_TRANSPORT_ROUTES_QUERY_KEY,
] as const;

export type StudentTransport = ParentStudentTransport;
export type TransportRoute = ParentTransportRoute;

export function useParentTransport() {
  useTransportLiveUpdates(PARENT_TRANSPORT_LIVE_QUERY_KEYS);

  return useQuery<ParentStudentTransport[]>({
    queryKey: PARENT_TRANSPORT_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentTransportListResponse>("/parent/transport");
      return data.data;
    },
    refetchInterval: TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useAllTransportRoutes() {
  useTransportLiveUpdates(PARENT_TRANSPORT_LIVE_QUERY_KEYS);

  return useQuery<ParentTransportRoute[]>({
    queryKey: PARENT_ALL_TRANSPORT_ROUTES_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentTransportRoutesResponse>(
          "/parent/transport/all-routes",
        );
      return data.data;
    },
    refetchInterval: TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
