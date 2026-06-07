import { useQuery } from "@tanstack/react-query";
import type {
  AdminAcademicOverview,
  AdminAcademicOverviewResponse,
  AdminStudentAcademicRecord,
  AdminStudentAcademicRecordResponse,
} from "../../../shared/admin-academics";
import apiClient from "../../lib/api-client";

export type AcademicOverview = AdminAcademicOverview;
export type StudentAcademicRecord = AdminStudentAcademicRecord;

export const adminAcademicsQueryKeys = {
  root: ["academics"] as const,
  overview: () => ["academics", "overview"] as const,
  studentRecord: (studentId: string) =>
    ["academics", "student", studentId] as const,
};

export function useAcademicsOverview() {
  return useQuery<AdminAcademicOverview>({
    queryKey: adminAcademicsQueryKeys.overview(),
    queryFn: async () => {
      const { data } =
        await apiClient.get<AdminAcademicOverviewResponse>("/academics");
      return data.data;
    },
  });
}

export function useStudentAcademicRecord(studentId: string) {
  return useQuery<AdminStudentAcademicRecord>({
    queryKey: adminAcademicsQueryKeys.studentRecord(studentId),
    queryFn: async () => {
      const { data } = await apiClient.get<AdminStudentAcademicRecordResponse>(
        `/academics/student/${studentId}`,
      );
      return data.data;
    },
    enabled: studentId.trim().length > 0,
  });
}
