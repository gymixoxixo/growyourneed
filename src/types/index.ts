// ═══════════════════════════════════════════════════════════════
// EduFlow Pro — Shared TypeScript Types
// ═══════════════════════════════════════════════════════════════

// ── Base ────────────────────────────────────────────
import type { AdminAttendanceCreatePayload } from "../../shared/admin-attendance";
import type {
  AdminKpi,
  AdminKpiCreatePayload,
  AdminKpiUpdatePayload,
  AdminMilestone,
  AdminMilestoneCreatePayload,
  AdminMilestoneStatus,
  AdminMilestoneUpdatePayload,
  AdminObjective,
  AdminObjectiveCreatePayload,
  AdminObjectiveStatus,
  AdminObjectiveUpdatePayload,
} from "../../shared/admin-strategic-goals";

export interface BaseEntity {
  id: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

// ── Users & Auth ────────────────────────────────────
export type UserRole =
  | "provider"
  | "admin"
  | "teacher"
  | "parent"
  | "student"
  | "staff"
  | "individual";

export interface User extends BaseEntity {
  email: string;
  password?: string;
  role: UserRole;
  name: string | null;
  phone: string | null;
  avatar_url?: string | null;
  is_super_admin?: number;
  individual_account_id?: string | null;
}

export type {
  AdminSchoolUserCreatePayload as CreateUserPayload,
  AdminSchoolUserListParams as UserListParams,
  AdminSchoolUserRole,
  AdminSchoolUserUpdatePayload as UpdateUserPayload,
} from "../../shared/admin-users";

// ── Students ────────────────────────────────────────
export type {
  AdminStudent as Student,
  AdminStudentCreatePayload as CreateStudentPayload,
  AdminStudentStatus as StudentStatus,
  AdminStudentUpdatePayload as UpdateStudentPayload,
} from "../../shared/admin-students";

// ── Courses ─────────────────────────────────────────
export type {
  AdminCourse as Course,
  AdminCourseCreatePayload as CreateCoursePayload,
  AdminCourseStatus as CourseStatus,
  AdminCourseUpdatePayload as UpdateCoursePayload,
} from "../../shared/admin-course-schedule";

// ── Classes ─────────────────────────────────────────
export type {
  AdminClassRecord as ClassRecord,
  AdminClassCreatePayload as CreateClassPayload,
  AdminClassUpdatePayload as UpdateClassPayload,
} from "../../shared/admin-classes";

// ── Assignments ─────────────────────────────────────
export type {
  AdminAssignmentStatus as AssignmentStatus,
  AdminAssignmentRecord as Assignment,
  AdminAssignmentCreatePayload as CreateAssignmentPayload,
  AdminAssignmentUpdatePayload as UpdateAssignmentPayload,
} from "../../shared/admin-assignments";

// ── Grades ──────────────────────────────────────────
export type {
  AdminGradePublishStatus as GradePublishStatus,
  AdminGradeRecord as Grade,
  AdminGradeCreatePayload as CreateGradePayload,
  AdminGradeUpdatePayload as UpdateGradePayload,
} from "../../shared/admin-grades";

// ── Attendance ──────────────────────────────────────
export type {
  AdminAttendanceStatus as AttendanceStatus,
  AdminAttendanceRecord as AttendanceRecord,
  AdminAttendanceCreatePayload as CreateAttendancePayload,
} from "../../shared/admin-attendance";

export interface UpdateAttendancePayload
  extends Partial<AdminAttendanceCreatePayload> {
  id: string;
}

// ── Invoices ────────────────────────────────────────
export type {
  AdminInvoiceCreatePayload as CreateInvoicePayload,
  AdminInvoice as Invoice,
  AdminInvoiceStatus as InvoiceStatus,
  AdminInvoiceType as InvoiceType,
  AdminInvoiceUpdatePayload as UpdateInvoicePayload,
} from "../../shared/admin-invoices";

// ── Budget ──────────────────────────────────────────
export type {
  AdminBudgetCreatePayload as CreateBudgetPayload,
  AdminBudgetRecord as Budget,
  AdminBudgetStatus as BudgetStatus,
  AdminBudgetUpdatePayload as UpdateBudgetPayload,
} from "../../shared/admin-budget";

// ── Payroll ─────────────────────────────────────────
export type {
  AdminPayrollCreatePayload as CreatePayrollPayload,
  AdminPayrollRecord as Payroll,
  AdminPayrollStatus as PayrollStatus,
  AdminPayrollUpdatePayload as UpdatePayrollPayload,
} from "../../shared/admin-payroll";

// ── Leave Requests ──────────────────────────────────
export type {
  AdminLeaveCreatePayload as CreateLeavePayload,
  AdminLeaveRequest as LeaveRequest,
  AdminLeaveStatus as LeaveStatus,
  AdminLeaveType as LeaveType,
  AdminLeaveUpdatePayload as UpdateLeavePayload,
} from "../../shared/admin-leave";

// ── Recruitment ─────────────────────────────────────
export type {
  AdminRecruitmentCreatePayload as CreateRecruitmentPayload,
  AdminRecruitmentPosting as Recruitment,
  AdminRecruitmentStatus as RecruitmentStatus,
  AdminRecruitmentUpdatePayload as UpdateRecruitmentPayload,
} from "../../shared/admin-recruitment";

// ── Announcements ───────────────────────────────────
export type AnnouncementAudience =
  | "all"
  | "teachers"
  | "parents"
  | "students"
  | "staff";
export type AnnouncementPriority = "low" | "normal" | "high" | "urgent";
export type AnnouncementStatus = "draft" | "published" | "archived" | "sent";

export interface Announcement extends BaseEntity {
  title: string;
  content: string;
  target_audience: AnnouncementAudience;
  priority: AnnouncementPriority;
  status: AnnouncementStatus;
  expires_at: string | null;
}

export interface CreateAnnouncementPayload {
  title: string;
  content: string;
  target_audience?: AnnouncementAudience;
  priority?: AnnouncementPriority;
  status?: AnnouncementStatus;
  expires_at?: string;
}

export interface UpdateAnnouncementPayload extends Partial<CreateAnnouncementPayload> {
  id: string;
}

// ── Facilities ──────────────────────────────────────
export type {
  AdminFacilityStatus as FacilityStatus,
  AdminFacility as Facility,
  AdminFacilityCreatePayload as CreateFacilityPayload,
  AdminFacilityUpdatePayload as UpdateFacilityPayload,
} from "../../shared/admin-physical-ops";

// ── Buildings ───────────────────────────────────────
export type {
  AdminBuildingType as BuildingType,
  AdminBuildingStatus as BuildingStatus,
  AdminBuilding as Building,
  AdminBuildingCreatePayload as CreateBuildingPayload,
  AdminBuildingUpdatePayload as UpdateBuildingPayload,
  AdminFacilityDetailItem as FacilityDetailItem,
} from "../../shared/admin-physical-ops";

// ── Transportation ──────────────────────────────────
export type {
  AdminTransportationAssignment as TransportationAssignment,
  AdminTransportationAssignmentCreatePayload as CreateTransportationAssignmentPayload,
  AdminTransportationAssignmentStatus as TransportationAssignmentStatus,
  AdminTransportationAssignmentUpdatePayload as UpdateTransportationAssignmentPayload,
  AdminTransportationLocationPayload as UpdateTransportationLocationPayload,
  AdminTransportationRoute as Transportation,
  AdminTransportationRouteCreatePayload as CreateTransportationPayload,
  AdminTransportationRouteFilters as TransportationFilters,
  AdminTransportationRouteUpdatePayload as UpdateTransportationPayload,
  AdminTransportationStatus as TransportationStatus,
} from "../../shared/admin-transportation";

// ── Inventory ───────────────────────────────────────
export type {
  AdminInventoryStatus as InventoryStatus,
  AdminInventoryItem as InventoryItem,
  AdminInventoryCreatePayload as CreateInventoryPayload,
  AdminInventoryUpdatePayload as UpdateInventoryPayload,
} from "../../shared/admin-physical-ops";

// ── Documents ───────────────────────────────────────
export type {
  DocumentCreatePayload as CreateDocumentPayload,
  DocumentRecord as Document,
  DocumentStatus,
  DocumentUpdatePayload as UpdateDocumentPayload,
} from "../../shared/documents";

// ── Inquiries ───────────────────────────────────────
export type {
  AdminInquiryStatus as InquiryStatus,
  AdminInquiry as Inquiry,
  AdminInquiryCreatePayload as CreateInquiryPayload,
  AdminInquiryUpdatePayload as UpdateInquiryPayload,
} from "../../shared/admin-inquiries";

// ── Applications ────────────────────────────────────
export type ApplicationStatus =
  | "submitted"
  | "reviewing"
  | "interview"
  | "accepted"
  | "rejected"
  | "waitlisted";

export interface Application extends BaseEntity {
  student_name: string;
  parent_name: string;
  email: string;
  phone: string | null;
  grade_applying_for: string | null;
  status: ApplicationStatus;
  notes: string | null;
}

export interface CreateApplicationPayload {
  student_name: string;
  parent_name: string;
  email: string;
  phone?: string;
  grade_applying_for?: string;
  notes?: string;
}

export interface UpdateApplicationPayload extends CreateApplicationPayload {
  id: string;
}

// ── Certificates ────────────────────────────────────
export type CertificateStatus =
  | "pending"
  | "issued"
  | "active"
  | "revoked"
  | "expired";

export interface Certificate extends BaseEntity {
  student_id: string;
  title: string;
  type: string;
  issue_date: string;
  expiry_date: string | null;
  status: CertificateStatus;
}

export interface CreateCertificatePayload {
  student_id: string;
  title: string;
  type?: string;
  issue_date: string;
  expiry_date?: string;
  status?: CertificateStatus;
}

export interface UpdateCertificatePayload extends Partial<CreateCertificatePayload> {
  id: string;
}

// ── Badges ──────────────────────────────────────────
export interface Badge extends BaseEntity {
  name: string;
  description: string | null;
  icon: string | null;
  criteria: string | null;
}

export interface CreateBadgePayload {
  name: string;
  description?: string;
  icon?: string;
  criteria?: string;
}

export interface UpdateBadgePayload extends Partial<CreateBadgePayload> {
  id: string;
}

// ── Objectives ──────────────────────────────────────
export type ObjectiveStatus = AdminObjectiveStatus;
export type Objective = AdminObjective;
export type CreateObjectivePayload = AdminObjectiveCreatePayload;
export type UpdateObjectivePayload = AdminObjectiveUpdatePayload;

// ── KPIs ────────────────────────────────────────────
export type KPI = AdminKpi;
export type CreateKPIPayload = AdminKpiCreatePayload;
export type UpdateKPIPayload = AdminKpiUpdatePayload;

// ── Milestones ──────────────────────────────────────
export type MilestoneStatus = AdminMilestoneStatus;
export type Milestone = AdminMilestone;
export type CreateMilestonePayload = AdminMilestoneCreatePayload;
export type UpdateMilestonePayload = AdminMilestoneUpdatePayload;

// ── Messages ────────────────────────────────────────
export interface Message extends BaseEntity {
  sender_id: string;
  receiver_id: string;
  recipient_id: string;
  subject: string | null;
  content: string;
  read: number;
  sender_name?: string | null;
  sender_email?: string | null;
  receiver_name?: string | null;
}

export interface CreateMessagePayload {
  receiver_id: string;
  recipient_id?: string;
  subject?: string;
  content: string;
}

export interface UpdateMessagePayload {
  id: string;
  subject?: string;
  content?: string;
}

// ── Schedule ────────────────────────────────────────
export type {
  AdminScheduleCreatePayload as CreateSchedulePayload,
  AdminScheduleDay as DayOfWeek,
  AdminScheduleEntry as ScheduleEntry,
  AdminScheduleUpdatePayload as UpdateSchedulePayload,
} from "../../shared/admin-course-schedule";

// ── Enrollments ─────────────────────────────────────
export type EnrollmentStatus = "active" | "completed" | "dropped" | "suspended";

export interface Enrollment extends BaseEntity {
  student_id: string;
  course_id: string;
  enrollment_date: string;
  status: EnrollmentStatus;
  notes: string | null;
}

// ── Invitations ─────────────────────────────────────
export type {
  AdminInvitation as Invitation,
  AdminInvitationCreatePayload as CreateInvitationPayload,
  AdminInvitationStatus as InvitationStatus,
} from "../../shared/admin-users";

// ── Custom Reports ──────────────────────────────────
export interface CustomReport extends BaseEntity {
  name: string;
  type: string;
  author: string | null;
}

// ── Audit Logs ──────────────────────────────────────
export interface AuditLog {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: string | null;
  ip_address: string | null;
  school_id: string;
  created_at: string;
  user_name?: string | null;
}

// ── Approvals ───────────────────────────────────────
export type { AdminApproval as Approval } from "../../shared/admin-approvals";

// ── Settings ────────────────────────────────────────
export interface GeneralSettings {
  school_name: string;
  contact_email: string;
  phone_number: string;
  address: string;
  academic_year: string;
}

export interface SecuritySettings {
  two_factor_enabled: boolean;
  password_expiry_days: number;
  session_timeout_minutes: number;
}

export interface LocalizationSettings {
  timezone: string;
  date_format: string;
  currency: string;
  language: string;
}

// ── Analytics & Metrics ─────────────────────────────
export interface AnalyticsData {
  userEngagement: number;
  conversionRate: number;
  bounceRate: number;
  topSources: Array<{ source: string; visitors: number; percentage: number }>;
}

export interface MetricsData {
  cpuUsage: number;
  memoryUsage: number;
  networkTraffic: number;
  latency: number;
  uptime: number;
  errorRate: number;
}

// ═══════════════════════════════════════════════════════════════
// NEW FEATURES — Skills, Wellness, Study Plans, Collaboration
// ═══════════════════════════════════════════════════════════════

// ── Skills ──────────────────────────────────────────
export type {
  AdminSkill as Skill,
  AdminSkillCategory as SkillCategory,
  AdminSkillCreatePayload as CreateSkillPayload,
  AdminSkillLevel as SkillLevel,
  AdminSkillUpdatePayload as UpdateSkillPayload,
} from "../../shared/admin-student-growth";

// ── Wellness ────────────────────────────────────────
export type {
  AdminWellnessCategory as WellnessCategory,
  AdminWellnessCreatePayload as CreateWellnessPayload,
  AdminWellnessRecord as WellnessRecord,
  AdminWellnessSeverity as WellnessSeverity,
  AdminWellnessUpdatePayload as UpdateWellnessPayload,
} from "../../shared/admin-student-growth";

// ── Study Plans (AI-generated) ──────────────────────
export type {
  AdminStudyPlan as StudyPlan,
  AdminStudyPlanCreatePayload as CreateStudyPlanPayload,
  AdminStudyPlanGeneratePayload as GenerateStudyPlanPayload,
  AdminStudyPlanProgressPayload as StudyPlanProgressPayload,
  AdminStudyPlanStatus as StudyPlanStatus,
  AdminStudyPlanUpdatePayload as UpdateStudyPlanPayload,
} from "../../shared/admin-student-growth";

// ── Collaboration ───────────────────────────────────
export type CollaborationStatus = "active" | "archived" | "closed";

export interface CollaborationRoom extends BaseEntity {
  name: string;
  description: string | null;
  owner_id: string;
  status: CollaborationStatus;
  max_participants: number;
  participant_ids: string;
}

export interface CreateCollaborationPayload {
  name: string;
  description?: string;
  max_participants?: number;
  participant_ids?: string[];
}

export interface UpdateCollaborationPayload extends Partial<CreateCollaborationPayload> {
  id: string;
}

// ── Gamification (aggregated from badges, skills, objectives) ──
export type { AdminGamificationSummary as GamificationSummary } from "../../shared/admin-gamification";

// ── Parent-Student Communication ────────────────────
export interface ParentMessage extends Message {
  student_id: string | null;
  message_type: "general" | "academic" | "behavioral" | "attendance";
}

// ── API Response Envelope ───────────────────────────
export interface ApiResponse<T> {
  status: "success" | "error";
  data?: T;
  message?: string;
  results?: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  status: "success";
  data: T[];
  pagination: PaginationMeta;
}

// ── User List Params ────────────────────────────────
// ── Error callback type ─────────────────────────────
export interface ApiError {
  response?: {
    data?: {
      message?: string;
    };
  };
  message: string;
}

// ── Financial Reports ───────────────────────────────
export type {
  AdminAcademicReportData as AcademicReportData,
  AdminFinancialReportData as FinancialReportData,
  AdminReportAuditLog as ReportAuditLog,
  AdminReportAuditLogListData as ReportAuditLogListData,
} from "../../shared/admin-reports";

// ── Academic Overview ───────────────────────────────
export type {
  AdminAcademicOverview as AcademicOverview,
  AdminStudentAcademicRecord as StudentAcademicRecord,
} from "../../shared/admin-academics";

// ── Verified Certificate ────────────────────────────
export interface VerifiedCertificate {
  id: string;
  student_id: string;
  student_name: string | null;
  type: string;
  issue_date: string;
  expiry_date: string | null;
  status: string;
  verified: boolean;
  school_id: string;
  created_at: string;
}

export interface CertificateVerificationResult {
  certificate_id: string;
  student_name: string | null;
  type: string;
  issue_date: string;
  expiry_date: string | null;
  verified: boolean;
  verification_status: "valid" | "expired_or_revoked";
}

// ── Enrollment with joins ───────────────────────────
export interface EnrollmentWithDetails extends Enrollment {
  student_name: string | null;
  course_name: string | null;
}

export interface CreateEnrollmentPayload {
  student_id: string;
  course_id: string;
  enrollment_date?: string;
}

// ── Visitors ────────────────────────────────────────
export type VisitorStatus = "checked-in" | "checked-out" | "expected";

export interface Visitor extends BaseEntity {
  name: string;
  email: string | null;
  phone: string | null;
  purpose: string | null;
  host_name: string | null;
  check_in: string | null;
  check_out: string | null;
  status: VisitorStatus;
}

// ── Exams ───────────────────────────────────────────
export type ExamStatus =
  | "scheduled"
  | "ongoing"
  | "completed"
  | "cancelled"
  | "postponed";
export type ExamResultPublishStatus = "draft" | "published" | "withheld";

export interface Exam extends BaseEntity {
  title: string;
  course_id: string | null;
  exam_type: "midterm" | "final" | "quiz" | "practical" | "mock";
  date: string;
  start_time: string;
  end_time: string;
  room: string | null;
  max_marks: number | null;
  passing_marks: number | null;
  instructions: string | null;
  invigilator_id: string | null;
  status: ExamStatus;
}

export interface ExamResult extends BaseEntity {
  exam_id: string;
  student_id: string;
  marks_obtained: number | null;
  grade: string | null;
  remarks: string | null;
  status: "pending" | "graded" | "absent" | "disqualified";
  publish_status: ExamResultPublishStatus;
  published_at: string | null;
}

// ── Activity ────────────────────────────────────────
export interface Activity {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: string | null;
  school_id: string;
  created_at: string;
}

// ── System / Data Management ────────────────────────
export interface Backup extends BaseEntity {
  name: string;
  type: string;
  file_path: string;
  size_bytes: number;
  status: string;
}

export interface IntegrationStatus {
  name: string;
  connected: boolean;
  lastSync: string;
}

// ── Certificate Templates ───────────────────────────
export interface CertificateTemplate extends BaseEntity {
  name: string;
  type: string | null;
  description: string | null;
  content: string | null;
}

// ── Search Result ───────────────────────────────────
export interface SearchResultItem {
  id: string;
  type: string;
  name: string;
  email?: string | null;
  path?: string;
  description?: string;
}

export * from "./individual";
export * from "./platform";
