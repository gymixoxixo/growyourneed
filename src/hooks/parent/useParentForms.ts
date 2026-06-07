import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ParentPermissionForm,
  ParentPermissionFormRespondPayload,
  ParentPermissionFormRespondResponse,
  ParentPermissionFormResponse,
  ParentPermissionFormResponsesResponse,
  ParentPermissionFormsResponse,
  ParentPermissionFormStatus,
  ParentPermissionResponseValue,
} from "../../../shared/parent-forms";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  ParentPermissionForm,
  ParentPermissionFormRespondPayload,
  ParentPermissionFormResponse,
  ParentPermissionFormStatus,
  ParentPermissionResponseValue,
};

export const PARENT_FORMS_QUERY_KEY = ["parent-forms"] as const;
export const PARENT_FORM_RESPONSES_QUERY_KEY = [
  "parent-form-responses",
] as const;

const PARENT_FORMS_LIVE_EVENTS = [
  "permission-form:created",
  "permission-form:updated",
  "permission-form:deleted",
  "permission-form-response:created",
] as const;

const PARENT_FORMS_LIVE_QUERY_KEYS = [
  PARENT_FORMS_QUERY_KEY,
  PARENT_FORM_RESPONSES_QUERY_KEY,
] as const;

function useParentFormLiveUpdates() {
  useSchoolLiveUpdates(PARENT_FORMS_LIVE_EVENTS, PARENT_FORMS_LIVE_QUERY_KEYS);
}

export function useParentForms() {
  useParentFormLiveUpdates();

  return useQuery<ParentPermissionForm[]>({
    queryKey: PARENT_FORMS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentPermissionFormsResponse>("/parent/forms");
      return data.data;
    },
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useParentFormResponses() {
  useParentFormLiveUpdates();

  return useQuery<ParentPermissionFormResponse[]>({
    queryKey: PARENT_FORM_RESPONSES_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentPermissionFormResponsesResponse>(
          "/parent/forms/responses",
        );
      return data.data;
    },
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useRespondToForm() {
  const queryClient = useQueryClient();

  return useMutation<
    ParentPermissionFormResponse,
    Error,
    ParentPermissionFormRespondPayload
  >({
    mutationFn: async (payload) => {
      const { data } =
        await apiClient.post<ParentPermissionFormRespondResponse>(
          "/parent/forms/respond",
          payload,
        );
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PARENT_FORMS_QUERY_KEY });
      void queryClient.invalidateQueries({
        queryKey: PARENT_FORM_RESPONSES_QUERY_KEY,
      });
    },
  });
}
