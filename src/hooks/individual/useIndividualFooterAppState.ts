import {
  useFooterAppPreference,
  useRemoveFooterAppItem,
  useSaveFooterAppItem,
  useUpdateAnyFooterAppPreference,
  useUpdateFooterAppPreference,
} from "../footer-apps/useFooterApps";
import type {
  IndividualFooterAppId,
} from "../../types/individual";

export function useIndividualFooterAppPreference(
  appId: IndividualFooterAppId | null,
) {
  return useFooterAppPreference("individual", appId);
}

export function useUpdateIndividualFooterAppPreference(
  appId: IndividualFooterAppId,
) {
  return useUpdateFooterAppPreference("individual", appId);
}

export function useUpdateAnyIndividualFooterAppPreference() {
  return useUpdateAnyFooterAppPreference("individual");
}

export function useSaveIndividualFooterAppItem(appId: IndividualFooterAppId) {
  return useSaveFooterAppItem("individual", appId);
}

export function useRemoveIndividualFooterAppItem(appId: IndividualFooterAppId) {
  return useRemoveFooterAppItem("individual", appId);
}
