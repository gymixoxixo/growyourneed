import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface SeatingChart {
  id: string;
  teacher_id: string;
  school_id: string;
  name: string;
  class_id: string;
  class_name: string | null;
  rows: number;
  cols: number;
  columns: number;
  created_at: string;
  updated_at: string;
}

export interface SeatingChartWithSeats extends SeatingChart {
  seats: SeatingChartSeat[];
}

export interface SeatingChartSeat {
  id: string;
  chart_id: string;
  row_index: number;
  col_index: number;
  student_id: string | null;
  student_name: string | null;
  student_number: string | null;
  label: string | null;
}

export interface CreateChartPayload {
  name: string;
  class_id: string;
  rows: number;
  columns: number;
}

export interface SaveSeatsPayload {
  chartId: string;
  seats: Array<{
    row_index: number;
    col_index: number;
    student_id: string | null;
    label?: string;
  }>;
}

export function useSeatingCharts() {
  return useQuery({
    queryKey: ["seating-charts"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: SeatingChart[];
      }>("/teacher/seating");
      return data.data ?? [];
    },
  });
}

export function useSeatingChart(id: string) {
  return useQuery({
    queryKey: ["seating-chart", id],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: SeatingChartWithSeats;
      }>(`/teacher/seating/${id}`);
      return data.data;
    },
    enabled: Boolean(id),
  });
}

export function useCreateSeatingChart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateChartPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: SeatingChart;
      }>("/teacher/seating", payload);
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["seating-charts"] }),
  });
}

export function useSaveSeats() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ chartId, seats }: SaveSeatsPayload) => {
      await apiClient.put(`/teacher/seating/${chartId}/seats`, { seats });
    },
    onSuccess: (_data, vars) => qc.invalidateQueries({ queryKey: ["seating-chart", vars.chartId] }),
  });
}

export function useDeleteSeatingChart() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/teacher/seating/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["seating-charts"] }),
  });
}
