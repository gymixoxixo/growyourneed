export const studentTransportAssignmentStatuses = [
  "active",
  "paused",
  "inactive",
] as const;

export type StudentTransportAssignmentStatus =
  (typeof studentTransportAssignmentStatuses)[number];

export const studentTransportRouteStatuses = [
  "active",
  "inactive",
  "maintenance",
] as const;

export type StudentTransportRouteStatus =
  (typeof studentTransportRouteStatuses)[number];

export interface StudentTransportAssignment {
  assignment_id: string;
  student_id: string;
  student_name: string | null;
  transport_id: string;
  route_name: string | null;
  vehicle_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  capacity: number | null;
  stops: string | null;
  pickup_stop: string | null;
  dropoff_stop: string | null;
  pickup_time: string | null;
  dropoff_time: string | null;
  assignment_status: StudentTransportAssignmentStatus;
  current_latitude: number | null;
  current_longitude: number | null;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string | null;
  status: StudentTransportRouteStatus | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentTransportResponse {
  status: "success";
  data: StudentTransportAssignment | null;
}

export const studentTransportDriverPhoneMaxLength = 40;

export function getSafeStudentTransportDriverPhone(
  phone: string | null | undefined,
): string | null {
  const trimmed = phone?.trim();
  if (!trimmed || trimmed.length > studentTransportDriverPhoneMaxLength) {
    return null;
  }

  if (!/^[+\d][\d\s().-]*$/.test(trimmed)) {
    return null;
  }

  const digitCount = trimmed.replace(/\D/g, "").length;
  if (digitCount < 3) {
    return null;
  }

  return trimmed;
}

export function getStudentTransportDriverPhoneHref(
  phone: string | null | undefined,
): string | null {
  const safePhone = getSafeStudentTransportDriverPhone(phone);
  if (!safePhone) {
    return null;
  }

  const dialable = safePhone.replace(/[^\d+]/g, "");
  return dialable ? `tel:${dialable}` : null;
}
