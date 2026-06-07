import { useQuery } from "@tanstack/react-query";
import type {
  StudentGrade,
  StudentGradeListFilters,
  StudentGradeListResponse,
} from "../../../shared/student-grades";
import apiClient from "../../lib/api-client";
import {
  SCHOOL_LIVE_REFETCH_INTERVAL_MS,
  useSchoolLiveUpdates,
} from "../school-live";

export type {
  StudentGrade,
  StudentGradeListFilters,
  StudentGradeListResponse,
  StudentGradePublishStatus,
} from "../../../shared/student-grades";

export const STUDENT_GRADES_QUERY_KEY = ["student-grades"] as const;

const STUDENT_GRADES_LIVE_EVENTS = [
  "grade:created",
  "grade:updated",
  "grade:deleted",
  "grade:published",
  "grade:finalized",
  "grade:reopened",
] as const;

const STUDENT_GRADES_LIVE_QUERY_KEYS = [STUDENT_GRADES_QUERY_KEY] as const;

function normalizeGradeFilters(
  filters?: StudentGradeListFilters,
): StudentGradeListFilters {
  return {
    course_id: filters?.course_id,
    semester: filters?.semester?.trim() || undefined,
  };
}

export function useStudentGrades(filters?: StudentGradeListFilters) {
  const normalizedFilters = normalizeGradeFilters(filters);

  useSchoolLiveUpdates(
    STUDENT_GRADES_LIVE_EVENTS,
    STUDENT_GRADES_LIVE_QUERY_KEYS,
  );

  return useQuery<StudentGrade[]>({
    queryKey: [
      ...STUDENT_GRADES_QUERY_KEY,
      normalizedFilters.course_id ?? null,
      normalizedFilters.semester ?? null,
    ],
    queryFn: async () => {
      const { data } = await apiClient.get<StudentGradeListResponse>(
        "/student/grades",
        {
          params: normalizedFilters,
        },
      );
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: SCHOOL_LIVE_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}
