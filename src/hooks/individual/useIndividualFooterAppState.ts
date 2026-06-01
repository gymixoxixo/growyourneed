import { useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type {
  IndividualFooterAppId,
  IndividualFooterAppPreference,
  IndividualFooterAppPreferenceInput,
  IndividualFooterSavedItem,
  IndividualFooterSavedItemInput,
} from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export function useUpdateIndividualFooterAppPreference(
  appId: IndividualFooterAppId,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: IndividualFooterAppPreferenceInput) => {
      const { data } = await apiClient.put(
        `/individual/apps/${appId}/preferences`,
        payload,
      );
      return data.data as IndividualFooterAppPreference | null;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.footerApp(appId),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.footerAppPreference(appId),
      });
    },
  });
}

export function useUpdateAnyIndividualFooterAppPreference() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      appId,
      payload,
    }: {
      appId: IndividualFooterAppId;
      payload: IndividualFooterAppPreferenceInput;
    }) => {
      const { data } = await apiClient.put(
        `/individual/apps/${appId}/preferences`,
        payload,
      );
      return data.data as IndividualFooterAppPreference | null;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.footerApp(variables.appId),
      });
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.footerAppPreference(variables.appId),
      });
    },
  });
}

export function useSaveIndividualFooterAppItem(appId: IndividualFooterAppId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: IndividualFooterSavedItemInput) => {
      const { data } = await apiClient.post(
        `/individual/apps/${appId}/saved-items`,
        payload,
      );
      return data.data as IndividualFooterSavedItem[];
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.footerApp(appId),
      });
    },
  });
}

export function useRemoveIndividualFooterAppItem(appId: IndividualFooterAppId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (externalId: string) => {
      const { data } = await apiClient.delete(
        `/individual/apps/${appId}/saved-items/${encodeURIComponent(externalId)}`,
      );
      return data.data as IndividualFooterSavedItem[];
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: individualQueryKeys.footerApp(appId),
      });
    },
  });
}
