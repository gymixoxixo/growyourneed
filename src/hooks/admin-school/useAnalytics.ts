import { useQuery } from "@tanstack/react-query";
import type {
  AdminAnalyticsAcademic,
  AdminAnalyticsAcademicResponse,
  AdminAnalyticsFinance,
  AdminAnalyticsFinanceResponse,
  AdminAnalyticsOverview,
  AdminAnalyticsOverviewResponse,
  AdminAnalyticsPeriod,
  AdminAnalyticsPeriodFilters,
  AdminAnalyticsStaff,
  AdminAnalyticsStaffResponse,
  AdminAnalyticsStudents,
  AdminAnalyticsStudentsResponse,
} from "../../../shared/admin-analytics";
import apiClient from "../../lib/api-client";

export type AnalyticsPeriod = AdminAnalyticsPeriod;

export const adminAnalyticsQueryKeys = {
  overview: (period: AdminAnalyticsPeriod) =>
    ["admin-analytics", "overview", period] as const,
  finance: (period: AdminAnalyticsPeriod) =>
    ["admin-analytics", "finance", period] as const,
  students: (period: AdminAnalyticsPeriod) =>
    ["admin-analytics", "students", period] as const,
  staff: (period: AdminAnalyticsPeriod) =>
    ["admin-analytics", "staff", period] as const,
  academic: ["admin-analytics", "academic"] as const,
};

function periodParams(period: AdminAnalyticsPeriod): AdminAnalyticsPeriodFilters {
  return { period };
}

export function useAnalyticsOverview(
  period: AdminAnalyticsPeriod = "month",
) {
  return useQuery<AdminAnalyticsOverview>({
    queryKey: adminAnalyticsQueryKeys.overview(period),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAnalyticsOverviewResponse>(
        "/analytics",
        { params: periodParams(period) },
      );
      return data.data;
    },
  });
}

export function useAnalytics(period: AdminAnalyticsPeriod = "month") {
  return useAnalyticsOverview(period);
}

export function useAnalyticsFinance(
  period: AdminAnalyticsPeriod = "month",
) {
  return useQuery<AdminAnalyticsFinance>({
    queryKey: adminAnalyticsQueryKeys.finance(period),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAnalyticsFinanceResponse>(
        "/analytics/finance",
        { params: periodParams(period) },
      );
      return data.data;
    },
  });
}

export function useAnalyticsStudents(
  period: AdminAnalyticsPeriod = "month",
) {
  return useQuery<AdminAnalyticsStudents>({
    queryKey: adminAnalyticsQueryKeys.students(period),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAnalyticsStudentsResponse>(
        "/analytics/students",
        { params: periodParams(period) },
      );
      return data.data;
    },
  });
}

export function useAnalyticsStaff(period: AdminAnalyticsPeriod = "month") {
  return useQuery<AdminAnalyticsStaff>({
    queryKey: adminAnalyticsQueryKeys.staff(period),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAnalyticsStaffResponse>(
        "/analytics/staff",
        { params: periodParams(period) },
      );
      return data.data;
    },
  });
}

export function useAnalyticsAcademic() {
  return useQuery<AdminAnalyticsAcademic>({
    queryKey: adminAnalyticsQueryKeys.academic,
    queryFn: async () => {
      const { data } = await apiClient.get<AdminAnalyticsAcademicResponse>(
        "/analytics/academic",
      );
      return data.data;
    },
  });
}
