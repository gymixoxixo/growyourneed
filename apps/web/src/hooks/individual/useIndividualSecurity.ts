import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";
import type { IndividualSecuritySession } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";
import { invalidateIndividualSecurityCaches } from "./cache";

interface IndividualApiResponse<T> {
  status: "success";
  data: T;
}

interface IndividualStatusResponse {
  status: "success";
}

const getApiErrorMessage = (error: ApiError, fallback: string) =>
  error.response?.data?.message || error.message || fallback;

export function useIndividualSecuritySessions() {
  return useQuery<IndividualSecuritySession[]>({
    queryKey: individualQueryKeys.securitySessions(),
    queryFn: async () => {
      const { data } = await apiClient.get<IndividualApiResponse<IndividualSecuritySession[]>>(
        "/settings/security/sessions",
      );
      return data.data;
    },
  });
}

export function useRevokeIndividualSecuritySession() {
  const queryClient = useQueryClient();

  return useMutation<IndividualStatusResponse, ApiError, string>({
    mutationFn: async (sessionId: string) => {
      const { data } = await apiClient.delete<IndividualStatusResponse>(
        `/settings/security/sessions/${sessionId}`,
      );
      return data;
    },
    onSuccess: () => {
      invalidateIndividualSecurityCaches(queryClient);
      toast.success("Session revoked");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to revoke session"));
    },
  });
}
