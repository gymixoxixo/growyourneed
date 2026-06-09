import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface PortfolioStudent {
  id: string;
  name: string;
  student_number: string;
  email: string;
  grade_level: string | null;
  avatar_url: string | null;
}

interface PortfolioData {
  student: PortfolioStudent;
  grades: Array<{
    id: string;
    course_name: string;
    grade_value: number;
    grade_letter: string;
    semester: string;
    academic_year: string;
  }>;
  submissions: Array<{
    id: string;
    assignment_title: string;
    score: number | null;
    max_points: number;
    status: string;
    submitted_at: string;
  }>;
  skills: Array<{
    id: string;
    skill_name: string;
    proficiency_level: string;
    assessed_date: string;
  }>;
  wellness: Array<{
    id: string;
    entry_date: string;
    mood_score: number | null;
    notes: string | null;
  }>;
  attendance: {
    total_days: number;
    present_days: number;
    absent_days: number;
    late_days: number;
  };
}

export function usePortfolioStudents() {
  return useQuery({
    queryKey: ["portfolio-students"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: PortfolioStudent[];
      }>("/teacher/portfolios/students");
      return data.data ?? [];
    },
  });
}

export function useStudentPortfolio(studentId: string) {
  return useQuery({
    queryKey: ["student-portfolio", studentId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: PortfolioData;
      }>(`/teacher/portfolios/${studentId}`);
      return data.data;
    },
    enabled: Boolean(studentId),
  });
}
