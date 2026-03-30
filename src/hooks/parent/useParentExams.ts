import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface ParentExam {
  id: string;
  title: string;
  subject: string | null;
  exam_date: string | null;
  start_time: string | null;
  duration_minutes: number | null;
  total_marks: number | null;
  room: string | null;
  status: string;
  school_id: string;
  created_at: string;
}

export interface ParentExamResult {
  id: string;
  exam_id: string;
  exam_title: string | null;
  student_id: string;
  student_name: string | null;
  marks_obtained: number | null;
  grade: string | null;
  status: string;
  school_id: string;
  created_at: string;
}

export function useParentExams() {
  return useQuery<ParentExam[]>({
    queryKey: ["parent-exams"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentExam[];
      }>("/parent/exams");
      return data.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useParentExamResults() {
  return useQuery<ParentExamResult[]>({
    queryKey: ["parent-exam-results"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentExamResult[];
      }>("/parent/exams/results");
      return data.data ?? [];
    },
    staleTime: 5 * 60 * 1000,
  });
}

