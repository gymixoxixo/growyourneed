export const studentGoalStatuses = ["active", "completed", "paused"] as const;

export type StudentGoalStatus = (typeof studentGoalStatuses)[number];

export const studentGoalTitleMaxLength = 180;
export const studentGoalDescriptionMaxLength = 2000;

export interface StudentGoal {
  id: string;
  student_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  progress: number;
  status: StudentGoalStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentGoalCreatePayload {
  title: string;
  description?: string;
  target_date?: string;
}

export interface StudentGoalUpdatePayload {
  title?: string;
  description?: string | null;
  target_date?: string | null;
  progress?: number;
  status?: StudentGoalStatus;
}

export interface StudentGoalListResponse {
  status: "success";
  data: StudentGoal[];
}

export interface StudentGoalMutationResponse {
  status: "success";
  data: StudentGoal;
}

export interface StudentGoalResponse {
  status: "success";
  data: StudentGoal;
}

export interface StudentGoalEmptyResponse {
  status: "success";
  data: null;
}
