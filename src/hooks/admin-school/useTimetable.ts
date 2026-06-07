import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminTimetableCreatePayload,
  AdminTimetableDeleteResponse,
  AdminTimetableFilters,
  AdminTimetableGridResponse,
  AdminTimetableListResponse,
  AdminTimetableSlot,
  AdminTimetableSlotResponse,
  AdminTimetableUpdatePayload,
} from "../../../shared/admin-timetable";
import apiClient from "../../lib/api-client";

export type TimetableSlot = AdminTimetableSlot;
export type CreateTimetableSlotPayload = AdminTimetableCreatePayload;
export type UpdateTimetableSlotPayload = AdminTimetableUpdatePayload;
export type TimetableFilters = AdminTimetableFilters;

const adminTimetableKeys = {
  all: ["timetable"] as const,
  list: (filters?: TimetableFilters) =>
    [
      ...adminTimetableKeys.all,
      "list",
      {
        day_of_week: filters?.day_of_week ?? null,
        teacher_id: filters?.teacher_id ?? null,
        room: filters?.room ?? null,
      },
    ] as const,
  grid: () => [...adminTimetableKeys.all, "grid"] as const,
};

function timetableParams(filters?: TimetableFilters): TimetableFilters {
  const params: TimetableFilters = {};
  if (filters?.day_of_week) params.day_of_week = filters.day_of_week;
  if (filters?.teacher_id) params.teacher_id = filters.teacher_id;
  if (filters?.room) params.room = filters.room;
  return params;
}

export function useTimetable(filters?: TimetableFilters) {
  return useQuery<TimetableSlot[]>({
    queryKey: adminTimetableKeys.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminTimetableListResponse>(
        "/timetable",
        { params: timetableParams(filters) },
      );
      return data.data;
    },
  });
}

export function useTimetableGrid() {
  return useQuery({
    queryKey: adminTimetableKeys.grid(),
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminTimetableGridResponse>("/timetable/grid/view");
      return data.data;
    },
  });
}

export function useCreateTimetableSlot() {
  const queryClient = useQueryClient();
  return useMutation<TimetableSlot, Error, CreateTimetableSlotPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminTimetableSlotResponse>(
        "/timetable",
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminTimetableKeys.all });
    },
  });
}

export function useUpdateTimetableSlot() {
  const queryClient = useQueryClient();
  return useMutation<TimetableSlot, Error, UpdateTimetableSlotPayload>({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await apiClient.put<AdminTimetableSlotResponse>(
        `/timetable/${id}`,
        payload,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminTimetableKeys.all });
    },
  });
}

export function useDeleteTimetableSlot() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, string>({
    mutationFn: async (id) => {
      const { data } = await apiClient.delete<AdminTimetableDeleteResponse>(
        `/timetable/${id}`,
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminTimetableKeys.all });
    },
  });
}
