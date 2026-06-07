import { useQuery } from "@tanstack/react-query";
import type {
  StudentCourse,
  StudentCourseListResponse,
} from "../../../shared/student-courses";
import apiClient from "../../lib/api-client";

export type {
  StudentCourse,
  StudentCourseEnrollmentStatus,
  StudentCourseListResponse,
  StudentCourseStatus,
} from "../../../shared/student-courses";

export const STUDENT_COURSES_QUERY_KEY = ["student-courses"] as const;

export function useStudentCourses() {
  return useQuery<StudentCourse[]>({
    queryKey: STUDENT_COURSES_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentCourseListResponse>("/student/courses");
      return data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}
