import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface StudentTransport {
  student_id: string;
  student_name: string | null;
  transport_id: string | null;
  route_name: string | null;
  vehicle_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  stops: string | null;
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
  status: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export function useParentTransport() {
  return useQuery({
    queryKey: ["parent-transport"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: StudentTransport[];
      }>("/parent/transport");
      return data.data ?? [];
    },
  });
}

export function useAllTransportRoutes() {
  return useQuery({
    queryKey: ["transport-all-routes"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: TransportRoute[];
      }>("/parent/transport/all-routes");
      return data.data ?? [];
    },
  });
}
