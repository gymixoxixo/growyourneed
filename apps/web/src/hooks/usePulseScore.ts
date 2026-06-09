import { useQuery } from "@tanstack/react-query";
import apiClient from "../lib/api-client";

export interface PulseMetric {
  key: string;
  label: string;
  score: number;
  weight: number;
}

export interface PulseData {
  score: number;
  grade: "A+" | "A" | "B+" | "B" | "C" | "D" | "F";
  metrics: PulseMetric[];
  trend: "up" | "down" | "stable";
  computed_at: string;
}

export function usePulseScore() {
  return useQuery<PulseData>({
    queryKey: ["pulse-score"],
    queryFn: async () => {
      const { data } = await apiClient.get("/pulse");
      return data.data as PulseData;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
}
