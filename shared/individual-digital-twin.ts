export const individualTwinScoreIds = [
  "focus",
  "growth",
  "consistency",
  "achievement",
  "engagement",
] as const;

export type IndividualTwinScoreId = (typeof individualTwinScoreIds)[number];

export const individualTwinScoreStatuses = [
  "strong",
  "steady",
  "attention",
  "critical",
] as const;

export type IndividualTwinScoreStatus =
  (typeof individualTwinScoreStatuses)[number];

export const individualTwinPredictionIds = [
  "dropout_risk",
  "goal_completion_probability",
  "best_learning_time",
] as const;

export type IndividualTwinPredictionId =
  (typeof individualTwinPredictionIds)[number];

export const individualTwinPredictionUnits = [
  "percent",
  "time_window",
] as const;

export type IndividualTwinPredictionUnit =
  (typeof individualTwinPredictionUnits)[number];

export const individualTwinRecommendationPriorities = [
  "critical",
  "high",
  "medium",
  "low",
] as const;

export type IndividualTwinRecommendationPriority =
  (typeof individualTwinRecommendationPriorities)[number];

export const individualTwinRecommendationCategories = [
  "ai",
  "knowledge",
  "finance",
  "support",
  "engagement",
  "account",
] as const;

export type IndividualTwinRecommendationCategory =
  (typeof individualTwinRecommendationCategories)[number];

export interface IndividualTwinSignals {
  active_days_7d: number;
  audit_events_7d: number;
  audit_events_30d: number;
  analytics_events_30d: number;
  documents_total: number;
  documents_updated_7d: number;
  conversations_total: number;
  conversations_updated_7d: number;
  chat_messages_7d: number;
  training_sources_total: number;
  training_jobs_total: number;
  training_jobs_completed: number;
  open_support_tickets: number;
  resolved_support_tickets_30d: number;
  unread_notifications: number;
  finance_invoices_total: number;
  finance_invoices_paid_30d: number;
  finance_outstanding_total: number;
}

export interface IndividualTwinScore {
  id: IndividualTwinScoreId;
  label: string;
  value: number;
  status: IndividualTwinScoreStatus;
  description: string;
  drivers: string[];
}

export interface IndividualTwinPrediction {
  id: IndividualTwinPredictionId;
  label: string;
  value: string;
  score: number;
  unit: IndividualTwinPredictionUnit;
  status: IndividualTwinScoreStatus;
  description: string;
  basis: string[];
}

export interface IndividualTwinRecommendation {
  id: string;
  title: string;
  description: string;
  priority: IndividualTwinRecommendationPriority;
  category: IndividualTwinRecommendationCategory;
  route: string;
  action_label: string;
  reason: string;
}

export interface IndividualTwinTodayItem {
  id: string;
  title: string;
  description: string;
  metric_label: string;
  metric_value: string;
  route: string;
  priority: IndividualTwinRecommendationPriority;
}

export interface IndividualTwinTimelineItem {
  id: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: string | null;
  created_at: string;
}

export interface IndividualDigitalTwinData {
  generated_at: string;
  window_days: number;
  signals: IndividualTwinSignals;
  scores: IndividualTwinScore[];
  predictions: IndividualTwinPrediction[];
  recommendations: IndividualTwinRecommendation[];
  today: IndividualTwinTodayItem[];
  timeline: IndividualTwinTimelineItem[];
}
