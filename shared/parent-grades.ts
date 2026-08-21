export const parentGradePublishStatuses = ["published", "finalized"] as const;

export type ParentGradePublishStatus = (typeof parentGradePublishStatuses)[number];

export interface ParentChildGrade {
  id: string;
  student_id: string;
  student_name: string | null;
  course_id: string;
  course_name: string | null;
  grade_category_id: string | null;
  category_name: string | null;
  grade: string;
  score: number | null;
  weight: number | null;
  semester: string | null;
  comments: string | null;
  publish_status: ParentGradePublishStatus;
  published_at: string | null;
  finalized_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentGradesListResponse {
  status: "success";
  data: ParentChildGrade[];
}
