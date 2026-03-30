import { z } from "zod";

// ── Auth ────────────────────────────────────────────
export const loginSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(6),
    newPassword: z.string().min(6, "Password must be at least 6 characters"),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(1, "Token is required"),
    newPassword: z.string().min(6, "Password must be at least 6 characters"),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, "Refresh token is required"),
  }),
});

export const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short").max(120),
    email: z.string().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
  }),
});

// ── Users ───────────────────────────────────────────
export const userSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    role: z.enum(["teacher", "parent", "student"]),
    name: z.string().min(2, "Name is too short"),
    phone: z.string().optional(),
  }),
});

export const updateUserSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address").optional(),
    role: z.enum(["teacher", "parent", "student"]).optional(),
    name: z.string().min(2).optional(),
    phone: z.string().optional(),
  }),
});

export const userListQuerySchema = z.object({
  query: z.object({
    role: z.enum(["admin", "teacher", "parent", "student", "staff"]).optional(),
    search: z.string().max(100).optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(25),
    sortBy: z
      .enum(["name", "email", "role", "created_at"])
      .optional()
      .default("created_at"),
    sortDir: z.enum(["asc", "desc"]).optional().default("desc"),
  }),
});

export const resetUserPasswordSchema = z.object({
  body: z.object({
    newPassword: z.string().min(6, "Password must be at least 6 characters"),
  }),
});

// ── Students ────────────────────────────────────────
export const studentSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short"),
    email: z.string().email("Invalid email address").optional(),
    grade: z.string().optional(),
    status: z
      .enum(["active", "inactive", "graduated", "transferred"])
      .optional(),
    parent_name: z.string().optional(),
    parent_email: z.string().email().optional(),
    parent_phone: z.string().optional(),
    date_of_birth: z.string().optional(),
    address: z.string().optional(),
  }),
});

// ── Courses ─────────────────────────────────────────
export const courseSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Course name is too short"),
    code: z.string().min(2, "Course code is too short"),
    teacher_id: z.string().uuid().optional(),
    description: z.string().optional(),
    credits: z.number().int().min(0).optional(),
    status: z.enum(["active", "inactive", "archived"]).optional(),
  }),
});

// ── Classes ─────────────────────────────────────────
export const classSchema = z.object({
  body: z.object({
    course_id: z.string().uuid("Invalid course ID"),
    room: z.string().optional(),
    schedule: z.string().optional(),
    capacity: z.number().int().positive().optional(),
  }),
});

// ── Assignments ─────────────────────────────────────
export const assignmentSchema = z.object({
  body: z.object({
    course_id: z.string().uuid("Invalid course ID"),
    title: z.string().min(2, "Title is too short"),
    description: z.string().optional(),
    due_date: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid date format",
      })
      .optional(),
    max_score: z.number().positive().optional(),
    status: z.enum(["active", "closed", "draft"]).optional(),
  }),
});

// ── Grades ──────────────────────────────────────────
export const gradeSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    course_id: z.string().uuid("Invalid course ID"),
    grade: z.string().min(1, "Grade is required"),
    score: z.number().min(0).max(100).optional(),
    semester: z.string().optional(),
    comments: z.string().optional(),
  }),
});

// ── Attendance ──────────────────────────────────────
export const attendanceSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    }),
    status: z.enum(["present", "absent", "late", "excused"]),
    notes: z.string().optional(),
  }),
});

// ── Invoices ────────────────────────────────────────
export const invoiceSchema = z.object({
  body: z.object({
    type: z.enum(["sent", "received"]).optional(),
    student_id: z.string().min(1, "Student ID is required").optional(),
    vendor_name: z.string().min(1, "Vendor name is required").optional(),
    amount: z.number().positive("Amount must be positive"),
    due_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    }),
    status: z.enum(["paid", "pending", "overdue", "cancelled"]).optional(),
    description: z.string().max(500).optional(),
  }),
});

// ── Budget ──────────────────────────────────────────
export const budgetSchema = z.object({
  body: z.object({
    department: z.string().min(2, "Department is required"),
    category: z.string().optional(),
    allocated: z.number().min(0, "Allocated amount must be non-negative"),
    spent: z.number().min(0).optional(),
    fiscal_year: z.string().min(4, "Fiscal year is required"),
    status: z.enum(["active", "closed", "frozen"]).optional(),
  }),
});

// ── Payroll ─────────────────────────────────────────
export const payrollSchema = z.object({
  body: z.object({
    user_id: z.string().uuid("Invalid user ID"),
    amount: z.number().positive("Amount must be positive"),
    status: z.enum(["paid", "pending", "cancelled"]).optional(),
    pay_period: z.string().min(1, "Pay period is required"),
    pay_date: z.string().optional(),
    deductions: z.number().min(0).optional(),
  }),
});

// ── Leave Requests ──────────────────────────────────
export const leaveSchema = z.object({
  body: z.object({
    type: z.enum(["sick", "vacation", "personal", "maternity", "other"]),
    start_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid start date",
    }),
    end_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid end date",
    }),
    reason: z.string().optional(),
  }),
});

// ── Recruitment ─────────────────────────────────────
export const recruitmentSchema = z.object({
  body: z.object({
    job_title: z.string().min(2, "Job title is too short"),
    department: z.string().optional(),
    status: z.enum(["open", "closed", "on-hold", "filled"]).optional(),
    description: z.string().optional(),
    requirements: z.string().optional(),
    salary_range: z.string().optional(),
    deadline: z.string().optional(),
  }),
});

// ── Announcements ───────────────────────────────────
export const announcementSchema = z.object({
  body: z.object({
    title: z.string().min(2, "Title is too short"),
    content: z.string().min(1, "Content is required"),
    target_audience: z
      .enum(["all", "teachers", "parents", "students", "staff"])
      .optional(),
    priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
    expires_at: z.string().optional(),
  }),
});

// ── Facilities ──────────────────────────────────────
export const facilitySchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short"),
    type: z.string().optional(),
    capacity: z.number().int().min(0).optional(),
    location: z.string().optional(),
    status: z
      .enum(["available", "maintenance", "occupied", "reserved"])
      .optional(),
  }),
});

// ── Buildings ───────────────────────────────────────
export const buildingSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Building name is too short").max(100),
    code: z.string().max(20).optional(),
    address: z.string().max(255).optional(),
    floors: z.number().int().min(1).max(200).optional(),
    year_built: z
      .number()
      .int()
      .min(1800)
      .max(new Date().getFullYear() + 5)
      .optional(),
    area_sqft: z.number().min(0).optional(),
    building_type: z
      .enum([
        "academic",
        "administrative",
        "residential",
        "sports",
        "library",
        "laboratory",
        "auditorium",
        "cafeteria",
        "other",
      ])
      .optional(),
    status: z
      .enum(["active", "under_construction", "renovation", "decommissioned"])
      .optional(),
    contact_name: z.string().max(100).optional(),
    contact_phone: z.string().max(20).optional(),
    contact_email: z.string().email().optional().or(z.literal("")),
    description: z.string().max(500).optional(),
  }),
});

// ── Transportation ──────────────────────────────────
export const transportationSchema = z.object({
  body: z.object({
    route_name: z.string().min(2, "Route name is too short"),
    driver_name: z.string().optional(),
    vehicle_number: z.string().optional(),
    capacity: z.number().int().min(0).optional(),
    status: z.enum(["active", "inactive", "maintenance"]).optional(),
  }),
});

// ── Inventory ───────────────────────────────────────
export const inventorySchema = z.object({
  body: z.object({
    item_name: z.string().min(2, "Item name is too short"),
    category: z.string().optional(),
    quantity: z.number().int().min(0).optional(),
    minimum_quantity: z.number().int().min(0).optional(),
    unit: z.string().optional(),
    location: z.string().optional(),
    status: z.enum(["in-stock", "low-stock", "out-of-stock"]).optional(),
  }),
});

// ── Applications ────────────────────────────────────
export const applicationSchema = z.object({
  body: z.object({
    student_name: z.string().min(2, "Student name is too short"),
    parent_name: z.string().min(2, "Parent name is too short"),
    email: z.string().email("Invalid email address"),
    phone: z.string().optional(),
    grade_applying_for: z.string().optional(),
    notes: z.string().optional(),
  }),
});

// ── Inquiries ───────────────────────────────────────
export const inquirySchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short"),
    email: z.string().email("Invalid email address"),
    phone: z.string().optional(),
    message: z.string().min(1, "Message is required"),
  }),
});

// ── Certificates ────────────────────────────────────
export const certificateSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    title: z.string().min(2, "Title is too short"),
    type: z.string().optional(),
    issue_date: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), { message: "Invalid date" }),
    expiry_date: z.string().optional(),
    status: z.enum(["active", "revoked", "expired"]).optional(),
  }),
});

// ── Badges ──────────────────────────────────────────
export const badgeSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short"),
    description: z.string().optional(),
    icon: z.string().optional(),
    criteria: z.string().optional(),
  }),
});

// ── Objectives ──────────────────────────────────────
export const objectiveSchema = z.object({
  body: z.object({
    title: z.string().min(2, "Title is too short"),
    description: z.string().optional(),
    target_date: z.string().optional(),
    status: z.enum(["active", "completed", "cancelled", "on-hold"]).optional(),
    progress: z.number().min(0).max(100).optional(),
    owner_id: z.string().uuid().optional(),
  }),
});

// ── KPIs ────────────────────────────────────────────
export const kpiSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short"),
    value: z.number().optional(),
    target: z.number().optional(),
    unit: z.string().optional(),
    category: z.string().optional(),
  }),
});

// ── Milestones ──────────────────────────────────────
export const milestoneSchema = z.object({
  body: z.object({
    objective_id: z.string().uuid().optional(),
    title: z.string().min(2, "Title is too short"),
    description: z.string().optional(),
    due_date: z.string().optional(),
    status: z
      .enum(["pending", "in-progress", "completed", "cancelled"])
      .optional(),
  }),
});

// ── Messages ────────────────────────────────────────
export const messageSchema = z.object({
  body: z.object({
    receiver_id: z.string().uuid("Invalid receiver ID"),
    subject: z.string().optional(),
    content: z.string().min(1, "Message content is required"),
  }),
});

// ── Documents ───────────────────────────────────────
export const documentSchema = z.object({
  body: z.object({
    title: z.string().min(2, "Title is too short"),
    content: z.string().optional(),
    type: z.string().optional(),
  }),
});

// ── Schedule ────────────────────────────────────────
export const scheduleSchema = z.object({
  body: z.object({
    course_id: z.string().uuid().optional(),
    teacher_id: z.string().uuid().optional(),
    room: z.string().optional(),
    day_of_week: z.enum([
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
      "sunday",
    ]),
    start_time: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format"),
    end_time: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format"),
  }),
});

// ── Enrollment ──────────────────────────────────────
export const enrollmentSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    course_id: z.string().uuid("Invalid course ID"),
    enrollment_date: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid date format",
      })
      .optional(),
  }),
});

// ── Settings ────────────────────────────────────────
export const settingsSchema = z.object({
  body: z.record(z.string()),
});

// ── Approvals ───────────────────────────────────────
export const approvalSchema = z.object({
  body: z.object({
    decision: z.enum(["approved", "rejected"], {
      required_error: "Decision must be approved or rejected",
    }),
    reason: z.string().optional(),
  }),
});

// ── Grading Bulk ────────────────────────────────────
export const gradingBulkSchema = z.object({
  body: z.object({
    course_id: z.string().uuid("Invalid course ID"),
    semester: z.string().optional(),
    grades: z
      .array(
        z.object({
          student_id: z.string().uuid("Invalid student ID"),
          grade: z.string().min(1, "Grade is required"),
          comments: z.string().optional(),
        }),
      )
      .min(1, "At least one grade entry is required"),
  }),
});

// ── Audit Log ───────────────────────────────────────
export const auditLogSchema = z.object({
  body: z.object({
    action: z.string().min(1, "Action is required"),
    entity_type: z.string().optional(),
    entity_id: z.string().optional(),
    details: z.string().optional(),
  }),
});

// ── Skills ──────────────────────────────────────────
export const skillSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    name: z.string().min(2, "Skill name is too short"),
    category: z
      .enum(["academic", "technical", "soft-skill", "creative", "leadership"])
      .optional(),
    level: z
      .enum(["beginner", "intermediate", "advanced", "expert"])
      .optional(),
    progress: z.number().min(0).max(100).optional(),
    notes: z.string().optional(),
  }),
});

// ── Wellness ────────────────────────────────────────
export const wellnessSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    category: z
      .enum(["physical", "mental", "social", "emotional", "academic-stress"])
      .optional(),
    severity: z.enum(["low", "moderate", "high", "critical"]).optional(),
    title: z.string().min(2, "Title is too short"),
    description: z.string().optional(),
    recommendations: z.string().optional(),
  }),
});

// ── Study Plans ─────────────────────────────────────
export const studyPlanSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    title: z.string().min(2, "Title is too short"),
    description: z.string().optional(),
    goals: z.string().min(1, "Goals are required"),
    start_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid start date",
    }),
    end_date: z.string().optional(),
  }),
});

export const generateStudyPlanSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    subject: z.string().min(1, "Subject is required"),
    goals: z.string().min(1, "Goals are required"),
    duration_weeks: z.number().int().min(1).max(52),
  }),
});

// ── Collaboration ───────────────────────────────────
export const collaborationSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Room name is too short"),
    description: z.string().optional(),
    max_participants: z.number().int().min(2).max(100).optional(),
    participant_ids: z.array(z.string().uuid()).optional(),
  }),
});

// ── Status Update (generic) ─────────────────────────
export const statusUpdateSchema = z.object({
  body: z.object({
    status: z.string().min(1, "Status is required"),
  }),
});

// ── Profile Update ──────────────────────────────────
export const profileUpdateSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short").optional(),
    email: z.string().email("Invalid email address").optional(),
    phone: z.string().optional(),
    avatar_url: z.string().optional(),
  }),
});

// ── Invitations ─────────────────────────────────────
export const invitationSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
    role: z.enum(["admin", "teacher", "parent", "student", "staff"]).optional(),
  }),
});

// ── Concierge Conversation ──────────────────────────
export const conversationSchema = z.object({
  body: z.object({
    title: z.string().max(200).optional(),
  }),
});

// ── Concierge Chat ──────────────────────────────────
export const chatSchema = z.object({
  body: z.object({
    message: z.string().min(1, "Message is required").max(5000),
    conversationId: z.string().uuid().nullish(),
  }),
});

// ── Concierge Ingest ────────────────────────────────
export const ingestDocSchema = z.object({
  body: z.object({
    title: z.string().min(2, "Title is too short"),
    content: z.string().min(1, "Content is required"),
    type: z.string().optional(),
  }),
});

// ── Concierge Feedback ──────────────────────────────
export const feedbackSchema = z.object({
  body: z.object({
    messageId: z.string().min(1, "messageId is required"),
    conversationId: z.string().nullish(),
    rating: z.enum(["up", "down"]),
    comment: z.string().max(2000).optional(),
  }),
});

// ── Training Sources ────────────────────────────────
export const trainingSourceSchema = z.object({
  body: z
    .object({
      source_type: z.enum(["document", "url", "text", "qa_pair"]),
      title: z.string().min(2, "Title is required"),
      content: z.string().optional(),
      url: z.string().url().optional(),
      question: z.string().optional(),
      answer: z.string().optional(),
    })
    .refine(
      (data) => {
        if (data.source_type === "qa_pair")
          return !!data.question && !!data.answer;
        if (data.source_type === "document" || data.source_type === "text")
          return !!data.content;
        if (data.source_type === "url") return !!data.url;
        return true;
      },
      { message: "Required fields missing for this source type" },
    ),
});

export const trainingJobSchema = z.object({
  body: z.object({}).optional(),
});

// ── Custom Reports ──────────────────────────────────
const ALLOWED_DATASETS = [
  "students",
  "attendance",
  "invoices",
  "grades",
  "users",
  "enrollments",
] as const;

const reportConfigSchema = z.object({
  dataset: z.enum(ALLOWED_DATASETS),
  columns: z
    .array(z.string().min(1))
    .min(1, "At least one column required")
    .max(20),
  filters: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
  group_by: z.string().optional(),
  sort_by: z.string().optional(),
  sort_dir: z.enum(["asc", "desc"]).default("asc"),
  limit: z.number().int().min(1).max(1000).default(100),
});

export const customReportSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Report name is too short").max(120),
    description: z.string().max(500).optional(),
    query_type: z
      .enum(["tabular", "chart", "kpi", "crosstab"])
      .default("tabular"),
    config_json: reportConfigSchema,
  }),
});

export const runReportSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  query: z.object({
    limit: z.coerce.number().int().min(1).max(1000).optional(),
    use_cache: z.coerce.boolean().optional(),
  }),
});

// ── Data / Settings Key-Value ───────────────────────
export const dataKeyValueSchema = z.object({
  body: z.object({
    key: z.string().min(1, "Key is required"),
    value: z.string().min(1, "Value is required"),
  }),
});

// ── System Bulk Settings ────────────────────────────
export const systemSettingsSchema = z.object({
  body: z.object({
    settings: z
      .array(
        z.object({
          key: z.string().min(1, "Key is required"),
          value: z.string().min(1, "Value is required"),
        }),
      )
      .min(1, "At least one setting is required"),
  }),
});

// ── Study Plan Progress ─────────────────────────────
export const studyPlanProgressSchema = z.object({
  body: z.object({
    progress: z.number().min(0).max(100).optional(),
    status: z.enum(["active", "completed", "paused", "cancelled"]).optional(),
  }),
});

// ── Exams ───────────────────────────────────────────
export const examSchema = z.object({
  body: z.object({
    title: z.string().min(2, "Title is too short"),
    course_id: z.string().optional(),
    exam_type: z
      .enum(["midterm", "final", "quiz", "practical", "assignment"])
      .optional(),
    date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    }),
    start_time: z.string().optional(),
    end_time: z.string().optional(),
    room: z.string().optional(),
    max_marks: z.number().positive().optional(),
    passing_marks: z.number().min(0).optional(),
    instructions: z.string().optional(),
    invigilator_id: z.string().optional(),
    status: z
      .enum(["scheduled", "in-progress", "completed", "cancelled"])
      .optional(),
  }),
});

export const examResultSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    marks_obtained: z.number().min(0, "Marks must be non-negative"),
    grade: z.string().optional(),
    remarks: z.string().optional(),
    status: z.enum(["graded", "absent", "withheld"]).optional(),
  }),
});

// ── Report Cards ────────────────────────────────────
export const reportCardSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    term: z.string().min(1, "Term is required"),
    academic_year: z.string().min(1, "Academic year is required"),
    gpa: z.number().min(0).max(5).optional(),
    total_marks: z.number().min(0).optional(),
    percentage: z.number().min(0).max(100).optional(),
    rank: z.number().int().positive().optional(),
    attendance_percentage: z.number().min(0).max(100).optional(),
    remarks: z.string().optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
  }),
});

export const reportCardGenerateSchema = z.object({
  body: z.object({
    term: z.string().min(1, "Term is required"),
    academic_year: z.string().min(1, "Academic year is required"),
    student_ids: z.array(z.string().uuid()).optional(),
  }),
});

// ── Visitors ────────────────────────────────────────
export const visitorSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short"),
    phone: z.string().optional(),
    email: z.string().email().optional().or(z.literal("")),
    purpose: z.string().optional(),
    visiting_whom: z.string().optional(),
    id_type: z.string().optional(),
    id_number: z.string().optional(),
    badge_number: z.string().optional(),
    vehicle_number: z.string().optional(),
    notes: z.string().optional(),
  }),
});

// ── Substitutions ───────────────────────────────────
export const substitutionSchema = z.object({
  body: z.object({
    original_teacher_id: z.string().uuid("Invalid original teacher ID"),
    substitute_teacher_id: z.string().uuid("Invalid substitute teacher ID"),
    course_id: z.string().optional(),
    date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    }),
    start_time: z.string().min(1, "Start time is required"),
    end_time: z.string().min(1, "End time is required"),
    reason: z.string().optional(),
    status: z
      .enum(["pending", "confirmed", "cancelled", "completed"])
      .optional(),
  }),
});

// ── Fee Structures ──────────────────────────────────
export const feeStructureSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short"),
    grade: z.string().min(1, "Grade is required"),
    amount: z.number().positive("Amount must be positive"),
    frequency: z
      .enum(["monthly", "quarterly", "semi-annual", "annual", "one-time"])
      .optional(),
    category: z.string().optional(),
    academic_year: z.string().optional(),
    status: z.enum(["active", "inactive"]).optional(),
  }),
});

// ── Timetable ───────────────────────────────────────
export const timetableSchema = z.object({
  body: z.object({
    course_id: z.string().min(1, "Course ID is required"),
    teacher_id: z.string().uuid("Invalid teacher ID"),
    room: z.string().optional(),
    day_of_week: z.number().int().min(0).max(6),
    period: z.number().int().min(1),
    start_time: z.string().min(1, "Start time is required"),
    end_time: z.string().min(1, "End time is required"),
  }),
});

// ── Bulk Notifications ──────────────────────────────
export const bulkNotificationSchema = z.object({
  body: z.object({
    title: z.string().min(2, "Title is too short"),
    message: z.string().min(1, "Message is required"),
    channel: z.enum(["email", "sms", "push", "in-app"]).optional(),
    target_audience: z
      .enum(["all", "students", "teachers", "parents", "staff"])
      .optional(),
    scheduled_at: z.string().optional(),
    status: z.enum(["draft", "sent", "scheduled", "failed"]).optional(),
  }),
});

// ── Hostel ──────────────────────────────────────────
export const hostelRoomSchema = z.object({
  body: z.object({
    building_name: z.string().min(1, "Building name is required"),
    room_number: z.string().min(1, "Room number is required"),
    floor: z.number().int().min(0).optional(),
    room_type: z.enum(["single", "double", "shared", "dormitory"]).optional(),
    capacity: z.number().int().min(1).optional(),
    gender: z.enum(["male", "female", "any"]).optional(),
    amenities: z.string().optional(),
    monthly_fee: z.number().min(0).optional(),
    status: z.enum(["available", "full", "maintenance"]).optional(),
  }),
});

export const hostelAllocationSchema = z.object({
  body: z.object({
    room_id: z.string().uuid("Invalid room ID"),
    student_id: z.string().uuid("Invalid student ID"),
    bed_number: z.string().optional(),
    check_in: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    }),
    meal_plan: z.enum(["full", "half", "none"]).optional(),
  }),
});

// ── Custom Forms ────────────────────────────────────
export const customFormSchema = z.object({
  body: z.object({
    title: z.string().min(2, "Title is too short"),
    description: z.string().optional(),
    form_type: z
      .enum([
        "survey",
        "feedback",
        "registration",
        "application",
        "rsvp",
        "other",
      ])
      .optional(),
    fields: z.any(),
    target_audience: z
      .enum(["all", "students", "teachers", "parents", "staff"])
      .optional(),
    is_active: z.union([z.boolean(), z.number()]).optional(),
    starts_at: z.string().optional(),
    ends_at: z.string().optional(),
  }),
});

export const customFormResponseSchema = z.object({
  body: z.object({
    answers: z.any(),
    respondent_name: z.string().optional(),
    respondent_email: z.string().email().optional().or(z.literal("")),
  }),
});

// ── Alumni ──────────────────────────────────────────
export const alumniSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short"),
    email: z.string().email("Invalid email address"),
    phone: z.string().optional(),
    graduation_year: z
      .number()
      .int()
      .min(1900)
      .max(new Date().getFullYear() + 1),
    degree: z.string().optional(),
    department: z.string().optional(),
    current_company: z.string().optional(),
    current_position: z.string().optional(),
    location: z.string().optional(),
    linkedin_url: z.string().url().optional().or(z.literal("")),
    engagement_level: z.enum(["active", "inactive", "lost-contact"]).optional(),
    notes: z.string().optional(),
  }),
});

export const alumniDonationSchema = z.object({
  body: z.object({
    amount: z.number().positive("Amount must be positive"),
    purpose: z.string().optional(),
    date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    }),
    payment_method: z.string().optional(),
    receipt_number: z.string().optional(),
  }),
});

// ── ID Cards ────────────────────────────────────────
export const idCardSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    student_name: z.string().min(2, "Student name is too short"),
    class_name: z.string().optional(),
    photo_url: z.string().optional(),
    issue_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    }),
    expiry_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    }),
    status: z.enum(["active", "expired", "revoked", "lost"]).optional(),
  }),
});

export const idCardBatchSchema = z.object({
  body: z.object({
    student_ids: z
      .array(z.string().uuid())
      .min(1, "At least one student ID is required"),
    issue_date: z.string().optional(),
    expiry_date: z.string().optional(),
  }),
});

// ── Assets ──────────────────────────────────────────
export const assetSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short"),
    asset_tag: z.string().optional(),
    category: z.string().min(1, "Category is required"),
    brand: z.string().optional(),
    model: z.string().optional(),
    serial_number: z.string().optional(),
    purchase_date: z.string().optional(),
    purchase_cost: z.number().min(0).optional(),
    warranty_expiry: z.string().optional(),
    condition: z.enum(["new", "good", "fair", "poor", "damaged"]).optional(),
    assigned_to: z.string().optional(),
    assigned_to_name: z.string().optional(),
    location: z.string().optional(),
    status: z
      .enum(["available", "assigned", "maintenance", "retired"])
      .optional(),
    notes: z.string().optional(),
  }),
});

export const assetAssignSchema = z.object({
  body: z.object({
    assigned_to: z.string().uuid("Invalid user ID"),
    assigned_to_name: z.string().min(1, "Name is required"),
    location: z.string().optional(),
  }),
});

// ── Academic Years ──────────────────────────────────
export const academicYearSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short"),
    start_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid start date",
    }),
    end_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid end date",
    }),
    is_current: z.boolean().optional(),
    status: z.enum(["planning", "active", "archived"]).optional(),
  }),
});

export const academicYearRolloverSchema = z.object({
  body: z.object({
    from_year_id: z.string().uuid("Invalid source year ID"),
    to_year_id: z.string().uuid("Invalid target year ID"),
    action: z.enum(["promote", "retain", "graduate"]).optional(),
  }),
});

// ── Discipline ──────────────────────────────────────
export const disciplineSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    incident_type: z
      .enum(["behavioral", "academic", "attendance", "other"])
      .optional(),
    category: z.enum(["minor", "moderate", "major", "severe"]).optional(),
    title: z.string().min(2, "Title is too short"),
    description: z.string().optional(),
    action_taken: z.string().optional(),
    reported_by: z.string().optional(),
    date: z.string().optional(),
    parent_notified: z.boolean().optional(),
    status: z.enum(["open", "resolved", "escalated"]).optional(),
  }),
});

// ── Events ──────────────────────────────────────────
export const eventSchema = z.object({
  body: z.object({
    title: z.string().min(2, "Title is too short"),
    description: z.string().optional(),
    event_type: z
      .enum(["academic", "cultural", "sports", "holiday", "meeting", "other"])
      .optional(),
    start_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid start date",
    }),
    start_time: z.string().optional(),
    end_date: z.string().optional(),
    end_time: z.string().optional(),
    location: z.string().optional(),
    organizer_id: z.string().optional(),
    target_audience: z
      .enum(["all", "students", "teachers", "parents", "staff"])
      .optional(),
    is_holiday: z.boolean().optional(),
    color: z.string().optional(),
  }),
});

// ── Library ─────────────────────────────────────────
export const libraryBookSchema = z.object({
  body: z.object({
    title: z.string().min(2, "Title is too short"),
    author: z.string().min(2, "Author is too short"),
    isbn: z.string().optional(),
    category: z.string().optional(),
    publisher: z.string().optional(),
    year_published: z.number().int().optional(),
    total_copies: z.number().int().min(1).optional(),
    available_copies: z.number().int().min(0).optional(),
    location: z.string().optional(),
    status: z.enum(["available", "issued", "lost", "damaged"]).optional(),
  }),
});

export const libraryIssueSchema = z.object({
  body: z.object({
    book_id: z.string().uuid("Invalid book ID"),
    borrower_id: z.string().uuid("Invalid borrower ID"),
    borrower_type: z.enum(["student", "teacher", "staff"]).optional(),
    due_date: z.string().optional(),
  }),
});

// ── Certificate Templates ───────────────────────────
export const certificateTemplateSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short"),
    type: z.enum(["completion", "merit", "participation", "award"]).optional(),
    description: z.string().max(500).optional(),
    content: z.string().optional(),
  }),
});

// ── Appearance Settings ─────────────────────────────
export const appearanceSchema = z.object({
  body: z.record(z.string(), z.string().max(200)),
});

// ── User Preferences ────────────────────────────────
export const preferencesSchema = z.object({
  body: z.object({
    notifications: z.boolean().optional(),
    compact_mode: z.boolean().optional(),
    theme: z.enum(["light", "dark", "system"]).optional(),
  }),
});

// ── Admin: At-Risk ──────────────────────────────────
export const atRiskCreateSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    risk_level: z.enum(["low", "medium", "high", "critical"]),
    factors: z.array(z.string()).optional(),
    notes: z.string().optional(),
  }),
});

export const atRiskUpdateSchema = z.object({
  body: z.object({
    status: z.enum(["open", "resolved", "dismissed"]).optional(),
    risk_level: z.enum(["low", "medium", "high", "critical"]).optional(),
    notes: z.string().optional(),
  }),
});

// ── Admin: Compliance ───────────────────────────────
export const complianceGenerateSchema = z.object({
  body: z.object({
    report_type: z.string().min(1, "report_type is required"),
    report_year: z
      .string()
      .regex(/^\d{4}$/, "report_year must be a 4-digit year"),
    notes: z.string().optional(),
  }),
});

// ── Admin: Enrollment Funnel ────────────────────────
export const enrollmentLeadCreateSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Invalid email").optional().or(z.literal("")),
    phone: z.string().optional(),
    grade_level: z.string().optional(),
    source: z.string().optional(),
    notes: z.string().optional(),
    expected_year: z.string().optional(),
  }),
});

export const enrollmentLeadUpdateSchema = z.object({
  body: z.object({
    name: z.string().min(1).optional(),
    email: z.string().email().optional().or(z.literal("")),
    phone: z.string().optional(),
    grade_level: z.string().optional(),
    source: z.string().optional(),
    stage: z
      .enum(["inquiry", "contacted", "toured", "applied", "enrolled", "lost"])
      .optional(),
    notes: z.string().optional(),
    assigned_to: z.string().uuid().optional(),
    expected_year: z.string().optional(),
  }),
});

// ── Admin: Fundraising ──────────────────────────────
export const fundraisingCampaignCreateSchema = z.object({
  body: z.object({
    title: z.string().min(2, "Title is too short"),
    description: z.string().optional(),
    goal_amount: z.number().positive("goal_amount must be positive"),
    start_date: z.string().refine((v) => !isNaN(Date.parse(v)), {
      message: "Invalid start_date",
    }),
    end_date: z
      .string()
      .refine((v) => !isNaN(Date.parse(v)), {
        message: "Invalid end_date",
      })
      .optional(),
  }),
});

export const fundraisingCampaignUpdateSchema = z.object({
  body: z.object({
    title: z.string().min(2).optional(),
    description: z.string().optional(),
    goal_amount: z.number().positive().optional(),
    start_date: z
      .string()
      .refine((v) => !isNaN(Date.parse(v)), { message: "Invalid start_date" })
      .optional(),
    end_date: z
      .string()
      .refine((v) => !isNaN(Date.parse(v)), { message: "Invalid end_date" })
      .optional(),
    status: z.enum(["draft", "active", "completed", "cancelled"]).optional(),
  }),
});

export const fundraisingDonationSchema = z.object({
  body: z.object({
    donor_name: z.string().min(1, "donor_name is required"),
    donor_email: z.string().email("Invalid email").optional().or(z.literal("")),
    amount: z.number().positive("amount must be positive"),
    is_anonymous: z.boolean().optional(),
    message: z.string().optional(),
  }),
});

// ── Admin: IEP ──────────────────────────────────────
export const iepCreateSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    program_type: z.enum(["IEP", "504", "ELL", "Gifted", "RTI", "Other"]),
    start_date: z.string().refine((v) => !isNaN(Date.parse(v)), {
      message: "Invalid start_date",
    }),
    review_date: z
      .string()
      .refine((v) => !isNaN(Date.parse(v)), { message: "Invalid review_date" })
      .optional(),
    goals: z.array(z.unknown()).optional(),
    accommodations: z.array(z.unknown()).optional(),
    case_manager: z.string().optional(),
    notes: z.string().optional(),
  }),
});

export const iepUpdateSchema = z.object({
  body: z.object({
    program_type: z
      .enum(["IEP", "504", "ELL", "Gifted", "RTI", "Other"])
      .optional(),
    start_date: z
      .string()
      .refine((v) => !isNaN(Date.parse(v)), { message: "Invalid start_date" })
      .optional(),
    review_date: z
      .string()
      .refine((v) => !isNaN(Date.parse(v)), { message: "Invalid review_date" })
      .optional(),
    goals: z.array(z.unknown()).optional(),
    accommodations: z.array(z.unknown()).optional(),
    case_manager: z.string().optional(),
    status: z.enum(["active", "completed", "expired"]).optional(),
    compliance_flag: z.boolean().optional(),
    notes: z.string().optional(),
  }),
});

// ── Admin: Medical ──────────────────────────────────
export const medicalCreateSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    allergies: z.string().optional(),
    medications: z.string().optional(),
    conditions: z.string().optional(),
    immunizations_json: z.string().optional(),
    emergency_contact: z.string().optional(),
    insurance_provider: z.string().optional(),
    insurance_number: z.string().optional(),
    blood_type: z.string().optional(),
    notes: z.string().optional(),
  }),
});

export const medicalUpdateSchema = z.object({
  body: z.object({
    allergies: z.string().optional(),
    medications: z.string().optional(),
    conditions: z.string().optional(),
    immunizations_json: z.string().optional(),
    emergency_contact: z.string().optional(),
    insurance_provider: z.string().optional(),
    insurance_number: z.string().optional(),
    blood_type: z.string().optional(),
    notes: z.string().optional(),
  }),
});

// ── Admin: Payments ─────────────────────────────────
export const paymentRecordSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    amount: z.number().positive("amount must be positive"),
    method: z.enum(["card", "ach", "cash", "check", "other"]),
    invoice_id: z.string().uuid("Invalid invoice ID").optional(),
    currency: z.string().length(3).optional(),
    gateway_ref: z.string().optional(),
    is_autopay: z.boolean().optional(),
  }),
});

// ── Admin: Professional Development ─────────────────
export const professionalDevCreateSchema = z.object({
  body: z.object({
    teacher_id: z.string().uuid("Invalid teacher ID"),
    title: z.string().min(2, "Title is too short"),
    pd_type: z.enum([
      "workshop",
      "course",
      "conference",
      "coaching",
      "certification",
      "other",
    ]),
    provider: z.string().optional(),
    hours: z.number().min(0).optional(),
    completed_date: z
      .string()
      .refine((v) => !isNaN(Date.parse(v)), {
        message: "Invalid completed_date",
      })
      .optional(),
    certificate_url: z.string().url().optional().or(z.literal("")),
    status: z.enum(["planned", "in-progress", "completed"]).optional(),
    notes: z.string().optional(),
  }),
});

export const professionalDevUpdateSchema = z.object({
  body: z.object({
    title: z.string().min(2).optional(),
    pd_type: z
      .enum([
        "workshop",
        "course",
        "conference",
        "coaching",
        "certification",
        "other",
      ])
      .optional(),
    provider: z.string().optional(),
    hours: z.number().min(0).optional(),
    completed_date: z
      .string()
      .refine((v) => !isNaN(Date.parse(v)), { message: "Invalid date" })
      .optional(),
    certificate_url: z.string().url().optional().or(z.literal("")),
    status: z.enum(["planned", "in-progress", "completed"]).optional(),
    notes: z.string().optional(),
  }),
});

// ── Admin: Teacher Reviews ──────────────────────────
export const teacherReviewCreateSchema = z.object({
  body: z.object({
    teacher_id: z.string().uuid("Invalid teacher ID"),
    review_period: z.string().min(1, "review_period is required"),
    categories: z.record(z.string(), z.number()).optional(),
    overall_score: z.number().min(1).max(5).optional(),
    strengths: z.string().optional(),
    areas_for_growth: z.string().optional(),
    goals: z.array(z.unknown()).optional(),
  }),
});

export const teacherReviewUpdateSchema = z.object({
  body: z.object({
    review_period: z.string().optional(),
    categories: z.record(z.string(), z.number()).optional(),
    overall_score: z.number().min(1).max(5).optional(),
    strengths: z.string().optional(),
    areas_for_growth: z.string().optional(),
    goals: z.array(z.unknown()).optional(),
    status: z.enum(["draft", "submitted", "acknowledged", "final"]).optional(),
  }),
});

// ── Admin: Grading Standards Config ─────────────────
export const standardsConfigCreateSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short"),
    levels: z
      .array(
        z.object({
          label: z.string().min(1),
          min_score: z.number().min(0).max(100),
          max_score: z.number().min(0).max(100),
          color: z.string().optional(),
        }),
      )
      .min(1, "At least one level is required"),
    description: z.string().optional(),
    is_default: z.boolean().optional(),
  }),
});

export const standardsConfigUpdateSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    levels: z
      .array(
        z.object({
          label: z.string().min(1),
          min_score: z.number().min(0).max(100),
          max_score: z.number().min(0).max(100),
          color: z.string().optional(),
        }),
      )
      .optional(),
    description: z.string().optional(),
    is_default: z.boolean().optional(),
  }),
});

// ── Admin: Substitutes ──────────────────────────────
export const substituteCreateSchema = z.object({
  body: z.object({
    teacher_id: z.string().uuid("Invalid teacher ID"),
    request_date: z.string().refine((v) => !isNaN(Date.parse(v)), {
      message: "Invalid request_date",
    }),
    class_ids: z.array(z.string()).min(1, "At least one class is required"),
    reason: z.string().optional(),
    notes: z.string().optional(),
  }),
});

export const substituteAssignSchema = z.object({
  body: z.object({
    substitute_id: z.string().uuid("Invalid substitute user ID"),
  }),
});

// ── Admin: Volunteer / Service Hours ────────────────
export const serviceHourCreateSchema = z.object({
  body: z.object({
    user_id: z.string().uuid("Invalid user ID"),
    user_type: z.enum(["student", "parent", "staff"]),
    activity: z.string().min(2, "Activity description is too short"),
    hours: z.number().positive("hours must be positive"),
    activity_date: z.string().refine((v) => !isNaN(Date.parse(v)), {
      message: "Invalid activity_date",
    }),
    notes: z.string().optional(),
  }),
});

// -- SaaS Admin: School management -----------------------------------------
export const createSchoolSchema = z.object({
  body: z.object({
    name: z.string().min(2, "School name must be at least 2 characters"),
    slug: z
      .string()
      .min(2, "Slug must be at least 2 characters")
      .regex(
        /^[a-z0-9-]+$/,
        "Slug must be lowercase letters, numbers, and hyphens only",
      ),
    plan: z.enum(["starter", "professional", "enterprise"]).default("starter"),
    admin_email: z.string().email("Invalid admin email"),
    max_students: z
      .number()
      .int()
      .min(1, "max_students must be at least 1")
      .default(500),
    max_teachers: z
      .number()
      .int()
      .min(1, "max_teachers must be at least 1")
      .default(50),
    timezone: z.string().min(1).default("UTC"),
    country: z.string().optional(),
    trial_ends_at: z
      .string()
      .refine((v) => !isNaN(Date.parse(v)), {
        message: "Invalid trial_ends_at date",
      })
      .optional(),
  }),
});

export const updateSchoolSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    plan: z.enum(["starter", "professional", "enterprise"]).optional(),
    status: z.enum(["trial", "active", "suspended", "cancelled"]).optional(),
    admin_email: z.string().email().optional(),
    max_students: z.number().int().min(1).optional(),
    max_teachers: z.number().int().min(1).optional(),
    timezone: z.string().min(1).optional(),
    country: z.string().optional(),
    logo_url: z.string().url().optional().nullable(),
    trial_ends_at: z
      .string()
      .refine((v) => !isNaN(Date.parse(v)), {
        message: "Invalid trial_ends_at date",
      })
      .optional()
      .nullable(),
  }),
});

// ── Webhook events ───────────────────────────────────────────────────────────
const WEBHOOK_EVENTS = [
  "student.created",
  "student.updated",
  "student.deleted",
  "invoice.created",
  "invoice.paid",
  "invoice.overdue",
  "announcement.created",
  "attendance.marked",
  "grade.recorded",
  "enrollment.created",
  "leave.approved",
  "leave.rejected",
  "user.created",
  "assignment.created",
  "*",
] as const;

export type WebhookEventValue = (typeof WEBHOOK_EVENTS)[number];

export const webhookCreateSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    url: z
      .string()
      .url("Must be a valid HTTPS URL")
      .refine(
        (u) => u.startsWith("https://") || u.startsWith("http://"),
        "URL must start with http:// or https://",
      ),
    events: z.array(z.enum(WEBHOOK_EVENTS)).min(1, "Select at least one event"),
    is_active: z.boolean().optional().default(true),
  }),
});

export const webhookUpdateSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    name: z.string().min(2).optional(),
    url: z.string().url().optional(),
    events: z.array(z.enum(WEBHOOK_EVENTS)).min(1).optional(),
    is_active: z.boolean().optional(),
  }),
});

export const webhookParamsSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
});

// ── Module config ────────────────────────────────────────────────────────────
export const moduleConfigUpdateSchema = z.object({
  body: z.object({
    is_enabled: z.boolean(),
    config_json: z.record(z.unknown()).optional().default({}),
  }),
});

// ── SaaS Billing schemas ──────────────────────────────────────────────────────

export const changePlanSchema = z.object({
  body: z.object({
    plan: z.enum(["starter", "professional", "enterprise"]),
    max_students: z.number().int().positive().optional(),
    max_teachers: z.number().int().positive().optional(),
    notes: z.string().max(500).optional(),
  }),
});

export const extendTrialSchema = z.object({
  body: z.object({
    trial_ends_at: z
      .string()
      .regex(
        /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/,
        "Must be an ISO 8601 date or datetime string",
      ),
    notes: z.string().max(500).optional(),
  }),
});

export const recordBillingEventSchema = z.object({
  body: z.object({
    event_type: z.enum([
      "payment",
      "refund",
      "note",
      "plan_change",
      "trial_extension",
      "suspension",
      "reactivation",
      "cancellation",
    ]),
    amount: z.number().positive().optional(),
    currency: z.string().length(3).optional().default("USD"),
    notes: z.string().max(1000).optional(),
  }),
});

export const individualCheckoutSessionSchema = z.object({
  body: z.object({
    price_id: z.string().min(1, "price_id is required"),
    success_path: z.string().max(255).optional(),
    cancel_path: z.string().max(255).optional(),
  }),
});

export const individualPortalSessionSchema = z.object({
  body: z.object({
    return_path: z.string().max(255).optional(),
  }),
});
