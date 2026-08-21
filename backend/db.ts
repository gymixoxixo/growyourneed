import bcrypt from "bcryptjs";
import Database from "better-sqlite3";
import crypto from "crypto";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import logger from "./utils/logger";

// DB_PATH env var allows the Docker volume to persist the file at a configurable location
const dbPath = process.env.DB_PATH || path.join(process.cwd(), "school.db");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 10000");
db.pragma("foreign_keys = ON");

const shouldSeedCanonicalDemoIdentities = () =>
  process.env.SEED_DEMO_ACCOUNTS === "true" || process.env.NODE_ENV !== "production";

const DEFAULT_SCHOOL_ID = "school_1";
const DEFAULT_SCHOOL_ADMIN = {
  id: "default-school-admin-1",
  email: "admin@school.edu",
  password: "admin123",
  name: "School Admin",
  role: "admin" as const,
  schoolId: DEFAULT_SCHOOL_ID,
  isSuperAdmin: 0,
};
const DEFAULT_SCHOOL_ROLE_USERS = [
  {
    id: "default-school-teacher-1",
    email: "teacher@school.edu",
    password: "teacher123",
    name: "Demo Teacher",
    role: "teacher" as const,
    schoolId: DEFAULT_SCHOOL_ID,
  },
  {
    id: "default-school-student-user-1",
    email: "student@school.edu",
    password: "student123",
    name: "Demo Student",
    role: "student" as const,
    schoolId: DEFAULT_SCHOOL_ID,
  },
  {
    id: "default-school-parent-1",
    email: "parent@school.edu",
    password: "parent123",
    name: "Demo Parent",
    role: "parent" as const,
    schoolId: DEFAULT_SCHOOL_ID,
  },
] as const;
const DEFAULT_STUDENT_RECORD = {
  id: "default-school-student-record-1",
  name: "Demo Student",
  email: "student@school.edu",
  grade: "10",
  status: "active",
  schoolId: DEFAULT_SCHOOL_ID,
};
const DEFAULT_PROVIDER = {
  id: "super-admin-platform-1",
  email: "super@eduflow.dev",
  password: "SuperAdmin@2024!",
  name: "Platform Provider",
  role: "provider" as const,
  schoolId: null as string | null,
  isSuperAdmin: 1,
  companyName: "EduFlow",
};
const DEFAULT_INDIVIDUAL_AUDIT = {
  userId: "individual-audit-user-1",
  accountId: "individual-audit-account-1",
  email: "individual.audit@eduflow.dev",
  password: "PersonalPass123!",
  name: "Individual Audit User",
  slug: "individual-audit",
  plan: "starter" as const,
  status: "active" as const,
  timezone: "UTC",
};

// Initialize tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('provider','admin','teacher','parent','student','staff','individual')),
    name TEXT,
    phone TEXT,
    avatar_url TEXT,
    school_id TEXT,
    individual_account_id TEXT,
    password_reset_token TEXT,
    password_reset_expires DATETIME,
    email_verified INTEGER DEFAULT 0,
    refresh_token TEXT,
    is_super_admin INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    grade TEXT,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','inactive','graduated','transferred')),
    parent_name TEXT,
    parent_email TEXT,
    parent_phone TEXT,
    date_of_birth TEXT,
    address TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS guardian_student_relationships (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    guardian_user_id TEXT,
    guardian_email TEXT NOT NULL,
    guardian_name TEXT,
    relationship TEXT DEFAULT 'guardian',
    custody_type TEXT DEFAULT 'unspecified' CHECK(custody_type IN ('unspecified','joint','sole','restricted','emergency')),
    can_view_profile INTEGER DEFAULT 1,
    can_view_attendance INTEGER DEFAULT 1,
    can_view_grades INTEGER DEFAULT 1,
    can_view_schedule INTEGER DEFAULT 1,
    can_message INTEGER DEFAULT 1,
    can_view_assignments INTEGER DEFAULT 1,
    can_view_exams INTEGER DEFAULT 1,
    can_view_billing INTEGER DEFAULT 1,
    can_sign_forms INTEGER DEFAULT 1,
    can_view_medical INTEGER DEFAULT 1,
    can_view_transport INTEGER DEFAULT 1,
    can_submit_absences INTEGER DEFAULT 1,
    can_view_behavior INTEGER DEFAULT 1,
    can_view_achievements INTEGER DEFAULT 1,
    can_pickup INTEGER DEFAULT 0,
    pickup_authorized INTEGER DEFAULT 0,
    emergency_contact INTEGER DEFAULT 0,
    is_primary INTEGER DEFAULT 0,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','inactive','revoked')),
    starts_at DATETIME,
    ends_at DATETIME,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (guardian_user_id) REFERENCES users(id),
    UNIQUE (school_id, student_id, guardian_email)
  );

  CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT,
    type TEXT,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','archived')),
    school_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    invoice_number TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'sent' CHECK(type IN ('sent','received')),
    student_id TEXT,
    vendor_name TEXT,
    amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('paid','pending','overdue','cancelled')),
    due_date DATETIME,
    description TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );

  CREATE TABLE IF NOT EXISTS finance_clients (
    id TEXT PRIMARY KEY,
    individual_account_id TEXT,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    billing_address_json TEXT DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS finance_invoices (
    id TEXT PRIMARY KEY,
    invoice_number TEXT NOT NULL,
    client_id TEXT,
    individual_account_id TEXT,
    status TEXT NOT NULL DEFAULT 'draft',
    total_amount REAL,
    currency TEXT DEFAULT 'USD',
    due_date DATETIME,
    metadata_json TEXT DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS finance_invoice_line_items (
    id TEXT PRIMARY KEY,
    invoice_id TEXT NOT NULL,
    description TEXT NOT NULL,
    quantity REAL DEFAULT 1,
    unit_amount REAL DEFAULT 0,
    tax_amount REAL DEFAULT 0,
    line_total REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS finance_templates (
    id TEXT PRIMARY KEY,
    individual_account_id TEXT,
    name TEXT NOT NULL,
    subject TEXT,
    body_html TEXT,
    template_json TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS finance_invoice_payments (
    id TEXT PRIMARY KEY,
    invoice_id TEXT NOT NULL,
    individual_account_id TEXT NOT NULL,
    entry_type TEXT NOT NULL DEFAULT 'payment' CHECK(entry_type IN ('payment','refund')),
    amount REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    payment_date DATETIME NOT NULL,
    reference TEXT,
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS finance_invoice_deliveries (
    id TEXT PRIMARY KEY,
    invoice_id TEXT NOT NULL,
    individual_account_id TEXT NOT NULL,
    template_id TEXT,
    recipient_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    body_html TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'recorded' CHECK(status IN ('recorded','sent','failed')),
    failure_message TEXT,
    sent_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS finance_client_import_runs (
    id TEXT PRIMARY KEY,
    individual_account_id TEXT NOT NULL,
    source_name TEXT,
    delimiter TEXT NOT NULL DEFAULT ',',
    mode TEXT NOT NULL DEFAULT 'skip_existing' CHECK(mode IN ('skip_existing','upsert')),
    total_rows INTEGER NOT NULL DEFAULT 0,
    imported_count INTEGER NOT NULL DEFAULT 0,
    updated_count INTEGER NOT NULL DEFAULT 0,
    skipped_count INTEGER NOT NULL DEFAULT 0,
    invalid_count INTEGER NOT NULL DEFAULT 0,
    error_count INTEGER NOT NULL DEFAULT 0,
    summary_json TEXT NOT NULL DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS individual_footer_app_preferences (
    id TEXT PRIMARY KEY,
    individual_account_id TEXT NOT NULL,
    app_id TEXT NOT NULL,
    last_tab_id TEXT,
    preferences_json TEXT NOT NULL DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS individual_footer_saved_items (
    id TEXT PRIMARY KEY,
    individual_account_id TEXT NOT NULL,
    app_id TEXT NOT NULL,
    tab_id TEXT NOT NULL,
    external_id TEXT NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT,
    image_url TEXT,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS role_footer_app_preferences (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    workspace_role TEXT NOT NULL CHECK(workspace_role IN ('provider','teacher','student','parent','admin')),
    school_id TEXT,
    app_id TEXT NOT NULL,
    last_tab_id TEXT,
    preferences_json TEXT NOT NULL DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS role_footer_saved_items (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    workspace_role TEXT NOT NULL CHECK(workspace_role IN ('provider','teacher','student','parent','admin')),
    school_id TEXT,
    app_id TEXT NOT NULL,
    tab_id TEXT NOT NULL,
    external_id TEXT NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT,
    image_url TEXT,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT UNIQUE,
    teacher_id TEXT,
    description TEXT,
    credits INTEGER DEFAULT 0,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','inactive','archived')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS grades (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    course_id TEXT NOT NULL,
    grade_category_id TEXT,
    grade TEXT NOT NULL,
    score REAL,
    weight REAL DEFAULT 1,
    semester TEXT,
    comments TEXT,
    publish_status TEXT CHECK(publish_status IN ('draft','published','finalized')),
    published_at DATETIME,
    finalized_at DATETIME,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (grade_category_id) REFERENCES grade_categories(id)
  );

  CREATE TABLE IF NOT EXISTS grade_categories (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    course_id TEXT,
    name TEXT NOT NULL,
    weight REAL NOT NULL DEFAULT 100,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id),
    UNIQUE (school_id, course_id, name)
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    date DATETIME NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('present','absent','late','excused')),
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );

  CREATE TABLE IF NOT EXISTS assignments (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    due_date DATETIME,
    max_score REAL DEFAULT 100,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','closed','draft')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id)
  );

  CREATE TABLE IF NOT EXISTS classes (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL,
    room TEXT,
    schedule TEXT,
    capacity INTEGER DEFAULT 30,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id)
  );

  CREATE TABLE IF NOT EXISTS inquiries (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    message TEXT,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending','responded','converted','closed')),
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    student_name TEXT NOT NULL,
    parent_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    grade_applying_for TEXT,
    status TEXT DEFAULT 'submitted' CHECK(status IN ('submitted','reviewing','interview','accepted','rejected','waitlisted')),
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS payroll (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('paid','pending','cancelled')),
    pay_period TEXT NOT NULL,
    pay_date DATETIME,
    deductions REAL DEFAULT 0,
    net_amount REAL,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS leave_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('sick','vacation','personal','maternity','other')),
    start_date DATETIME NOT NULL,
    end_date DATETIME NOT NULL,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
    reason TEXT,
    approved_by TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS inventory (
    id TEXT PRIMARY KEY,
    item_name TEXT NOT NULL,
    category TEXT,
    quantity INTEGER DEFAULT 0,
    minimum_quantity INTEGER DEFAULT 0,
    unit TEXT,
    location TEXT,
    status TEXT DEFAULT 'in-stock' CHECK(status IN ('in-stock','low-stock','out-of-stock')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS transportation (
    id TEXT PRIMARY KEY,
    route_name TEXT NOT NULL,
    driver_name TEXT,
    driver_phone TEXT,
    vehicle_number TEXT,
    capacity INTEGER DEFAULT 0,
    stops TEXT,
    current_latitude REAL,
    current_longitude REAL,
    location_accuracy_meters REAL,
    location_source TEXT,
    location_updated_at DATETIME,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','inactive','maintenance')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS student_transport_assignments (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    transport_id TEXT NOT NULL,
    pickup_stop TEXT,
    dropoff_stop TEXT,
    pickup_time TEXT,
    dropoff_time TEXT,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','paused','inactive')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (transport_id) REFERENCES transportation(id),
    UNIQUE(student_id, school_id)
  );

  CREATE TABLE IF NOT EXISTS facilities (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT,
    capacity INTEGER DEFAULT 0,
    location TEXT,
    status TEXT DEFAULT 'available' CHECK(status IN ('available','maintenance','occupied','reserved')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS buildings (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT,
    address TEXT,
    floors INTEGER DEFAULT 1,
    year_built INTEGER,
    area_sqft REAL,
    building_type TEXT DEFAULT 'academic' CHECK(building_type IN ('academic','administrative','residential','sports','library','laboratory','auditorium','cafeteria','other')),
    status TEXT DEFAULT 'active' CHECK(status IN ('active','under_construction','renovation','decommissioned')),
    contact_name TEXT,
    contact_phone TEXT,
    contact_email TEXT,
    description TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS announcements (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    author_id TEXT,
    target_audience TEXT DEFAULT 'all' CHECK(target_audience IN ('all','teachers','parents','students','staff')),
    priority TEXT DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
    status TEXT DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
    expires_at DATETIME,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (author_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS kpis (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    value REAL,
    target REAL,
    unit TEXT,
    category TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS milestones (
    id TEXT PRIMARY KEY,
    objective_id TEXT,
    title TEXT NOT NULL,
    description TEXT,
    due_date DATETIME,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending','in-progress','completed','cancelled')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (objective_id) REFERENCES objectives(id)
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    school_id TEXT NOT NULL,
    PRIMARY KEY (key, school_id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    sender_id TEXT NOT NULL,
    receiver_id TEXT NOT NULL,
    subject TEXT,
    content TEXT NOT NULL,
    read INTEGER DEFAULT 0,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(id),
    FOREIGN KEY (receiver_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS certificates (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    title TEXT NOT NULL,
    type TEXT DEFAULT 'completion',
    issue_date DATETIME NOT NULL,
    expiry_date DATETIME,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','revoked','expired')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );

  CREATE TABLE IF NOT EXISTS certificate_templates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT DEFAULT 'completion',
    description TEXT,
    content TEXT,
    is_default INTEGER DEFAULT 0,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    action TEXT NOT NULL,
    entity_type TEXT,
    entity_id TEXT,
    details TEXT,
    ip_address TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS recruitment (
    id TEXT PRIMARY KEY,
    job_title TEXT NOT NULL,
    department TEXT,
    status TEXT DEFAULT 'open' CHECK(status IN ('open','closed','on-hold','filled')),
    description TEXT,
    requirements TEXT,
    salary_range TEXT,
    deadline DATETIME,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS objectives (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    target_date DATETIME,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','completed','cancelled','on-hold')),
    progress REAL DEFAULT 0,
    owner_id TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (owner_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS badges (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    icon TEXT,
    criteria TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS badge_awards (
    id TEXT PRIMARY KEY,
    badge_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    awarded_by TEXT NOT NULL,
    note TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (badge_id) REFERENCES badges(id),
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (awarded_by) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS budget (
    id TEXT PRIMARY KEY,
    department TEXT NOT NULL,
    category TEXT,
    allocated REAL NOT NULL DEFAULT 0,
    spent REAL NOT NULL DEFAULT 0,
    fiscal_year TEXT NOT NULL,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','closed','frozen')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS schedule (
    id TEXT PRIMARY KEY,
    course_id TEXT,
    teacher_id TEXT,
    room TEXT,
    day_of_week TEXT NOT NULL CHECK(day_of_week IN ('monday','tuesday','wednesday','thursday','friday','saturday','sunday')),
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS enrollments (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    course_id TEXT NOT NULL,
    enrollment_date TEXT DEFAULT (date('now')),
    status TEXT DEFAULT 'active' CHECK(status IN ('active','completed','dropped','suspended')),
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (course_id) REFERENCES courses(id)
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_enrollment
    ON enrollments(student_id, course_id, school_id);

  CREATE TABLE IF NOT EXISTS invitations (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'teacher',
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending','accepted','expired','revoked')),
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS custom_reports (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'Expense Analysis',
    author TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS skills (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT DEFAULT 'academic' CHECK(category IN ('academic','technical','soft-skill','creative','leadership')),
    level TEXT DEFAULT 'beginner' CHECK(level IN ('beginner','intermediate','advanced','expert')),
    progress REAL DEFAULT 0,
    verified INTEGER DEFAULT 0,
    verified_by TEXT,
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (verified_by) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS wellness_records (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    category TEXT DEFAULT 'mental' CHECK(category IN ('physical','mental','social','emotional','academic-stress')),
    severity TEXT DEFAULT 'low' CHECK(severity IN ('low','moderate','high','critical')),
    title TEXT NOT NULL,
    description TEXT,
    recommendations TEXT,
    resolved INTEGER DEFAULT 0,
    resolved_at DATETIME,
    counselor_id TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (counselor_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS study_plans (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    goals TEXT NOT NULL,
    schedule_json TEXT DEFAULT '{}',
    ai_feedback TEXT,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','completed','paused','archived')),
    progress REAL DEFAULT 0,
    start_date TEXT NOT NULL,
    end_date TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );

  CREATE TABLE IF NOT EXISTS collaboration_rooms (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    owner_id TEXT NOT NULL,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','archived','closed')),
    max_participants INTEGER DEFAULT 10,
    participant_ids TEXT DEFAULT '[]',
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (owner_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS backups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT DEFAULT 'full' CHECK(type IN ('full','incremental')),
    file_path TEXT NOT NULL,
    size_bytes INTEGER DEFAULT 0,
    status TEXT DEFAULT 'completed' CHECK(status IN ('pending','in_progress','completed','failed')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Schema migrations: add missing columns safely
  -- (ALTER TABLE IF NOT EXISTS not supported in SQLite, handled via try/catch below)
  
  -- Performance indexes
  CREATE INDEX IF NOT EXISTS idx_backups_school ON backups(school_id);
  CREATE INDEX IF NOT EXISTS idx_users_school ON users(school_id);
  CREATE INDEX IF NOT EXISTS idx_students_school ON students(school_id);
  CREATE INDEX IF NOT EXISTS idx_guardian_relationships_school ON guardian_student_relationships(school_id);
  CREATE INDEX IF NOT EXISTS idx_guardian_relationships_student ON guardian_student_relationships(student_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_guardian_relationships_user ON guardian_student_relationships(guardian_user_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_guardian_relationships_email ON guardian_student_relationships(guardian_email, school_id);
  CREATE INDEX IF NOT EXISTS idx_courses_school ON courses(school_id);
  CREATE INDEX IF NOT EXISTS idx_classes_school ON classes(school_id);
  CREATE INDEX IF NOT EXISTS idx_attendance_school ON attendance(school_id);
  CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id);
  CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
  CREATE INDEX IF NOT EXISTS idx_grades_school ON grades(school_id);
  CREATE INDEX IF NOT EXISTS idx_grades_student ON grades(student_id);
  CREATE INDEX IF NOT EXISTS idx_grades_course ON grades(course_id);
  CREATE INDEX IF NOT EXISTS idx_assignments_school ON assignments(school_id);
  CREATE INDEX IF NOT EXISTS idx_assignments_course ON assignments(course_id);
  CREATE INDEX IF NOT EXISTS idx_messages_school ON messages(school_id);
  CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
  CREATE INDEX IF NOT EXISTS idx_messages_receiver ON messages(receiver_id);
  CREATE INDEX IF NOT EXISTS idx_invoices_school ON invoices(school_id);
  CREATE INDEX IF NOT EXISTS idx_invoices_student ON invoices(student_id);
  CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
  CREATE INDEX IF NOT EXISTS idx_finance_clients_account ON finance_clients(individual_account_id, updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_finance_invoices_account ON finance_invoices(individual_account_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_finance_invoices_client ON finance_invoices(client_id);
  CREATE INDEX IF NOT EXISTS idx_finance_invoice_line_items_invoice ON finance_invoice_line_items(invoice_id, created_at ASC);
  CREATE INDEX IF NOT EXISTS idx_finance_templates_account ON finance_templates(individual_account_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_finance_invoice_payments_invoice ON finance_invoice_payments(invoice_id, payment_date DESC, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_finance_invoice_payments_account ON finance_invoice_payments(individual_account_id, payment_date DESC);
  CREATE INDEX IF NOT EXISTS idx_finance_invoice_deliveries_invoice ON finance_invoice_deliveries(invoice_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_finance_invoice_deliveries_account ON finance_invoice_deliveries(individual_account_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_finance_client_import_runs_account ON finance_client_import_runs(individual_account_id, created_at DESC);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_individual_footer_app_preferences_account_app ON individual_footer_app_preferences(individual_account_id, app_id);
  CREATE INDEX IF NOT EXISTS idx_individual_footer_saved_items_account_tab ON individual_footer_saved_items(individual_account_id, app_id, tab_id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_individual_footer_saved_items_unique ON individual_footer_saved_items(individual_account_id, app_id, external_id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_role_footer_app_preferences_user_role_app ON role_footer_app_preferences(user_id, workspace_role, app_id);
  CREATE INDEX IF NOT EXISTS idx_role_footer_app_preferences_school ON role_footer_app_preferences(school_id, workspace_role, updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_role_footer_saved_items_user_tab ON role_footer_saved_items(user_id, workspace_role, app_id, tab_id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_role_footer_saved_items_unique ON role_footer_saved_items(user_id, workspace_role, app_id, external_id);
  CREATE INDEX IF NOT EXISTS idx_role_footer_saved_items_school ON role_footer_saved_items(school_id, workspace_role, updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_leave_requests_school ON leave_requests(school_id);
  CREATE INDEX IF NOT EXISTS idx_leave_requests_user ON leave_requests(user_id);
  CREATE INDEX IF NOT EXISTS idx_applications_school ON applications(school_id);
  CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
  CREATE INDEX IF NOT EXISTS idx_enrollments_school ON enrollments(school_id);
  CREATE INDEX IF NOT EXISTS idx_enrollments_student ON enrollments(student_id);
  CREATE INDEX IF NOT EXISTS idx_enrollments_course ON enrollments(course_id);
  CREATE INDEX IF NOT EXISTS idx_documents_school ON documents(school_id);
  CREATE INDEX IF NOT EXISTS idx_announcements_school ON announcements(school_id);
  CREATE INDEX IF NOT EXISTS idx_schedule_school ON schedule(school_id);
  CREATE INDEX IF NOT EXISTS idx_schedule_course ON schedule(course_id);
  CREATE INDEX IF NOT EXISTS idx_schedule_teacher_day ON schedule(school_id, teacher_id, day_of_week);
  CREATE INDEX IF NOT EXISTS idx_schedule_room_day ON schedule(school_id, room, day_of_week);
  CREATE INDEX IF NOT EXISTS idx_audit_logs_school ON audit_logs(school_id);
  CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
  CREATE INDEX IF NOT EXISTS idx_budget_school ON budget(school_id);
  CREATE INDEX IF NOT EXISTS idx_payroll_school ON payroll(school_id);
  CREATE INDEX IF NOT EXISTS idx_facilities_school ON facilities(school_id);
  CREATE INDEX IF NOT EXISTS idx_inventory_school ON inventory(school_id);
  CREATE INDEX IF NOT EXISTS idx_badges_school ON badges(school_id);
  CREATE INDEX IF NOT EXISTS idx_badge_awards_school ON badge_awards(school_id);
  CREATE INDEX IF NOT EXISTS idx_badge_awards_student ON badge_awards(student_id);
  CREATE INDEX IF NOT EXISTS idx_badge_awards_badge ON badge_awards(badge_id);
  CREATE INDEX IF NOT EXISTS idx_certificates_school ON certificates(school_id);
  CREATE INDEX IF NOT EXISTS idx_inquiries_school ON inquiries(school_id);
  CREATE INDEX IF NOT EXISTS idx_recruitment_school ON recruitment(school_id);
  CREATE INDEX IF NOT EXISTS idx_objectives_school ON objectives(school_id);
  CREATE INDEX IF NOT EXISTS idx_kpis_school ON kpis(school_id);
  CREATE INDEX IF NOT EXISTS idx_milestones_school ON milestones(school_id);
  CREATE INDEX IF NOT EXISTS idx_transportation_school ON transportation(school_id);
  CREATE INDEX IF NOT EXISTS idx_transport_assignments_school ON student_transport_assignments(school_id);
  CREATE INDEX IF NOT EXISTS idx_transport_assignments_student ON student_transport_assignments(student_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_transport_assignments_route ON student_transport_assignments(transport_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_invitations_school ON invitations(school_id);
  CREATE INDEX IF NOT EXISTS idx_invitations_email ON invitations(email);
  CREATE INDEX IF NOT EXISTS idx_custom_reports_school ON custom_reports(school_id);
  CREATE INDEX IF NOT EXISTS idx_skills_school ON skills(school_id);
  CREATE INDEX IF NOT EXISTS idx_skills_student ON skills(student_id);
  CREATE INDEX IF NOT EXISTS idx_wellness_school ON wellness_records(school_id);
  CREATE INDEX IF NOT EXISTS idx_wellness_student ON wellness_records(student_id);
  CREATE INDEX IF NOT EXISTS idx_study_plans_school ON study_plans(school_id);
  CREATE INDEX IF NOT EXISTS idx_study_plans_student ON study_plans(student_id);
  CREATE INDEX IF NOT EXISTS idx_collaboration_school ON collaboration_rooms(school_id);
  CREATE INDEX IF NOT EXISTS idx_collaboration_owner ON collaboration_rooms(owner_id);
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT DEFAULT 'New Chat',
    school_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('user','assistant')),
    content TEXT NOT NULL,
    school_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON chat_messages(conversation_id);
`);

// Safe column additions (ignore error if column already exists)
const addColumn = (table: string, column: string, type: string) => {
  try {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  } catch (_) {
    /* Column already exists — safe to ignore */
  }
};
addColumn("documents", "file_url", "TEXT");
addColumn("documents", "uploaded_by", "TEXT");
addColumn("inquiries", "source", "TEXT");
addColumn("users", "avatar_url", "TEXT");
addColumn("users", "individual_account_id", "TEXT");
addColumn("notifications", "link", "TEXT");
addColumn("documents", "individual_account_id", "TEXT");
addColumn("conversations", "individual_account_id", "TEXT");
addColumn("chat_messages", "individual_account_id", "TEXT");
addColumn("notifications", "individual_account_id", "TEXT");
addColumn("document_chunks", "individual_account_id", "TEXT");
addColumn("training_jobs", "individual_account_id", "TEXT");
addColumn("training_sources", "individual_account_id", "TEXT");
addColumn("chat_feedback", "individual_account_id", "TEXT");
addColumn("knowledge_entities", "individual_account_id", "TEXT");
addColumn("entity_relations", "individual_account_id", "TEXT");
addColumn("document_summaries", "individual_account_id", "TEXT");
addColumn("search_analytics", "individual_account_id", "TEXT");
addColumn("uploaded_files", "individual_account_id", "TEXT");
addColumn("audit_logs", "individual_account_id", "TEXT");
addColumn("invoices", "deleted_at", "DATETIME");
addColumn("payroll", "deleted_at", "DATETIME");
addColumn("grades", "grade_category_id", "TEXT");
addColumn("grades", "weight", "REAL DEFAULT 1");
addColumn("grades", "publish_status", "TEXT");
addColumn("grades", "published_at", "DATETIME");
addColumn("grades", "finalized_at", "DATETIME");
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_grades_publish_status ON grades(school_id, publish_status);
  CREATE INDEX IF NOT EXISTS idx_grades_category ON grades(grade_category_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_grade_categories_school ON grade_categories(school_id);
  CREATE INDEX IF NOT EXISTS idx_grade_categories_course ON grade_categories(course_id, school_id);
`);
addColumn("transportation", "driver_phone", "TEXT");
addColumn("transportation", "stops", "TEXT");
addColumn("transportation", "current_latitude", "REAL");
addColumn("transportation", "current_longitude", "REAL");
addColumn("transportation", "location_accuracy_meters", "REAL");
addColumn("transportation", "location_source", "TEXT");
addColumn("transportation", "location_updated_at", "DATETIME");
addColumn("medical_records", "last_clinic_visit", "TEXT");

try {
  db.prepare(
    `INSERT OR IGNORE INTO guardian_student_relationships (
       id,
       school_id,
       student_id,
       guardian_user_id,
       guardian_email,
       guardian_name,
       relationship,
       custody_type,
       can_view_profile,
       can_view_attendance,
       can_view_grades,
       can_view_schedule,
       can_message,
       can_view_assignments,
       can_view_exams,
       can_view_billing,
       can_sign_forms,
       can_view_medical,
       can_view_transport,
       can_submit_absences,
       can_view_behavior,
       can_view_achievements,
       can_pickup,
       pickup_authorized,
       emergency_contact,
       is_primary,
       status
     )
     SELECT
       'legacy-' || s.id || '-' || u.id,
       s.school_id,
       s.id,
       u.id,
       lower(trim(s.parent_email)),
       COALESCE(s.parent_name, u.name),
       'parent',
       'unspecified',
       1,
       1,
       1,
       1,
       1,
       1,
       1,
       1,
       1,
       1,
       1,
       1,
       1,
       1,
       0,
       0,
       0,
       1,
       'active'
     FROM students s
     INNER JOIN users u
       ON lower(u.email) = lower(trim(s.parent_email))
      AND u.school_id = s.school_id
      AND u.role = 'parent'
     WHERE s.parent_email IS NOT NULL
       AND trim(s.parent_email) != ''`,
  ).run();
} catch (error) {
  logger.warn("Guardian relationship legacy backfill skipped:", {
    error: (error as Error).message,
  });
}

// ── Parent portal feature tables ────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS parent_absence_reports (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    parent_id TEXT NOT NULL,
    absence_date TEXT NOT NULL,
    reason TEXT NOT NULL CHECK(reason IN ('sick','family','appointment','emergency','travel','other')),
    notes TEXT,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending','confirmed','rejected')),
    confirmed_by TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (parent_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_absence_reports_school ON parent_absence_reports(school_id);
  CREATE INDEX IF NOT EXISTS idx_absence_reports_student ON parent_absence_reports(student_id);
  CREATE INDEX IF NOT EXISTS idx_absence_reports_date ON parent_absence_reports(absence_date);

  CREATE TABLE IF NOT EXISTS conference_slots (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    slot_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    duration_minutes INTEGER DEFAULT 15,
    status TEXT DEFAULT 'available' CHECK(status IN ('available','booked','cancelled')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_conf_slots_school ON conference_slots(school_id);
  CREATE INDEX IF NOT EXISTS idx_conf_slots_teacher ON conference_slots(teacher_id);
  CREATE INDEX IF NOT EXISTS idx_conf_slots_date ON conference_slots(slot_date);

  CREATE TABLE IF NOT EXISTS conference_bookings (
    id TEXT PRIMARY KEY,
    slot_id TEXT NOT NULL,
    parent_id TEXT NOT NULL,
    student_id TEXT,
    notes TEXT,
    status TEXT DEFAULT 'booked' CHECK(status IN ('booked','cancelled','completed')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (slot_id) REFERENCES conference_slots(id),
    FOREIGN KEY (parent_id) REFERENCES users(id),
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_conf_bookings_school ON conference_bookings(school_id);
  CREATE INDEX IF NOT EXISTS idx_conf_bookings_parent ON conference_bookings(parent_id);
  CREATE INDEX IF NOT EXISTS idx_conf_bookings_slot ON conference_bookings(slot_id);

  CREATE TABLE IF NOT EXISTS permission_forms (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    due_date TEXT,
    target_grade TEXT,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','closed','archived')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_perm_forms_school ON permission_forms(school_id);

  CREATE TABLE IF NOT EXISTS permission_form_responses (
    id TEXT PRIMARY KEY,
    form_id TEXT NOT NULL,
    parent_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    response TEXT NOT NULL CHECK(response IN ('approved','declined')),
    signature_name TEXT NOT NULL,
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (form_id) REFERENCES permission_forms(id),
    FOREIGN KEY (parent_id) REFERENCES users(id),
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_perm_responses_school ON permission_form_responses(school_id);
  CREATE INDEX IF NOT EXISTS idx_perm_responses_form ON permission_form_responses(form_id);
  CREATE INDEX IF NOT EXISTS idx_perm_responses_parent ON permission_form_responses(parent_id);

  CREATE TABLE IF NOT EXISTS volunteer_opportunities (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    event_date TEXT NOT NULL,
    start_time TEXT,
    end_time TEXT,
    location TEXT,
    max_volunteers INTEGER DEFAULT 10,
    signed_up INTEGER DEFAULT 0,
    status TEXT DEFAULT 'open' CHECK(status IN ('open','full','closed','cancelled')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_volunteer_opp_school ON volunteer_opportunities(school_id);

  CREATE TABLE IF NOT EXISTS volunteer_signups (
    id TEXT PRIMARY KEY,
    opportunity_id TEXT NOT NULL,
    parent_id TEXT NOT NULL,
    notes TEXT,
    status TEXT DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled','waitlisted')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (opportunity_id) REFERENCES volunteer_opportunities(id),
    FOREIGN KEY (parent_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_volunteer_signups_school ON volunteer_signups(school_id);
  CREATE INDEX IF NOT EXISTS idx_volunteer_signups_parent ON volunteer_signups(parent_id);
  CREATE INDEX IF NOT EXISTS idx_volunteer_signups_opp ON volunteer_signups(opportunity_id);
`);

// Chat metadata columns for persisting RAG results
addColumn("chat_messages", "confidence_json", "TEXT");
addColumn("chat_messages", "citations_json", "TEXT");
addColumn("chat_messages", "search_method", "TEXT");
addColumn("chat_messages", "attachment_json", "TEXT");

// ── Uploaded files table ────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS uploaded_files (
    id TEXT PRIMARY KEY,
    original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size INTEGER NOT NULL,
    category TEXT NOT NULL DEFAULT 'general' CHECK(category IN ('document','avatar','general')),
    file_url TEXT NOT NULL,
    uploaded_by TEXT,
    school_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (uploaded_by) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_uploaded_files_school ON uploaded_files(school_id);

  -- Notifications table for Socket.io persistence
  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'info' CHECK(type IN ('info','warning','success','error')),
    read INTEGER DEFAULT 0,
    link TEXT,
    school_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_notifications_school ON notifications(school_id);

  CREATE TABLE IF NOT EXISTS message_threads (
    id TEXT PRIMARY KEY,
    thread_type TEXT NOT NULL DEFAULT 'direct' CHECK(thread_type IN ('direct','group','support')),
    topic TEXT,
    school_id TEXT,
    individual_account_id TEXT,
    created_by TEXT,
    last_message_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_message_threads_school ON message_threads(school_id, last_message_at DESC);
  CREATE INDEX IF NOT EXISTS idx_message_threads_individual ON message_threads(individual_account_id, last_message_at DESC);

  CREATE TABLE IF NOT EXISTS message_thread_participants (
    thread_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_read_message_id TEXT,
    last_read_at DATETIME,
    PRIMARY KEY (thread_id, user_id),
    FOREIGN KEY (thread_id) REFERENCES message_threads(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_message_thread_participants_user ON message_thread_participants(user_id, thread_id);

  CREATE TABLE IF NOT EXISTS call_sessions (
    id TEXT PRIMARY KEY,
    thread_id TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'livekit' CHECK(provider IN ('livekit')),
    room_name TEXT NOT NULL UNIQUE,
    mode TEXT NOT NULL DEFAULT 'audio' CHECK(mode IN ('audio','video')),
    status TEXT NOT NULL DEFAULT 'ringing' CHECK(status IN ('scheduled','ringing','active','ended','missed','failed')),
    initiated_by TEXT NOT NULL,
    ended_by TEXT,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    started_at DATETIME,
    ended_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (thread_id) REFERENCES message_threads(id) ON DELETE CASCADE,
    FOREIGN KEY (initiated_by) REFERENCES users(id),
    FOREIGN KEY (ended_by) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_call_sessions_thread ON call_sessions(thread_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_call_sessions_status ON call_sessions(status, created_at DESC);

  CREATE TABLE IF NOT EXISTS session_registry (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    school_id TEXT,
    individual_account_id TEXT,
    refresh_token_hash TEXT NOT NULL,
    ip_address TEXT,
    user_agent TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME,
    revoked_at DATETIME,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_session_registry_user ON session_registry(user_id, revoked_at, created_at DESC);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_session_registry_refresh_hash ON session_registry(refresh_token_hash);

  CREATE TABLE IF NOT EXISTS oauth_handoffs (
    code TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    consumed_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_oauth_handoffs_user ON oauth_handoffs(user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS analytics_events (
    id TEXT PRIMARY KEY,
    event_name TEXT NOT NULL,
    event_source TEXT NOT NULL DEFAULT 'web' CHECK(event_source IN ('web','server','worker')),
    user_id TEXT,
    school_id TEXT,
    individual_account_id TEXT,
    session_id TEXT,
    route TEXT,
    entity_type TEXT,
    entity_id TEXT,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (session_id) REFERENCES session_registry(id)
  );
  CREATE INDEX IF NOT EXISTS idx_analytics_events_name ON analytics_events(event_name, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_analytics_events_user ON analytics_events(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_analytics_events_school ON analytics_events(school_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_analytics_events_individual ON analytics_events(individual_account_id, created_at DESC);
`);

// ── Vector Knowledge Base tables ────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS document_chunks (
    id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    content TEXT NOT NULL,
    embedding TEXT,
    token_count INTEGER DEFAULT 0,
    school_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_chunks_document ON document_chunks(document_id);
  CREATE INDEX IF NOT EXISTS idx_chunks_school ON document_chunks(school_id);
  CREATE INDEX IF NOT EXISTS idx_chunks_embedded ON document_chunks(school_id, embedding);

  CREATE TABLE IF NOT EXISTS training_jobs (
    id TEXT PRIMARY KEY,
    school_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','completed','failed')),
    total_docs INTEGER DEFAULT 0,
    processed_docs INTEGER DEFAULT 0,
    total_chunks INTEGER DEFAULT 0,
    embedded_chunks INTEGER DEFAULT 0,
    error_message TEXT,
    started_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME,
    FOREIGN KEY (started_by) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_training_jobs_school ON training_jobs(school_id);

  CREATE TABLE IF NOT EXISTS training_sources (
    id TEXT PRIMARY KEY,
    school_id TEXT,
    source_type TEXT NOT NULL CHECK(source_type IN ('document','url','text','qa_pair')),
    title TEXT NOT NULL,
    content TEXT,
    url TEXT,
    question TEXT,
    answer TEXT,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','archived')),
    chunk_count INTEGER DEFAULT 0,
    embedded INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_training_sources_school ON training_sources(school_id);
`);

// Add embedding model config column
addColumn("training_jobs", "model_name", "TEXT");
addColumn("documents", "chunk_count", "INTEGER DEFAULT 0");
addColumn("documents", "embedded", "INTEGER DEFAULT 0");

// ── Advanced AI Knowledge tables ────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS chat_feedback (
    id TEXT PRIMARY KEY,
    message_id TEXT NOT NULL,
    conversation_id TEXT,
    user_id TEXT NOT NULL,
    school_id TEXT,
    rating TEXT NOT NULL CHECK(rating IN ('up','down')),
    comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_chat_feedback_conv ON chat_feedback(conversation_id);
  CREATE INDEX IF NOT EXISTS idx_chat_feedback_school ON chat_feedback(school_id);

  CREATE TABLE IF NOT EXISTS knowledge_entities (
    id TEXT PRIMARY KEY,
    school_id TEXT,
    name TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    description TEXT,
    source_document_id TEXT,
    mentions INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (source_document_id) REFERENCES documents(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_entities_school ON knowledge_entities(school_id);
  CREATE INDEX IF NOT EXISTS idx_entities_type ON knowledge_entities(school_id, entity_type);

  CREATE TABLE IF NOT EXISTS entity_relations (
    id TEXT PRIMARY KEY,
    school_id TEXT,
    source_entity_id TEXT NOT NULL,
    target_entity_id TEXT NOT NULL,
    relation_type TEXT NOT NULL,
    confidence REAL DEFAULT 1.0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (source_entity_id) REFERENCES knowledge_entities(id) ON DELETE CASCADE,
    FOREIGN KEY (target_entity_id) REFERENCES knowledge_entities(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_relations_school ON entity_relations(school_id);

  CREATE TABLE IF NOT EXISTS document_summaries (
    id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL UNIQUE,
    school_id TEXT,
    summary TEXT NOT NULL,
    key_topics TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_summaries_school ON document_summaries(school_id);

  CREATE TABLE IF NOT EXISTS search_analytics (
    id TEXT PRIMARY KEY,
    school_id TEXT,
    query TEXT NOT NULL,
    results_count INTEGER DEFAULT 0,
    top_score REAL,
    search_method TEXT,
    response_time_ms INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_search_analytics_school ON search_analytics(school_id);
`);

// Add metadata columns to document_chunks
addColumn("document_chunks", "chunk_type", "TEXT DEFAULT 'text'");
addColumn("document_chunks", "metadata", "TEXT");

// ── New feature tables ──────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS exams (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    course_id TEXT,
    exam_type TEXT DEFAULT 'midterm' CHECK(exam_type IN ('midterm','final','quiz','practical','mock')),
    date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    room TEXT,
    max_marks REAL DEFAULT 100,
    passing_marks REAL DEFAULT 40,
    status TEXT DEFAULT 'scheduled' CHECK(status IN ('scheduled','ongoing','completed','cancelled','postponed')),
    instructions TEXT,
    invigilator_id TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (invigilator_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_exams_school ON exams(school_id);
  CREATE INDEX IF NOT EXISTS idx_exams_course ON exams(course_id);
  CREATE INDEX IF NOT EXISTS idx_exams_date ON exams(date);

  CREATE TABLE IF NOT EXISTS exam_results (
    id TEXT PRIMARY KEY,
    exam_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    marks_obtained REAL,
    grade TEXT,
    remarks TEXT,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending','graded','absent','disqualified')),
    publish_status TEXT CHECK(publish_status IN ('draft','published','withheld')),
    published_at DATETIME,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_exam_results_exam ON exam_results(exam_id);
  CREATE INDEX IF NOT EXISTS idx_exam_results_student ON exam_results(student_id);
  CREATE INDEX IF NOT EXISTS idx_exam_results_school ON exam_results(school_id);

  CREATE TABLE IF NOT EXISTS exam_attendees (
    id TEXT PRIMARY KEY,
    exam_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    attendance_status TEXT DEFAULT 'registered' CHECK(attendance_status IN ('registered','checked_in','absent','excused')),
    seat_number TEXT,
    room TEXT,
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(id),
    UNIQUE(exam_id, student_id, school_id)
  );
  CREATE INDEX IF NOT EXISTS idx_exam_attendees_exam ON exam_attendees(exam_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_exam_attendees_student ON exam_attendees(student_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_exam_attendees_school ON exam_attendees(school_id);

  CREATE TABLE IF NOT EXISTS exam_sessions (
    id TEXT PRIMARY KEY,
    exam_id TEXT NOT NULL,
    teacher_id TEXT NOT NULL,
    student_ids_json TEXT DEFAULT '[]',
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending','active','ended')),
    integrity_events_json TEXT DEFAULT '[]',
    school_id TEXT NOT NULL,
    started_at DATETIME,
    ended_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_exam_sessions_school ON exam_sessions(school_id);
  CREATE INDEX IF NOT EXISTS idx_exam_sessions_teacher ON exam_sessions(teacher_id);
  CREATE INDEX IF NOT EXISTS idx_exam_sessions_exam ON exam_sessions(exam_id);

  CREATE TABLE IF NOT EXISTS library_books (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    author TEXT,
    isbn TEXT,
    category TEXT,
    publisher TEXT,
    year_published INTEGER,
    total_copies INTEGER DEFAULT 1,
    available_copies INTEGER DEFAULT 1,
    location TEXT,
    status TEXT DEFAULT 'available' CHECK(status IN ('available','low-stock','unavailable')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_library_books_school ON library_books(school_id);
  CREATE INDEX IF NOT EXISTS idx_library_books_isbn ON library_books(isbn);

  CREATE TABLE IF NOT EXISTS library_transactions (
    id TEXT PRIMARY KEY,
    book_id TEXT NOT NULL,
    borrower_id TEXT NOT NULL,
    borrower_type TEXT DEFAULT 'student' CHECK(borrower_type IN ('student','teacher','staff')),
    issue_date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    return_date TEXT,
    fine_amount REAL DEFAULT 0,
    status TEXT DEFAULT 'issued' CHECK(status IN ('issued','returned','overdue','lost')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (book_id) REFERENCES library_books(id)
  );
  CREATE INDEX IF NOT EXISTS idx_library_tx_school ON library_transactions(school_id);
  CREATE INDEX IF NOT EXISTS idx_library_tx_book ON library_transactions(book_id);
  CREATE INDEX IF NOT EXISTS idx_library_tx_borrower ON library_transactions(borrower_id);

  CREATE TABLE IF NOT EXISTS school_events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    event_type TEXT DEFAULT 'academic' CHECK(event_type IN ('academic','cultural','sports','holiday','meeting','exam','other')),
    start_date TEXT NOT NULL,
    end_date TEXT,
    start_time TEXT,
    end_time TEXT,
    location TEXT,
    organizer_id TEXT,
    target_audience TEXT DEFAULT 'all' CHECK(target_audience IN ('all','teachers','parents','students','staff')),
    is_holiday INTEGER DEFAULT 0,
    color TEXT DEFAULT '#4F46E5',
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organizer_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_events_school ON school_events(school_id);
  CREATE INDEX IF NOT EXISTS idx_events_date ON school_events(start_date);

  CREATE TABLE IF NOT EXISTS discipline_records (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    incident_type TEXT DEFAULT 'minor' CHECK(incident_type IN ('minor','moderate','major','critical')),
    category TEXT DEFAULT 'behavioral' CHECK(category IN ('behavioral','academic','attendance','bullying','vandalism','other','positive')),
    title TEXT NOT NULL,
    description TEXT,
    action_taken TEXT,
    reported_by TEXT,
    date TEXT NOT NULL,
    parent_notified INTEGER DEFAULT 0,
    status TEXT DEFAULT 'open' CHECK(status IN ('open','investigating','resolved','escalated')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (reported_by) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_discipline_school ON discipline_records(school_id);
  CREATE INDEX IF NOT EXISTS idx_discipline_student ON discipline_records(student_id);

  CREATE TABLE IF NOT EXISTS report_cards (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    term TEXT NOT NULL,
    academic_year TEXT NOT NULL,
    gpa REAL,
    total_marks REAL,
    percentage REAL,
    rank INTEGER,
    attendance_percentage REAL,
    teacher_remarks TEXT,
    principal_remarks TEXT,
    status TEXT DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_report_cards_school ON report_cards(school_id);
  CREATE INDEX IF NOT EXISTS idx_report_cards_student ON report_cards(student_id);

  CREATE TABLE IF NOT EXISTS visitors (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    purpose TEXT NOT NULL,
    visiting_whom TEXT,
    id_type TEXT,
    id_number TEXT,
    check_in TEXT NOT NULL,
    check_out TEXT,
    badge_number TEXT,
    vehicle_number TEXT,
    status TEXT DEFAULT 'checked-in' CHECK(status IN ('checked-in','checked-out','expected','denied')),
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_visitors_school ON visitors(school_id);
  CREATE INDEX IF NOT EXISTS idx_visitors_status ON visitors(status);

  CREATE TABLE IF NOT EXISTS substitutions (
    id TEXT PRIMARY KEY,
    original_teacher_id TEXT NOT NULL,
    substitute_teacher_id TEXT,
    course_id TEXT,
    date TEXT NOT NULL,
    start_time TEXT,
    end_time TEXT,
    room TEXT,
    reason TEXT,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending','confirmed','completed','cancelled')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (original_teacher_id) REFERENCES users(id),
    FOREIGN KEY (substitute_teacher_id) REFERENCES users(id),
    FOREIGN KEY (course_id) REFERENCES courses(id)
  );
  CREATE INDEX IF NOT EXISTS idx_substitutions_school ON substitutions(school_id);
  CREATE INDEX IF NOT EXISTS idx_substitutions_date ON substitutions(date);

  CREATE TABLE IF NOT EXISTS fee_structures (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    grade TEXT,
    amount REAL NOT NULL,
    frequency TEXT DEFAULT 'monthly' CHECK(frequency IN ('monthly','quarterly','semester','annual','one-time')),
    category TEXT DEFAULT 'tuition' CHECK(category IN ('tuition','transport','library','lab','sports','exam','other')),
    academic_year TEXT,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','inactive')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_fee_structures_school ON fee_structures(school_id);

  CREATE TABLE IF NOT EXISTS timetable_slots (
    id TEXT PRIMARY KEY,
    course_id TEXT,
    teacher_id TEXT,
    room TEXT,
    day_of_week TEXT NOT NULL CHECK(day_of_week IN ('monday','tuesday','wednesday','thursday','friday','saturday','sunday')),
    period INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_timetable_school ON timetable_slots(school_id);
  CREATE INDEX IF NOT EXISTS idx_timetable_day ON timetable_slots(day_of_week);
  CREATE INDEX IF NOT EXISTS idx_timetable_teacher_day ON timetable_slots(school_id, teacher_id, day_of_week);
  CREATE INDEX IF NOT EXISTS idx_timetable_room_day ON timetable_slots(school_id, room, day_of_week);
  CREATE INDEX IF NOT EXISTS idx_timetable_course_day ON timetable_slots(school_id, course_id, day_of_week);

  -- Bulk Notifications
  CREATE TABLE IF NOT EXISTS bulk_notifications (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    channel TEXT NOT NULL CHECK(channel IN ('email','sms','both')),
    target_audience TEXT DEFAULT 'all' CHECK(target_audience IN ('all','students','parents','staff','teachers','custom')),
    recipient_count INTEGER DEFAULT 0,
    delivered_count INTEGER DEFAULT 0,
    failed_count INTEGER DEFAULT 0,
    status TEXT DEFAULT 'draft' CHECK(status IN ('draft','sending','sent','failed','cancelled')),
    scheduled_at TEXT,
    sent_at TEXT,
    created_by TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_bulk_notif_school ON bulk_notifications(school_id);

  -- Hostel Management
  CREATE TABLE IF NOT EXISTS hostel_rooms (
    id TEXT PRIMARY KEY,
    building_name TEXT NOT NULL,
    room_number TEXT NOT NULL,
    floor INTEGER DEFAULT 0,
    room_type TEXT DEFAULT 'shared' CHECK(room_type IN ('single','double','shared','dormitory')),
    capacity INTEGER NOT NULL DEFAULT 1,
    occupied INTEGER DEFAULT 0,
    gender TEXT CHECK(gender IN ('male','female','any')),
    amenities TEXT,
    monthly_fee REAL DEFAULT 0,
    status TEXT DEFAULT 'available' CHECK(status IN ('available','full','maintenance','closed')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_hostel_rooms_school ON hostel_rooms(school_id);

  CREATE TABLE IF NOT EXISTS hostel_allocations (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    bed_number TEXT,
    check_in TEXT NOT NULL,
    check_out TEXT,
    meal_plan TEXT DEFAULT 'full' CHECK(meal_plan IN ('full','breakfast-only','none')),
    status TEXT DEFAULT 'active' CHECK(status IN ('active','vacated','transferred')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (room_id) REFERENCES hostel_rooms(id),
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_hostel_alloc_school ON hostel_allocations(school_id);

  -- Custom Forms / Surveys
  CREATE TABLE IF NOT EXISTS custom_forms (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    form_type TEXT DEFAULT 'survey' CHECK(form_type IN ('survey','feedback','rsvp','registration','other')),
    fields TEXT NOT NULL,
    target_audience TEXT DEFAULT 'all',
    is_active INTEGER DEFAULT 1,
    starts_at TEXT,
    ends_at TEXT,
    response_count INTEGER DEFAULT 0,
    created_by TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_custom_forms_school ON custom_forms(school_id);

  CREATE TABLE IF NOT EXISTS form_responses (
    id TEXT PRIMARY KEY,
    form_id TEXT NOT NULL,
    respondent_id TEXT,
    respondent_name TEXT,
    respondent_email TEXT,
    answers TEXT NOT NULL,
    submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    school_id TEXT NOT NULL,
    FOREIGN KEY (form_id) REFERENCES custom_forms(id)
  );
  CREATE INDEX IF NOT EXISTS idx_form_responses_form ON form_responses(form_id);

  -- Alumni Management
  CREATE TABLE IF NOT EXISTS alumni (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    graduation_year INTEGER NOT NULL,
    degree TEXT,
    department TEXT,
    current_company TEXT,
    current_position TEXT,
    location TEXT,
    linkedin_url TEXT,
    engagement_level TEXT DEFAULT 'inactive' CHECK(engagement_level IN ('active','moderate','inactive')),
    total_donations REAL DEFAULT 0,
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_alumni_school ON alumni(school_id);
  CREATE INDEX IF NOT EXISTS idx_alumni_year ON alumni(graduation_year);

  CREATE TABLE IF NOT EXISTS alumni_donations (
    id TEXT PRIMARY KEY,
    alumni_id TEXT NOT NULL,
    amount REAL NOT NULL,
    purpose TEXT,
    date TEXT NOT NULL,
    payment_method TEXT,
    receipt_number TEXT,
    status TEXT DEFAULT 'completed' CHECK(status IN ('pledged','completed','cancelled')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (alumni_id) REFERENCES alumni(id)
  );
  CREATE INDEX IF NOT EXISTS idx_alumni_donations_alumni ON alumni_donations(alumni_id);

  -- Student ID Cards
  CREATE TABLE IF NOT EXISTS student_id_cards (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    student_name TEXT NOT NULL,
    class_name TEXT,
    photo_url TEXT,
    card_number TEXT NOT NULL,
    barcode_data TEXT,
    qr_data TEXT,
    issue_date TEXT NOT NULL,
    expiry_date TEXT NOT NULL,
    status TEXT DEFAULT 'active' CHECK(status IN ('active','expired','revoked','lost')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_id_cards_school ON student_id_cards(school_id);
  CREATE INDEX IF NOT EXISTS idx_id_cards_student ON student_id_cards(student_id);

  -- Asset/Device Management
  CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    asset_tag TEXT,
    category TEXT NOT NULL CHECK(category IN ('laptop','projector','tablet','printer','camera','monitor','other')),
    brand TEXT,
    model TEXT,
    serial_number TEXT,
    purchase_date TEXT,
    purchase_cost REAL,
    warranty_expiry TEXT,
    condition TEXT DEFAULT 'good' CHECK(condition IN ('new','good','fair','poor','damaged','retired')),
    assigned_to TEXT,
    assigned_to_name TEXT,
    location TEXT,
    status TEXT DEFAULT 'available' CHECK(status IN ('available','assigned','maintenance','retired','lost')),
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_assets_school ON assets(school_id);
  CREATE INDEX IF NOT EXISTS idx_assets_assigned ON assets(assigned_to);

  -- Academic Year Rollover
  CREATE TABLE IF NOT EXISTS academic_years (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    is_current INTEGER DEFAULT 0,
    status TEXT DEFAULT 'active' CHECK(status IN ('planning','active','completed','archived')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_academic_years_school ON academic_years(school_id);

  CREATE TABLE IF NOT EXISTS rollover_logs (
    id TEXT PRIMARY KEY,
    from_year_id TEXT NOT NULL,
    to_year_id TEXT NOT NULL,
    action TEXT NOT NULL CHECK(action IN ('promote','retain','transfer','archive')),
    affected_students INTEGER DEFAULT 0,
    affected_sections INTEGER DEFAULT 0,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending','in-progress','completed','failed','rolled-back')),
    performed_by TEXT,
    details TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (from_year_id) REFERENCES academic_years(id),
    FOREIGN KEY (to_year_id) REFERENCES academic_years(id)
  );
  CREATE INDEX IF NOT EXISTS idx_rollover_school ON rollover_logs(school_id);

  CREATE TABLE IF NOT EXISTS lesson_plans (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    subject TEXT,
    class_id TEXT,
    teacher_id TEXT NOT NULL,
    content TEXT,
    objectives TEXT,
    resources TEXT,
    status TEXT DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
    lesson_date TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id)
  );
  CREATE INDEX IF NOT EXISTS idx_lesson_plans_teacher ON lesson_plans(teacher_id, school_id);

  CREATE TABLE IF NOT EXISTS meetings (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    with_name TEXT,
    meeting_type TEXT DEFAULT 'in-person' CHECK(meeting_type IN ('video','in-person','phone')),
    meeting_date TEXT,
    start_time TEXT,
    duration_minutes INTEGER DEFAULT 30,
    location TEXT,
    video_link TEXT,
    notes TEXT,
    teacher_id TEXT NOT NULL,
    status TEXT DEFAULT 'scheduled' CHECK(status IN ('scheduled','completed','cancelled')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_meetings_teacher ON meetings(teacher_id, school_id);

  -- Support tickets (student, parent, teacher)
  CREATE TABLE IF NOT EXISTS support_tickets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    subject TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Low','Medium','High','Urgent')),
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in-progress','resolved','closed')),
    school_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_support_tickets_user ON support_tickets(user_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status, school_id);

  -- Office hours (weekly availability for teachers)
  CREATE TABLE IF NOT EXISTS office_hours (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    day_of_week TEXT NOT NULL CHECK(day_of_week IN ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')),
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    location TEXT,
    enabled INTEGER NOT NULL DEFAULT 1,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_office_hours_teacher ON office_hours(teacher_id, school_id);

  -- User preferences (teacher/student/parent preferences)
  CREATE TABLE IF NOT EXISTS user_preferences (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    preferences TEXT NOT NULL DEFAULT '{}',
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(user_id, category, school_id)
  );
  CREATE INDEX IF NOT EXISTS idx_user_prefs_user ON user_preferences(user_id, school_id);
`);

addColumn("exam_results", "publish_status", "TEXT");
addColumn("exam_results", "published_at", "DATETIME");
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_exam_results_publish_status
    ON exam_results(school_id, publish_status);
  CREATE INDEX IF NOT EXISTS idx_exam_results_student_publish
    ON exam_results(student_id, school_id, publish_status);
`);

// Add score column to grades table for existing databases
try {
  db.exec("ALTER TABLE grades ADD COLUMN score REAL");
} catch {
  // Column already exists — no-op
}

// ── Row interfaces for seed functions ────────────────────────────────────────
interface CountRow {
  cnt: number;
}
interface IdNameRow {
  id: string;
  name: string;
}
interface IdRow {
  id: string;
}

// Seed sample data for new modules
const seedNewModules = db.transaction(() => {
  const schoolId = "school_1";

  // Check if already seeded
  const existingExam = db
    .prepare("SELECT COUNT(*) as cnt FROM exams WHERE school_id = ?")
    .get(schoolId) as CountRow;
  if (existingExam.cnt > 0) return;

  const uuid = uuidv4;

  // Seed exams
  const examIds = Array.from({ length: 6 }, () => uuid());
  const courseRows = db
    .prepare("SELECT id, name FROM courses WHERE school_id = ? LIMIT 6")
    .all(schoolId) as IdNameRow[];
  const teacherRows = db
    .prepare("SELECT id, name FROM users WHERE school_id = ? AND role = 'teacher' LIMIT 4")
    .all(schoolId) as IdNameRow[];

  const examTypes = ["midterm", "final", "quiz", "practical", "mock"];
  const examStatuses = [
    "scheduled",
    "completed",
    "scheduled",
    "completed",
    "scheduled",
    "scheduled",
  ];
  examIds.forEach((id, i) => {
    const course = courseRows[i % courseRows.length];
    const teacher = teacherRows[i % teacherRows.length];
    const d = new Date();
    d.setDate(d.getDate() + (i * 7 - 14));
    db.prepare(
      `INSERT OR IGNORE INTO exams (id, title, course_id, exam_type, date, start_time, end_time, room, max_marks, status, invigilator_id, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      `${course?.name || "General"} ${examTypes[i % examTypes.length]}`,
      course?.id,
      examTypes[i % examTypes.length],
      d.toISOString().split("T")[0],
      "09:00",
      "11:00",
      `Room ${101 + i}`,
      100,
      examStatuses[i],
      teacher?.id,
      schoolId,
    );
  });

  // Seed library books
  const books = [
    {
      title: "Introduction to Algorithms",
      author: "Thomas Cormen",
      isbn: "978-0262033848",
      category: "Computer Science",
      copies: 5,
    },
    {
      title: "Physics: Principles with Applications",
      author: "Douglas Giancoli",
      isbn: "978-0321625922",
      category: "Physics",
      copies: 8,
    },
    {
      title: "Organic Chemistry",
      author: "Paula Bruice",
      isbn: "978-0134042282",
      category: "Chemistry",
      copies: 4,
    },
    {
      title: "Calculus: Early Transcendentals",
      author: "James Stewart",
      isbn: "978-1285741550",
      category: "Mathematics",
      copies: 10,
    },
    {
      title: "World History: Patterns of Interaction",
      author: "Roger Beck",
      isbn: "978-0547491127",
      category: "History",
      copies: 7,
    },
    {
      title: "English Literature Anthology",
      author: "Various Authors",
      isbn: "978-0199296828",
      category: "English",
      copies: 6,
    },
    {
      title: "Biology: Life on Earth",
      author: "Teresa Audesirk",
      isbn: "978-0134254876",
      category: "Biology",
      copies: 5,
    },
    {
      title: "The Art of Public Speaking",
      author: "Stephen Lucas",
      isbn: "978-0073523910",
      category: "Communication",
      copies: 3,
    },
  ];
  books.forEach((b) => {
    const avail = b.copies - Math.floor(Math.random() * 3);
    db.prepare(
      `INSERT OR IGNORE INTO library_books (id, title, author, isbn, category, total_copies, available_copies, status, school_id) VALUES (?,?,?,?,?,?,?,?,?)`,
    ).run(
      uuid(),
      b.title,
      b.author,
      b.isbn,
      b.category,
      b.copies,
      avail,
      avail > 1 ? "available" : avail === 1 ? "low-stock" : "unavailable",
      schoolId,
    );
  });

  // Seed library transactions
  const studentRows = db
    .prepare("SELECT id, name FROM students WHERE school_id = ? LIMIT 8")
    .all(schoolId) as IdNameRow[];
  const bookRows = db
    .prepare("SELECT id FROM library_books WHERE school_id = ?")
    .all(schoolId) as IdRow[];
  for (let i = 0; i < 10; i++) {
    const d = new Date();
    d.setDate(d.getDate() - Math.floor(Math.random() * 30));
    const due = new Date(d);
    due.setDate(due.getDate() + 14);
    const isReturned = Math.random() > 0.5;
    const retDate = isReturned ? new Date(d.getTime() + Math.random() * 86400000 * 12) : null;
    const isOverdue = !isReturned && due < new Date();
    db.prepare(
      `INSERT OR IGNORE INTO library_transactions (id, book_id, borrower_id, borrower_type, issue_date, due_date, return_date, status, school_id) VALUES (?,?,?,?,?,?,?,?,?)`,
    ).run(
      uuid(),
      bookRows[i % bookRows.length]?.id,
      studentRows[i % studentRows.length]?.id,
      "student",
      d.toISOString().split("T")[0],
      due.toISOString().split("T")[0],
      retDate?.toISOString().split("T")[0] || null,
      isReturned ? "returned" : isOverdue ? "overdue" : "issued",
      schoolId,
    );
  }

  // Seed school events
  const eventTypes = ["academic", "cultural", "sports", "holiday", "meeting", "exam"];
  const eventTitles = [
    "Parent-Teacher Conference",
    "Annual Sports Day",
    "Science Fair",
    "Winter Break",
    "Staff Meeting",
    "Mid-Term Exams",
    "Cultural Festival",
    "Graduation Ceremony",
  ];
  const eventColors = [
    "#4F46E5",
    "#10B981",
    "#F59E0B",
    "#EF4444",
    "#6366F1",
    "#8B5CF6",
    "#EC4899",
    "#14B8A6",
  ];
  eventTitles.forEach((title, i) => {
    const d = new Date();
    d.setDate(d.getDate() + (i * 10 - 20));
    const end = new Date(d);
    end.setDate(end.getDate() + (i % 3 === 0 ? 3 : 0));
    db.prepare(
      `INSERT OR IGNORE INTO school_events (id, title, description, event_type, start_date, end_date, location, target_audience, is_holiday, color, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      uuid(),
      title,
      `${title} - school wide event`,
      eventTypes[i % eventTypes.length],
      d.toISOString().split("T")[0],
      end.toISOString().split("T")[0],
      ["Main Hall", "Auditorium", "Sports Ground", "Library", "Conference Room"][i % 5],
      "all",
      title.includes("Break") ? 1 : 0,
      eventColors[i],
      schoolId,
    );
  });

  // Seed discipline records
  const incidentTypes = ["minor", "moderate", "major", "minor", "moderate"];
  const categories = ["behavioral", "attendance", "academic", "bullying", "other"];
  const titles = [
    "Late to class",
    "Disruptive behavior",
    "Plagiarism detected",
    "Bullying incident",
    "Dress code violation",
  ];
  titles.forEach((title, i) => {
    const d = new Date();
    d.setDate(d.getDate() - Math.floor(Math.random() * 60));
    const student = studentRows[i % studentRows.length];
    const teacher = teacherRows[i % teacherRows.length];
    db.prepare(
      `INSERT OR IGNORE INTO discipline_records (id, student_id, incident_type, category, title, description, reported_by, date, status, school_id) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      uuid(),
      student?.id,
      incidentTypes[i],
      categories[i],
      title,
      `${title} - details pending review`,
      teacher?.id,
      d.toISOString().split("T")[0],
      i < 3 ? "resolved" : "open",
      schoolId,
    );
  });

  // Seed visitors
  const visitorNames = [
    "John Smith",
    "Maria Garcia",
    "Ahmed Hassan",
    "Sarah Wilson",
    "Robert Chen",
  ];
  const purposes = ["Parent meeting", "Vendor delivery", "Interview", "Campus tour", "Maintenance"];
  visitorNames.forEach((name, i) => {
    const d = new Date();
    d.setDate(d.getDate() - Math.floor(Math.random() * 7));
    db.prepare(
      `INSERT OR IGNORE INTO visitors (id, name, phone, purpose, visiting_whom, check_in, status, school_id) VALUES (?,?,?,?,?,?,?,?)`,
    ).run(
      uuid(),
      name,
      `+1-555-${1000 + i}`,
      purposes[i],
      ["Principal", "HR Office", "Teacher", "Admin", "Facilities"][i],
      d.toISOString(),
      i < 3 ? "checked-out" : "checked-in",
      schoolId,
    );
  });

  // Seed report cards
  studentRows.slice(0, 5).forEach((student: IdNameRow, i) => {
    db.prepare(
      `INSERT OR IGNORE INTO report_cards (id, student_id, term, academic_year, gpa, percentage, rank, attendance_percentage, teacher_remarks, status, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      uuid(),
      student.id,
      "Fall 2025",
      "2025-2026",
      3.2 + Math.random() * 0.8,
      75 + Math.random() * 20,
      i + 1,
      85 + Math.random() * 15,
      "Good performance overall",
      i < 3 ? "published" : "draft",
      schoolId,
    );
  });

  // Seed fee structures
  const fees = [
    { name: "Tuition Fee", amount: 5000, freq: "semester", cat: "tuition" },
    { name: "Transport Fee", amount: 500, freq: "monthly", cat: "transport" },
    { name: "Library Fee", amount: 200, freq: "annual", cat: "library" },
    { name: "Lab Fee", amount: 300, freq: "semester", cat: "lab" },
    { name: "Sports Fee", amount: 150, freq: "annual", cat: "sports" },
    { name: "Exam Fee", amount: 100, freq: "semester", cat: "exam" },
  ];
  fees.forEach((f) => {
    db.prepare(
      `INSERT OR IGNORE INTO fee_structures (id, name, amount, frequency, category, academic_year, status, school_id) VALUES (?,?,?,?,?,?,?,?)`,
    ).run(uuid(), f.name, f.amount, f.freq, f.cat, "2025-2026", "active", schoolId);
  });

  // Seed substitutions
  if (teacherRows.length >= 2) {
    for (let i = 0; i < 3; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i * 2);
      const course = courseRows[i % courseRows.length];
      db.prepare(
        `INSERT OR IGNORE INTO substitutions (id, original_teacher_id, substitute_teacher_id, course_id, date, start_time, end_time, reason, status, school_id) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        uuid(),
        teacherRows[0].id,
        teacherRows[1].id,
        course?.id,
        d.toISOString().split("T")[0],
        "09:00",
        "10:00",
        ["Sick leave", "Conference", "Personal"][i],
        i === 2 ? "completed" : "confirmed",
        schoolId,
      );
    }
  }
});
try {
  seedNewModules();
} catch (e) {
  logger.warn("Seed new modules:", { error: (e as Error).message });
}

// Seed new modules (wave 2)
const seedWave2 = db.transaction(() => {
  const schoolId = "school_1";
  const existing = db
    .prepare("SELECT COUNT(*) as cnt FROM bulk_notifications WHERE school_id = ?")
    .get(schoolId) as CountRow;
  if (existing.cnt > 0) return;
  const uuid = uuidv4;
  const studentRows = db
    .prepare("SELECT id, name FROM students WHERE school_id = ? LIMIT 8")
    .all(schoolId) as IdNameRow[];

  // Bulk Notifications
  const notifs = [
    {
      title: "Winter Break Announcement",
      msg: "School will be closed from Dec 20 to Jan 5. Happy holidays!",
      ch: "both",
      aud: "all",
      status: "sent",
      rc: 450,
      dc: 442,
      fc: 8,
    },
    {
      title: "Parent-Teacher Meeting",
      msg: "PTM scheduled for March 20. Please confirm attendance.",
      ch: "email",
      aud: "parents",
      status: "sent",
      rc: 200,
      dc: 195,
      fc: 5,
    },
    {
      title: "Fee Payment Reminder",
      msg: "Kindly clear pending fees by March 31.",
      ch: "sms",
      aud: "parents",
      status: "sending",
      rc: 200,
      dc: 120,
      fc: 0,
    },
    {
      title: "Sports Day Invitation",
      msg: "Annual sports day on April 10. All are welcome!",
      ch: "both",
      aud: "all",
      status: "draft",
      rc: 0,
      dc: 0,
      fc: 0,
    },
  ];
  notifs.forEach((n) => {
    db.prepare(
      `INSERT OR IGNORE INTO bulk_notifications (id, title, message, channel, target_audience, recipient_count, delivered_count, failed_count, status, school_id) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    ).run(uuid(), n.title, n.msg, n.ch, n.aud, n.rc, n.dc, n.fc, n.status, schoolId);
  });

  // Hostel Rooms
  const rooms = [
    {
      bldg: "Block A",
      num: "A-101",
      floor: 1,
      type: "double",
      cap: 2,
      occ: 2,
      gender: "male",
      fee: 500,
    },
    {
      bldg: "Block A",
      num: "A-102",
      floor: 1,
      type: "double",
      cap: 2,
      occ: 1,
      gender: "male",
      fee: 500,
    },
    {
      bldg: "Block B",
      num: "B-201",
      floor: 2,
      type: "shared",
      cap: 4,
      occ: 3,
      gender: "female",
      fee: 400,
    },
    {
      bldg: "Block B",
      num: "B-202",
      floor: 2,
      type: "single",
      cap: 1,
      occ: 1,
      gender: "female",
      fee: 700,
    },
    {
      bldg: "Block C",
      num: "C-301",
      floor: 3,
      type: "dormitory",
      cap: 8,
      occ: 6,
      gender: "male",
      fee: 300,
    },
  ];
  const roomIds: string[] = [];
  rooms.forEach((r) => {
    const id = uuid();
    roomIds.push(id);
    db.prepare(
      `INSERT OR IGNORE INTO hostel_rooms (id, building_name, room_number, floor, room_type, capacity, occupied, gender, monthly_fee, status, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      r.bldg,
      r.num,
      r.floor,
      r.type,
      r.cap,
      r.occ,
      r.gender,
      r.fee,
      r.occ >= r.cap ? "full" : "available",
      schoolId,
    );
  });
  // Hostel Allocations
  studentRows.slice(0, 4).forEach((s, i) => {
    db.prepare(
      `INSERT OR IGNORE INTO hostel_allocations (id, room_id, student_id, bed_number, check_in, meal_plan, status, school_id) VALUES (?,?,?,?,?,?,?,?)`,
    ).run(
      uuid(),
      roomIds[i % roomIds.length],
      s.id,
      `Bed-${i + 1}`,
      "2025-09-01",
      i % 2 === 0 ? "full" : "breakfast-only",
      "active",
      schoolId,
    );
  });

  // Custom Forms
  const forms = [
    {
      title: "Parent Satisfaction Survey",
      desc: "Annual feedback from parents",
      type: "survey",
      fields: JSON.stringify([
        { label: "Overall Satisfaction", type: "rating", required: true },
        { label: "Comments", type: "textarea", required: false },
      ]),
      aud: "parents",
      active: 1,
      resp: 45,
    },
    {
      title: "Sports Day RSVP",
      desc: "Confirm attendance for sports day",
      type: "rsvp",
      fields: JSON.stringify([
        {
          label: "Will Attend",
          type: "select",
          options: ["Yes", "No", "Maybe"],
          required: true,
        },
        { label: "Number of guests", type: "number", required: false },
      ]),
      aud: "all",
      active: 1,
      resp: 120,
    },
    {
      title: "Teacher Feedback",
      desc: "Student feedback on teaching quality",
      type: "feedback",
      fields: JSON.stringify([
        { label: "Teacher Name", type: "text", required: true },
        { label: "Rating", type: "rating", required: true },
        { label: "Comments", type: "textarea", required: false },
      ]),
      aud: "students",
      active: 0,
      resp: 200,
    },
  ];
  forms.forEach((f) => {
    db.prepare(
      `INSERT OR IGNORE INTO custom_forms (id, title, description, form_type, fields, target_audience, is_active, response_count, school_id) VALUES (?,?,?,?,?,?,?,?,?)`,
    ).run(uuid(), f.title, f.desc, f.type, f.fields, f.aud, f.active, f.resp, schoolId);
  });

  // Alumni
  const alumniData = [
    {
      name: "David Chen",
      email: "david.chen@tech.com",
      year: 2018,
      degree: "Computer Science",
      company: "Google",
      pos: "Senior Engineer",
      loc: "San Francisco",
      eng: "active",
      donations: 5000,
    },
    {
      name: "Sarah Johnson",
      email: "sarah.j@corp.com",
      year: 2015,
      degree: "Business Admin",
      company: "McKinsey",
      pos: "Consultant",
      loc: "New York",
      eng: "active",
      donations: 10000,
    },
    {
      name: "Ahmed Ali",
      email: "ahmed@startup.io",
      year: 2020,
      degree: "Engineering",
      company: "Tesla",
      pos: "Engineer",
      loc: "Austin",
      eng: "moderate",
      donations: 2000,
    },
    {
      name: "Maria Garcia",
      email: "maria.g@hospital.org",
      year: 2012,
      degree: "Medicine",
      company: "Johns Hopkins",
      pos: "Resident",
      loc: "Baltimore",
      eng: "inactive",
      donations: 0,
    },
    {
      name: "James Wilson",
      email: "jwilson@law.edu",
      year: 2019,
      degree: "Law",
      company: "Wilson & Partners",
      pos: "Attorney",
      loc: "Chicago",
      eng: "moderate",
      donations: 3500,
    },
  ];
  const alumniIds: string[] = [];
  alumniData.forEach((a) => {
    const id = uuid();
    alumniIds.push(id);
    db.prepare(
      `INSERT OR IGNORE INTO alumni (id, name, email, graduation_year, degree, department, current_company, current_position, location, engagement_level, total_donations, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      a.name,
      a.email,
      a.year,
      a.degree,
      a.degree,
      a.company,
      a.pos,
      a.loc,
      a.eng,
      a.donations,
      schoolId,
    );
  });
  // Alumni Donations
  alumniIds.slice(0, 3).forEach((aid, i) => {
    db.prepare(
      `INSERT OR IGNORE INTO alumni_donations (id, alumni_id, amount, purpose, date, payment_method, status, school_id) VALUES (?,?,?,?,?,?,?,?)`,
    ).run(
      uuid(),
      aid,
      [5000, 10000, 2000][i],
      ["Scholarship Fund", "Library Expansion", "Sports Equipment"][i],
      "2025-0" + (i + 3) + "-15",
      "bank_transfer",
      "completed",
      schoolId,
    );
  });

  // Student ID Cards
  studentRows.slice(0, 5).forEach((s, i) => {
    const d = new Date("2025-09-01");
    const exp = new Date("2026-08-31");
    db.prepare(
      `INSERT OR IGNORE INTO student_id_cards (id, student_id, student_name, card_number, barcode_data, qr_data, issue_date, expiry_date, status, school_id) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      uuid(),
      s.id,
      s.name,
      `SID-2025-${1000 + i}`,
      `BAR-${1000 + i}`,
      JSON.stringify({
        studentId: s.id,
        name: s.name,
        school: "EduFlow Academy",
      }),
      d.toISOString().split("T")[0],
      exp.toISOString().split("T")[0],
      "active",
      schoolId,
    );
  });

  // Assets
  const assetsData = [
    {
      name: "Dell Latitude 5520",
      tag: "LAP-001",
      cat: "laptop",
      brand: "Dell",
      model: "Latitude 5520",
      sn: "DL5520-001",
      cost: 1200,
      cond: "good",
      status: "assigned",
      assignee: "Mr. Smith",
      loc: "Staff Room 1",
    },
    {
      name: "Epson Projector EB-2250U",
      tag: "PRJ-001",
      cat: "projector",
      brand: "Epson",
      model: "EB-2250U",
      sn: "EP2250-001",
      cost: 2500,
      cond: "good",
      status: "assigned",
      assignee: "Room 201",
      loc: "Building A",
    },
    {
      name: "iPad Air (5th Gen)",
      tag: "TAB-001",
      cat: "tablet",
      brand: "Apple",
      model: "iPad Air 5",
      sn: "IPAD5-001",
      cost: 600,
      cond: "new",
      status: "available",
      assignee: null,
      loc: "IT Storage",
    },
    {
      name: "HP LaserJet Pro",
      tag: "PRT-001",
      cat: "printer",
      brand: "HP",
      model: "LaserJet Pro M404",
      sn: "HP404-001",
      cost: 400,
      cond: "fair",
      status: "assigned",
      assignee: "Admin Office",
      loc: "Admin Block",
    },
    {
      name: "Canon EOS R50",
      tag: "CAM-001",
      cat: "camera",
      brand: "Canon",
      model: "EOS R50",
      sn: "CEOS-001",
      cost: 800,
      cond: "good",
      status: "available",
      assignee: null,
      loc: "AV Room",
    },
    {
      name: 'LG Monitor 27"',
      tag: "MON-001",
      cat: "monitor",
      brand: "LG",
      model: "27UP850",
      sn: "LG27-001",
      cost: 350,
      cond: "good",
      status: "assigned",
      assignee: "Computer Lab",
      loc: "Lab 1",
    },
  ];
  assetsData.forEach((a) => {
    db.prepare(
      `INSERT OR IGNORE INTO assets (id, name, asset_tag, category, brand, model, serial_number, purchase_date, purchase_cost, condition, assigned_to_name, location, status, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      uuid(),
      a.name,
      a.tag,
      a.cat,
      a.brand,
      a.model,
      a.sn,
      "2024-08-15",
      a.cost,
      a.cond,
      a.assignee,
      a.loc,
      a.status,
      schoolId,
    );
  });

  // Academic Years
  const yearIds = [uuid(), uuid(), uuid()];
  const years = [
    {
      name: "2023-2024",
      start: "2023-09-01",
      end: "2024-06-30",
      current: 0,
      status: "completed",
    },
    {
      name: "2024-2025",
      start: "2024-09-01",
      end: "2025-06-30",
      current: 0,
      status: "completed",
    },
    {
      name: "2025-2026",
      start: "2025-09-01",
      end: "2026-06-30",
      current: 1,
      status: "active",
    },
  ];
  years.forEach((y, i) => {
    db.prepare(
      `INSERT OR IGNORE INTO academic_years (id, name, start_date, end_date, is_current, status, school_id) VALUES (?,?,?,?,?,?,?)`,
    ).run(yearIds[i], y.name, y.start, y.end, y.current, y.status, schoolId);
  });
  // Rollover log
  db.prepare(
    `INSERT OR IGNORE INTO rollover_logs (id, from_year_id, to_year_id, action, affected_students, affected_sections, status, details, school_id) VALUES (?,?,?,?,?,?,?,?,?)`,
  ).run(
    uuid(),
    yearIds[0],
    yearIds[1],
    "promote",
    120,
    8,
    "completed",
    "Annual promotion from 2023-24 to 2024-25",
    schoolId,
  );
});
try {
  seedWave2();
} catch (e) {
  logger.warn("Seed wave 2:", { error: (e as Error).message });
}

// Migrate existing DB: add new columns if missing
const addColumnIfNotExists = (table: string, column: string, type: string) => {
  try {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  } catch (_) {
    /* already exists */
  }
};
addColumnIfNotExists("users", "password_reset_token", "TEXT");
addColumnIfNotExists("users", "password_reset_expires", "DATETIME");
addColumnIfNotExists("users", "email_verified", "INTEGER DEFAULT 0");
addColumnIfNotExists("users", "refresh_token", "TEXT");
addColumnIfNotExists("users", "is_super_admin", "INTEGER DEFAULT 0");
addColumnIfNotExists("messages", "thread_id", "TEXT");
addColumnIfNotExists("messages", "read_at", "DATETIME");
addColumnIfNotExists("messages", "delivery_status", "TEXT DEFAULT 'sent'");
addColumnIfNotExists("uploaded_files", "storage_key", "TEXT");
addColumnIfNotExists("uploaded_files", "owner_type", "TEXT DEFAULT 'school'");
addColumnIfNotExists("uploaded_files", "owner_id", "TEXT");
addColumnIfNotExists("uploaded_files", "thread_id", "TEXT");
addColumnIfNotExists("uploaded_files", "message_id", "TEXT");
addColumnIfNotExists("uploaded_files", "file_purpose", "TEXT DEFAULT 'general'");

const getTableCreateSql = (table: string): string => {
  const row = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(table) as { sql?: string | null } | undefined;
  return row?.sql ?? "";
};

const tableExists = (table: string): boolean => {
  const row = db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(table) as { 1?: number } | undefined;
  return !!row;
};

const ensureParentFooterWorkspaceRole = () => {
  const preferenceSql = getTableCreateSql("role_footer_app_preferences");
  const savedItemsSql = getTableCreateSql("role_footer_saved_items");
  if (
    !(
      tableExists("role_footer_app_preferences") &&
      tableExists("role_footer_saved_items") &&
      !(preferenceSql.includes("'parent'") && savedItemsSql.includes("'parent'"))
    )
  ) {
    return;
  }

  db.pragma("foreign_keys = OFF");
  try {
    db.exec(`
      BEGIN;

      DROP TABLE IF EXISTS role_footer_app_preferences_parent_rebuilt;
      CREATE TABLE role_footer_app_preferences_parent_rebuilt (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_role TEXT NOT NULL CHECK(workspace_role IN ('provider','teacher','student','parent','admin')),
        school_id TEXT,
        app_id TEXT NOT NULL,
        last_tab_id TEXT,
        preferences_json TEXT NOT NULL DEFAULT '{}',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO role_footer_app_preferences_parent_rebuilt (
        id, user_id, workspace_role, school_id, app_id, last_tab_id,
        preferences_json, created_at, updated_at
      )
      SELECT
        id, user_id, workspace_role, school_id, app_id, last_tab_id,
        preferences_json, created_at, updated_at
      FROM role_footer_app_preferences;
      DROP TABLE role_footer_app_preferences;
      ALTER TABLE role_footer_app_preferences_parent_rebuilt RENAME TO role_footer_app_preferences;

      DROP TABLE IF EXISTS role_footer_saved_items_parent_rebuilt;
      CREATE TABLE role_footer_saved_items_parent_rebuilt (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        workspace_role TEXT NOT NULL CHECK(workspace_role IN ('provider','teacher','student','parent','admin')),
        school_id TEXT,
        app_id TEXT NOT NULL,
        tab_id TEXT NOT NULL,
        external_id TEXT NOT NULL,
        title TEXT NOT NULL,
        subtitle TEXT,
        image_url TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO role_footer_saved_items_parent_rebuilt (
        id, user_id, workspace_role, school_id, app_id, tab_id, external_id,
        title, subtitle, image_url, metadata_json, created_at, updated_at
      )
      SELECT
        id, user_id, workspace_role, school_id, app_id, tab_id, external_id,
        title, subtitle, image_url, metadata_json, created_at, updated_at
      FROM role_footer_saved_items;
      DROP TABLE role_footer_saved_items;
      ALTER TABLE role_footer_saved_items_parent_rebuilt RENAME TO role_footer_saved_items;

      CREATE UNIQUE INDEX IF NOT EXISTS idx_role_footer_app_preferences_user_role_app ON role_footer_app_preferences(user_id, workspace_role, app_id);
      CREATE INDEX IF NOT EXISTS idx_role_footer_app_preferences_school ON role_footer_app_preferences(school_id, workspace_role, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_role_footer_saved_items_user_tab ON role_footer_saved_items(user_id, workspace_role, app_id, tab_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_role_footer_saved_items_unique ON role_footer_saved_items(user_id, workspace_role, app_id, external_id);
      CREATE INDEX IF NOT EXISTS idx_role_footer_saved_items_school ON role_footer_saved_items(school_id, workspace_role, updated_at DESC);

      COMMIT;
    `);
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  } finally {
    db.pragma("foreign_keys = ON");
  }
};

ensureParentFooterWorkspaceRole();

interface TableInfoRow {
  name: string;
  notnull: number;
}

interface ForeignKeyRow {
  table: string;
  from: string;
}

const getTableInfo = (table: string): TableInfoRow[] =>
  db.prepare(`PRAGMA table_info(${table})`).all() as TableInfoRow[];

const getForeignKeys = (table: string): ForeignKeyRow[] =>
  db.prepare(`PRAGMA foreign_key_list(${table})`).all() as ForeignKeyRow[];

const ensureDisciplineCategorySupportsPositive = () => {
  if (!tableExists("discipline_records")) {
    return;
  }

  const createSql = getTableCreateSql("discipline_records").toLowerCase();
  if (createSql.includes("'positive'")) {
    return;
  }

  db.pragma("foreign_keys = OFF");
  try {
    db.exec(`
      BEGIN IMMEDIATE;

      DROP TABLE IF EXISTS discipline_records_rebuilt_positive_category;
      CREATE TABLE discipline_records_rebuilt_positive_category (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        incident_type TEXT DEFAULT 'minor' CHECK(incident_type IN ('minor','moderate','major','critical')),
        category TEXT DEFAULT 'behavioral' CHECK(category IN ('behavioral','academic','attendance','bullying','vandalism','other','positive')),
        title TEXT NOT NULL,
        description TEXT,
        action_taken TEXT,
        reported_by TEXT,
        date TEXT NOT NULL,
        parent_notified INTEGER DEFAULT 0,
        status TEXT DEFAULT 'open' CHECK(status IN ('open','investigating','resolved','escalated')),
        school_id TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (student_id) REFERENCES students(id),
        FOREIGN KEY (reported_by) REFERENCES users(id)
      );

      INSERT INTO discipline_records_rebuilt_positive_category (
        id, student_id, incident_type, category, title, description,
        action_taken, reported_by, date, parent_notified, status,
        school_id, created_at, updated_at
      )
      SELECT
        id, student_id, incident_type, category, title, description,
        action_taken, reported_by, date, parent_notified, status,
        school_id, created_at, updated_at
      FROM discipline_records;

      DROP TABLE discipline_records;
      ALTER TABLE discipline_records_rebuilt_positive_category RENAME TO discipline_records;
      CREATE INDEX IF NOT EXISTS idx_discipline_school ON discipline_records(school_id);
      CREATE INDEX IF NOT EXISTS idx_discipline_student ON discipline_records(student_id);

      COMMIT;
    `);
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch (rollbackError) {
      logger.warn("Discipline category migration rollback failed", {
        error: rollbackError instanceof Error ? rollbackError.message : String(rollbackError),
      });
    }
    throw error;
  } finally {
    db.pragma("foreign_keys = ON");
  }
};

const hasLegacyUserReferences = (): boolean => {
  const row = db
    .prepare(
      `SELECT 1
       FROM sqlite_master
       WHERE sql LIKE '%users_legacy_roles%'
       LIMIT 1`,
    )
    .get() as { 1?: number } | undefined;
  return !!row;
};

const legacyUsersTableNeedsRebuild = (): boolean => {
  const createSql = getTableCreateSql("users_legacy_roles").toLowerCase();
  if (!createSql) return true;

  return (
    !(
      createSql.includes("'provider'") &&
      createSql.includes("'individual'") &&
      createSql.includes("avatar_url") &&
      createSql.includes("is_super_admin") &&
      createSql.includes("individual_account_id")
    ) || createSql.includes("school_id text not null")
  );
};

const ensureUsersLegacyCompatibility = () => {
  if (!(tableExists("users") && (tableExists("users_legacy_roles") || hasLegacyUserReferences()))) {
    return;
  }

  db.pragma("foreign_keys = OFF");
  try {
    db.exec("BEGIN IMMEDIATE");

    const needsRebuild = !tableExists("users_legacy_roles") || legacyUsersTableNeedsRebuild();

    db.exec(`
      DROP TRIGGER IF EXISTS sync_users_legacy_insert;
      DROP TRIGGER IF EXISTS sync_users_legacy_update;
      DROP TRIGGER IF EXISTS sync_users_legacy_delete;
    `);

    if (needsRebuild) {
      db.exec(`
        DROP TABLE IF EXISTS users_legacy_roles;

        CREATE TABLE IF NOT EXISTS users_legacy_roles (
          id TEXT PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          password TEXT NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('provider','admin','teacher','parent','student','staff','individual')),
          name TEXT,
          phone TEXT,
          avatar_url TEXT,
          school_id TEXT,
          individual_account_id TEXT,
          password_reset_token TEXT,
          password_reset_expires DATETIME,
          email_verified INTEGER DEFAULT 0,
          refresh_token TEXT,
          is_super_admin INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
      `);
    } else {
      addColumnIfNotExists("users_legacy_roles", "avatar_url", "TEXT");
      addColumnIfNotExists("users_legacy_roles", "individual_account_id", "TEXT");
      addColumnIfNotExists("users_legacy_roles", "is_super_admin", "INTEGER DEFAULT 0");
      addColumnIfNotExists("users_legacy_roles", "email_verified", "INTEGER DEFAULT 0");
      addColumnIfNotExists("users_legacy_roles", "refresh_token", "TEXT");
      addColumnIfNotExists("users_legacy_roles", "password_reset_token", "TEXT");
      addColumnIfNotExists("users_legacy_roles", "password_reset_expires", "DATETIME");
    }

    db.exec(`
      INSERT OR REPLACE INTO users_legacy_roles (
        id,
        email,
        password,
        role,
        name,
        phone,
        avatar_url,
        school_id,
        individual_account_id,
        password_reset_token,
        password_reset_expires,
        email_verified,
        refresh_token,
        is_super_admin,
        created_at,
        updated_at
      )
      SELECT
        id,
        email,
        password,
        role,
        name,
        phone,
        avatar_url,
        school_id,
        individual_account_id,
        password_reset_token,
        password_reset_expires,
        COALESCE(email_verified, 0),
        refresh_token,
        COALESCE(is_super_admin, 0),
        created_at,
        updated_at
      FROM users;

      CREATE TRIGGER sync_users_legacy_insert
      AFTER INSERT ON users
      BEGIN
        INSERT OR REPLACE INTO users_legacy_roles (
          id,
          email,
          password,
          role,
          name,
          phone,
          avatar_url,
          school_id,
          individual_account_id,
          password_reset_token,
          password_reset_expires,
          email_verified,
          refresh_token,
          is_super_admin,
          created_at,
          updated_at
        ) VALUES (
          NEW.id,
          NEW.email,
          NEW.password,
          NEW.role,
          NEW.name,
          NEW.phone,
          NEW.avatar_url,
          NEW.school_id,
          NEW.individual_account_id,
          NEW.password_reset_token,
          NEW.password_reset_expires,
          COALESCE(NEW.email_verified, 0),
          NEW.refresh_token,
          COALESCE(NEW.is_super_admin, 0),
          NEW.created_at,
          NEW.updated_at
        );
      END;

      CREATE TRIGGER sync_users_legacy_update
      AFTER UPDATE ON users
      BEGIN
        UPDATE users_legacy_roles
        SET
          email = NEW.email,
          password = NEW.password,
          role = NEW.role,
          name = NEW.name,
          phone = NEW.phone,
          avatar_url = NEW.avatar_url,
          school_id = NEW.school_id,
          individual_account_id = NEW.individual_account_id,
          password_reset_token = NEW.password_reset_token,
          password_reset_expires = NEW.password_reset_expires,
          email_verified = COALESCE(NEW.email_verified, 0),
          refresh_token = NEW.refresh_token,
          is_super_admin = COALESCE(NEW.is_super_admin, 0),
          created_at = NEW.created_at,
          updated_at = NEW.updated_at
        WHERE id = NEW.id;
      END;

      CREATE TRIGGER sync_users_legacy_delete
      AFTER DELETE ON users
      BEGIN
        DELETE FROM users_legacy_roles WHERE id = OLD.id;
      END;
    `);

    db.exec("COMMIT");
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      /* ignore rollback failures */
    }
    throw error;
  } finally {
    db.pragma("foreign_keys = ON");
  }
};

const ensureUsersRoleSupportsProviderAndOwnership = () => {
  const createSql = getTableCreateSql("users").toLowerCase();
  if (
    createSql.includes("'provider'") &&
    createSql.includes("'individual'") &&
    createSql.includes("individual_account_id") &&
    !createSql.includes("school_id text not null")
  ) {
    return;
  }

  db.pragma("foreign_keys = OFF");
  try {
    db.exec(`
      DROP TABLE IF EXISTS users_rebuilt_roles;

      CREATE TABLE users_rebuilt_roles (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('provider','admin','teacher','parent','student','staff','individual')),
        name TEXT,
        phone TEXT,
        avatar_url TEXT,
        school_id TEXT,
        individual_account_id TEXT,
        password_reset_token TEXT,
        password_reset_expires DATETIME,
        email_verified INTEGER DEFAULT 0,
        refresh_token TEXT,
        is_super_admin INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      INSERT INTO users_rebuilt_roles (
        id,
        email,
        password,
        role,
        name,
        phone,
        avatar_url,
        school_id,
        individual_account_id,
        password_reset_token,
        password_reset_expires,
        email_verified,
        refresh_token,
        is_super_admin,
        created_at,
        updated_at
      )
      SELECT
        id,
        email,
        password,
        role,
        name,
        phone,
        avatar_url,
        school_id,
        COALESCE(individual_account_id, NULL),
        password_reset_token,
        password_reset_expires,
        COALESCE(email_verified, 0),
        refresh_token,
        COALESCE(is_super_admin, 0),
        created_at,
        updated_at
      FROM users;

      DROP TABLE users;
      ALTER TABLE users_rebuilt_roles RENAME TO users;
    `);
  } finally {
    db.pragma("foreign_keys = ON");
  }
};

ensureDisciplineCategorySupportsPositive();
ensureUsersRoleSupportsProviderAndOwnership();
ensureUsersLegacyCompatibility();

const rebuildIdentityAwareWorkspaceTables = () => {
  const tables = [
    "documents",
    "conversations",
    "chat_messages",
    "notifications",
    "audit_logs",
    "support_tickets",
    "training_sources",
    "training_jobs",
    "document_chunks",
    "chat_feedback",
    "knowledge_entities",
    "entity_relations",
    "document_summaries",
    "search_analytics",
    "uploaded_files",
  ];

  if (!tables.every(tableExists)) {
    return;
  }

  const tableRequiresNullableSchoolId = (table: string) =>
    getTableInfo(table).some((column) => column.name === "school_id" && column.notnull === 1);

  if (!tables.some(tableRequiresNullableSchoolId)) {
    return;
  }

  db.pragma("foreign_keys = OFF");
  try {
    db.exec(`
      BEGIN IMMEDIATE;

      DROP TABLE IF EXISTS documents_rebuilt_identity;
      CREATE TABLE documents_rebuilt_identity (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT,
        type TEXT,
        status TEXT DEFAULT 'active' CHECK(status IN ('active','archived')),
        file_url TEXT,
        uploaded_by TEXT,
        chunk_count INTEGER DEFAULT 0,
        embedded INTEGER DEFAULT 0,
        school_id TEXT,
        individual_account_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO documents_rebuilt_identity (
        id, title, content, type, status, file_url, uploaded_by, chunk_count, embedded,
        school_id, individual_account_id, created_at, updated_at
      )
      SELECT
        id, title, content, type, status, file_url, uploaded_by, chunk_count, embedded,
        school_id, individual_account_id, created_at, updated_at
      FROM documents;
      DROP TABLE documents;
      ALTER TABLE documents_rebuilt_identity RENAME TO documents;

      DROP TABLE IF EXISTS conversations_rebuilt_identity;
      CREATE TABLE conversations_rebuilt_identity (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT DEFAULT 'New Chat',
        school_id TEXT,
        individual_account_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );
      INSERT INTO conversations_rebuilt_identity (
        id, user_id, title, school_id, individual_account_id, created_at, updated_at
      )
      SELECT
        id, user_id, title, school_id, individual_account_id, created_at, updated_at
      FROM conversations;
      DROP TABLE conversations;
      ALTER TABLE conversations_rebuilt_identity RENAME TO conversations;

      DROP TABLE IF EXISTS chat_messages_rebuilt_identity;
      CREATE TABLE chat_messages_rebuilt_identity (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('user','assistant')),
        content TEXT NOT NULL,
        confidence_json TEXT,
        citations_json TEXT,
        search_method TEXT,
        attachment_json TEXT,
        school_id TEXT,
        individual_account_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
      );
      INSERT INTO chat_messages_rebuilt_identity (
        id, conversation_id, role, content, confidence_json, citations_json, search_method,
        attachment_json, school_id, individual_account_id, created_at
      )
      SELECT
        id, conversation_id, role, content, confidence_json, citations_json, search_method,
        attachment_json, school_id, individual_account_id, created_at
      FROM chat_messages;
      DROP TABLE chat_messages;
      ALTER TABLE chat_messages_rebuilt_identity RENAME TO chat_messages;

      DROP TABLE IF EXISTS notifications_rebuilt_identity;
      CREATE TABLE notifications_rebuilt_identity (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT DEFAULT 'info' CHECK(type IN ('info','warning','success','error')),
        read INTEGER DEFAULT 0,
        link TEXT,
        broadcast_id TEXT,
        school_id TEXT,
        individual_account_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );
      INSERT INTO notifications_rebuilt_identity (
        id, user_id, title, message, type, read, link, broadcast_id,
        school_id, individual_account_id, created_at
      )
      SELECT
        id, user_id, title, message, type, read, link, broadcast_id,
        school_id, individual_account_id, created_at
      FROM notifications;
      DROP TABLE notifications;
      ALTER TABLE notifications_rebuilt_identity RENAME TO notifications;

      DROP TABLE IF EXISTS audit_logs_rebuilt_identity;
      CREATE TABLE audit_logs_rebuilt_identity (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        action TEXT NOT NULL,
        entity_type TEXT,
        entity_id TEXT,
        details TEXT,
        ip_address TEXT,
        school_id TEXT,
        individual_account_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO audit_logs_rebuilt_identity (
        id, user_id, action, entity_type, entity_id, details, ip_address,
        school_id, individual_account_id, created_at
      )
      SELECT
        id, user_id, action, entity_type, entity_id, details, ip_address,
        school_id, individual_account_id, created_at
      FROM audit_logs;
      DROP TABLE audit_logs;
      ALTER TABLE audit_logs_rebuilt_identity RENAME TO audit_logs;

      DROP TABLE IF EXISTS support_tickets_rebuilt_identity;
      CREATE TABLE support_tickets_rebuilt_identity (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        subject TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'general',
        priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Low','Medium','High','Urgent')),
        message TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in-progress','resolved','closed')),
        assigned_provider_id TEXT,
        resolution_notes TEXT,
        resolved_at DATETIME,
        school_id TEXT,
        individual_account_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );
      INSERT INTO support_tickets_rebuilt_identity (
        id, user_id, subject, category, priority, message, status,
        assigned_provider_id, resolution_notes, resolved_at,
        school_id, individual_account_id, created_at, updated_at
      )
      SELECT
        id, user_id, subject, category, priority, message, status,
        assigned_provider_id, resolution_notes, resolved_at,
        school_id, individual_account_id, created_at, updated_at
      FROM support_tickets;
      DROP TABLE support_tickets;
      ALTER TABLE support_tickets_rebuilt_identity RENAME TO support_tickets;

      DROP TABLE IF EXISTS training_sources_rebuilt_identity;
      CREATE TABLE training_sources_rebuilt_identity (
        id TEXT PRIMARY KEY,
        school_id TEXT,
        individual_account_id TEXT,
        source_type TEXT NOT NULL CHECK(source_type IN ('document','url','text','qa_pair')),
        title TEXT NOT NULL,
        content TEXT,
        url TEXT,
        question TEXT,
        answer TEXT,
        status TEXT DEFAULT 'active' CHECK(status IN ('active','archived')),
        chunk_count INTEGER DEFAULT 0,
        embedded INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO training_sources_rebuilt_identity (
        id, school_id, individual_account_id, source_type, title, content, url, question, answer,
        status, chunk_count, embedded, created_at, updated_at
      )
      SELECT
        id, school_id, individual_account_id, source_type, title, content, url, question, answer,
        status, chunk_count, embedded, created_at, updated_at
      FROM training_sources;
      DROP TABLE training_sources;
      ALTER TABLE training_sources_rebuilt_identity RENAME TO training_sources;

      DROP TABLE IF EXISTS training_jobs_rebuilt_identity;
      CREATE TABLE training_jobs_rebuilt_identity (
        id TEXT PRIMARY KEY,
        school_id TEXT,
        individual_account_id TEXT,
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','completed','failed')),
        total_docs INTEGER DEFAULT 0,
        processed_docs INTEGER DEFAULT 0,
        total_chunks INTEGER DEFAULT 0,
        embedded_chunks INTEGER DEFAULT 0,
        error_message TEXT,
        started_by TEXT,
        model_name TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        completed_at DATETIME,
        FOREIGN KEY (started_by) REFERENCES users(id)
      );
      INSERT INTO training_jobs_rebuilt_identity (
        id, school_id, individual_account_id, status, total_docs, processed_docs, total_chunks,
        embedded_chunks, error_message, started_by, model_name, created_at, completed_at
      )
      SELECT
        id, school_id, individual_account_id, status, total_docs, processed_docs, total_chunks,
        embedded_chunks, error_message, started_by, model_name, created_at, completed_at
      FROM training_jobs;
      DROP TABLE training_jobs;
      ALTER TABLE training_jobs_rebuilt_identity RENAME TO training_jobs;

      DROP TABLE IF EXISTS document_chunks_rebuilt_identity;
      CREATE TABLE document_chunks_rebuilt_identity (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        content TEXT NOT NULL,
        embedding TEXT,
        token_count INTEGER DEFAULT 0,
        chunk_type TEXT DEFAULT 'text',
        metadata TEXT,
        school_id TEXT,
        individual_account_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
      );
      INSERT INTO document_chunks_rebuilt_identity (
        id, document_id, chunk_index, content, embedding, token_count, chunk_type, metadata,
        school_id, individual_account_id, created_at
      )
      SELECT
        id, document_id, chunk_index, content, embedding, token_count, chunk_type, metadata,
        school_id, individual_account_id, created_at
      FROM document_chunks;
      DROP TABLE document_chunks;
      ALTER TABLE document_chunks_rebuilt_identity RENAME TO document_chunks;

      DROP TABLE IF EXISTS chat_feedback_rebuilt_identity;
      CREATE TABLE chat_feedback_rebuilt_identity (
        id TEXT PRIMARY KEY,
        message_id TEXT NOT NULL,
        conversation_id TEXT,
        user_id TEXT NOT NULL,
        school_id TEXT,
        individual_account_id TEXT,
        rating TEXT NOT NULL CHECK(rating IN ('up','down')),
        comment TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );
      INSERT INTO chat_feedback_rebuilt_identity (
        id, message_id, conversation_id, user_id, school_id, individual_account_id, rating, comment, created_at
      )
      SELECT
        id, message_id, conversation_id, user_id, school_id, individual_account_id, rating, comment, created_at
      FROM chat_feedback;
      DROP TABLE chat_feedback;
      ALTER TABLE chat_feedback_rebuilt_identity RENAME TO chat_feedback;

      DROP TABLE IF EXISTS knowledge_entities_rebuilt_identity;
      CREATE TABLE knowledge_entities_rebuilt_identity (
        id TEXT PRIMARY KEY,
        school_id TEXT,
        individual_account_id TEXT,
        name TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        description TEXT,
        source_document_id TEXT,
        mentions INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (source_document_id) REFERENCES documents(id) ON DELETE SET NULL
      );
      INSERT INTO knowledge_entities_rebuilt_identity (
        id, school_id, individual_account_id, name, entity_type, description, source_document_id,
        mentions, created_at, updated_at
      )
      SELECT
        id, school_id, individual_account_id, name, entity_type, description, source_document_id,
        mentions, created_at, updated_at
      FROM knowledge_entities;
      DROP TABLE knowledge_entities;
      ALTER TABLE knowledge_entities_rebuilt_identity RENAME TO knowledge_entities;

      DROP TABLE IF EXISTS entity_relations_rebuilt_identity;
      CREATE TABLE entity_relations_rebuilt_identity (
        id TEXT PRIMARY KEY,
        school_id TEXT,
        individual_account_id TEXT,
        source_entity_id TEXT NOT NULL,
        target_entity_id TEXT NOT NULL,
        relation_type TEXT NOT NULL,
        confidence REAL DEFAULT 1.0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (source_entity_id) REFERENCES knowledge_entities(id) ON DELETE CASCADE,
        FOREIGN KEY (target_entity_id) REFERENCES knowledge_entities(id) ON DELETE CASCADE
      );
      INSERT INTO entity_relations_rebuilt_identity (
        id, school_id, individual_account_id, source_entity_id, target_entity_id,
        relation_type, confidence, created_at
      )
      SELECT
        id, school_id, individual_account_id, source_entity_id, target_entity_id,
        relation_type, confidence, created_at
      FROM entity_relations;
      DROP TABLE entity_relations;
      ALTER TABLE entity_relations_rebuilt_identity RENAME TO entity_relations;

      DROP TABLE IF EXISTS document_summaries_rebuilt_identity;
      CREATE TABLE document_summaries_rebuilt_identity (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL UNIQUE,
        school_id TEXT,
        individual_account_id TEXT,
        summary TEXT NOT NULL,
        key_topics TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
      );
      INSERT INTO document_summaries_rebuilt_identity (
        id, document_id, school_id, individual_account_id, summary, key_topics, created_at
      )
      SELECT
        id, document_id, school_id, individual_account_id, summary, key_topics, created_at
      FROM document_summaries;
      DROP TABLE document_summaries;
      ALTER TABLE document_summaries_rebuilt_identity RENAME TO document_summaries;

      DROP TABLE IF EXISTS search_analytics_rebuilt_identity;
      CREATE TABLE search_analytics_rebuilt_identity (
        id TEXT PRIMARY KEY,
        school_id TEXT,
        individual_account_id TEXT,
        query TEXT NOT NULL,
        results_count INTEGER DEFAULT 0,
        top_score REAL,
        search_method TEXT,
        response_time_ms INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO search_analytics_rebuilt_identity (
        id, school_id, individual_account_id, query, results_count, top_score,
        search_method, response_time_ms, created_at
      )
      SELECT
        id, school_id, individual_account_id, query, results_count, top_score,
        search_method, response_time_ms, created_at
      FROM search_analytics;
      DROP TABLE search_analytics;
      ALTER TABLE search_analytics_rebuilt_identity RENAME TO search_analytics;

      DROP TABLE IF EXISTS uploaded_files_rebuilt_identity;
      CREATE TABLE uploaded_files_rebuilt_identity (
        id TEXT PRIMARY KEY,
        original_name TEXT NOT NULL,
        stored_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        size INTEGER NOT NULL,
        category TEXT NOT NULL DEFAULT 'general' CHECK(category IN ('document','avatar','general')),
        file_url TEXT NOT NULL,
        storage_key TEXT,
        uploaded_by TEXT,
        school_id TEXT,
        individual_account_id TEXT,
        owner_type TEXT DEFAULT 'school',
        owner_id TEXT,
        thread_id TEXT,
        message_id TEXT,
        file_purpose TEXT DEFAULT 'general',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (uploaded_by) REFERENCES users(id)
      );
      INSERT INTO uploaded_files_rebuilt_identity (
        id, original_name, stored_name, mime_type, size, category, file_url, storage_key,
        uploaded_by, school_id, individual_account_id, owner_type, owner_id, thread_id,
        message_id, file_purpose, created_at
      )
      SELECT
        id, original_name, stored_name, mime_type, size, category, file_url, storage_key,
        uploaded_by, school_id, individual_account_id, owner_type, owner_id, thread_id,
        message_id, file_purpose, created_at
      FROM uploaded_files;
      DROP TABLE uploaded_files;
      ALTER TABLE uploaded_files_rebuilt_identity RENAME TO uploaded_files;

      COMMIT;
    `);
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Ignore rollback failures if no transaction is open.
    }
    throw error;
  } finally {
    db.pragma("foreign_keys = ON");
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_documents_school ON documents(school_id);
    CREATE INDEX IF NOT EXISTS idx_documents_individual ON documents(individual_account_id);
    CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id, school_id);
    CREATE INDEX IF NOT EXISTS idx_conversations_individual ON conversations(individual_account_id, user_id);
    CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON chat_messages(conversation_id);
    CREATE INDEX IF NOT EXISTS idx_chat_messages_individual ON chat_messages(individual_account_id, conversation_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, school_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_school ON notifications(school_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_individual ON notifications(individual_account_id, user_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_broadcast ON notifications(broadcast_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_support_tickets_user ON support_tickets(user_id, school_id);
    CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status, school_id);
    CREATE INDEX IF NOT EXISTS idx_support_tickets_individual ON support_tickets(individual_account_id, user_id);
    CREATE INDEX IF NOT EXISTS idx_support_tickets_assigned_provider ON support_tickets(assigned_provider_id, status);
    CREATE INDEX IF NOT EXISTS idx_training_sources_school ON training_sources(school_id);
    CREATE INDEX IF NOT EXISTS idx_training_sources_individual ON training_sources(individual_account_id, status);
    CREATE INDEX IF NOT EXISTS idx_training_jobs_school ON training_jobs(school_id);
    CREATE INDEX IF NOT EXISTS idx_training_jobs_individual ON training_jobs(individual_account_id, status);
    CREATE INDEX IF NOT EXISTS idx_chunks_document ON document_chunks(document_id);
    CREATE INDEX IF NOT EXISTS idx_chunks_school ON document_chunks(school_id);
    CREATE INDEX IF NOT EXISTS idx_chunks_embedded ON document_chunks(school_id, embedding);
    CREATE INDEX IF NOT EXISTS idx_document_chunks_individual ON document_chunks(individual_account_id, document_id);
    CREATE INDEX IF NOT EXISTS idx_chat_feedback_conv ON chat_feedback(conversation_id);
    CREATE INDEX IF NOT EXISTS idx_chat_feedback_school ON chat_feedback(school_id);
    CREATE INDEX IF NOT EXISTS idx_chat_feedback_individual ON chat_feedback(individual_account_id, user_id);
    CREATE INDEX IF NOT EXISTS idx_entities_school ON knowledge_entities(school_id);
    CREATE INDEX IF NOT EXISTS idx_entities_type ON knowledge_entities(school_id, entity_type);
    CREATE INDEX IF NOT EXISTS idx_entities_individual ON knowledge_entities(individual_account_id);
    CREATE INDEX IF NOT EXISTS idx_relations_school ON entity_relations(school_id);
    CREATE INDEX IF NOT EXISTS idx_relations_individual ON entity_relations(individual_account_id);
    CREATE INDEX IF NOT EXISTS idx_summaries_school ON document_summaries(school_id);
    CREATE INDEX IF NOT EXISTS idx_summaries_individual ON document_summaries(individual_account_id);
    CREATE INDEX IF NOT EXISTS idx_search_analytics_school ON search_analytics(school_id);
    CREATE INDEX IF NOT EXISTS idx_search_analytics_individual ON search_analytics(individual_account_id);
    CREATE INDEX IF NOT EXISTS idx_uploaded_files_school ON uploaded_files(school_id);
    CREATE INDEX IF NOT EXISTS idx_uploaded_files_individual ON uploaded_files(individual_account_id);
    CREATE INDEX IF NOT EXISTS idx_uploaded_files_thread ON uploaded_files(thread_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_uploaded_files_message ON uploaded_files(message_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_uploaded_files_owner ON uploaded_files(owner_type, owner_id, created_at DESC);
  `);
};

const rebuildIdentityAwareBillingTables = () => {
  if (
    !(
      tableExists("billing_customers") &&
      tableExists("billing_subscriptions") &&
      tableExists("billing_invoices") &&
      tableExists("billing_payment_methods") &&
      tableExists("billing_webhook_events")
    )
  ) {
    return;
  }

  const tableRequiresNullableSchoolId = (table: string) =>
    getTableInfo(table).some((column) => column.name === "school_id" && column.notnull === 1);

  const tableHasForeignKey = (table: string, from: string, target: string): boolean =>
    getForeignKeys(table).some(
      (foreignKey) => foreignKey.from === from && foreignKey.table === target,
    );

  const needsRebuild =
    tableRequiresNullableSchoolId("billing_customers") ||
    tableRequiresNullableSchoolId("billing_subscriptions") ||
    tableRequiresNullableSchoolId("billing_invoices") ||
    tableRequiresNullableSchoolId("billing_payment_methods") ||
    !tableHasForeignKey("billing_customers", "individual_account_id", "individual_accounts") ||
    !tableHasForeignKey("billing_subscriptions", "individual_account_id", "individual_accounts") ||
    !tableHasForeignKey("billing_invoices", "individual_account_id", "individual_accounts") ||
    !tableHasForeignKey(
      "billing_payment_methods",
      "individual_account_id",
      "individual_accounts",
    ) ||
    !tableHasForeignKey("billing_webhook_events", "individual_account_id", "individual_accounts");

  if (!needsRebuild) {
    return;
  }

  db.pragma("foreign_keys = OFF");
  try {
    db.exec(`
      BEGIN IMMEDIATE;

      DROP TABLE IF EXISTS billing_customers_rebuilt_identity;
      CREATE TABLE billing_customers_rebuilt_identity (
        id TEXT PRIMARY KEY,
        school_id TEXT,
        individual_account_id TEXT,
        provider TEXT NOT NULL DEFAULT 'stripe',
        provider_customer_id TEXT NOT NULL UNIQUE,
        email TEXT,
        name TEXT,
        default_payment_method_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
        FOREIGN KEY (individual_account_id) REFERENCES individual_accounts(id) ON DELETE CASCADE
      );
      INSERT INTO billing_customers_rebuilt_identity (
        id,
        school_id,
        individual_account_id,
        provider,
        provider_customer_id,
        email,
        name,
        default_payment_method_id,
        created_at,
        updated_at
      )
      SELECT
        id,
        school_id,
        individual_account_id,
        provider,
        provider_customer_id,
        email,
        name,
        default_payment_method_id,
        created_at,
        updated_at
      FROM billing_customers;
      DROP TABLE billing_customers;
      ALTER TABLE billing_customers_rebuilt_identity RENAME TO billing_customers;

      DROP TABLE IF EXISTS billing_subscriptions_rebuilt_identity;
      CREATE TABLE billing_subscriptions_rebuilt_identity (
        id TEXT PRIMARY KEY,
        school_id TEXT,
        individual_account_id TEXT,
        customer_id TEXT,
        provider TEXT NOT NULL DEFAULT 'stripe',
        provider_subscription_id TEXT NOT NULL UNIQUE,
        provider_customer_id TEXT NOT NULL,
        plan_id TEXT,
        price_id TEXT,
        status TEXT NOT NULL CHECK(status IN ('incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused')),
        billing_interval TEXT CHECK(billing_interval IN ('monthly','annual')),
        currency TEXT,
        unit_amount REAL,
        cancel_at_period_end INTEGER NOT NULL DEFAULT 0,
        current_period_start DATETIME,
        current_period_end DATETIME,
        trial_ends_at DATETIME,
        canceled_at DATETIME,
        provider_payload TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
        FOREIGN KEY (individual_account_id) REFERENCES individual_accounts(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES billing_customers(id) ON DELETE SET NULL,
        FOREIGN KEY (plan_id) REFERENCES billing_plans(id) ON DELETE SET NULL,
        FOREIGN KEY (price_id) REFERENCES billing_plan_prices(id) ON DELETE SET NULL
      );
      INSERT INTO billing_subscriptions_rebuilt_identity (
        id,
        school_id,
        individual_account_id,
        customer_id,
        provider,
        provider_subscription_id,
        provider_customer_id,
        plan_id,
        price_id,
        status,
        billing_interval,
        currency,
        unit_amount,
        cancel_at_period_end,
        current_period_start,
        current_period_end,
        trial_ends_at,
        canceled_at,
        provider_payload,
        created_at,
        updated_at
      )
      SELECT
        id,
        school_id,
        individual_account_id,
        customer_id,
        provider,
        provider_subscription_id,
        provider_customer_id,
        plan_id,
        price_id,
        status,
        billing_interval,
        currency,
        unit_amount,
        cancel_at_period_end,
        current_period_start,
        current_period_end,
        trial_ends_at,
        canceled_at,
        provider_payload,
        created_at,
        updated_at
      FROM billing_subscriptions;
      DROP TABLE billing_subscriptions;
      ALTER TABLE billing_subscriptions_rebuilt_identity RENAME TO billing_subscriptions;

      DROP TABLE IF EXISTS billing_invoices_rebuilt_identity;
      CREATE TABLE billing_invoices_rebuilt_identity (
        id TEXT PRIMARY KEY,
        school_id TEXT,
        individual_account_id TEXT,
        customer_id TEXT,
        subscription_id TEXT,
        provider TEXT NOT NULL DEFAULT 'stripe',
        provider_invoice_id TEXT NOT NULL UNIQUE,
        provider_customer_id TEXT,
        provider_subscription_id TEXT,
        status TEXT NOT NULL,
        currency TEXT,
        amount_due REAL,
        amount_paid REAL,
        amount_remaining REAL,
        hosted_invoice_url TEXT,
        invoice_pdf TEXT,
        billing_reason TEXT,
        period_start DATETIME,
        period_end DATETIME,
        due_date DATETIME,
        paid_at DATETIME,
        provider_payload TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
        FOREIGN KEY (individual_account_id) REFERENCES individual_accounts(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES billing_customers(id) ON DELETE SET NULL,
        FOREIGN KEY (subscription_id) REFERENCES billing_subscriptions(id) ON DELETE SET NULL
      );
      INSERT INTO billing_invoices_rebuilt_identity (
        id,
        school_id,
        individual_account_id,
        customer_id,
        subscription_id,
        provider,
        provider_invoice_id,
        provider_customer_id,
        provider_subscription_id,
        status,
        currency,
        amount_due,
        amount_paid,
        amount_remaining,
        hosted_invoice_url,
        invoice_pdf,
        billing_reason,
        period_start,
        period_end,
        due_date,
        paid_at,
        provider_payload,
        created_at,
        updated_at
      )
      SELECT
        id,
        school_id,
        individual_account_id,
        customer_id,
        subscription_id,
        COALESCE(provider, 'stripe'),
        provider_invoice_id,
        provider_customer_id,
        provider_subscription_id,
        status,
        currency,
        amount_due,
        amount_paid,
        amount_remaining,
        hosted_invoice_url,
        invoice_pdf,
        billing_reason,
        period_start,
        period_end,
        due_date,
        paid_at,
        provider_payload,
        created_at,
        updated_at
      FROM billing_invoices;
      DROP TABLE billing_invoices;
      ALTER TABLE billing_invoices_rebuilt_identity RENAME TO billing_invoices;

      DROP TABLE IF EXISTS billing_payment_methods_rebuilt_identity;
      CREATE TABLE billing_payment_methods_rebuilt_identity (
        id TEXT PRIMARY KEY,
        school_id TEXT,
        individual_account_id TEXT,
        customer_id TEXT,
        provider TEXT NOT NULL DEFAULT 'stripe',
        provider_payment_method_id TEXT NOT NULL UNIQUE,
        provider_customer_id TEXT,
        type TEXT,
        brand TEXT,
        last4 TEXT,
        exp_month INTEGER,
        exp_year INTEGER,
        funding TEXT,
        country TEXT,
        is_default INTEGER NOT NULL DEFAULT 0,
        provider_payload TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
        FOREIGN KEY (individual_account_id) REFERENCES individual_accounts(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES billing_customers(id) ON DELETE SET NULL
      );
      INSERT INTO billing_payment_methods_rebuilt_identity (
        id,
        school_id,
        individual_account_id,
        customer_id,
        provider,
        provider_payment_method_id,
        provider_customer_id,
        type,
        brand,
        last4,
        exp_month,
        exp_year,
        funding,
        country,
        is_default,
        provider_payload,
        created_at,
        updated_at
      )
      SELECT
        id,
        school_id,
        individual_account_id,
        customer_id,
        COALESCE(provider, 'stripe'),
        provider_payment_method_id,
        provider_customer_id,
        type,
        brand,
        last4,
        exp_month,
        exp_year,
        funding,
        country,
        is_default,
        provider_payload,
        created_at,
        updated_at
      FROM billing_payment_methods;
      DROP TABLE billing_payment_methods;
      ALTER TABLE billing_payment_methods_rebuilt_identity RENAME TO billing_payment_methods;

      DROP TABLE IF EXISTS billing_webhook_events_rebuilt_identity;
      CREATE TABLE billing_webhook_events_rebuilt_identity (
        id TEXT PRIMARY KEY,
        provider TEXT NOT NULL DEFAULT 'stripe',
        provider_event_id TEXT NOT NULL UNIQUE,
        school_id TEXT,
        individual_account_id TEXT,
        event_type TEXT NOT NULL,
        signature TEXT,
        payload TEXT NOT NULL,
        processed INTEGER NOT NULL DEFAULT 0,
        received_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        processed_at DATETIME,
        error_message TEXT,
        FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE SET NULL,
        FOREIGN KEY (individual_account_id) REFERENCES individual_accounts(id) ON DELETE SET NULL
      );
      INSERT INTO billing_webhook_events_rebuilt_identity (
        id,
        provider,
        provider_event_id,
        school_id,
        individual_account_id,
        event_type,
        signature,
        payload,
        processed,
        received_at,
        processed_at,
        error_message
      )
      SELECT
        id,
        provider,
        provider_event_id,
        school_id,
        individual_account_id,
        event_type,
        signature,
        payload,
        processed,
        received_at,
        processed_at,
        error_message
      FROM billing_webhook_events;
      DROP TABLE billing_webhook_events;
      ALTER TABLE billing_webhook_events_rebuilt_identity RENAME TO billing_webhook_events;

      COMMIT;
    `);
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      /* ignore rollback failures */
    }
    throw error;
  } finally {
    db.pragma("foreign_keys = ON");
  }
};

// ── Student Learning Platform tables ─────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS discussion_posts (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    author_name TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    parent_id TEXT,
    likes INTEGER DEFAULT 0,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (parent_id) REFERENCES discussion_posts(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_discussion_course ON discussion_posts(course_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_discussion_student ON discussion_posts(student_id, school_id);

  CREATE TABLE IF NOT EXISTS course_content (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL,
    teacher_id TEXT NOT NULL,
    title TEXT NOT NULL,
    content_type TEXT NOT NULL CHECK(content_type IN ('video','pdf','slides','link','document')),
    file_url TEXT,
    description TEXT,
    order_index INTEGER DEFAULT 0,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_course_content_course ON course_content(course_id, school_id);

  CREATE TABLE IF NOT EXISTS portfolio_items (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL CHECK(category IN ('essay','project','artwork','certificate','other')),
    file_url TEXT,
    achievement_date TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_portfolio_student ON portfolio_items(student_id, school_id);

  CREATE TABLE IF NOT EXISTS practice_quizzes (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL,
    title TEXT NOT NULL,
    questions_json TEXT NOT NULL,
    difficulty TEXT NOT NULL CHECK(difficulty IN ('easy','medium','hard')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id)
  );
  CREATE INDEX IF NOT EXISTS idx_practice_quizzes_course ON practice_quizzes(course_id, school_id);

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    id TEXT PRIMARY KEY,
    quiz_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    answers_json TEXT NOT NULL,
    score INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    school_id TEXT NOT NULL,
    FOREIGN KEY (quiz_id) REFERENCES practice_quizzes(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_quiz_attempts_student ON quiz_attempts(student_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz ON quiz_attempts(quiz_id);

  CREATE TABLE IF NOT EXISTS career_goals (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    career_title TEXT NOT NULL,
    description TEXT,
    steps_json TEXT,
    target_year INTEGER,
    status TEXT NOT NULL DEFAULT 'exploring' CHECK(status IN ('exploring','planning','active')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_career_goals_student ON career_goals(student_id, school_id);

  CREATE TABLE IF NOT EXISTS transcript_requests (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    purpose TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','ready','delivered')),
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_transcript_req_student ON transcript_requests(student_id, school_id);

  CREATE TABLE IF NOT EXISTS student_goals (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    target_date TEXT,
    progress INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','completed','paused')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_student_goals_student ON student_goals(student_id, school_id);

  CREATE TABLE IF NOT EXISTS collab_groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    course_id TEXT,
    created_by TEXT NOT NULL,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (created_by) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_collab_groups_school ON collab_groups(school_id);

  CREATE TABLE IF NOT EXISTS collab_group_members (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    role TEXT DEFAULT 'member' CHECK(role IN ('owner','member')),
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    school_id TEXT NOT NULL,
    FOREIGN KEY (group_id) REFERENCES collab_groups(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(id),
    UNIQUE(group_id, student_id)
  );
  CREATE INDEX IF NOT EXISTS idx_collab_members_group ON collab_group_members(group_id);
  CREATE INDEX IF NOT EXISTS idx_collab_members_student ON collab_group_members(student_id);

  CREATE TABLE IF NOT EXISTS collab_tasks (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    assigned_to TEXT,
    due_date TEXT,
    status TEXT DEFAULT 'todo' CHECK(status IN ('todo','in-progress','done')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES collab_groups(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_to) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_collab_tasks_group ON collab_tasks(group_id);

  CREATE TABLE IF NOT EXISTS virtual_sessions (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL,
    teacher_id TEXT NOT NULL,
    title TEXT NOT NULL,
    session_url TEXT,
    scheduled_at TEXT NOT NULL,
    duration_minutes INTEGER DEFAULT 60,
    status TEXT NOT NULL DEFAULT 'upcoming' CHECK(status IN ('upcoming','live','ended','cancelled')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_virtual_sessions_course ON virtual_sessions(course_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_virtual_sessions_school ON virtual_sessions(school_id);
`);

// ── Teacher & Admin Feature Tables ───────────────────────────────────────────
db.exec(`
  -- Standards (competency definitions)
  CREATE TABLE IF NOT EXISTS standards (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    subject TEXT,
    grade_level TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_standards_school ON standards(school_id);

  -- Standard grades (mastery per student per standard)
  CREATE TABLE IF NOT EXISTS standard_grades (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    standard_id TEXT NOT NULL,
    course_id TEXT NOT NULL,
    teacher_id TEXT NOT NULL,
    mastery_level TEXT NOT NULL CHECK(mastery_level IN ('not-yet','developing','proficient','mastered')),
    evidence TEXT,
    assessed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    school_id TEXT NOT NULL,
    FOREIGN KEY (student_id) REFERENCES students(id),
    FOREIGN KEY (standard_id) REFERENCES standards(id),
    FOREIGN KEY (teacher_id) REFERENCES users(id),
    UNIQUE(student_id, standard_id, course_id)
  );
  CREATE INDEX IF NOT EXISTS idx_standard_grades_course ON standard_grades(course_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_standard_grades_student ON standard_grades(student_id, school_id);

  -- Rubrics
  CREATE TABLE IF NOT EXISTS rubrics (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    teacher_id TEXT NOT NULL,
    is_shared INTEGER DEFAULT 0,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_rubrics_teacher ON rubrics(teacher_id, school_id);

  -- Rubric criteria rows
  CREATE TABLE IF NOT EXISTS rubric_criteria (
    id TEXT PRIMARY KEY,
    rubric_id TEXT NOT NULL,
    criterion TEXT NOT NULL,
    weight INTEGER DEFAULT 1,
    levels_json TEXT NOT NULL,
    school_id TEXT NOT NULL,
    FOREIGN KEY (rubric_id) REFERENCES rubrics(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_rubric_criteria_rubric ON rubric_criteria(rubric_id);

  -- AI lesson plans
  CREATE TABLE IF NOT EXISTS ai_lesson_plans (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    course_id TEXT,
    title TEXT NOT NULL,
    subject TEXT,
    grade_level TEXT,
    objectives TEXT,
    content TEXT NOT NULL,
    duration_minutes INTEGER,
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','archived')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_ai_lesson_plans_teacher ON ai_lesson_plans(teacher_id, school_id);

  -- AI quiz questions bank
  CREATE TABLE IF NOT EXISTS ai_quiz_questions (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    course_id TEXT,
    title TEXT NOT NULL,
    questions_json TEXT NOT NULL,
    difficulty TEXT NOT NULL DEFAULT 'medium' CHECK(difficulty IN ('easy','medium','hard')),
    topic TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_ai_quiz_questions_teacher ON ai_quiz_questions(teacher_id, school_id);

  -- Differentiated assignments (variants per student group)
  CREATE TABLE IF NOT EXISTS differentiated_assignments (
    id TEXT PRIMARY KEY,
    assignment_id TEXT NOT NULL,
    variant_label TEXT NOT NULL,
    description TEXT,
    student_ids_json TEXT NOT NULL DEFAULT '[]',
    file_url TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_diff_assignments ON differentiated_assignments(assignment_id, school_id);

  -- Parent-teacher conference slots
  CREATE TABLE IF NOT EXISTS ptc_slots (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    slot_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    duration_minutes INTEGER DEFAULT 15,
    is_booked INTEGER DEFAULT 0,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_ptc_slots_teacher ON ptc_slots(teacher_id, school_id);

  -- Parent-teacher conference bookings
  CREATE TABLE IF NOT EXISTS ptc_bookings (
    id TEXT PRIMARY KEY,
    slot_id TEXT NOT NULL,
    parent_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled','completed')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (slot_id) REFERENCES ptc_slots(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_ptc_bookings_slot ON ptc_bookings(slot_id, school_id);

  -- Classroom polls / exit tickets
  CREATE TABLE IF NOT EXISTS classroom_polls (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    class_id TEXT NOT NULL,
    title TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'poll' CHECK(type IN ('poll','exit-ticket','quiz')),
    questions_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','closed')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_polls_teacher ON classroom_polls(teacher_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_polls_class ON classroom_polls(class_id, school_id);

  -- Poll responses
  CREATE TABLE IF NOT EXISTS poll_responses (
    id TEXT PRIMARY KEY,
    poll_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    answers_json TEXT NOT NULL,
    submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    school_id TEXT NOT NULL,
    FOREIGN KEY (poll_id) REFERENCES classroom_polls(id) ON DELETE CASCADE,
    UNIQUE(poll_id, student_id)
  );
  CREATE INDEX IF NOT EXISTS idx_poll_responses_poll ON poll_responses(poll_id, school_id);

  -- Seating charts
  CREATE TABLE IF NOT EXISTS seating_charts (
    id TEXT PRIMARY KEY,
    class_id TEXT NOT NULL,
    teacher_id TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT 'Default Layout',
    rows INTEGER NOT NULL DEFAULT 5,
    cols INTEGER NOT NULL DEFAULT 6,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_seating_charts_class ON seating_charts(class_id, school_id);

  -- Seating assignments (student → seat)
  CREATE TABLE IF NOT EXISTS seating_seats (
    id TEXT PRIMARY KEY,
    chart_id TEXT NOT NULL,
    student_id TEXT,
    row_index INTEGER NOT NULL,
    col_index INTEGER NOT NULL,
    school_id TEXT NOT NULL,
    FOREIGN KEY (chart_id) REFERENCES seating_charts(id) ON DELETE CASCADE,
    FOREIGN KEY (student_id) REFERENCES students(id),
    UNIQUE(chart_id, row_index, col_index)
  );
  CREATE INDEX IF NOT EXISTS idx_seating_seats_chart ON seating_seats(chart_id);

  -- Student assignment submissions (SpeedGrader)
  CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY,
    assignment_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    file_url TEXT,
    text_content TEXT,
    submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    status TEXT DEFAULT 'submitted' CHECK(status IN ('submitted','graded','returned','late')),
    score REAL,
    feedback TEXT,
    school_id TEXT NOT NULL,
    FOREIGN KEY (assignment_id) REFERENCES assignments(id),
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON submissions(assignment_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_submissions_student ON submissions(student_id, school_id);

  -- Student submission annotations (SpeedGrader)
  CREATE TABLE IF NOT EXISTS submission_annotations (
    id TEXT PRIMARY KEY,
    submission_id TEXT NOT NULL,
    teacher_id TEXT NOT NULL,
    annotation_type TEXT NOT NULL CHECK(annotation_type IN ('text','voice','pointer')),
    content TEXT NOT NULL,
    x_pos REAL,
    y_pos REAL,
    rubric_id TEXT,
    score REAL,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_annotations_submission ON submission_annotations(submission_id, school_id);

  -- Medical records
  CREATE TABLE IF NOT EXISTS medical_records (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    allergies TEXT,
    medications TEXT,
    conditions TEXT,
    immunizations_json TEXT DEFAULT '[]',
    emergency_contact TEXT,
    insurance_provider TEXT,
    insurance_number TEXT,
    blood_type TEXT,
    last_clinic_visit TEXT,
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id),
    UNIQUE(student_id, school_id)
  );
  CREATE INDEX IF NOT EXISTS idx_medical_student ON medical_records(student_id, school_id);

  -- IEP / Special Programs
  CREATE TABLE IF NOT EXISTS iep_records (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    program_type TEXT NOT NULL CHECK(program_type IN ('IEP','504','ELL','Gifted','RTI','Other')),
    start_date TEXT NOT NULL,
    review_date TEXT,
    goals_json TEXT DEFAULT '[]',
    accommodations_json TEXT DEFAULT '[]',
    case_manager TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','completed','expired')),
    compliance_flag INTEGER DEFAULT 0,
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_iep_student ON iep_records(student_id, school_id);

  -- Online payment gateway transactions
  CREATE TABLE IF NOT EXISTS payment_transactions (
    id TEXT PRIMARY KEY,
    invoice_id TEXT,
    student_id TEXT NOT NULL,
    amount REAL NOT NULL,
    currency TEXT DEFAULT 'USD',
    method TEXT NOT NULL CHECK(method IN ('card','ach','cash','check','other')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','completed','failed','refunded')),
    gateway_ref TEXT,
    provider TEXT,
    provider_payment_id TEXT,
    refund_amount REAL NOT NULL DEFAULT 0,
    refund_reason TEXT,
    refund_provider_id TEXT,
    checkout_url TEXT,
    provider_payload TEXT,
    refund_payload TEXT,
    processed_at DATETIME,
    refunded_at DATETIME,
    is_autopay INTEGER DEFAULT 0,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_payment_student ON payment_transactions(student_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_payment_status ON payment_transactions(status, school_id);

  -- Standards-based grading config (admin-defined competency levels)
  CREATE TABLE IF NOT EXISTS grading_standards_config (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    levels_json TEXT NOT NULL,
    description TEXT,
    is_default INTEGER DEFAULT 0,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_grading_config_school ON grading_standards_config(school_id);

  -- At-risk student flags
  CREATE TABLE IF NOT EXISTS at_risk_flags (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    risk_level TEXT NOT NULL CHECK(risk_level IN ('low','medium','high','critical')),
    factors_json TEXT NOT NULL DEFAULT '[]',
    triggered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    resolved_at DATETIME,
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved','dismissed')),
    notes TEXT,
    school_id TEXT NOT NULL,
    FOREIGN KEY (student_id) REFERENCES students(id)
  );
  CREATE INDEX IF NOT EXISTS idx_at_risk_student ON at_risk_flags(student_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_at_risk_status ON at_risk_flags(status, school_id);

  -- Teacher performance reviews
  CREATE TABLE IF NOT EXISTS teacher_reviews (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    reviewer_id TEXT NOT NULL,
    review_period TEXT NOT NULL,
    categories_json TEXT NOT NULL DEFAULT '{}',
    overall_score REAL,
    strengths TEXT,
    areas_for_growth TEXT,
    goals_json TEXT DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','acknowledged','final')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id),
    FOREIGN KEY (reviewer_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_teacher_reviews_teacher ON teacher_reviews(teacher_id, school_id);

  -- Professional development tracking
  CREATE TABLE IF NOT EXISTS professional_development (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    title TEXT NOT NULL,
    pd_type TEXT NOT NULL CHECK(pd_type IN ('workshop','course','conference','coaching','certification','other')),
    provider TEXT,
    hours REAL NOT NULL DEFAULT 0,
    completed_date TEXT,
    certificate_url TEXT,
    status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','in-progress','completed')),
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_pd_teacher ON professional_development(teacher_id, school_id);

  -- Enrollment funnel leads
  CREATE TABLE IF NOT EXISTS enrollment_leads (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    grade_level TEXT,
    source TEXT CHECK(source IN ('website','referral','event','social','other')),
    stage TEXT NOT NULL DEFAULT 'inquiry' CHECK(stage IN ('inquiry','contacted','toured','applied','enrolled','lost')),
    notes TEXT,
    assigned_to TEXT,
    expected_year TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_leads_stage ON enrollment_leads(stage, school_id);
  CREATE INDEX IF NOT EXISTS idx_leads_school ON enrollment_leads(school_id);

  -- Fundraising campaigns
  CREATE TABLE IF NOT EXISTS fundraising_campaigns (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    goal_amount REAL NOT NULL DEFAULT 0,
    raised_amount REAL NOT NULL DEFAULT 0,
    start_date TEXT NOT NULL,
    end_date TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('draft','active','completed','cancelled')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_fundraising_school ON fundraising_campaigns(school_id);

  -- Fundraising donations
  CREATE TABLE IF NOT EXISTS fundraising_donations (
    id TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL,
    donor_name TEXT NOT NULL,
    donor_email TEXT,
    amount REAL NOT NULL,
    is_anonymous INTEGER DEFAULT 0,
    message TEXT,
    donated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    school_id TEXT NOT NULL,
    FOREIGN KEY (campaign_id) REFERENCES fundraising_campaigns(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_donations_campaign ON fundraising_donations(campaign_id, school_id);

  -- Volunteer service hours
  CREATE TABLE IF NOT EXISTS service_hours (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    user_type TEXT NOT NULL CHECK(user_type IN ('student','parent','staff')),
    activity TEXT NOT NULL,
    hours REAL NOT NULL,
    activity_date TEXT NOT NULL,
    verified INTEGER DEFAULT 0,
    verified_by TEXT,
    notes TEXT,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_service_hours_user ON service_hours(user_id, school_id);

  -- Compliance / state reporting export log
  CREATE TABLE IF NOT EXISTS compliance_exports (
    id TEXT PRIMARY KEY,
    report_type TEXT NOT NULL,
    report_year TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','generated','submitted','error')),
    file_url TEXT,
    generated_by TEXT NOT NULL,
    generated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    submitted_at DATETIME,
    notes TEXT,
    school_id TEXT NOT NULL,
    FOREIGN KEY (generated_by) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_compliance_school ON compliance_exports(school_id);
`);

// ── Missing tables required by teacher/blueprints.ts and admin/substitutes.ts ──
db.exec(`
  CREATE TABLE IF NOT EXISTS curriculum_blueprints (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    subject TEXT,
    grade_level TEXT,
    academic_year TEXT,
    units_json TEXT DEFAULT '[]',
    lessons_json TEXT DEFAULT '[]',
    is_shared INTEGER DEFAULT 0,
    status TEXT DEFAULT 'draft' CHECK(status IN ('draft','shared','archived')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_blueprints_teacher ON curriculum_blueprints(teacher_id, school_id);
  CREATE INDEX IF NOT EXISTS idx_blueprints_school ON curriculum_blueprints(school_id);

  CREATE TABLE IF NOT EXISTS substitute_requests (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    request_date TEXT NOT NULL,
    class_ids_json TEXT DEFAULT '[]',
    reason TEXT,
    notes TEXT,
    substitute_id TEXT,
    status TEXT DEFAULT 'open' CHECK(status IN ('open','filled','cancelled')),
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(id),
    FOREIGN KEY (substitute_id) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_sub_requests_school ON substitute_requests(school_id);
  CREATE INDEX IF NOT EXISTS idx_sub_requests_date ON substitute_requests(request_date);
  CREATE INDEX IF NOT EXISTS idx_sub_requests_teacher ON substitute_requests(teacher_id, school_id);
`);

// ── Multi-school SaaS: schools registry ─────────────────────────────────────
addColumnIfNotExists("curriculum_blueprints", "academic_year", "TEXT");
addColumnIfNotExists("curriculum_blueprints", "units_json", "TEXT DEFAULT '[]'");
addColumnIfNotExists("curriculum_blueprints", "is_shared", "INTEGER DEFAULT 0");
db.exec(`
  UPDATE curriculum_blueprints
     SET units_json = COALESCE(NULLIF(units_json, ''), lessons_json, '[]'),
         is_shared = CASE WHEN status = 'shared' THEN 1 ELSE COALESCE(is_shared, 0) END
   WHERE units_json IS NULL
      OR units_json = ''
      OR is_shared IS NULL
      OR status = 'shared';
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS schools (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    tenant_type TEXT NOT NULL DEFAULT 'school' CHECK(tenant_type IN ('school','individual')),
    plan TEXT NOT NULL DEFAULT 'starter' CHECK(plan IN ('starter','professional','enterprise')),
    status TEXT NOT NULL DEFAULT 'trial' CHECK(status IN ('trial','active','suspended','cancelled')),
    max_students INTEGER NOT NULL DEFAULT 500,
    max_teachers INTEGER NOT NULL DEFAULT 50,
    admin_email TEXT NOT NULL,
    logo_url TEXT,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    country TEXT,
    trial_ends_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_schools_slug ON schools(slug);
  CREATE INDEX IF NOT EXISTS idx_schools_status ON schools(status);
`);

addColumnIfNotExists("schools", "tenant_type", "TEXT NOT NULL DEFAULT 'school'");
addColumnIfNotExists("schools", "email", "TEXT");
addColumnIfNotExists("schools", "phone", "TEXT");
addColumnIfNotExists("schools", "address", "TEXT");
addColumnIfNotExists("schools", "is_active", "INTEGER NOT NULL DEFAULT 1");
db.prepare(
  "UPDATE schools SET tenant_type = 'school' WHERE tenant_type IS NULL OR tenant_type NOT IN ('school', 'individual')",
).run();

db.exec(`
  CREATE TABLE IF NOT EXISTS provider_profiles (
    user_id TEXT PRIMARY KEY,
    display_name TEXT,
    company_name TEXT,
    support_email TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_provider_profiles_company ON provider_profiles(company_name);

  CREATE TABLE IF NOT EXISTS individual_accounts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('trial','active','suspended','cancelled')),
    plan TEXT NOT NULL DEFAULT 'starter' CHECK(plan IN ('starter','professional','enterprise')),
    billing_email TEXT NOT NULL,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    country TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_individual_accounts_plan ON individual_accounts(plan, status);

  CREATE TABLE IF NOT EXISTS individual_profiles (
    user_id TEXT PRIMARY KEY,
    individual_account_id TEXT NOT NULL UNIQUE,
    display_name TEXT,
    timezone TEXT,
    country TEXT,
    marketing_opt_in INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (individual_account_id) REFERENCES individual_accounts(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_individual_profiles_account ON individual_profiles(individual_account_id);
`);

// Seed default school so existing school_1 data is represented
(() => {
  const existing = db.prepare("SELECT id FROM schools WHERE id = ?").get("school_1");
  if (!existing) {
    db.prepare(
      `INSERT INTO schools (id, name, slug, tenant_type, plan, status, max_students, max_teachers, admin_email, timezone, country)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      "school_1",
      "EduFlow Academy",
      "eduflow-academy",
      "school",
      "enterprise",
      "active",
      10000,
      500,
      "admin@school.edu",
      "UTC",
      "US",
    );
  }
})();

// ── SaaS Billing tables ───────────────────────────────────────────────────────
addColumnIfNotExists("account_billing_events", "individual_account_id", "TEXT");
addColumnIfNotExists("billing_customers", "individual_account_id", "TEXT");
addColumnIfNotExists("billing_subscriptions", "individual_account_id", "TEXT");
addColumnIfNotExists("billing_invoices", "individual_account_id", "TEXT");
addColumnIfNotExists("billing_payment_methods", "individual_account_id", "TEXT");
addColumnIfNotExists("billing_webhook_events", "individual_account_id", "TEXT");

rebuildIdentityAwareBillingTables();

db.exec(`
  -- Per-school billing event log (plan changes, payments, trial extensions)
  CREATE TABLE IF NOT EXISTS school_billing_events (
    id          TEXT PRIMARY KEY,
    school_id   TEXT NOT NULL,
    event_type  TEXT NOT NULL CHECK(event_type IN (
                  'plan_change','trial_extension','payment','refund',
                  'suspension','reactivation','cancellation','note'
                )),
    old_value   TEXT,
    new_value   TEXT,
    amount      REAL,
    currency    TEXT DEFAULT 'USD',
    notes       TEXT,
    created_by  TEXT NOT NULL,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_billing_school ON school_billing_events(school_id);
  CREATE INDEX IF NOT EXISTS idx_billing_type   ON school_billing_events(event_type);
  CREATE INDEX IF NOT EXISTS idx_billing_date   ON school_billing_events(created_at);

  CREATE TABLE IF NOT EXISTS account_billing_events (
    id TEXT PRIMARY KEY,
    school_id TEXT,
    individual_account_id TEXT,
    event_type TEXT NOT NULL CHECK(event_type IN (
                  'plan_change','trial_extension','payment','refund',
                  'suspension','reactivation','cancellation','note'
                )),
    old_value TEXT,
    new_value TEXT,
    amount REAL,
    currency TEXT DEFAULT 'USD',
    notes TEXT,
    created_by TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
    FOREIGN KEY (individual_account_id) REFERENCES individual_accounts(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_account_billing_school ON account_billing_events(school_id);
  CREATE INDEX IF NOT EXISTS idx_account_billing_individual ON account_billing_events(individual_account_id);
  CREATE INDEX IF NOT EXISTS idx_account_billing_type ON account_billing_events(event_type);

  CREATE TABLE IF NOT EXISTS billing_plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    tagline TEXT,
    accent TEXT,
    features_json TEXT NOT NULL DEFAULT '[]',
    position INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_billing_plans_position ON billing_plans(position, is_active);

  CREATE TABLE IF NOT EXISTS billing_plan_prices (
    id TEXT PRIMARY KEY,
    plan_id TEXT NOT NULL,
    billing_interval TEXT NOT NULL CHECK(billing_interval IN ('monthly','annual')),
    currency TEXT NOT NULL DEFAULT 'USD',
    amount REAL NOT NULL,
    stripe_price_id TEXT UNIQUE,
    is_active INTEGER NOT NULL DEFAULT 1,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(plan_id, billing_interval, currency),
    FOREIGN KEY (plan_id) REFERENCES billing_plans(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_billing_price_plan ON billing_plan_prices(plan_id, billing_interval);
  CREATE INDEX IF NOT EXISTS idx_billing_price_stripe ON billing_plan_prices(stripe_price_id);

  CREATE TABLE IF NOT EXISTS billing_customers (
    id TEXT PRIMARY KEY,
    school_id TEXT UNIQUE,
    individual_account_id TEXT UNIQUE,
    provider TEXT NOT NULL DEFAULT 'stripe',
    provider_customer_id TEXT NOT NULL UNIQUE,
    email TEXT,
    name TEXT,
    default_payment_method_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
    FOREIGN KEY (individual_account_id) REFERENCES individual_accounts(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_billing_customers_school ON billing_customers(school_id);
  CREATE INDEX IF NOT EXISTS idx_billing_customers_individual ON billing_customers(individual_account_id);

  CREATE TABLE IF NOT EXISTS billing_subscriptions (
    id TEXT PRIMARY KEY,
    school_id TEXT,
    individual_account_id TEXT,
    customer_id TEXT,
    provider TEXT NOT NULL DEFAULT 'stripe',
    provider_subscription_id TEXT NOT NULL UNIQUE,
    provider_customer_id TEXT NOT NULL,
    plan_id TEXT,
    price_id TEXT,
    status TEXT NOT NULL CHECK(status IN ('incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused')),
    billing_interval TEXT CHECK(billing_interval IN ('monthly','annual')),
    currency TEXT,
    unit_amount REAL,
    cancel_at_period_end INTEGER NOT NULL DEFAULT 0,
    current_period_start DATETIME,
    current_period_end DATETIME,
    trial_ends_at DATETIME,
    canceled_at DATETIME,
    provider_payload TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
    FOREIGN KEY (individual_account_id) REFERENCES individual_accounts(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES billing_customers(id) ON DELETE SET NULL,
    FOREIGN KEY (plan_id) REFERENCES billing_plans(id) ON DELETE SET NULL,
    FOREIGN KEY (price_id) REFERENCES billing_plan_prices(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_billing_subs_school ON billing_subscriptions(school_id, status);
  CREATE INDEX IF NOT EXISTS idx_billing_subs_individual ON billing_subscriptions(individual_account_id, status);
  CREATE INDEX IF NOT EXISTS idx_billing_subs_customer ON billing_subscriptions(provider_customer_id);

  CREATE TABLE IF NOT EXISTS billing_invoices (
    id TEXT PRIMARY KEY,
    school_id TEXT,
    individual_account_id TEXT,
    customer_id TEXT,
    subscription_id TEXT,
    provider TEXT NOT NULL DEFAULT 'stripe',
    provider_invoice_id TEXT NOT NULL UNIQUE,
    provider_customer_id TEXT,
    provider_subscription_id TEXT,
    status TEXT NOT NULL,
    currency TEXT,
    amount_due REAL,
    amount_paid REAL,
    amount_remaining REAL,
    hosted_invoice_url TEXT,
    invoice_pdf TEXT,
    billing_reason TEXT,
    period_start DATETIME,
    period_end DATETIME,
    due_date DATETIME,
    paid_at DATETIME,
    provider_payload TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
    FOREIGN KEY (individual_account_id) REFERENCES individual_accounts(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES billing_customers(id) ON DELETE SET NULL,
    FOREIGN KEY (subscription_id) REFERENCES billing_subscriptions(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_billing_invoices_school ON billing_invoices(school_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_billing_invoices_individual ON billing_invoices(individual_account_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_billing_invoices_customer ON billing_invoices(provider_customer_id);

  CREATE TABLE IF NOT EXISTS billing_payment_methods (
    id TEXT PRIMARY KEY,
    school_id TEXT,
    individual_account_id TEXT,
    customer_id TEXT,
    provider TEXT NOT NULL DEFAULT 'stripe',
    provider_payment_method_id TEXT NOT NULL UNIQUE,
    provider_customer_id TEXT,
    type TEXT,
    brand TEXT,
    last4 TEXT,
    exp_month INTEGER,
    exp_year INTEGER,
    funding TEXT,
    country TEXT,
    is_default INTEGER NOT NULL DEFAULT 0,
    provider_payload TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
    FOREIGN KEY (individual_account_id) REFERENCES individual_accounts(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES billing_customers(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_billing_pm_school ON billing_payment_methods(school_id, is_default);
  CREATE INDEX IF NOT EXISTS idx_billing_pm_individual ON billing_payment_methods(individual_account_id, is_default);
  CREATE INDEX IF NOT EXISTS idx_billing_pm_customer ON billing_payment_methods(provider_customer_id);

  CREATE TABLE IF NOT EXISTS billing_webhook_events (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL DEFAULT 'stripe',
    provider_event_id TEXT NOT NULL UNIQUE,
    school_id TEXT,
    individual_account_id TEXT,
    event_type TEXT NOT NULL,
    signature TEXT,
    payload TEXT NOT NULL,
    processed INTEGER NOT NULL DEFAULT 0,
    received_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    processed_at DATETIME,
    error_message TEXT,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE SET NULL,
    FOREIGN KEY (individual_account_id) REFERENCES individual_accounts(id) ON DELETE SET NULL
  );
  CREATE INDEX IF NOT EXISTS idx_billing_webhooks_school ON billing_webhook_events(school_id, processed);
  CREATE INDEX IF NOT EXISTS idx_billing_webhooks_individual ON billing_webhook_events(individual_account_id, processed);
  CREATE INDEX IF NOT EXISTS idx_billing_webhooks_event ON billing_webhook_events(event_type, processed);

  CREATE TABLE IF NOT EXISTS help_articles (
    id TEXT PRIMARY KEY,
    school_id TEXT,
    audience TEXT NOT NULL CHECK(audience IN ('individual','admin','teacher','student','parent','all')),
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    summary TEXT,
    body_markdown TEXT NOT NULL,
    category TEXT NOT NULL,
    icon TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_published INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_help_articles_audience ON help_articles(audience, is_published, category);
`);

const billingPlanSeed = [
  {
    id: "starter",
    name: "Starter",
    description: "A focused personal workspace for files, AI, and support.",
    tagline: "Personal command center",
    accent: "indigo",
    features: JSON.stringify([
      "Unlimited personal notes",
      "AI workspace search",
      "Support ticketing",
      "Billing portal access",
    ]),
    position: 1,
    isDefault: 1,
  },
  {
    id: "professional",
    name: "Professional",
    description: "More automation, more history, and faster operating cadence.",
    tagline: "Expanded self-service ops",
    accent: "emerald",
    features: JSON.stringify([
      "Everything in Starter",
      "Priority AI usage",
      "Deeper billing history",
      "Premium support routing",
    ]),
    position: 2,
    isDefault: 0,
  },
  {
    id: "enterprise",
    name: "Enterprise",
    description: "High-touch control for advanced individuals and concierge-heavy workflows.",
    tagline: "Flagship self-service tier",
    accent: "amber",
    features: JSON.stringify([
      "Everything in Professional",
      "Highest support priority",
      "Advanced knowledge operations",
      "Dedicated billing workflows",
    ]),
    position: 3,
    isDefault: 0,
  },
] as const;

for (const plan of billingPlanSeed) {
  db.prepare(
    `INSERT INTO billing_plans (
       id,
       name,
       description,
       tagline,
       accent,
       features_json,
       position,
       is_active,
       is_default
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       description = excluded.description,
       tagline = excluded.tagline,
       accent = excluded.accent,
       features_json = excluded.features_json,
       position = excluded.position,
       is_active = 1,
       is_default = excluded.is_default,
       updated_at = CURRENT_TIMESTAMP`,
  ).run(
    plan.id,
    plan.name,
    plan.description,
    plan.tagline,
    plan.accent,
    plan.features,
    plan.position,
    plan.isDefault,
  );
}

const billingPriceSeed = [
  {
    id: "starter-monthly",
    planId: "starter",
    interval: "monthly",
    amount: 19,
    isDefault: 1,
    stripePriceId: process.env.STRIPE_PRICE_STARTER_MONTHLY || null,
  },
  {
    id: "starter-annual",
    planId: "starter",
    interval: "annual",
    amount: 190,
    isDefault: 0,
    stripePriceId: process.env.STRIPE_PRICE_STARTER_ANNUAL || null,
  },
  {
    id: "professional-monthly",
    planId: "professional",
    interval: "monthly",
    amount: 49,
    isDefault: 1,
    stripePriceId: process.env.STRIPE_PRICE_PROFESSIONAL_MONTHLY || null,
  },
  {
    id: "professional-annual",
    planId: "professional",
    interval: "annual",
    amount: 490,
    isDefault: 0,
    stripePriceId: process.env.STRIPE_PRICE_PROFESSIONAL_ANNUAL || null,
  },
  {
    id: "enterprise-monthly",
    planId: "enterprise",
    interval: "monthly",
    amount: 99,
    isDefault: 1,
    stripePriceId: process.env.STRIPE_PRICE_ENTERPRISE_MONTHLY || null,
  },
  {
    id: "enterprise-annual",
    planId: "enterprise",
    interval: "annual",
    amount: 990,
    isDefault: 0,
    stripePriceId: process.env.STRIPE_PRICE_ENTERPRISE_ANNUAL || null,
  },
] as const;

for (const price of billingPriceSeed) {
  db.prepare(
    `INSERT INTO billing_plan_prices (
       id,
       plan_id,
       billing_interval,
       currency,
       amount,
       stripe_price_id,
       is_active,
       is_default
     ) VALUES (?, ?, ?, 'USD', ?, ?, 1, ?)
     ON CONFLICT(id) DO UPDATE SET
       plan_id = excluded.plan_id,
       billing_interval = excluded.billing_interval,
       currency = 'USD',
       amount = excluded.amount,
       stripe_price_id = excluded.stripe_price_id,
       is_active = 1,
       is_default = excluded.is_default,
       updated_at = CURRENT_TIMESTAMP`,
  ).run(price.id, price.planId, price.interval, price.amount, price.stripePriceId, price.isDefault);
}

const helpArticleSeed = [
  {
    slug: "upload-your-first-file",
    title: "Upload your first knowledge file",
    summary: "Send documents into your personal AI workspace so answers can use your own material.",
    category: "documents",
    icon: "upload",
    sortOrder: 1,
    body: [
      "# Upload your first knowledge file",
      "",
      "Open `Documents > Uploads`, choose a PDF, DOCX, TXT, CSV, or Markdown file, and upload it.",
      "",
      "After upload, the system extracts the text, chunks it, and indexes it for your AI assistant.",
      "",
      "Use `AI Assistant > Knowledge` to confirm the file appears in your indexed document list.",
    ].join("\n"),
  },
  {
    slug: "manage-your-subscription",
    title: "Manage your subscription",
    summary:
      "Start a paid plan, review invoices, and open the Stripe billing portal from the billing page.",
    category: "billing",
    icon: "credit-card",
    sortOrder: 2,
    body: [
      "# Manage your subscription",
      "",
      "Open `Billing > Plan` to compare the Starter, Professional, and Enterprise tiers.",
      "",
      "Select the monthly or annual interval, launch checkout, and finish payment in Stripe.",
      "",
      "After activation, use the billing portal button to update your card, download invoices, or manage cancellation.",
    ].join("\n"),
  },
  {
    slug: "ask-the-ai-about-your-workspace",
    title: "Ask the AI about your workspace",
    summary:
      "Use chat with your own notes, uploads, and training sources as the operating context.",
    category: "assistant",
    icon: "brain",
    sortOrder: 3,
    body: [
      "# Ask the AI about your workspace",
      "",
      "Open `AI Assistant > Chat` and ask questions about documents, notes, account activity, or billing context.",
      "",
      "For better answers, add structured text in `AI Assistant > Knowledge` or upload files through `Documents > Uploads`.",
      "",
      "Saved conversations remain attached to your personal workspace so you can return later.",
    ].join("\n"),
  },
  {
    slug: "contact-support",
    title: "Contact support with a real ticket",
    summary: "Create a support request that stays attached to your workspace and billing history.",
    category: "support",
    icon: "life-buoy",
    sortOrder: 4,
    body: [
      "# Contact support with a real ticket",
      "",
      "Open `Support > Tickets` and submit a subject, category, priority, and detailed message.",
      "",
      "Your open and resolved requests stay visible in the dashboard, so you always have a full history.",
      "",
      "Use the billing category for payment or invoice questions and the AI category for knowledge or chat issues.",
    ].join("\n"),
  },
] as const;

for (const article of helpArticleSeed) {
  db.prepare(
    `INSERT OR IGNORE INTO help_articles (
       id,
       school_id,
       audience,
       slug,
       title,
       summary,
       body_markdown,
       category,
       icon,
       sort_order,
       is_published
     ) VALUES (?, NULL, 'individual', ?, ?, ?, ?, ?, ?, ?, 1)`,
  ).run(
    uuidv4(),
    article.slug,
    article.title,
    article.summary,
    article.body,
    article.category,
    article.icon,
    article.sortOrder,
  );
}

// ── Plugin / Extension System tables ─────────────────────────────────────────
db.exec(`
  -- Outbound webhooks registered by admins
  CREATE TABLE IF NOT EXISTS webhooks (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    secret TEXT NOT NULL,
    events TEXT NOT NULL DEFAULT '[]',
    is_active INTEGER NOT NULL DEFAULT 1,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_webhooks_school ON webhooks(school_id);
  CREATE INDEX IF NOT EXISTS idx_webhooks_active ON webhooks(is_active, school_id);

  -- Per-delivery audit log
  CREATE TABLE IF NOT EXISTS webhook_deliveries (
    id TEXT PRIMARY KEY,
    webhook_id TEXT NOT NULL,
    event TEXT NOT NULL,
    payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('success','failed','pending')),
    response_status INTEGER,
    response_body TEXT,
    error_message TEXT,
    attempt INTEGER NOT NULL DEFAULT 1,
    delivered_at DATETIME,
    school_id TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (webhook_id) REFERENCES webhooks(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_deliveries_webhook ON webhook_deliveries(webhook_id);
  CREATE INDEX IF NOT EXISTS idx_deliveries_school ON webhook_deliveries(school_id);
  CREATE INDEX IF NOT EXISTS idx_deliveries_status ON webhook_deliveries(status, school_id);

  -- Module feature flags (enable/disable modules per school)
  CREATE TABLE IF NOT EXISTS module_config (
    id TEXT PRIMARY KEY,
    module_key TEXT NOT NULL,
    is_enabled INTEGER NOT NULL DEFAULT 1,
    config_json TEXT NOT NULL DEFAULT '{}',
    school_id TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(module_key, school_id)
  );
  CREATE INDEX IF NOT EXISTS idx_module_config_school ON module_config(school_id);

  -- Provider-global non-secret settings
  CREATE TABLE IF NOT EXISTS platform_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_by TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_platform_settings_updated_at ON platform_settings(updated_at);

  -- Provider-managed module merchandising metadata
  CREATE TABLE IF NOT EXISTS provider_module_catalog (
    module_key TEXT PRIMARY KEY,
    featured INTEGER NOT NULL DEFAULT 0,
    badge TEXT,
    tagline TEXT,
    marketing_copy TEXT,
    accent TEXT,
    plan_availability_json TEXT NOT NULL DEFAULT '["starter","professional","enterprise"]',
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_provider_module_catalog_sort ON provider_module_catalog(sort_order, featured);

  -- Canonical platform broadcast campaigns
  CREATE TABLE IF NOT EXISTS provider_broadcasts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info' CHECK(type IN ('info','warning','success','error')),
    audience TEXT NOT NULL DEFAULT 'all' CHECK(audience IN ('schools','individuals','all')),
    filters_json TEXT NOT NULL DEFAULT '{}',
    target_count INTEGER NOT NULL DEFAULT 0,
    delivered_count INTEGER NOT NULL DEFAULT 0,
    failed_count INTEGER NOT NULL DEFAULT 0,
    created_by TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
  );
  CREATE INDEX IF NOT EXISTS idx_provider_broadcasts_created ON provider_broadcasts(created_at DESC);
`);

// Add is_super_admin column to users (idempotent)
addColumnIfNotExists("users", "is_super_admin", "INTEGER DEFAULT 0");
addColumnIfNotExists("users", "is_active", "INTEGER DEFAULT 1");
addColumnIfNotExists("users", "individual_account_id", "TEXT");
addColumnIfNotExists("documents", "individual_account_id", "TEXT");
addColumnIfNotExists("conversations", "individual_account_id", "TEXT");
addColumnIfNotExists("chat_messages", "individual_account_id", "TEXT");
addColumnIfNotExists("notifications", "individual_account_id", "TEXT");
addColumnIfNotExists("notifications", "broadcast_id", "TEXT");
addColumnIfNotExists("support_tickets", "individual_account_id", "TEXT");
addColumnIfNotExists("support_tickets", "assigned_provider_id", "TEXT");
addColumnIfNotExists("support_tickets", "resolution_notes", "TEXT");
addColumnIfNotExists("support_tickets", "resolved_at", "DATETIME");
addColumnIfNotExists("document_chunks", "individual_account_id", "TEXT");
addColumnIfNotExists("training_jobs", "individual_account_id", "TEXT");
addColumnIfNotExists("training_sources", "individual_account_id", "TEXT");
addColumnIfNotExists("chat_feedback", "individual_account_id", "TEXT");
addColumnIfNotExists("knowledge_entities", "individual_account_id", "TEXT");
addColumnIfNotExists("entity_relations", "individual_account_id", "TEXT");
addColumnIfNotExists("document_summaries", "individual_account_id", "TEXT");
addColumnIfNotExists("search_analytics", "individual_account_id", "TEXT");
addColumnIfNotExists("uploaded_files", "individual_account_id", "TEXT");
addColumnIfNotExists("audit_logs", "individual_account_id", "TEXT");
addColumnIfNotExists("billing_customers", "individual_account_id", "TEXT");
addColumnIfNotExists("billing_subscriptions", "individual_account_id", "TEXT");
addColumnIfNotExists("billing_invoices", "individual_account_id", "TEXT");
addColumnIfNotExists("billing_invoices", "provider", "TEXT NOT NULL DEFAULT 'stripe'");
addColumnIfNotExists("billing_payment_methods", "individual_account_id", "TEXT");
addColumnIfNotExists("billing_payment_methods", "provider", "TEXT NOT NULL DEFAULT 'stripe'");
addColumnIfNotExists("billing_webhook_events", "individual_account_id", "TEXT");
addColumnIfNotExists("payment_transactions", "provider", "TEXT");
addColumnIfNotExists("payment_transactions", "provider_payment_id", "TEXT");
addColumnIfNotExists("payment_transactions", "refund_amount", "REAL NOT NULL DEFAULT 0");
addColumnIfNotExists("payment_transactions", "refund_reason", "TEXT");
addColumnIfNotExists("payment_transactions", "refund_provider_id", "TEXT");
addColumnIfNotExists("payment_transactions", "checkout_url", "TEXT");
addColumnIfNotExists("payment_transactions", "provider_payload", "TEXT");
addColumnIfNotExists("payment_transactions", "refund_payload", "TEXT");
addColumnIfNotExists("payment_transactions", "refunded_at", "DATETIME");
addColumnIfNotExists("payment_transactions", "updated_at", "DATETIME");

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_documents_individual ON documents(individual_account_id);
  CREATE INDEX IF NOT EXISTS idx_conversations_individual ON conversations(individual_account_id, user_id);
  CREATE INDEX IF NOT EXISTS idx_chat_messages_individual ON chat_messages(individual_account_id, conversation_id);
  CREATE INDEX IF NOT EXISTS idx_notifications_individual ON notifications(individual_account_id, user_id);
  CREATE INDEX IF NOT EXISTS idx_notifications_broadcast ON notifications(broadcast_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_support_tickets_individual ON support_tickets(individual_account_id, user_id);
  CREATE INDEX IF NOT EXISTS idx_support_tickets_assigned_provider ON support_tickets(assigned_provider_id, status);
  CREATE INDEX IF NOT EXISTS idx_document_chunks_individual ON document_chunks(individual_account_id, document_id);
  CREATE INDEX IF NOT EXISTS idx_training_jobs_individual ON training_jobs(individual_account_id, status);
  CREATE INDEX IF NOT EXISTS idx_training_sources_individual ON training_sources(individual_account_id, status);
  CREATE INDEX IF NOT EXISTS idx_chat_feedback_individual ON chat_feedback(individual_account_id, user_id);
  CREATE INDEX IF NOT EXISTS idx_entities_individual ON knowledge_entities(individual_account_id);
  CREATE INDEX IF NOT EXISTS idx_relations_individual ON entity_relations(individual_account_id);
  CREATE INDEX IF NOT EXISTS idx_summaries_individual ON document_summaries(individual_account_id);
  CREATE INDEX IF NOT EXISTS idx_search_analytics_individual ON search_analytics(individual_account_id);
  CREATE INDEX IF NOT EXISTS idx_audit_logs_individual ON audit_logs(individual_account_id);
  CREATE INDEX IF NOT EXISTS idx_uploaded_files_individual ON uploaded_files(individual_account_id);
  CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages(thread_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_uploaded_files_thread ON uploaded_files(thread_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_uploaded_files_message ON uploaded_files(message_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_uploaded_files_owner ON uploaded_files(owner_type, owner_id, created_at DESC);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_billing_customers_individual_unique ON billing_customers(individual_account_id) WHERE individual_account_id IS NOT NULL;
  CREATE INDEX IF NOT EXISTS idx_payment_provider ON payment_transactions(provider, status, school_id);
  CREATE INDEX IF NOT EXISTS idx_billing_invoices_provider ON billing_invoices(provider, provider_invoice_id);
  CREATE INDEX IF NOT EXISTS idx_billing_pm_provider ON billing_payment_methods(provider, provider_payment_method_id);
`);

rebuildIdentityAwareWorkspaceTables();

// Add advanced reporting engine columns to custom_reports (idempotent)
addColumnIfNotExists("custom_reports", "description", "TEXT");
addColumnIfNotExists("custom_reports", "query_type", "TEXT DEFAULT 'tabular'");
addColumnIfNotExists("custom_reports", "config_json", "TEXT DEFAULT '{}'");
addColumnIfNotExists("custom_reports", "last_run_at", "DATETIME");
addColumnIfNotExists("custom_reports", "result_cache_json", "TEXT");

const slugifyIdentity = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 48);

const ensureUniqueIndividualAccountSlug = (baseValue: string) => {
  const baseSlug = slugifyIdentity(baseValue) || "individual-account";
  let slug = baseSlug;
  let attempt = 1;

  while (db.prepare("SELECT id FROM individual_accounts WHERE slug = ?").get(slug)) {
    attempt += 1;
    slug = `${baseSlug}-${attempt}`;
  }

  return slug;
};

const migrateIdentityOwnership = () => {
  const now = new Date().toISOString();

  const providerUsers = db
    .prepare(
      `SELECT id, email, name
       FROM users
       WHERE role = 'provider'`,
    )
    .all() as Array<{ id: string; email: string; name: string | null }>;

  const upsertProviderProfile = db.prepare(
    `INSERT OR IGNORE INTO provider_profiles (
       user_id,
       display_name,
       company_name,
       support_email,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, ?, ?, ?)`,
  );

  for (const provider of providerUsers) {
    db.prepare(
      `UPDATE users
       SET role = 'provider',
           school_id = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(provider.id);

    upsertProviderProfile.run(
      provider.id,
      provider.name ?? "Platform Provider",
      "EduFlow",
      provider.email,
      now,
      now,
    );
  }

  const legacyIndividuals = db
    .prepare(
      `SELECT
         u.id,
         u.email,
         u.name,
         u.school_id,
         u.individual_account_id,
         s.name AS legacy_school_name,
         s.plan AS legacy_plan,
         s.status AS legacy_status,
         s.admin_email AS legacy_admin_email,
         s.timezone AS legacy_timezone,
         s.country AS legacy_country
       FROM users u
       LEFT JOIN schools s ON s.id = u.school_id
       WHERE u.role = 'individual'`,
    )
    .all() as Array<{
    id: string;
    email: string;
    name: string | null;
    school_id: string | null;
    individual_account_id: string | null;
    legacy_school_name: string | null;
    legacy_plan: "starter" | "professional" | "enterprise" | null;
    legacy_status: "trial" | "active" | "suspended" | "cancelled" | null;
    legacy_admin_email: string | null;
    legacy_timezone: string | null;
    legacy_country: string | null;
  }>;

  const contentTables = [
    "documents",
    "conversations",
    "chat_messages",
    "notifications",
    "support_tickets",
    "training_sources",
    "training_jobs",
    "document_chunks",
    "chat_feedback",
    "knowledge_entities",
    "entity_relations",
    "document_summaries",
    "search_analytics",
    "uploaded_files",
    "audit_logs",
  ];

  const billingTables = [
    "billing_customers",
    "billing_subscriptions",
    "billing_invoices",
    "billing_payment_methods",
    "billing_webhook_events",
  ];

  for (const individual of legacyIndividuals) {
    let accountId = individual.individual_account_id;

    if (!accountId) {
      accountId = uuidv4();
      const displayName =
        individual.name?.trim() ||
        individual.legacy_school_name?.trim() ||
        individual.email.split("@")[0];
      const slug = ensureUniqueIndividualAccountSlug(`${displayName}-${individual.email}`);

      try {
        db.prepare(
          `INSERT INTO individual_accounts (
             id,
             user_id,
             slug,
             display_name,
             status,
             plan,
             billing_email,
             timezone,
             country,
             created_at,
             updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          accountId,
          individual.id,
          slug,
          displayName,
          individual.legacy_status ?? "active",
          individual.legacy_plan ?? "starter",
          individual.legacy_admin_email ?? individual.email,
          individual.legacy_timezone ?? "UTC",
          individual.legacy_country ?? null,
          now,
          now,
        );
      } catch (err) {
        // Defensive: log and continue if a foreign key or other transient
        // constraint prevents inserting an individual account for this user.
        logger.error("migrateIdentityOwnership: failed to insert individual_account", {
          error: (err as Error).message,
          accountId,
          userId: individual.id,
        });
      }
    } else {
      db.prepare(
        `UPDATE individual_accounts
         SET user_id = COALESCE(user_id, ?),
             billing_email = COALESCE(billing_email, ?),
             updated_at = ?
         WHERE id = ?`,
      ).run(individual.id, individual.email, now, accountId);
    }

    // Ensure the individual_account actually exists before inserting a
    // profile that references it. Earlier we attempted to create the
    // account but allowed failures (caught) — inserting a profile when the
    // account doesn't exist causes a FOREIGN KEY constraint error which
    // breaks tests. Check presence first and skip if absent.
    const existingAccount = db
      .prepare(`SELECT id FROM individual_accounts WHERE id = ?`)
      .get(accountId) as { id: string } | undefined;

    if (existingAccount) {
      db.prepare(
        `INSERT OR IGNORE INTO individual_profiles (
           user_id,
           individual_account_id,
           display_name,
           timezone,
           country,
           marketing_opt_in,
           created_at,
           updated_at
         ) VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
      ).run(
        individual.id,
        accountId,
        individual.name ?? individual.email.split("@")[0],
        individual.legacy_timezone ?? "UTC",
        individual.legacy_country ?? null,
        now,
        now,
      );
    } else {
      logger.warn(
        "migrateIdentityOwnership: skipping individual_profiles insert because individual_account missing",
        { accountId, userId: individual.id },
      );
    }

    db.prepare(
      `UPDATE users
       SET individual_account_id = ?,
           school_id = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(accountId, individual.id);

    if (individual.school_id) {
      for (const table of contentTables) {
        db.prepare(
          `UPDATE ${table}
           SET individual_account_id = ?,
               school_id = NULL
           WHERE school_id = ?
             AND (individual_account_id IS NULL OR individual_account_id = '')`,
        ).run(accountId, individual.school_id);
      }

      for (const table of billingTables) {
        db.prepare(
          `UPDATE ${table}
           SET individual_account_id = ?,
               school_id = NULL
           WHERE school_id = ?
             AND (individual_account_id IS NULL OR individual_account_id = '')`,
        ).run(accountId, individual.school_id);
      }

      db.prepare(
        `INSERT OR IGNORE INTO account_billing_events (
           id,
           school_id,
           individual_account_id,
           event_type,
           old_value,
           new_value,
           amount,
           currency,
           notes,
           created_by,
           created_at
         )
         SELECT
           id,
           NULL,
           ?,
           event_type,
           old_value,
           new_value,
           amount,
           currency,
           notes,
           created_by,
           created_at
         FROM school_billing_events
         WHERE school_id = ?`,
      ).run(accountId, individual.school_id);
    }
  }
};

const normalizeDirectIndividualIsolation = () => {
  const dualOwnedTables = [
    "documents",
    "conversations",
    "chat_messages",
    "notifications",
    "support_tickets",
    "training_sources",
    "training_jobs",
    "document_chunks",
    "chat_feedback",
    "knowledge_entities",
    "entity_relations",
    "document_summaries",
    "search_analytics",
    "uploaded_files",
    "audit_logs",
    "account_billing_events",
    "billing_customers",
    "billing_subscriptions",
    "billing_invoices",
    "billing_payment_methods",
    "billing_webhook_events",
    "session_registry",
  ];

  db.prepare(
    `UPDATE users
     SET individual_account_id = CASE
           WHEN (individual_account_id IS NULL OR individual_account_id = '')
                AND school_id IN (SELECT id FROM individual_accounts)
             THEN school_id
           ELSE individual_account_id
         END,
         school_id = NULL,
         updated_at = CURRENT_TIMESTAMP
     WHERE role = 'individual'
       AND (
         (individual_account_id IS NOT NULL AND individual_account_id != '')
         OR school_id IN (SELECT id FROM individual_accounts)
       )`,
  ).run();

  for (const table of dualOwnedTables) {
    db.prepare(
      `UPDATE ${table}
       SET individual_account_id = CASE
             WHEN (individual_account_id IS NULL OR individual_account_id = '')
                  AND school_id IN (SELECT id FROM individual_accounts)
               THEN school_id
             ELSE individual_account_id
           END,
           school_id = NULL
       WHERE (
         (individual_account_id IS NOT NULL AND individual_account_id != '')
         OR school_id IN (SELECT id FROM individual_accounts)
       )`,
    ).run();
  }
};

const createLegacyThreadId = (schoolId: string | null, senderId: string, receiverId: string) => {
  const [firstUserId, secondUserId] = [senderId, receiverId].sort();
  const scope = schoolId ?? "no-school";
  return `thread_${crypto
    .createHash("sha1")
    .update(`${scope}:${firstUserId}:${secondUserId}`)
    .digest("hex")
    .slice(0, 24)}`;
};

const backfillLegacyMessageThreads = () => {
  const legacyMessages = db
    .prepare(
      `SELECT
         id,
         sender_id,
         receiver_id,
         school_id,
         subject,
         read,
         created_at,
         updated_at
       FROM messages
       WHERE thread_id IS NULL
       ORDER BY created_at ASC, id ASC`,
    )
    .all() as Array<{
    id: string;
    sender_id: string;
    receiver_id: string;
    school_id: string | null;
    subject: string | null;
    read: number;
    created_at: string;
    updated_at: string;
  }>;

  if (legacyMessages.length === 0) {
    return;
  }

  const insertThread = db.prepare(
    `INSERT OR IGNORE INTO message_threads (
       id,
       thread_type,
       topic,
       school_id,
       created_by,
       last_message_at,
       created_at,
       updated_at
     ) VALUES (?, 'direct', ?, ?, ?, ?, ?, ?)`,
  );
  const updateThread = db.prepare(
    `UPDATE message_threads
     SET topic = COALESCE(topic, ?),
         last_message_at = CASE
           WHEN last_message_at IS NULL OR last_message_at < ? THEN ?
           ELSE last_message_at
         END,
         updated_at = CASE
           WHEN updated_at < ? THEN ?
           ELSE updated_at
         END
     WHERE id = ?`,
  );
  const insertParticipant = db.prepare(
    `INSERT OR IGNORE INTO message_thread_participants (thread_id, user_id, joined_at)
     VALUES (?, ?, ?)`,
  );
  const updateMessage = db.prepare(
    `UPDATE messages
     SET thread_id = ?,
         delivery_status = CASE WHEN read = 1 THEN 'read' ELSE 'delivered' END,
         read_at = CASE
           WHEN read = 1 AND read_at IS NULL THEN COALESCE(updated_at, created_at)
           ELSE read_at
         END
     WHERE id = ?`,
  );

  for (const message of legacyMessages) {
    const threadId = createLegacyThreadId(
      message.school_id,
      message.sender_id,
      message.receiver_id,
    );

    insertThread.run(
      threadId,
      message.subject,
      message.school_id,
      message.sender_id,
      message.created_at,
      message.created_at,
      message.updated_at,
    );
    updateThread.run(
      message.subject,
      message.created_at,
      message.created_at,
      message.updated_at,
      message.updated_at,
      threadId,
    );
    insertParticipant.run(threadId, message.sender_id, message.created_at);
    insertParticipant.run(threadId, message.receiver_id, message.created_at);
    updateMessage.run(threadId, message.id);
  }

  const readReceipts = db
    .prepare(
      `SELECT
         thread_id,
         receiver_id as user_id,
         id as message_id,
         COALESCE(read_at, updated_at, created_at) as seen_at
       FROM messages
       WHERE thread_id IS NOT NULL AND read = 1
       ORDER BY COALESCE(read_at, updated_at, created_at) DESC, created_at DESC`,
    )
    .all() as Array<{
    thread_id: string;
    user_id: string;
    message_id: string;
    seen_at: string;
  }>;

  const seenKeys = new Set<string>();
  const updateParticipantReadState = db.prepare(
    `UPDATE message_thread_participants
     SET last_read_message_id = ?,
         last_read_at = ?
     WHERE thread_id = ? AND user_id = ?`,
  );

  for (const receipt of readReceipts) {
    const key = `${receipt.thread_id}:${receipt.user_id}`;
    if (seenKeys.has(key)) {
      continue;
    }
    seenKeys.add(key);
    updateParticipantReadState.run(
      receipt.message_id,
      receipt.seen_at,
      receipt.thread_id,
      receipt.user_id,
    );
  }

  db.prepare(
    `UPDATE message_threads
     SET last_message_at = COALESCE(
           (
             SELECT MAX(created_at)
             FROM messages
             WHERE messages.thread_id = message_threads.id
           ),
           last_message_at
         ),
         updated_at = COALESCE(
           (
             SELECT MAX(updated_at)
             FROM messages
             WHERE messages.thread_id = message_threads.id
           ),
           updated_at
         )`,
  ).run();
};

const normalizeCanonicalDemoIdentities = () => {
  const adminHash = bcrypt.hashSync(DEFAULT_SCHOOL_ADMIN.password, 12);
  const providerHash = bcrypt.hashSync(DEFAULT_PROVIDER.password, 12);
  const individualHash = bcrypt.hashSync(DEFAULT_INDIVIDUAL_AUDIT.password, 12);

  db.prepare(
    `INSERT OR IGNORE INTO users (id, email, password, role, name, school_id, is_super_admin)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    DEFAULT_SCHOOL_ADMIN.id,
    DEFAULT_SCHOOL_ADMIN.email,
    adminHash,
    DEFAULT_SCHOOL_ADMIN.role,
    DEFAULT_SCHOOL_ADMIN.name,
    DEFAULT_SCHOOL_ADMIN.schoolId,
    DEFAULT_SCHOOL_ADMIN.isSuperAdmin,
  );

  db.prepare(
    `UPDATE users
     SET password = ?,
         role = ?,
         name = ?,
         school_id = ?,
         individual_account_id = NULL,
         is_super_admin = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE email = ?`,
  ).run(
    adminHash,
    DEFAULT_SCHOOL_ADMIN.role,
    DEFAULT_SCHOOL_ADMIN.name,
    DEFAULT_SCHOOL_ADMIN.schoolId,
    DEFAULT_SCHOOL_ADMIN.isSuperAdmin,
    DEFAULT_SCHOOL_ADMIN.email,
  );

  const schoolAdmin = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(DEFAULT_SCHOOL_ADMIN.email) as { id: string } | undefined;
  if (schoolAdmin) {
    db.prepare("DELETE FROM provider_profiles WHERE user_id = ?").run(schoolAdmin.id);
  }

  for (const demoUser of DEFAULT_SCHOOL_ROLE_USERS) {
    const passwordHash = bcrypt.hashSync(demoUser.password, 12);

    db.prepare(
      `INSERT OR IGNORE INTO users (
         id,
         email,
         password,
         role,
         name,
         school_id,
         is_super_admin
       ) VALUES (?, ?, ?, ?, ?, ?, 0)`,
    ).run(
      demoUser.id,
      demoUser.email,
      passwordHash,
      demoUser.role,
      demoUser.name,
      demoUser.schoolId,
    );

    db.prepare(
      `UPDATE users
       SET password = ?,
           role = ?,
           name = ?,
           school_id = ?,
           individual_account_id = NULL,
           is_super_admin = 0,
           updated_at = CURRENT_TIMESTAMP
       WHERE email = ?`,
    ).run(passwordHash, demoUser.role, demoUser.name, demoUser.schoolId, demoUser.email);
  }

  db.prepare(
    `INSERT OR IGNORE INTO students (
       id,
       name,
       email,
       grade,
       status,
       school_id
     ) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    DEFAULT_STUDENT_RECORD.id,
    DEFAULT_STUDENT_RECORD.name,
    DEFAULT_STUDENT_RECORD.email,
    DEFAULT_STUDENT_RECORD.grade,
    DEFAULT_STUDENT_RECORD.status,
    DEFAULT_STUDENT_RECORD.schoolId,
  );

  db.prepare(
    `UPDATE students
     SET name = ?,
         grade = ?,
         status = ?,
         school_id = ?
     WHERE email = ?`,
  ).run(
    DEFAULT_STUDENT_RECORD.name,
    DEFAULT_STUDENT_RECORD.grade,
    DEFAULT_STUDENT_RECORD.status,
    DEFAULT_STUDENT_RECORD.schoolId,
    DEFAULT_STUDENT_RECORD.email,
  );

  db.prepare(
    `INSERT OR IGNORE INTO users (id, email, password, role, name, school_id, is_super_admin)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    DEFAULT_PROVIDER.id,
    DEFAULT_PROVIDER.email,
    providerHash,
    DEFAULT_PROVIDER.role,
    DEFAULT_PROVIDER.name,
    DEFAULT_PROVIDER.schoolId,
    DEFAULT_PROVIDER.isSuperAdmin,
  );

  db.prepare(
    `UPDATE users
     SET password = ?,
         role = ?,
         name = ?,
         school_id = NULL,
         individual_account_id = NULL,
         is_super_admin = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE email = ?`,
  ).run(
    providerHash,
    DEFAULT_PROVIDER.role,
    DEFAULT_PROVIDER.name,
    DEFAULT_PROVIDER.isSuperAdmin,
    DEFAULT_PROVIDER.email,
  );

  const providerUser = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(DEFAULT_PROVIDER.email) as { id: string } | undefined;
  if (!providerUser) return;

  db.prepare(
    `INSERT OR IGNORE INTO provider_profiles (
       user_id,
       display_name,
       company_name,
       support_email
     ) VALUES (?, ?, ?, ?)`,
  ).run(
    providerUser.id,
    DEFAULT_PROVIDER.name,
    DEFAULT_PROVIDER.companyName,
    DEFAULT_PROVIDER.email,
  );

  db.prepare(
    `UPDATE provider_profiles
     SET display_name = ?,
         company_name = ?,
         support_email = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE user_id = ?`,
  ).run(
    DEFAULT_PROVIDER.name,
    DEFAULT_PROVIDER.companyName,
    DEFAULT_PROVIDER.email,
    providerUser.id,
  );

  db.prepare(
    `INSERT OR IGNORE INTO users (id, email, password, role, name, school_id, individual_account_id, is_super_admin)
     VALUES (?, ?, ?, 'individual', ?, NULL, ?, 0)`,
  ).run(
    DEFAULT_INDIVIDUAL_AUDIT.userId,
    DEFAULT_INDIVIDUAL_AUDIT.email,
    individualHash,
    DEFAULT_INDIVIDUAL_AUDIT.name,
    DEFAULT_INDIVIDUAL_AUDIT.accountId,
  );

  db.prepare(
    `UPDATE users
     SET password = ?,
         role = 'individual',
         name = ?,
         school_id = NULL,
         individual_account_id = ?,
         is_super_admin = 0,
         updated_at = CURRENT_TIMESTAMP
     WHERE email = ?`,
  ).run(
    individualHash,
    DEFAULT_INDIVIDUAL_AUDIT.name,
    DEFAULT_INDIVIDUAL_AUDIT.accountId,
    DEFAULT_INDIVIDUAL_AUDIT.email,
  );

  db.prepare(
    `INSERT OR IGNORE INTO individual_accounts (
       id,
       user_id,
       slug,
       display_name,
       status,
       plan,
       billing_email,
       timezone,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
  ).run(
    DEFAULT_INDIVIDUAL_AUDIT.accountId,
    DEFAULT_INDIVIDUAL_AUDIT.userId,
    DEFAULT_INDIVIDUAL_AUDIT.slug,
    DEFAULT_INDIVIDUAL_AUDIT.name,
    DEFAULT_INDIVIDUAL_AUDIT.status,
    DEFAULT_INDIVIDUAL_AUDIT.plan,
    DEFAULT_INDIVIDUAL_AUDIT.email,
    DEFAULT_INDIVIDUAL_AUDIT.timezone,
  );

  db.prepare(
    `UPDATE individual_accounts
     SET user_id = ?,
         slug = ?,
         display_name = ?,
         status = ?,
         plan = ?,
         billing_email = ?,
         timezone = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
  ).run(
    DEFAULT_INDIVIDUAL_AUDIT.userId,
    DEFAULT_INDIVIDUAL_AUDIT.slug,
    DEFAULT_INDIVIDUAL_AUDIT.name,
    DEFAULT_INDIVIDUAL_AUDIT.status,
    DEFAULT_INDIVIDUAL_AUDIT.plan,
    DEFAULT_INDIVIDUAL_AUDIT.email,
    DEFAULT_INDIVIDUAL_AUDIT.timezone,
    DEFAULT_INDIVIDUAL_AUDIT.accountId,
  );

  db.prepare(
    `INSERT OR IGNORE INTO individual_profiles (
       user_id,
       individual_account_id,
       display_name,
       timezone,
       marketing_opt_in,
       created_at,
       updated_at
     ) VALUES (?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
  ).run(
    DEFAULT_INDIVIDUAL_AUDIT.userId,
    DEFAULT_INDIVIDUAL_AUDIT.accountId,
    DEFAULT_INDIVIDUAL_AUDIT.name,
    DEFAULT_INDIVIDUAL_AUDIT.timezone,
  );

  db.prepare(
    `UPDATE individual_profiles
     SET display_name = ?,
         timezone = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE individual_account_id = ?`,
  ).run(
    DEFAULT_INDIVIDUAL_AUDIT.name,
    DEFAULT_INDIVIDUAL_AUDIT.timezone,
    DEFAULT_INDIVIDUAL_AUDIT.accountId,
  );
};

if (shouldSeedCanonicalDemoIdentities()) {
  normalizeCanonicalDemoIdentities();
}

migrateIdentityOwnership();
normalizeDirectIndividualIsolation();
backfillLegacyMessageThreads();

export default db;
