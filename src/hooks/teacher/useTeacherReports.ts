import { useQuery } from "@tanstack/react-query";
import type {
  TeacherAttendanceTrendPoint,
  TeacherClassAnalyticsReport,
  TeacherGradeDistributionBucket,
  TeacherStudentProgressReport,
} from "../../../shared/teacher-reports";
import apiClient from "../../lib/api-client";

interface ApiEnvelope<T> {
  status: "success" | "error";
  data: T;
  results?: number;
  message?: string;
}

export const teacherReportQueryKeys = {
  all: ["teacher-reports"] as const,
  classAnalytics: () => [...teacherReportQueryKeys.all, "class-analytics"] as const,
  studentProgress: () => [...teacherReportQueryKeys.all, "student-progress"] as const,
  atRisk: () => [...teacherReportQueryKeys.all, "at-risk"] as const,
  gradeDistribution: () =>
    [...teacherReportQueryKeys.all, "grade-distribution"] as const,
  attendanceTrend: () => [...teacherReportQueryKeys.all, "attendance-trend"] as const,
};

async function getTeacherReport<T>(path: string): Promise<T> {
  const { data } = await apiClient.get<ApiEnvelope<T>>(path);
  return data.data;
}

export function useTeacherClassAnalyticsReport() {
  return useQuery<TeacherClassAnalyticsReport>({
    queryKey: teacherReportQueryKeys.classAnalytics(),
    queryFn: () =>
      getTeacherReport<TeacherClassAnalyticsReport>(
        "/teacher/reports/class-analytics",
      ),
    staleTime: 3 * 60 * 1000,
  });
}

export function useTeacherStudentProgressReport() {
  return useQuery<TeacherStudentProgressReport[]>({
    queryKey: teacherReportQueryKeys.studentProgress(),
    queryFn: () =>
      getTeacherReport<TeacherStudentProgressReport[]>(
        "/teacher/reports/student-progress",
      ),
    staleTime: 3 * 60 * 1000,
  });
}

export function useTeacherAtRiskStudents(_options?: {
  minAbsences?: number;
  minPassingScore?: number;
}) {
  return useQuery<TeacherStudentProgressReport[]>({
    queryKey: teacherReportQueryKeys.atRisk(),
    queryFn: () =>
      getTeacherReport<TeacherStudentProgressReport[]>("/teacher/reports/at-risk"),
    staleTime: 3 * 60 * 1000,
  });
}

export function useClassGradeDistribution(_courseId?: string) {
  return useQuery<TeacherGradeDistributionBucket[]>({
    queryKey: teacherReportQueryKeys.gradeDistribution(),
    queryFn: () =>
      getTeacherReport<TeacherGradeDistributionBucket[]>(
        "/teacher/reports/grade-distribution",
      ),
    staleTime: 3 * 60 * 1000,
  });
}

export function useAttendanceTrend(_days = 28) {
  return useQuery<TeacherAttendanceTrendPoint[]>({
    queryKey: teacherReportQueryKeys.attendanceTrend(),
    queryFn: () =>
      getTeacherReport<TeacherAttendanceTrendPoint[]>(
        "/teacher/reports/attendance-trend",
      ),
    staleTime: 3 * 60 * 1000,
  });
}

export function useStudentProgressReport() {
  return useTeacherStudentProgressReport();
}
