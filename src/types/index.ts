// ═══════════════════════════════════════════════════════════════
// EduFlow Pro — Shared TypeScript Types
// ═══════════════════════════════════════════════════════════════

// ── Base ────────────────────────────────────────────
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

export interface CreateUserPayload {
  email: string;
  password: string;
  role: UserRole;
  name: string;
  phone?: string;
}

export interface UpdateUserPayload {
  id: string;
  email?: string;
  role?: UserRole;
  name?: string;
  phone?: string;
}

// ── Students ────────────────────────────────────────
export type StudentStatus = "active" | "inactive" | "graduated" | "transferred";

export interface Student extends BaseEntity {
  name: string;
  email: string | null;
  grade: string | null;
  status: StudentStatus;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
  date_of_birth: string | null;
  address: string | null;
}

export interface CreateStudentPayload {
  name: string;
  email?: string;
  grade?: string;
  status?: StudentStatus;
  parent_name?: string;
  parent_email?: string;
  parent_phone?: string;
  date_of_birth?: string;
  address?: string;
}

export interface UpdateStudentPayload extends Partial<CreateStudentPayload> {
  id: string;
}

// ── Courses ─────────────────────────────────────────
export type CourseStatus = "active" | "inactive" | "archived";

export interface Course extends BaseEntity {
  name: string;
  code: string;
  teacher_id: string | null;
  description: string | null;
  credits: number | null;
  department: string | null;
  status: CourseStatus;
}

export interface CreateCoursePayload {
  name: string;
  code: string;
  teacher_id?: string;
  description?: string;
  credits?: number;
  department?: string;
  status?: CourseStatus;
}

export interface UpdateCoursePayload extends Partial<CreateCoursePayload> {
  id: string;
}

// ── Classes ─────────────────────────────────────────
export interface ClassRecord extends BaseEntity {
  course_id: string;
  room: string | null;
  schedule: string | null;
  capacity: number | null;
  status?: string | null;
  course_name?: string | null;
}

export interface CreateClassPayload {
  course_id: string;
  room?: string;
  schedule?: string;
  capacity?: number;
}

export interface UpdateClassPayload extends Partial<CreateClassPayload> {
  id: string;
}

// ── Assignments ─────────────────────────────────────
export type AssignmentStatus = "active" | "closed" | "draft";

export interface Assignment extends BaseEntity {
  course_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  max_score: number | null;
  status: AssignmentStatus;
  course_name?: string | null;
  enrolled_student_count?: number;
  submitted_count?: number;
  pending_review_count?: number;
  graded_count?: number;
  returned_count?: number;
  late_count?: number;
  missing_submission_count?: number;
  latest_submission_at?: string | null;
}

export interface CreateAssignmentPayload {
  course_id: string;
  title: string;
  description?: string;
  due_date?: string;
  max_score?: number;
  status?: AssignmentStatus;
}

export interface UpdateAssignmentPayload extends Partial<CreateAssignmentPayload> {
  id: string;
}

// ── Grades ──────────────────────────────────────────
export interface Grade extends BaseEntity {
  student_id: string;
  course_id: string;
  grade_category_id?: string | null;
  grade: string;
  score?: number | null;
  weight?: number | null;
  semester: string | null;
  comments: string | null;
  publish_status?: "draft" | "published" | "finalized";
  published_at?: string | null;
  finalized_at?: string | null;
}

export interface CreateGradePayload {
  student_id: string;
  course_id: string;
  grade_category_id?: string;
  grade: string;
  score?: number;
  weight?: number;
  publish_status?: "draft" | "published";
  semester?: string;
  comments?: string;
}

export interface UpdateGradePayload extends Partial<CreateGradePayload> {
  id: string;
}

// ── Attendance ──────────────────────────────────────
export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export interface AttendanceRecord extends BaseEntity {
  student_id: string;
  student_name: string | null;
  date: string;
  status: AttendanceStatus;
  notes: string | null;
}

export interface CreateAttendancePayload {
  student_id: string;
  date: string;
  status: AttendanceStatus;
  notes?: string;
}

export interface UpdateAttendancePayload extends Partial<CreateAttendancePayload> {
  id: string;
}

// ── Invoices ────────────────────────────────────────
export type InvoiceType = "sent" | "received";
export type InvoiceStatus = "paid" | "pending" | "overdue" | "cancelled";

export interface Invoice extends BaseEntity {
  invoice_number: string;
  type: InvoiceType;
  student_id: string | null;
  student_name: string | null;
  vendor_name: string | null;
  amount: number;
  status: InvoiceStatus;
  due_date: string;
  description: string | null;
}

export interface CreateInvoicePayload {
  type: InvoiceType;
  student_id?: string;
  vendor_name?: string;
  amount: number;
  due_date: string;
  status?: InvoiceStatus;
  description?: string;
}

// ── Budget ──────────────────────────────────────────
export type BudgetStatus = "active" | "closed" | "frozen" | "pending";

export interface Budget extends BaseEntity {
  department: string;
  category: string | null;
  allocated: number;
  spent: number;
  fiscal_year: string;
  status: BudgetStatus;
}

export interface CreateBudgetPayload {
  department: string;
  category?: string;
  allocated: number;
  spent?: number;
  fiscal_year: string;
  status?: BudgetStatus;
}

export interface UpdateBudgetPayload extends Partial<CreateBudgetPayload> {
  id: string;
}

// ── Payroll ─────────────────────────────────────────
export type PayrollStatus = "paid" | "pending" | "cancelled";

export interface Payroll extends BaseEntity {
  user_id: string;
  amount: number;
  status: PayrollStatus;
  pay_period: string;
  pay_date: string | null;
  deductions: number;
}

export interface CreatePayrollPayload {
  user_id?: string;
  employee_name?: string;
  role?: string;
  department?: string;
  amount: number;
  status?: PayrollStatus;
  pay_period: string;
  pay_date?: string;
  deductions?: number;
}

export interface UpdatePayrollPayload extends Partial<CreatePayrollPayload> {
  id: string;
}

// ── Leave Requests ──────────────────────────────────
export type LeaveType =
  | "sick"
  | "vacation"
  | "personal"
  | "maternity"
  | "other";
export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";

export interface LeaveRequest extends BaseEntity {
  user_id: string;
  type: LeaveType;
  start_date: string;
  end_date: string;
  reason: string | null;
  status: LeaveStatus;
}

export interface CreateLeavePayload {
  type: LeaveType;
  start_date: string;
  end_date: string;
  reason?: string;
}

export interface UpdateLeavePayload extends Partial<CreateLeavePayload> {
  id: string;
}

// ── Recruitment ─────────────────────────────────────
export type RecruitmentStatus = "open" | "closed" | "on-hold" | "filled";

export interface Recruitment extends BaseEntity {
  job_title: string;
  department: string | null;
  status: RecruitmentStatus;
  description: string | null;
  requirements: string | null;
  salary_range: string | null;
  deadline: string | null;
}

export interface CreateRecruitmentPayload {
  job_title: string;
  department?: string;
  status?: RecruitmentStatus;
  description?: string;
  requirements?: string;
  salary_range?: string;
  deadline?: string;
}

export interface UpdateRecruitmentPayload extends Partial<CreateRecruitmentPayload> {
  id: string;
}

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
export type FacilityStatus =
  | "available"
  | "maintenance"
  | "occupied"
  | "reserved";

export interface Facility extends BaseEntity {
  name: string;
  type: string | null;
  capacity: number | null;
  location: string | null;
  status: FacilityStatus;
}

export interface CreateFacilityPayload {
  name: string;
  type?: string;
  capacity?: number;
  location?: string;
  status?: FacilityStatus;
}

export interface UpdateFacilityPayload extends Partial<CreateFacilityPayload> {
  id: string;
}

// ── Buildings ───────────────────────────────────────
export type BuildingType =
  | "academic"
  | "administrative"
  | "residential"
  | "sports"
  | "library"
  | "laboratory"
  | "auditorium"
  | "cafeteria"
  | "other";
export type BuildingStatus =
  | "active"
  | "under_construction"
  | "renovation"
  | "decommissioned";

export interface Building extends BaseEntity {
  name: string;
  code: string | null;
  address: string | null;
  floors: number | null;
  year_built: number | null;
  area_sqft: number | null;
  building_type: BuildingType | null;
  status: BuildingStatus;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  description: string | null;
}

export interface CreateBuildingPayload {
  name: string;
  code?: string;
  address?: string;
  floors?: number;
  year_built?: number;
  area_sqft?: number;
  building_type?: BuildingType;
  status?: BuildingStatus;
  contact_name?: string;
  contact_phone?: string;
  contact_email?: string;
  description?: string;
}

export interface UpdateBuildingPayload extends Partial<CreateBuildingPayload> {
  id: string;
}

/** Discriminated union for Facilities detail panel */
export type FacilityDetailItem =
  | (Building & { _type: "building" })
  | (Facility & { _type: "space" });

// ── Transportation ──────────────────────────────────
export type TransportationStatus = "active" | "inactive" | "maintenance";
export type TransportationAssignmentStatus = "active" | "paused" | "inactive";

export interface Transportation extends BaseEntity {
  route_name: string;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_number: string | null;
  capacity: number | null;
  stops: string | null;
  current_latitude: number | null;
  current_longitude: number | null;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string | null;
  status: TransportationStatus;
}

export interface CreateTransportationPayload {
  route_name: string;
  driver_name?: string;
  driver_phone?: string;
  vehicle_number?: string;
  capacity?: number;
  stops?: string;
  status?: TransportationStatus;
}

export interface UpdateTransportationPayload extends Partial<CreateTransportationPayload> {
  id: string;
}

export interface UpdateTransportationLocationPayload {
  id: string;
  current_latitude: number;
  current_longitude: number;
  location_accuracy_meters?: number;
  location_source?: string;
  location_updated_at?: string;
}

export interface TransportationAssignment {
  assignment_id: string;
  student_id: string;
  student_name: string | null;
  transport_id: string;
  route_name: string | null;
  vehicle_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  capacity: number | null;
  stops: string | null;
  pickup_stop: string | null;
  dropoff_stop: string | null;
  pickup_time: string | null;
  dropoff_time: string | null;
  assignment_status: TransportationAssignmentStatus;
  current_latitude: number | null;
  current_longitude: number | null;
  location_accuracy_meters: number | null;
  location_source: string | null;
  location_updated_at: string | null;
  status: TransportationStatus | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface CreateTransportationAssignmentPayload {
  student_id: string;
  transport_id: string;
  pickup_stop?: string;
  dropoff_stop?: string;
  pickup_time?: string;
  dropoff_time?: string;
  status?: TransportationAssignmentStatus;
}

export interface UpdateTransportationAssignmentPayload
  extends Partial<CreateTransportationAssignmentPayload> {
  assignment_id: string;
}

// ── Inventory ───────────────────────────────────────
export type InventoryStatus = "in-stock" | "low-stock" | "out-of-stock";

export interface InventoryItem extends BaseEntity {
  item_name: string;
  category: string | null;
  quantity: number;
  minimum_quantity: number;
  unit: string | null;
  location: string | null;
  status: InventoryStatus;
}

export interface CreateInventoryPayload {
  item_name: string;
  category?: string;
  quantity?: number;
  minimum_quantity?: number;
  unit?: string;
  location?: string;
  status?: InventoryStatus;
}

export interface UpdateInventoryPayload extends Partial<CreateInventoryPayload> {
  id: string;
}

// ── Documents ───────────────────────────────────────
export type DocumentStatus =
  | "pending"
  | "verified"
  | "rejected"
  | "active"
  | "archived";

export interface Document extends BaseEntity {
  title: string;
  content: string | null;
  type: string | null;
  file_url: string | null;
  uploaded_by: string | null;
  status: DocumentStatus;
}

export interface CreateDocumentPayload {
  title: string;
  content?: string;
  type?: string;
}

export interface UpdateDocumentPayload extends Partial<CreateDocumentPayload> {
  id: string;
}

// ── Inquiries ───────────────────────────────────────
export type InquiryStatus =
  | "new"
  | "pending"
  | "in-progress"
  | "responded"
  | "closed"
  | "archived";

export interface Inquiry extends BaseEntity {
  name: string;
  email: string;
  phone: string | null;
  message: string;
  status: InquiryStatus;
  source: string | null;
  grade_interested: string | null;
}

export interface CreateInquiryPayload {
  name: string;
  email: string;
  phone?: string;
  message: string;
}

export interface UpdateInquiryPayload extends Partial<CreateInquiryPayload> {
  id: string;
}

// ── Applications ────────────────────────────────────
export type ApplicationStatus =
  | "pending"
  | "reviewing"
  | "accepted"
  | "rejected";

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
export type ObjectiveStatus =
  | "active"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "on-hold";

export interface Objective extends BaseEntity {
  title: string;
  description: string | null;
  target_date: string | null;
  status: ObjectiveStatus;
  progress: number;
  owner_id: string | null;
}

export interface CreateObjectivePayload {
  title: string;
  description?: string;
  target_date?: string;
  status?: ObjectiveStatus;
  progress?: number;
  owner_id?: string;
}

export interface UpdateObjectivePayload extends Partial<CreateObjectivePayload> {
  id: string;
}

// ── KPIs ────────────────────────────────────────────
export interface KPI extends BaseEntity {
  name: string;
  value: number | null;
  target: number | null;
  unit: string | null;
  category: string | null;
}

export interface CreateKPIPayload {
  name: string;
  value?: number;
  target?: number;
  unit?: string;
  category?: string;
}

export interface UpdateKPIPayload extends Partial<CreateKPIPayload> {
  id: string;
}

// ── Milestones ──────────────────────────────────────
export type MilestoneStatus =
  | "pending"
  | "in-progress"
  | "completed"
  | "cancelled";

export interface Milestone extends BaseEntity {
  objective_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  status: MilestoneStatus;
}

export interface CreateMilestonePayload {
  objective_id?: string;
  title: string;
  description?: string;
  due_date?: string;
  status?: MilestoneStatus;
}

export interface UpdateMilestonePayload extends Partial<CreateMilestonePayload> {
  id: string;
}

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
export type DayOfWeek =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export interface ScheduleEntry extends BaseEntity {
  course_id: string | null;
  teacher_id: string | null;
  room: string | null;
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
}

export interface CreateSchedulePayload {
  course_id?: string;
  teacher_id?: string;
  room?: string;
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
}

export interface UpdateSchedulePayload extends Partial<CreateSchedulePayload> {
  id: string;
}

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
export type InvitationStatus = "pending" | "accepted" | "expired" | "revoked";

export interface Invitation extends BaseEntity {
  email: string;
  role: UserRole;
  status: InvitationStatus;
  sent_at: string;
  expires_at: string | null;
}

export interface CreateInvitationPayload {
  email: string;
  role: string;
}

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
export interface Approval {
  id: string;
  type: string;
  entity_id: string;
  status: string;
  requested_by: string;
  decided_by: string | null;
  reason: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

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
export type SkillLevel = "beginner" | "intermediate" | "advanced" | "expert";
export type SkillCategory =
  | "academic"
  | "technical"
  | "soft-skill"
  | "creative"
  | "leadership";

export interface Skill extends BaseEntity {
  student_id: string;
  name: string;
  category: SkillCategory;
  level: SkillLevel;
  progress: number;
  verified: number;
  verified_by: string | null;
  notes: string | null;
}

export interface CreateSkillPayload {
  student_id: string;
  name: string;
  category: SkillCategory;
  level?: SkillLevel;
  progress?: number;
  notes?: string;
}

export interface UpdateSkillPayload extends Partial<CreateSkillPayload> {
  id: string;
}

// ── Wellness ────────────────────────────────────────
export type WellnessCategory =
  | "physical"
  | "mental"
  | "social"
  | "emotional"
  | "academic-stress";
export type WellnessSeverity =
  | "low"
  | "medium"
  | "moderate"
  | "high"
  | "critical";

export interface WellnessRecord extends BaseEntity {
  student_id: string;
  category: WellnessCategory;
  severity: WellnessSeverity;
  title: string;
  description: string | null;
  recommendations: string | null;
  resolved: number;
  resolved_at: string | null;
  counselor_id: string | null;
}

export interface CreateWellnessPayload {
  student_id: string;
  category: WellnessCategory;
  severity?: WellnessSeverity;
  title: string;
  description?: string;
  recommendations?: string;
}

export interface UpdateWellnessPayload extends Partial<CreateWellnessPayload> {
  id: string;
}

// ── Study Plans (AI-generated) ──────────────────────
export type StudyPlanStatus =
  | "active"
  | "completed"
  | "paused"
  | "archived"
  | "draft";

export interface StudyPlan extends BaseEntity {
  student_id: string;
  title: string;
  description: string | null;
  goals: string;
  schedule_json: string;
  ai_feedback: string | null;
  status: StudyPlanStatus;
  progress: number;
  start_date: string;
  end_date: string | null;
}

export interface CreateStudyPlanPayload {
  student_id: string;
  title: string;
  description?: string;
  goals: string;
  start_date?: string;
  end_date?: string;
  status?: StudyPlanStatus;
  progress?: number;
}

export interface UpdateStudyPlanPayload extends Partial<CreateStudyPlanPayload> {
  id: string;
}

export interface GenerateStudyPlanPayload {
  student_id: string;
  subject: string;
  goals: string;
  duration_weeks: number;
}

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
export interface GamificationSummary {
  totalBadges: number;
  totalSkills: number;
  completedObjectives: number;
  overallProgress: number;
  recentBadges: Badge[];
  topSkills: Skill[];
  streakDays: number;
}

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
export interface UserListParams {
  role?: UserRole;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: "name" | "email" | "role" | "created_at";
  sortDir?: "asc" | "desc";
}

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
export interface FinancialReportData {
  invoices: Array<{ status: string; count: number; total: number }>;
  payroll: Array<{ status: string; count: number; total: number }>;
  budget: Array<{ department: string; allocated: number; spent: number }>;
}

export interface AcademicReportData {
  grade_averages: Array<{ name: string; avg_grade: number; count: number }>;
  attendance_rate: { rate: number } | null;
}

// ── Academic Overview ───────────────────────────────
export interface AcademicOverview {
  courses: Array<{
    id: string;
    name: string;
    teacher_name: string | null;
    enrolled_count: number;
  }>;
  grade_distribution: Array<{
    course_name: string;
    average_grade: number;
    total_grades: number;
  }>;
  attendance_summary: Array<{ status: string; count: number }>;
}

export interface StudentAcademicRecord {
  enrollments: Array<Enrollment & { course_name: string }>;
  grades: Array<Grade & { course_name: string }>;
  attendance: Array<{ status: string; count: number }>;
}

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
