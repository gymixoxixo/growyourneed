import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface CourseContent {
  id: string;
  course_id: string;
  course_name: string | null;
  teacher_id: string;
  teacher_name: string | null;
  title: string;
  content_type: "video" | "pdf" | "slides" | "link" | "document";
  file_url: string | null;
  description: string | null;
  order_index: number;
  school_id: string;
  created_at: string;
}

export function useCourseContent(courseId?: string) {
  return useQuery<CourseContent[]>({
    queryKey: ["student-content", courseId],
    queryFn: async () => {
      const params = courseId ? `?course_id=${courseId}` : "";
      const { data } = await apiClient.get<{
        status: string;
        data: CourseContent[];
      }>(`/student/content${params}`);
      return data.data ?? [];
    },
  });
}

export function useRecentContent() {
  return useQuery<CourseContent[]>({
    queryKey: ["student-content-recent"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: CourseContent[];
      }>("/student/content/recent");
      return data.data ?? [];
    },
  });
}
