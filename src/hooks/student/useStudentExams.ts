import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface StudentExam {
  id: string;
  course_id: string | null;
  course_name: string | null;
  title: string;
  date: string | null;
  duration: number | null;
  total_marks: number;
  passing_marks: number;
  status: string;
  school_id: string;
  created_at: string;
}

export interface ExamResult {
  id: string;
  exam_id: string;
  exam_title: string | null;
  student_id: string;
  marks_obtained: number | null;
  grade: string | null;
  status: string;
  publish_status: "published";
  published_at: string | null;
  school_id: string;
  created_at: string;
}

export function useStudentExams() {
  return useQuery<StudentExam[]>({
    queryKey: ["student-exams"],
    queryFn: async () => {
      const { data } = await apiClient.get("/student/exams");
      return (data.data ?? []) as StudentExam[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useStudentExamResults() {
  return useQuery<ExamResult[]>({
    queryKey: ["student-exam-results"],
    queryFn: async () => {
      const { data } = await apiClient.get("/student/exams/results");
      return (data.data ?? []) as ExamResult[];
    },
    staleTime: 5 * 60 * 1000,
  });
}
