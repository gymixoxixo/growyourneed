import { useQuery } from "@tanstack/react-query";
import type {
  AdminGamificationSummary,
  AdminGamificationSummaryResponse,
} from "../../../shared/admin-gamification";
import apiClient from "../../lib/api-client";

export const adminGamificationQueryKeys = {
  summary: ["admin-gamification", "summary"] as const,
};

export function useGamification() {
  return useQuery<AdminGamificationSummary>({
    queryKey: adminGamificationQueryKeys.summary,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminGamificationSummaryResponse>("/gamification");
      return data.data;
    },
  });
}
