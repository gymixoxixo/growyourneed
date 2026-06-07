export const studentCareerStatuses = [
  "exploring",
  "planning",
  "active",
] as const;

export type StudentCareerStatus = (typeof studentCareerStatuses)[number];

export const studentCareerTitleMaxLength = 180;
export const studentCareerDescriptionMaxLength = 2000;
export const studentCareerStepMaxLength = 240;
export const studentCareerMaxSteps = 12;
export const studentCareerTargetYearMin = 1900;
export const studentCareerTargetYearMax = 2050;

export interface StudentCareerGoal {
  id: string;
  student_id: string;
  career_title: string;
  description: string | null;
  steps: string[];
  target_year: number | null;
  status: StudentCareerStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentCareerGoalCreatePayload {
  career_title: string;
  description?: string;
  steps?: string[];
  target_year?: number;
  status?: StudentCareerStatus;
}

export interface StudentCareerGoalUpdatePayload {
  career_title?: string;
  description?: string | null;
  steps?: string[] | null;
  target_year?: number | null;
  status?: StudentCareerStatus;
}

export interface StudentCareerGoalListResponse {
  status: "success";
  data: StudentCareerGoal[];
}

export interface StudentCareerGoalMutationResponse {
  status: "success";
  data: StudentCareerGoal;
}

export interface StudentCareerGoalResponse {
  status: "success";
  data: StudentCareerGoal;
}

export interface StudentCareerGoalEmptyResponse {
  status: "success";
  data: null;
}
