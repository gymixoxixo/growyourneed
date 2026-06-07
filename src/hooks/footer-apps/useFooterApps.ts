import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  FooterAppDataForId,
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

const individualSearchRootQueryKey = ["individual", "search"] as const;

const getAppUrl = (role: FooterAppApiRole, appId: FooterAppId) =>
  `${apiPrefixByRole[role]}/apps/${appId}`;

export interface FooterAppApiResponse<TData> {
  status: "success";
  data: TData;
}

const inactivePreferenceQueryKey = (
  role: FooterAppApiRole,
  appId: FooterAppId | null,
) => [role, "footer-apps", appId ?? "inactive", "preference"] as const;

export const invalidateFooterAppSavedItemCaches = (
  queryClient: QueryClient,
  role: FooterAppApiRole,
  appId: FooterAppId,
) => {
  queryClient.invalidateQueries({
    queryKey: footerAppQueryKeys.app(role, appId),
  });

  if (role === "individual") {
    queryClient.invalidateQueries({
      queryKey: individualSearchRootQueryKey,
    });
  }
};

export function useFooterAppQuery<TAppId extends FooterAppId>(
  role: FooterAppApiRole,
  appId: TAppId,
) {
  return useQuery<FooterAppDataForId<TAppId>, Error>({
    queryKey: footerAppQueryKeys.app(role, appId),
    queryFn: async () => {
      const { data } = await apiClient.get<
        FooterAppApiResponse<FooterAppDataForId<TAppId>>
      >(getAppUrl(role, appId));
      return data.data;
    },
  });
}

export function useFooterAppPreference(
  role: FooterAppApiRole,
  appId: FooterAppId | null,
) {
  return useQuery<FooterAppPreference | null>({
    queryKey: appId
      ? footerAppQueryKeys.preference(role, appId)
      : inactivePreferenceQueryKey(role, appId),
    enabled: Boolean(appId),
    queryFn: async () => {
      if (!appId) {
        return null;
      }

      const { data } = await apiClient.get<
        FooterAppApiResponse<FooterAppPreference | null>
      >(`${getAppUrl(role, appId)}/preferences`);
      return data.data;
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
      const { data } = await apiClient.put<
        FooterAppApiResponse<FooterAppPreference | null>
      >(`${getAppUrl(role, appId)}/preferences`, payload);
      return data.data;
    },
    onSuccess: (preference) => {
      queryClient.setQueryData(
        footerAppQueryKeys.preference(role, appId),
        preference,
      );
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
      const { data } = await apiClient.put<
        FooterAppApiResponse<FooterAppPreference | null>
      >(`${getAppUrl(role, appId)}/preferences`, payload);
      return data.data;
    },
    onSuccess: (preference, variables) => {
      queryClient.setQueryData(
        footerAppQueryKeys.preference(role, variables.appId),
        preference,
      );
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
      const { data } = await apiClient.post<
        FooterAppApiResponse<FooterSavedItem[]>
      >(`${getAppUrl(role, appId)}/saved-items`, payload);
      return data.data;
    },
    onSuccess: () => {
      invalidateFooterAppSavedItemCaches(queryClient, role, appId);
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
      const { data } = await apiClient.delete<
        FooterAppApiResponse<FooterSavedItem[]>
      >(
        `${getAppUrl(role, appId)}/saved-items/${encodeURIComponent(externalId)}`,
      );
      return data.data;
    },
    onSuccess: () => {
      invalidateFooterAppSavedItemCaches(queryClient, role, appId);
    },
  });
}
