export const studentStandardMasteryLevels = [
  "mastered",
  "proficient",
  "developing",
  "needs-improvement",
  "not-started",
] as const;

export type StudentStandardMasteryLevel =
  (typeof studentStandardMasteryLevels)[number];

export interface StudentStandardMastery {
  course_id: string;
  course_name: string | null;
  avg_score: number | null;
  mastery_level: StudentStandardMasteryLevel;
  grade_count: number;
}

export interface StudentStandardsListResponse {
  status: "success";
  data: StudentStandardMastery[];
}
