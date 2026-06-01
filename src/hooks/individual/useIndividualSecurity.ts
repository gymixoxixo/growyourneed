import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { IndividualSecuritySession } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export function useIndividualSecuritySessions() {
  return useQuery<IndividualSecuritySession[]>({
    queryKey: individualQueryKeys.securitySessions(),
    queryFn: async () => {
      const { data } = await apiClient.get("/settings/security/sessions");
      return data.data;
    },
  });
}

export function useRevokeIndividualSecuritySession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sessionId: string) => {
      await apiClient.delete(`/settings/security/sessions/${sessionId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.securitySessions(),
      });
    },
  });
}
