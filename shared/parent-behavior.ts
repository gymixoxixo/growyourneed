import type {
  AdminDisciplineCategory,
  AdminDisciplineIncidentType,
  AdminDisciplineStatus,
} from "./admin-discipline";

export interface ParentBehaviorRecord {
  id: string;
  student_id: string;
  student_name: string | null;
  incident_type: AdminDisciplineIncidentType;
  category: AdminDisciplineCategory;
  title: string;
  description: string | null;
  action_taken: string | null;
  reported_by: string | null;
  reported_by_name: string | null;
  date: string;
  parent_notified: number;
  status: AdminDisciplineStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentBehaviorSummary {
  total: number;
  recent_concerns: number;
  positive_items: number;
  open_items: number;
}

export const EMPTY_PARENT_BEHAVIOR_SUMMARY: ParentBehaviorSummary = {
  total: 0,
  recent_concerns: 0,
  positive_items: 0,
  open_items: 0,
};

export interface ParentBehaviorListResponse {
  status: "success";
  data: ParentBehaviorRecord[];
  summary: ParentBehaviorSummary;
}
