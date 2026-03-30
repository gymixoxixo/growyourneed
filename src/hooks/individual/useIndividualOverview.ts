import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { IndividualOverviewData } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export function useIndividualOverview() {
  return useQuery<IndividualOverviewData>({
    queryKey: individualQueryKeys.overview(),
    queryFn: async () => {
      const { data } = await apiClient.get("/individual/overview");
      return data.data;
    },
  });
}
