import type { StudentTransportAssignment } from "./student-transport";
import {
  studentTransportAssignmentStatuses,
  studentTransportRouteStatuses,
} from "./student-transport";

export interface AdminTransportationSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface AdminTransportationDeleteResult {
  id: string;
}

export const adminTransportationStatuses = studentTransportRouteStatuses;
export type AdminTransportationStatus =
  (typeof adminTransportationStatuses)[number];

export const adminTransportationAssignmentStatuses =
  studentTransportAssignmentStatuses;
export type AdminTransportationAssignmentStatus =
  (typeof adminTransportationAssignmentStatuses)[number];

export interface AdminTransportationRoute {
  id: string;
  route_name: string;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_number: string | null;
  capacity: number | null;
  stops: string | null;
  current_latitude: number | null;
  current_longitude: number | null;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string | null;
  status: AdminTransportationStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface AdminTransportationRouteFilters {
  status?: AdminTransportationStatus;
}

export interface AdminTransportationRouteCreatePayload {
  route_name: string;
  driver_name?: string;
  driver_phone?: string;
  vehicle_number?: string;
  capacity?: number;
  stops?: string;
  status?: AdminTransportationStatus;
}

export type AdminTransportationRouteUpdateBody =
  Partial<AdminTransportationRouteCreatePayload>;

export interface AdminTransportationRouteUpdatePayload
  extends AdminTransportationRouteUpdateBody {
  id: string;
}

export interface AdminTransportationLocationBody {
  current_latitude: number;
  current_longitude: number;
  location_accuracy_meters?: number;
  location_source?: string;
  location_updated_at?: string;
}

export interface AdminTransportationLocationPayload
  extends AdminTransportationLocationBody {
  id: string;
}

export type AdminTransportationAssignment = StudentTransportAssignment;

export interface AdminTransportationAssignmentFilters {
  student_id?: string;
  transport_id?: string;
}

export interface AdminTransportationAssignmentCreatePayload {
  student_id: string;
  transport_id: string;
  pickup_stop?: string;
  dropoff_stop?: string;
  pickup_time?: string;
  dropoff_time?: string;
  status?: AdminTransportationAssignmentStatus;
}

export type AdminTransportationAssignmentUpdateBody =
  Partial<AdminTransportationAssignmentCreatePayload>;

export interface AdminTransportationAssignmentUpdatePayload
  extends AdminTransportationAssignmentUpdateBody {
  assignment_id: string;
}

export type AdminTransportationRouteListResponse =
  AdminTransportationSuccessResponse<AdminTransportationRoute[]>;

export type AdminTransportationRouteResponse =
  AdminTransportationSuccessResponse<AdminTransportationRoute>;

export type AdminTransportationRouteDeleteResponse =
  AdminTransportationSuccessResponse<AdminTransportationDeleteResult>;

export type AdminTransportationAssignmentListResponse =
  AdminTransportationSuccessResponse<AdminTransportationAssignment[]>;

export type AdminTransportationAssignmentResponse =
  AdminTransportationSuccessResponse<AdminTransportationAssignment>;

export type AdminTransportationAssignmentDeleteResponse =
  AdminTransportationSuccessResponse<AdminTransportationDeleteResult>;
