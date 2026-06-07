import { useQuery } from "@tanstack/react-query";
import type {
  AdminDashboardOverview,
  AdminDashboardOverviewResponse,
} from "../../../shared/admin-dashboard-overview";
import apiClient from "../../lib/api-client";

export const adminDashboardOverviewQueryKeys = {
  overview: ["admin-dashboard", "overview"] as const,
};

export function useDashboardOverview() {
  return useQuery<AdminDashboardOverview>({
    queryKey: adminDashboardOverviewQueryKeys.overview,
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminDashboardOverviewResponse>("/overview");
      return data.data;
    },
  });
}
