import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { IndividualDigitalTwinData } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

export function useIndividualDigitalTwin() {
  return useQuery<IndividualDigitalTwinData>({
    queryKey: individualQueryKeys.digitalTwin(),
    queryFn: async () => {
      const { data } =
        await apiClient.get<IndividualApiResponse<IndividualDigitalTwinData>>(
          "/individual/digital-twin",
        );
      return data.data;
    },
    staleTime: 1000 * 60,
  });
}
