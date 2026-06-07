import { useQuery } from "@tanstack/react-query";
import type {
  StudentContentType,
  StudentCourseContent,
  StudentCourseContentListResponse,
  StudentCourseContentResponse,
} from "../../../shared/student-content";
import apiClient from "../../lib/api-client";

export type {
  StudentContentType,
  StudentCourseContent,
  StudentCourseContentListResponse,
  StudentCourseContentResponse,
} from "../../../shared/student-content";

export const STUDENT_CONTENT_QUERY_KEY = ["student-content"] as const;

export interface StudentContentFilters {
  courseId?: string;
  contentType?: StudentContentType;
}

export function useCourseContent(filters: StudentContentFilters = {}) {
  return useQuery<StudentCourseContent[]>({
    queryKey: [
      ...STUDENT_CONTENT_QUERY_KEY,
      "list",
      filters.courseId ?? null,
      filters.contentType ?? null,
    ],
    queryFn: async () => {
      const { data } = await apiClient.get<StudentCourseContentListResponse>(
        "/student/content",
        {
          params: {
            course_id: filters.courseId,
            content_type: filters.contentType,
          },
        },
      );
      return data.data;
    },
  });
}

export function useRecentContent() {
  return useQuery<StudentCourseContent[]>({
    queryKey: [...STUDENT_CONTENT_QUERY_KEY, "recent"],
    queryFn: async () => {
      const { data } = await apiClient.get<StudentCourseContentListResponse>(
        "/student/content/recent",
      );
      return data.data;
    },
  });
}

export function useStudentContentItem(contentId?: string) {
  return useQuery<StudentCourseContent>({
    queryKey: [...STUDENT_CONTENT_QUERY_KEY, "detail", contentId ?? null],
    enabled: Boolean(contentId),
    queryFn: async () => {
      if (!contentId) {
        throw new Error("Content item ID is required.");
      }

      const { data } = await apiClient.get<StudentCourseContentResponse>(
        `/student/content/${contentId}`,
      );
      return data.data;
    },
  });
}
