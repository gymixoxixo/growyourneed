import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminInvitation,
  AdminInvitationCreatePayload,
  AdminInvitationListResponse,
  AdminInvitationMutationResponse,
  AdminInvitationResponse,
} from "../../../shared/admin-users";
import apiClient from "../../lib/api-client";
import type { ApiError } from "../../types";

export function useInvitations() {
  return useQuery<AdminInvitation[]>({
    queryKey: ["invitations"],
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminInvitationListResponse>("/invitations");
      return data.data;
    },
  });
}

export function useCreateInvitation() {
  const queryClient = useQueryClient();
  return useMutation<AdminInvitation, ApiError, AdminInvitationCreatePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<AdminInvitationResponse>(
        "/invitations",
        payload,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["invitations"] }),
  });
}

export function useResendInvitation() {
  const queryClient = useQueryClient();
  return useMutation<AdminInvitation, ApiError, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.put<AdminInvitationResponse>(
        `/invitations/${id}/resend`,
      );
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["invitations"] }),
  });
}

export function useRevokeInvitation() {
  const queryClient = useQueryClient();
  return useMutation<string, ApiError, string>({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete<AdminInvitationMutationResponse>(
        `/invitations/${id}`,
      );
      return data.data.id;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["invitations"] }),
  });
}
