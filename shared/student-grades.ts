export const studentGradePublishStatuses = ["published", "finalized"] as const;

export const studentGradeSemesterMaxLength = 80;

export type StudentGradePublishStatus =
  (typeof studentGradePublishStatuses)[number];

export interface StudentGrade {
  id: string;
  student_id: string;
  student_name: string | null;
  course_id: string;
  course_name: string | null;
  grade_category_id: string | null;
  category_name: string | null;
  category_weight: number | null;
  grade: string;
  score: number | null;
  weight: number | null;
  semester: string | null;
  comments: string | null;
  publish_status: StudentGradePublishStatus;
  published_at: string | null;
  finalized_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentGradeListFilters {
  course_id?: string;
  semester?: string;
}

export interface StudentGradeListResponse {
  status: "success";
  data: StudentGrade[];
}
