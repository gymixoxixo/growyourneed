export const studentCollaborationTaskStatuses = [
  "todo",
  "in-progress",
  "done",
] as const;

export const studentCollaborationGroupMemberRoles = ["owner", "member"] as const;

export type StudentCollaborationTaskStatus =
  (typeof studentCollaborationTaskStatuses)[number];

export type StudentCollaborationGroupMemberRole =
  (typeof studentCollaborationGroupMemberRoles)[number];

export const studentCollaborationGroupNameMaxLength = 160;
export const studentCollaborationGroupDescriptionMaxLength = 1000;
export const studentCollaborationTaskTitleMaxLength = 180;
export const studentCollaborationTaskDescriptionMaxLength = 2000;

export interface StudentCollaborationGroup {
  id: string;
  name: string;
  description: string | null;
  course_id: string | null;
  course_name: string | null;
  created_by: string;
  current_member_role: StudentCollaborationGroupMemberRole | null;
  member_count: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentCollaborationTask {
  id: string;
  group_id: string;
  title: string;
  description: string | null;
  assigned_to: string | null;
  assigned_name: string | null;
  due_date: string | null;
  status: StudentCollaborationTaskStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentCollaborationGroupCreatePayload {
  name: string;
  description?: string;
  course_id?: string;
}

export interface StudentCollaborationGroupUpdatePayload {
  name?: string;
  description?: string | null;
  course_id?: string | null;
}

export interface StudentCollaborationTaskCreatePayload {
  title: string;
  description?: string;
  assigned_to?: string;
  due_date?: string;
}

export interface StudentCollaborationTaskStatusPayload {
  status: StudentCollaborationTaskStatus;
}

export interface StudentCollaborationTaskUpdatePayload {
  title?: string;
  description?: string | null;
  assigned_to?: string | null;
  due_date?: string | null;
  status?: StudentCollaborationTaskStatus;
}

export interface StudentCollaborationGroupListResponse {
  status: "success";
  data: StudentCollaborationGroup[];
}

export interface StudentCollaborationGroupResponse {
  status: "success";
  data: StudentCollaborationGroup;
}

export interface StudentCollaborationTaskListResponse {
  status: "success";
  data: StudentCollaborationTask[];
}

export interface StudentCollaborationTaskResponse {
  status: "success";
  data: StudentCollaborationTask;
}

export interface StudentCollaborationMutationResponse {
  status: "success";
  data: StudentCollaborationGroup | StudentCollaborationTask;
}

export interface StudentCollaborationEmptyResponse {
  status: "success";
  data: null;
}
