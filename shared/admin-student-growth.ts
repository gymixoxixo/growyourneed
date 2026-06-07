export type AdminStudentGrowthSuccessResponse<T> = {
  status: "success";
  data: T;
};

export type AdminStudentGrowthDeleteResult = {
  id: string;
};

export const adminSkillCategories = [
  "academic",
  "technical",
  "soft-skill",
  "creative",
  "leadership",
] as const;

export type AdminSkillCategory = (typeof adminSkillCategories)[number];

export const adminSkillLevels = [
  "beginner",
  "intermediate",
  "advanced",
  "expert",
] as const;

export type AdminSkillLevel = (typeof adminSkillLevels)[number];

export type AdminSkill = {
  id: string;
  student_id: string;
  name: string;
  category: AdminSkillCategory;
  level: AdminSkillLevel;
  progress: number;
  verified: number;
  verified_by: string | null;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
};

export type AdminSkillFilters = {
  student_id?: string;
  category?: AdminSkillCategory;
  search?: string;
};

export type AdminSkillCreatePayload = {
  student_id: string;
  name: string;
  category?: AdminSkillCategory;
  level?: AdminSkillLevel;
  progress?: number;
  notes?: string;
};

export type AdminSkillUpdatePayload = Partial<AdminSkillCreatePayload> & {
  id: string;
};

export const adminWellnessCategories = [
  "physical",
  "mental",
  "social",
  "emotional",
  "academic-stress",
] as const;

export type AdminWellnessCategory = (typeof adminWellnessCategories)[number];

export const adminWellnessSeverities = [
  "low",
  "moderate",
  "high",
  "critical",
] as const;

export type AdminWellnessSeverity = (typeof adminWellnessSeverities)[number];

export type AdminWellnessRecord = {
  id: string;
  student_id: string;
  category: AdminWellnessCategory;
  severity: AdminWellnessSeverity;
  title: string;
  description: string | null;
  recommendations: string | null;
  resolved: number;
  resolved_at: string | null;
  counselor_id: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
};

export type AdminWellnessFilters = {
  student_id?: string;
  category?: AdminWellnessCategory;
  severity?: AdminWellnessSeverity;
  resolved?: boolean;
};

export type AdminWellnessCreatePayload = {
  student_id: string;
  category?: AdminWellnessCategory;
  severity?: AdminWellnessSeverity;
  title: string;
  description?: string;
  recommendations?: string;
};

export type AdminWellnessUpdatePayload = Partial<AdminWellnessCreatePayload> & {
  id: string;
};

export const adminStudyPlanStatuses = [
  "active",
  "completed",
  "paused",
  "archived",
] as const;

export type AdminStudyPlanStatus = (typeof adminStudyPlanStatuses)[number];

export type AdminStudyPlan = {
  id: string;
  student_id: string;
  title: string;
  description: string | null;
  goals: string;
  schedule_json: string;
  ai_feedback: string | null;
  status: AdminStudyPlanStatus;
  progress: number;
  start_date: string;
  end_date: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
};

export type AdminStudyPlanFilters = {
  student_id?: string;
  status?: AdminStudyPlanStatus;
};

export type AdminStudyPlanCreatePayload = {
  student_id: string;
  title: string;
  description?: string;
  goals: string;
  start_date: string;
  end_date?: string;
};

export type AdminStudyPlanUpdatePayload =
  Partial<AdminStudyPlanCreatePayload> & {
    id: string;
  };

export type AdminStudyPlanProgressPayload = {
  id: string;
  progress?: number;
  status?: AdminStudyPlanStatus;
};

export type AdminStudyPlanGeneratePayload = {
  student_id: string;
  subject: string;
  goals: string;
  duration_weeks: number;
};

export type AdminSkillListResponse =
  AdminStudentGrowthSuccessResponse<AdminSkill[]>;
export type AdminSkillResponse = AdminStudentGrowthSuccessResponse<AdminSkill>;
export type AdminSkillDeleteResponse =
  AdminStudentGrowthSuccessResponse<AdminStudentGrowthDeleteResult>;

export type AdminWellnessListResponse =
  AdminStudentGrowthSuccessResponse<AdminWellnessRecord[]>;
export type AdminWellnessResponse =
  AdminStudentGrowthSuccessResponse<AdminWellnessRecord>;
export type AdminWellnessDeleteResponse =
  AdminStudentGrowthSuccessResponse<AdminStudentGrowthDeleteResult>;

export type AdminStudyPlanListResponse =
  AdminStudentGrowthSuccessResponse<AdminStudyPlan[]>;
export type AdminStudyPlanResponse =
  AdminStudentGrowthSuccessResponse<AdminStudyPlan>;
export type AdminStudyPlanDeleteResponse =
  AdminStudentGrowthSuccessResponse<AdminStudentGrowthDeleteResult>;
