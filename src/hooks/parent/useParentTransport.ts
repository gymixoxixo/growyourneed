import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import {
  TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
  useTransportLiveUpdates,
} from "../transport-live";

const PARENT_TRANSPORT_QUERY_KEY = ["parent-transport"] as const;
const PARENT_ALL_TRANSPORT_ROUTES_QUERY_KEY = ["transport-all-routes"] as const;
const PARENT_TRANSPORT_LIVE_QUERY_KEYS = [
  PARENT_TRANSPORT_QUERY_KEY,
  PARENT_ALL_TRANSPORT_ROUTES_QUERY_KEY,
] as const;

export interface StudentTransport {
  student_id: string;
  student_name: string | null;
  assignment_id: string | null;
  transport_id: string | null;
  route_name: string | null;
  vehicle_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  stops: string | null;
  pickup_stop: string | null;
  dropoff_stop: string | null;
  pickup_time: string | null;
  dropoff_time: string | null;
  assignment_status: string | null;
  current_latitude: number | null;
  current_longitude: number | null;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string | null;
  status: string | null;
}

export interface TransportRoute {
  id: string;
  route_name: string;
  vehicle_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  capacity: number | null;
  stops: string | null;
  current_latitude: number | null;
  current_longitude: number | null;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string | null;
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export function useParentTransport() {
  useTransportLiveUpdates(PARENT_TRANSPORT_LIVE_QUERY_KEYS);

  return useQuery<StudentTransport[]>({
    queryKey: PARENT_TRANSPORT_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: StudentTransport[];
      }>("/parent/transport");
      return data.data ?? [];
    },
    refetchInterval: TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useAllTransportRoutes() {
  useTransportLiveUpdates(PARENT_TRANSPORT_LIVE_QUERY_KEYS);

  return useQuery<TransportRoute[]>({
    queryKey: PARENT_ALL_TRANSPORT_ROUTES_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: TransportRoute[];
      }>("/parent/transport/all-routes");
      return data.data ?? [];
    },
    refetchInterval: TRANSPORT_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
