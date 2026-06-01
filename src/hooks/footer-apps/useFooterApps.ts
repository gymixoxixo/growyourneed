import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  FooterAppId,
  FooterAppPreference,
  FooterAppPreferenceInput,
  FooterSavedItem,
  FooterSavedItemInput,
} from "../../types/footer-apps";
import { footerAppQueryKeys } from "../../types/footer-apps";

export type FooterAppApiRole =
  | "individual"
  | "provider"
  | "teacher"
  | "student"
  | "admin";

const apiPrefixByRole: Record<FooterAppApiRole, string> = {
  individual: "/individual",
  provider: "/provider",
  teacher: "/teacher",
  student: "/student",
  admin: "/admin",
};

const getAppUrl = (role: FooterAppApiRole, appId: FooterAppId) =>
  `${apiPrefixByRole[role]}/apps/${appId}`;

export function useFooterAppQuery<T>(
  role: FooterAppApiRole,
  appId: FooterAppId,
) {
  return useQuery<T>({
    queryKey: footerAppQueryKeys.app(role, appId),
    queryFn: async () => {
      const { data } = await apiClient.get(getAppUrl(role, appId));
      return data.data as T;
    },
  });
}

export function useUpdateFooterAppPreference(
  role: FooterAppApiRole,
  appId: FooterAppId,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: FooterAppPreferenceInput) => {
      const { data } = await apiClient.put(
        `${getAppUrl(role, appId)}/preferences`,
        payload,
      );
      return data.data as FooterAppPreference | null;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: footerAppQueryKeys.app(role, appId),
      });
      queryClient.invalidateQueries({
        queryKey: footerAppQueryKeys.preference(role, appId),
      });
    },
  });
}

export function useUpdateAnyFooterAppPreference(role: FooterAppApiRole) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      appId,
      payload,
    }: {
      appId: FooterAppId;
      payload: FooterAppPreferenceInput;
    }) => {
      const { data } = await apiClient.put(
        `${getAppUrl(role, appId)}/preferences`,
        payload,
      );
      return data.data as FooterAppPreference | null;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: footerAppQueryKeys.app(role, variables.appId),
      });
      queryClient.invalidateQueries({
        queryKey: footerAppQueryKeys.preference(role, variables.appId),
      });
    },
  });
}

export function useSaveFooterAppItem(role: FooterAppApiRole, appId: FooterAppId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: FooterSavedItemInput) => {
      const { data } = await apiClient.post(
        `${getAppUrl(role, appId)}/saved-items`,
        payload,
      );
      return data.data as FooterSavedItem[];
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: footerAppQueryKeys.app(role, appId),
      });
    },
  });
}

export function useRemoveFooterAppItem(
  role: FooterAppApiRole,
  appId: FooterAppId,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (externalId: string) => {
      const { data } = await apiClient.delete(
        `${getAppUrl(role, appId)}/saved-items/${encodeURIComponent(externalId)}`,
      );
      return data.data as FooterSavedItem[];
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: footerAppQueryKeys.app(role, appId),
      });
    },
  });
}
