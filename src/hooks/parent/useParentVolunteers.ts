import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface VolunteerOpportunity {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  max_volunteers: number;
  signed_up: number;
  status: "open" | "full" | "closed" | "cancelled";
  school_id: string;
  created_at: string;
  updated_at: string;
  my_signup_id: string | null;
  my_signup_status: "confirmed" | "cancelled" | "waitlisted" | null;
}

export interface VolunteerSignup {
  id: string;
  opportunity_id: string;
  opportunity_title: string | null;
  opportunity_date: string | null;
  parent_id: string;
  notes: string | null;
  status: "confirmed" | "cancelled" | "waitlisted";
  school_id: string;
  created_at: string;
}

interface SignupPayload {
  opportunity_id: string;
  notes?: string;
}

export function useVolunteerOpportunities() {
  return useQuery({
    queryKey: ["volunteer-opportunities"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: VolunteerOpportunity[];
      }>("/parent/volunteers");
      return data.data ?? [];
    },
  });
}

export function useMyVolunteerSignups() {
  return useQuery({
    queryKey: ["volunteer-signups"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: VolunteerSignup[];
      }>("/parent/volunteers/my-signups");
      return data.data ?? [];
    },
  });
}

export function useSignUpVolunteer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SignupPayload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string; status: string };
      }>("/parent/volunteers/signup", payload);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["volunteer-opportunities"] });
      queryClient.invalidateQueries({ queryKey: ["volunteer-signups"] });
    },
  });
}

export function useCancelVolunteerSignup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/parent/volunteers/signup/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["volunteer-opportunities"] });
      queryClient.invalidateQueries({ queryKey: ["volunteer-signups"] });
    },
  });
}
