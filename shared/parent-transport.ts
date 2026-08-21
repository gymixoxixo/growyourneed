import type {
  StudentTransportAssignmentStatus,
  StudentTransportRouteStatus,
} from "./student-transport";

export interface ParentStudentTransport {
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
  assignment_status: StudentTransportAssignmentStatus | null;
  current_latitude: number | null;
  current_longitude: number | null;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string | null;
  status: StudentTransportRouteStatus | null;
}

export interface ParentTransportRoute {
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
  status: StudentTransportRouteStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentTransportListResponse {
  status: "success";
  data: ParentStudentTransport[];
}

export interface ParentTransportRoutesResponse {
  status: "success";
  data: ParentTransportRoute[];
}
