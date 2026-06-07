import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AdminTeacherOption } from "../../../shared/admin-hr-performance";
import {
  adminHrStaffDirectoryRoles,
  isAdminHrStaffDirectoryRole,
  type AdminHrStaffDirectoryMember,
  type AdminSchoolDirectoryRole,
  type AdminSchoolUser,
  type AdminSchoolUserListResponse,
  type AdminStaffDirectoryMember,
} from "../../../shared/admin-users";
import type {
  AdminLeaveCreatePayload,
  AdminLeaveDeleteResponse,
  AdminLeaveFilters,
  AdminLeaveListResponse,
  AdminLeaveRequest,
  AdminLeaveResponse,
  AdminLeaveStatus,
  AdminLeaveStatusUpdatePayload,
  AdminLeaveType,
  AdminLeaveUpdatePayload,
} from "../../../shared/admin-leave";
import apiClient from "../../lib/api-client";

const LEAVE_REQUESTS_QUERY_KEY = ["leave-requests"] as const;
const STAFF_DIRECTORY_QUERY_KEY = ["staff-directory"] as const;
const HR_STAFF_DIRECTORY_QUERY_KEY = [
  "hr-staff-directory",
  ...adminHrStaffDirectoryRoles,
] as const;

export type LeaveRequest = AdminLeaveRequest;
export type LeaveType = AdminLeaveType;
export type LeaveStatus = AdminLeaveStatus;
export type CreateLeavePayload = AdminLeaveCreatePayload;
export type UpdateLeavePayload = AdminLeaveUpdatePayload;

function leaveFiltersKey(filters?: AdminLeaveFilters) {
  return {
    status: filters?.status ?? null,
    type: filters?.type ?? null,
    user_id: filters?.user_id ?? null,
    search: filters?.search ?? null,
  };
}

function leaveRequestParams(filters?: AdminLeaveFilters) {
  return {
    status: filters?.status || undefined,
    type: filters?.type || undefined,
    user_id: filters?.user_id || undefined,
    search: filters?.search || undefined,
  };
}

function directoryUserListParams(role: AdminSchoolDirectoryRole) {
  return {
    role,
    limit: 100,
    sortBy: "name",
    sortDir: "asc",
  } as const;
}

async function fetchDirectoryUsersByRole(
  role: AdminSchoolDirectoryRole,
): Promise<AdminSchoolUser[]> {
  const { data } = await apiClient.get<AdminSchoolUserListResponse>("/users", {
    params: directoryUserListParams(role),
  });
  return data.data;
}

function directorySortLabel(user: AdminSchoolUser): string {
  return user.name?.trim() || user.email;
}

function sortDirectoryUsers<T extends AdminSchoolUser>(users: T[]): T[] {
  return [...users].sort((left, right) =>
    directorySortLabel(left).localeCompare(directorySortLabel(right)),
  );
}

function isAdminStaffDirectoryMember(
  user: AdminSchoolUser,
): user is AdminStaffDirectoryMember {
  return user.role === "staff";
}

function isAdminHrStaffDirectoryMember(
  user: AdminSchoolUser,
): user is AdminHrStaffDirectoryMember {
  return isAdminHrStaffDirectoryRole(user.role);
}

export function useLeaveRequests(filters?: AdminLeaveFilters) {
  return useQuery<AdminLeaveRequest[]>({
    queryKey: [...LEAVE_REQUESTS_QUERY_KEY, leaveFiltersKey(filters)],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminLeaveListResponse>("/leave", {
        params: leaveRequestParams(filters),
      });
      return data.data;
    },
  });
}

export function useRequestLeave() {
  const queryClient = useQueryClient();
  return useMutation<AdminLeaveRequest, Error, AdminLeaveCreatePayload>({
    mutationFn: async (leave: CreateLeavePayload) => {
      const { data } = await apiClient.post<AdminLeaveResponse>(
        "/leave",
        leave,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LEAVE_REQUESTS_QUERY_KEY }),
  });
}

export function useUpdateLeave() {
  const queryClient = useQueryClient();
  return useMutation<AdminLeaveRequest, Error, AdminLeaveUpdatePayload>({
    mutationFn: async ({ id, ...leave }: UpdateLeavePayload) => {
      const { data } = await apiClient.put<AdminLeaveResponse>(
        `/leave/${id}`,
        leave,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LEAVE_REQUESTS_QUERY_KEY }),
  });
}

export function useUpdateLeaveStatus() {
  const queryClient = useQueryClient();
  return useMutation<AdminLeaveRequest, Error, AdminLeaveStatusUpdatePayload>({
    mutationFn: async ({ id, status }) => {
      const { data } = await apiClient.patch<AdminLeaveResponse>(
        `/leave/${id}/status`,
        { status },
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LEAVE_REQUESTS_QUERY_KEY }),
  });
}

export function useDeleteLeave() {
  const queryClient = useQueryClient();
  return useMutation<string, Error, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminLeaveDeleteResponse>(
        `/leave/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LEAVE_REQUESTS_QUERY_KEY }),
  });
}

export function useStaffDirectory() {
  return useQuery<AdminStaffDirectoryMember[]>({
    queryKey: STAFF_DIRECTORY_QUERY_KEY,
    queryFn: async () => {
      const staff = await fetchDirectoryUsersByRole("staff");
      return sortDirectoryUsers(staff.filter(isAdminStaffDirectoryMember));
    },
  });
}

export function useHrStaffDirectory() {
  return useQuery<AdminHrStaffDirectoryMember[]>({
    queryKey: HR_STAFF_DIRECTORY_QUERY_KEY,
    queryFn: async () => {
      const usersByRole = await Promise.all(
        adminHrStaffDirectoryRoles.map((role) =>
          fetchDirectoryUsersByRole(role),
        ),
      );
      return sortDirectoryUsers(
        usersByRole.flat().filter(isAdminHrStaffDirectoryMember),
      );
    },
  });
}

export function useTeacherDirectory() {
  return useQuery<AdminTeacherOption[]>({
    queryKey: ["teacher-directory"],
    queryFn: async () => {
      const { data } = await apiClient.get<AdminSchoolUserListResponse>(
        "/users",
        {
          params: {
            role: "teacher",
            limit: 100,
            sortBy: "name",
            sortDir: "asc",
          },
        },
      );

      return data.data.map((teacher) => ({
        id: teacher.id,
        name: teacher.name ?? teacher.email,
        email: teacher.email,
      }));
    },
  });
}
