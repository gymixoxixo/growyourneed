import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface PermissionForm {
  id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  target_grade: string | null;
  status: "active" | "closed" | "archived";
  school_id: string;
  created_at: string;
  updated_at: string;
  my_response: "approved" | "declined" | null;
  my_signature: string | null;
  my_response_id: string | null;
}

export interface PermissionFormResponse {
  id: string;
  form_id: string;
  form_title: string | null;
  parent_id: string;
  student_id: string;
  student_name: string | null;
  response: "approved" | "declined";
  signature_name: string;
  notes: string | null;
  school_id: string;
  created_at: string;
}

interface RespondToFormPayload {
  form_id: string;
  student_id: string;
  response: "approved" | "declined";
  signature_name: string;
  notes?: string;
}

export function useParentForms() {
  return useQuery({
    queryKey: ["parent-forms"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: PermissionForm[];
      }>("/parent/forms");
      return data.data ?? [];
    },
  });
}

export function useParentFormResponses() {
  return useQuery({
    queryKey: ["parent-form-responses"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: PermissionFormResponse[];
      }>("/parent/forms/responses");
      return data.data ?? [];
    },
  });
}

export function useRespondToForm() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: RespondToFormPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/parent/forms/respond", payload);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent-forms"] });
      queryClient.invalidateQueries({ queryKey: ["parent-form-responses"] });
    },
  });
}
