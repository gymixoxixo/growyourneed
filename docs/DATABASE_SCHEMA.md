# Database Schema

> Last updated: March 2026

EduFlow Pro uses **SQLite** via Better-SQLite3 in WAL mode. The database file is `school.db` in the project root. All tables enforce multi-tenancy through a `school_id` column, and primary keys are UUID strings generated with `uuid.v4()`.

See `docs/INDIVIDUAL_DASHBOARD.md` for the individual workspace architecture and contract map that sits on top of this schema.

Foreign keys are enabled. Performance indexes are created on `school_id` and frequently filtered columns (status, date, student_id, course_id, user_id).

---

## Table of Contents

- [Core System](#core-system)
- [Students & Enrollment](#students--enrollment)
- [Academic Core](#academic-core)
- [Attendance & Discipline](#attendance--discipline)
- [Exams & Report Cards](#exams--report-cards)
- [Library](#library)
- [Finance & Billing](#finance--billing)
- [HR & Recruitment](#hr--recruitment)
- [Facilities & Operations](#facilities--operations)
- [Communication & Messaging](#communication--messaging)
- [Credentials & Recognition](#credentials--recognition)
- [Student Wellbeing & Development](#student-wellbeing--development)
- [Strategic Goals & KPIs](#strategic-goals--kpis)
- [AI Concierge & Knowledge Base](#ai-concierge--knowledge-base)
- [Hostel & Housing](#hostel--housing)
- [Community & Alumni](#community--alumni)
- [Forms, Cards & Assets](#forms-cards--assets)
- [Academic Year Management](#academic-year-management)
- [Events & Notifications](#events--notifications)
- [System & Configuration](#system--configuration)

---

## Core System

### `users`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Full name |
| email | TEXT | UNIQUE, NOT NULL | Login email |
| password | TEXT | NOT NULL | bcrypt hash |
| phone | TEXT | | Phone number |
| role | TEXT | DEFAULT 'staff' | admin / teacher / student / parent / staff / individual |
| status | TEXT | DEFAULT 'active' | active / inactive / suspended |
| school_id | TEXT | NOT NULL | Tenant identifier |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| updated_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `schools`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Tenant display name |
| slug | TEXT | UNIQUE, NOT NULL | Tenant slug |
| tenant_type | TEXT | DEFAULT 'school' | school / individual |
| plan | TEXT | DEFAULT 'starter' | starter / professional / enterprise |
| status | TEXT | DEFAULT 'trial' | trial / active / suspended / cancelled |
| max_students | INTEGER | DEFAULT 500 | Institutional capacity guardrail |
| max_teachers | INTEGER | DEFAULT 50 | Institutional capacity guardrail |
| admin_email | TEXT | NOT NULL | Primary billing and owner email |
| logo_url | TEXT | | Tenant logo |
| timezone | TEXT | DEFAULT 'UTC' | Tenant timezone |
| country | TEXT | | Tenant country |
| trial_ends_at | DATETIME | | Trial end timestamp |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| updated_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

`schools` is the tenant source of truth for both institution workspaces and one-person self-service workspaces.

### `settings`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| key | TEXT | NOT NULL | Setting key (e.g., `appearance_primary_color`, `general_school_name`) |
| value | TEXT | | Setting value |
| school_id | TEXT | NOT NULL | Tenant identifier |

**Composite PK:** `(key, school_id)`

Used for: General settings, Security settings, Appearance (38 keys), Localization.

### `audit_logs`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| user_id | TEXT | | Acting user |
| action | TEXT | NOT NULL | Action description |
| entity_type | TEXT | | Affected entity type |
| entity_id | TEXT | | Affected entity ID |
| details | TEXT | | JSON details |
| ip_address | TEXT | | Client IP |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `uploaded_files`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| original_name | TEXT | NOT NULL | Original file name |
| stored_name | TEXT | NOT NULL | Server-side file name |
| mime_type | TEXT | | MIME type |
| size | INTEGER | | File size in bytes |
| category | TEXT | | File category |
| file_url | TEXT | | Accessible URL |
| uploaded_by | TEXT | | Uploader user ID |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `help_articles`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| school_id | TEXT | FK -> schools, nullable | Optional tenant-specific override |
| audience | TEXT | NOT NULL | individual / admin / teacher / student / parent / all |
| slug | TEXT | UNIQUE, NOT NULL | Stable article identifier |
| title | TEXT | NOT NULL | Help article title |
| summary | TEXT | | Short summary |
| body_markdown | TEXT | NOT NULL | Markdown body |
| category | TEXT | NOT NULL | documents / billing / assistant / support / etc. |
| icon | TEXT | | Icon key |
| sort_order | INTEGER | DEFAULT 0 | Display order |
| is_published | INTEGER | DEFAULT 1 | Publish state |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| updated_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Students & Enrollment

### `students`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Full name |
| email | TEXT | | Student email |
| grade | TEXT | | Current grade level |
| date_of_birth | TEXT | | Date of birth |
| gender | TEXT | | Gender |
| address | TEXT | | Address |
| parent_name | TEXT | | Parent/guardian name |
| parent_email | TEXT | | Parent email |
| parent_phone | TEXT | | Parent phone |
| status | TEXT | DEFAULT 'active' | active / inactive / graduated / transferred |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| updated_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `enrollments`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| student_id | TEXT | FK → students | |
| course_id | TEXT | FK → courses | |
| enrollment_date | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| status | TEXT | DEFAULT 'active' | active / completed / dropped / suspended |
| school_id | TEXT | NOT NULL | |

### `applications`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| student_name | TEXT | NOT NULL | Applicant name |
| parent_name | TEXT | | Parent name |
| email | TEXT | | Contact email |
| phone | TEXT | | Contact phone |
| grade_applying_for | TEXT | | Target grade |
| previous_school | TEXT | | Previous school name |
| status | TEXT | DEFAULT 'submitted' | submitted / reviewing / interview / accepted / rejected / waitlisted |
| notes | TEXT | | Internal notes |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `inquiries`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Inquirer name |
| email | TEXT | | Email |
| phone | TEXT | | Phone |
| message | TEXT | | Inquiry content |
| status | TEXT | DEFAULT 'pending' | pending / responded / converted / closed |
| notes | TEXT | | Internal notes |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Academic Core

### `courses`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Course name |
| code | TEXT | UNIQUE, NOT NULL | Code (e.g., CS101) |
| teacher_id | TEXT | | Assigned teacher |
| description | TEXT | | Course description |
| credits | INTEGER | | Credit hours |
| status | TEXT | DEFAULT 'active' | active / inactive / archived |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `classes`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| course_id | TEXT | FK → courses | |
| room | TEXT | | Room assignment |
| schedule | TEXT | | Schedule description |
| capacity | INTEGER | | Max students |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `grades`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| student_id | TEXT | FK → students | |
| course_id | TEXT | FK → courses | |
| grade | TEXT | | Letter or numeric grade |
| semester | TEXT | | Semester identifier |
| comments | TEXT | | Teacher comments |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `assignments`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| course_id | TEXT | FK → courses | |
| title | TEXT | NOT NULL | Assignment title |
| description | TEXT | | Instructions |
| due_date | DATETIME | | Due date |
| max_score | REAL | | Maximum score |
| status | TEXT | DEFAULT 'active' | active / closed / draft |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `schedule`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| course_id | TEXT | FK → courses | |
| teacher_id | TEXT | | Assigned teacher |
| room | TEXT | | Room |
| day_of_week | TEXT | | mon / tue / wed / thu / fri / sat / sun |
| start_time | TEXT | | HH:MM format |
| end_time | TEXT | | HH:MM format |
| school_id | TEXT | NOT NULL | |

### `timetable_slots`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| course_id | TEXT | | Course reference |
| teacher_id | TEXT | | Teacher reference |
| room | TEXT | | Room |
| day_of_week | TEXT | | Day of week |
| period | INTEGER | | Period number |
| start_time | TEXT | | HH:MM |
| end_time | TEXT | | HH:MM |
| school_id | TEXT | NOT NULL | |

---

## Attendance & Discipline

### `attendance`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| student_id | TEXT | FK → students | |
| date | TEXT | NOT NULL | Date of record |
| status | TEXT | NOT NULL | present / absent / late / excused |
| notes | TEXT | | Remarks |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `leave_requests`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| user_id | TEXT | FK → users | |
| type | TEXT | NOT NULL | sick / vacation / personal / maternity / other |
| start_date | TEXT | NOT NULL | |
| end_date | TEXT | NOT NULL | |
| reason | TEXT | | Leave reason |
| status | TEXT | DEFAULT 'pending' | pending / approved / rejected |
| approved_by | TEXT | | Approving user ID |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `discipline_records`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| student_id | TEXT | FK → students | |
| incident_type | TEXT | NOT NULL | minor / moderate / major / critical |
| category | TEXT | | Category tag |
| title | TEXT | NOT NULL | Incident title |
| description | TEXT | | Details |
| action_taken | TEXT | | Resolution |
| reported_by | TEXT | | Reporter user ID |
| date | TEXT | | Incident date |
| parent_notified | INTEGER | DEFAULT 0 | 0 or 1 |
| status | TEXT | DEFAULT 'open' | open / investigating / resolved / escalated |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Exams & Report Cards

### `exams`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| title | TEXT | NOT NULL | Exam title |
| course_id | TEXT | FK → courses | |
| exam_type | TEXT | | midterm / final / quiz / practical / mock |
| date | TEXT | | Exam date |
| start_time | TEXT | | HH:MM |
| end_time | TEXT | | HH:MM |
| room | TEXT | | Venue |
| max_marks | REAL | | Total marks |
| passing_marks | REAL | | Minimum passing |
| status | TEXT | DEFAULT 'upcoming' | upcoming / ongoing / completed / cancelled |
| invigilator_id | TEXT | | Invigilator user ID |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `exam_results`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| exam_id | TEXT | FK → exams | |
| student_id | TEXT | FK → students | |
| marks_obtained | REAL | | Score |
| grade | TEXT | | Calculated grade |
| remarks | TEXT | | Evaluator remarks |
| status | TEXT | DEFAULT 'pending' | pending / graded / absent / disqualified |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `report_cards`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| student_id | TEXT | FK → students | |
| term | TEXT | | Term identifier |
| academic_year | TEXT | | Year (e.g., 2024-2025) |
| gpa | REAL | | GPA |
| total_marks | REAL | | Aggregate marks |
| percentage | REAL | | Percentage |
| rank | INTEGER | | Class rank |
| attendance_percentage | REAL | | Attendance % |
| teacher_remarks | TEXT | | Teacher comments |
| principal_remarks | TEXT | | Principal comments |
| status | TEXT | DEFAULT 'draft' | draft / published / archived |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Library

### `library_books`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| title | TEXT | NOT NULL | Book title |
| author | TEXT | | Author name |
| isbn | TEXT | | ISBN number |
| category | TEXT | | Genre/category |
| publisher | TEXT | | Publisher |
| year_published | INTEGER | | Publication year |
| total_copies | INTEGER | DEFAULT 1 | Total copies owned |
| available_copies | INTEGER | DEFAULT 1 | Currently available |
| location | TEXT | | Shelf/location |
| status | TEXT | DEFAULT 'available' | available / archived |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `library_transactions`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| book_id | TEXT | FK → library_books | |
| borrower_id | TEXT | | Student or staff ID |
| borrower_type | TEXT | | student / teacher / staff |
| issue_date | TEXT | | Date issued |
| due_date | TEXT | | Return deadline |
| return_date | TEXT | | Actual return date |
| fine_amount | REAL | DEFAULT 0 | Late fee |
| status | TEXT | DEFAULT 'issued' | issued / returned / overdue / lost |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Finance & Billing

### `invoices`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| invoice_number | TEXT | | Display number |
| type | TEXT | DEFAULT 'sent' | sent / received |
| student_id | TEXT | | FK → students (for sent) |
| vendor_name | TEXT | | Vendor (for received) |
| amount | REAL | NOT NULL | Total amount |
| status | TEXT | DEFAULT 'pending' | paid / pending / overdue / cancelled |
| due_date | DATETIME | | Payment deadline |
| paid_date | DATETIME | | Actual payment date |
| description | TEXT | | Line item description |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `payroll`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| user_id | TEXT | FK → users | |
| amount | REAL | NOT NULL | Gross amount |
| deductions | REAL | DEFAULT 0 | Total deductions |
| net_amount | REAL | | Net pay |
| status | TEXT | DEFAULT 'pending' | paid / pending / cancelled |
| pay_period | TEXT | | Period label |
| pay_date | TEXT | | Payment date |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `budget`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| department | TEXT | NOT NULL | Department name |
| category | TEXT | | Budget category |
| allocated | REAL | DEFAULT 0 | Allocated amount |
| spent | REAL | DEFAULT 0 | Spent amount |
| fiscal_year | TEXT | | Year identifier |
| status | TEXT | DEFAULT 'active' | active / closed / frozen |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `fee_structures`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Fee name |
| grade | TEXT | | Target grade |
| amount | REAL | NOT NULL | Fee amount |
| frequency | TEXT | | monthly / quarterly / semester / annual / one-time |
| category | TEXT | | Fee category |
| academic_year | TEXT | | Year |
| status | TEXT | DEFAULT 'active' | active / inactive |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `school_billing_events`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| school_id | TEXT | FK -> schools | Tenant reference |
| event_type | TEXT | NOT NULL | plan_change / trial_extension / payment / refund / suspension / reactivation / cancellation / note |
| old_value | TEXT | | Previous state |
| new_value | TEXT | | New state |
| amount | REAL | | Billing amount when relevant |
| currency | TEXT | DEFAULT 'USD' | Event currency |
| notes | TEXT | | Human-readable timeline note |
| created_by | TEXT | NOT NULL | User or system actor |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `billing_plans`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | starter / professional / enterprise |
| name | TEXT | NOT NULL | Plan display name |
| description | TEXT | | Long-form description |
| tagline | TEXT | | Short marketing label |
| accent | TEXT | | Accent token name |
| features_json | TEXT | NOT NULL | JSON feature array |
| position | INTEGER | DEFAULT 0 | Sort order |
| is_active | INTEGER | DEFAULT 1 | Active flag |
| is_default | INTEGER | DEFAULT 0 | Default plan flag |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| updated_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `billing_plan_prices`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | Stable price key |
| plan_id | TEXT | FK -> billing_plans | Parent plan |
| billing_interval | TEXT | NOT NULL | monthly / annual |
| currency | TEXT | DEFAULT 'USD' | Currency |
| amount | REAL | NOT NULL | Unit amount |
| stripe_price_id | TEXT | UNIQUE | Stripe price ID |
| is_active | INTEGER | DEFAULT 1 | Active flag |
| is_default | INTEGER | DEFAULT 0 | Default interval flag |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| updated_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `billing_customers`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| school_id | TEXT | UNIQUE, FK -> schools | Tenant reference |
| provider | TEXT | DEFAULT 'stripe' | Billing provider |
| provider_customer_id | TEXT | UNIQUE, NOT NULL | Stripe customer ID |
| email | TEXT | | Customer email |
| name | TEXT | | Customer name |
| default_payment_method_id | TEXT | | Stripe payment method ID |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| updated_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `billing_subscriptions`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| school_id | TEXT | FK -> schools | Tenant reference |
| customer_id | TEXT | FK -> billing_customers | Internal customer row |
| provider | TEXT | DEFAULT 'stripe' | Billing provider |
| provider_subscription_id | TEXT | UNIQUE, NOT NULL | Stripe subscription ID |
| provider_customer_id | TEXT | NOT NULL | Stripe customer ID |
| plan_id | TEXT | FK -> billing_plans | Current plan |
| price_id | TEXT | FK -> billing_plan_prices | Current price |
| status | TEXT | NOT NULL | incomplete / trialing / active / past_due / canceled / unpaid / paused |
| billing_interval | TEXT | | monthly / annual |
| currency | TEXT | | Currency |
| unit_amount | REAL | | Unit amount |
| cancel_at_period_end | INTEGER | DEFAULT 0 | Cancellation flag |
| current_period_start | DATETIME | | Period start |
| current_period_end | DATETIME | | Period end |
| trial_ends_at | DATETIME | | Trial end |
| canceled_at | DATETIME | | Cancellation timestamp |
| provider_payload | TEXT | | Raw provider payload snapshot |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| updated_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `billing_invoices`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| school_id | TEXT | FK -> schools | Tenant reference |
| customer_id | TEXT | FK -> billing_customers | Internal customer row |
| subscription_id | TEXT | FK -> billing_subscriptions | Internal subscription row |
| provider_invoice_id | TEXT | UNIQUE, NOT NULL | Stripe invoice ID |
| provider_customer_id | TEXT | | Stripe customer ID |
| provider_subscription_id | TEXT | | Stripe subscription ID |
| status | TEXT | NOT NULL | Paid, open, void, uncollectible, etc. |
| currency | TEXT | | Currency |
| amount_due | REAL | | Amount due |
| amount_paid | REAL | | Amount paid |
| amount_remaining | REAL | | Remaining balance |
| hosted_invoice_url | TEXT | | Stripe hosted invoice URL |
| invoice_pdf | TEXT | | Stripe invoice PDF |
| billing_reason | TEXT | | subscription_cycle / subscription_create / etc. |
| period_start | DATETIME | | Billing period start |
| period_end | DATETIME | | Billing period end |
| due_date | DATETIME | | Due date |
| paid_at | DATETIME | | Paid timestamp |
| provider_payload | TEXT | | Raw provider payload snapshot |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| updated_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `billing_payment_methods`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| school_id | TEXT | FK -> schools | Tenant reference |
| customer_id | TEXT | FK -> billing_customers | Internal customer row |
| provider_payment_method_id | TEXT | UNIQUE, NOT NULL | Stripe payment method ID |
| provider_customer_id | TEXT | | Stripe customer ID |
| type | TEXT | | card / us_bank_account / etc. |
| brand | TEXT | | Card brand |
| last4 | TEXT | | Last four digits |
| exp_month | INTEGER | | Expiry month |
| exp_year | INTEGER | | Expiry year |
| funding | TEXT | | credit / debit / prepaid |
| country | TEXT | | Issuer country |
| is_default | INTEGER | DEFAULT 0 | Default method flag |
| provider_payload | TEXT | | Raw provider payload snapshot |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| updated_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `billing_webhook_events`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| provider | TEXT | DEFAULT 'stripe' | Event source |
| provider_event_id | TEXT | UNIQUE, NOT NULL | Stripe event ID |
| school_id | TEXT | FK -> schools, nullable | Tenant if resolved |
| event_type | TEXT | NOT NULL | Webhook event type |
| signature | TEXT | | Received signature |
| payload | TEXT | NOT NULL | Raw JSON payload |
| processed | INTEGER | DEFAULT 0 | Processing flag |
| received_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| processed_at | DATETIME | | Processed timestamp |
| error_message | TEXT | | Error detail if processing failed |

---

## HR & Recruitment

### `recruitment`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| job_title | TEXT | NOT NULL | Position title |
| department | TEXT | | Department |
| status | TEXT | DEFAULT 'open' | open / closed / on-hold / filled |
| description | TEXT | | Job description |
| requirements | TEXT | | Requirements |
| salary_range | TEXT | | Salary range |
| deadline | TEXT | | Application deadline |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `invitations`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| email | TEXT | NOT NULL | Invited email |
| role | TEXT | NOT NULL | Assigned role |
| status | TEXT | DEFAULT 'pending' | pending / accepted / expired / revoked |
| token | TEXT | | Invitation token |
| sent_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| expires_at | DATETIME | | Expiry timestamp |
| school_id | TEXT | NOT NULL | |

---

## Facilities & Operations

### `buildings`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Building name |
| code | TEXT | | Building code |
| address | TEXT | | Address |
| floors | INTEGER | | Number of floors |
| year_built | INTEGER | | Construction year |
| area_sqft | REAL | | Area in sq ft |
| building_type | TEXT | | Type of building |
| status | TEXT | DEFAULT 'active' | active / inactive / under-renovation |
| contact_name | TEXT | | Point of contact |
| contact_phone | TEXT | | Contact phone |
| contact_email | TEXT | | Contact email |
| description | TEXT | | Notes |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `facilities`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Facility name |
| type | TEXT | | Facility type |
| capacity | INTEGER | | Max capacity |
| location | TEXT | | Location |
| status | TEXT | DEFAULT 'available' | available / maintenance / occupied / reserved |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `transportation`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| route_name | TEXT | NOT NULL | Route name |
| driver_name | TEXT | | Driver |
| vehicle_number | TEXT | | License plate |
| capacity | INTEGER | | Passenger capacity |
| status | TEXT | DEFAULT 'active' | active / inactive / maintenance |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `inventory`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| item_name | TEXT | NOT NULL | Item name |
| category | TEXT | | Category |
| quantity | INTEGER | DEFAULT 0 | Current quantity |
| minimum_quantity | INTEGER | DEFAULT 0 | Reorder threshold |
| unit | TEXT | | Unit of measure |
| location | TEXT | | Storage location |
| status | TEXT | DEFAULT 'in-stock' | in-stock / low-stock / out-of-stock |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `visitors`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Visitor name |
| phone | TEXT | | Phone |
| email | TEXT | | Email |
| purpose | TEXT | | Visit purpose |
| visiting_whom | TEXT | | Host person |
| id_type | TEXT | | ID document type |
| id_number | TEXT | | ID number |
| check_in | DATETIME | | Check-in time |
| check_out | DATETIME | | Check-out time |
| badge_number | TEXT | | Assigned badge |
| vehicle_number | TEXT | | Vehicle plate |
| status | TEXT | DEFAULT 'checked-in' | checked-in / checked-out / expected |
| notes | TEXT | | Remarks |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `substitutions`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| original_teacher_id | TEXT | FK → users | |
| substitute_teacher_id | TEXT | FK → users | |
| course_id | TEXT | FK → courses | |
| date | TEXT | NOT NULL | Substitution date |
| start_time | TEXT | | Start time |
| end_time | TEXT | | End time |
| room | TEXT | | Room |
| reason | TEXT | | Reason |
| status | TEXT | DEFAULT 'pending' | pending / confirmed / completed / cancelled |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Communication & Messaging

### `messages`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| sender_id | TEXT | FK → users | |
| receiver_id | TEXT | FK → users | |
| subject | TEXT | | Message subject |
| content | TEXT | NOT NULL | Message body |
| read | INTEGER | DEFAULT 0 | 0 = unread, 1 = read |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `announcements`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| title | TEXT | NOT NULL | Announcement title |
| content | TEXT | | Body |
| target_audience | TEXT | DEFAULT 'all' | all / teachers / parents / students / staff |
| priority | TEXT | DEFAULT 'normal' | low / normal / high / urgent |
| expires_at | DATETIME | | Expiry date |
| created_by | TEXT | | Author user ID |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `notifications`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| user_id | TEXT | FK → users | |
| title | TEXT | NOT NULL | Notification title |
| message | TEXT | | Body |
| type | TEXT | DEFAULT 'info' | info / warning / success / error |
| read | INTEGER | DEFAULT 0 | 0 = unread, 1 = read |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `bulk_notifications`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| title | TEXT | NOT NULL | Campaign title |
| message | TEXT | NOT NULL | Message body |
| channel | TEXT | DEFAULT 'email' | sms / email / both |
| target_audience | TEXT | DEFAULT 'all' | Target group |
| recipient_count | INTEGER | DEFAULT 0 | Total recipients |
| delivered_count | INTEGER | DEFAULT 0 | Delivered count |
| failed_count | INTEGER | DEFAULT 0 | Failures |
| status | TEXT | DEFAULT 'draft' | draft / sending / sent / failed |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Credentials & Recognition

### `certificates`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| student_id | TEXT | FK → students | |
| title | TEXT | NOT NULL | Certificate title |
| type | TEXT | | Certificate type |
| issue_date | TEXT | | Date issued |
| expiry_date | TEXT | | Expiry date |
| status | TEXT | DEFAULT 'active' | active / revoked / expired |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `certificate_templates`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Template name |
| type | TEXT | | Template type |
| description | TEXT | | Description |
| content | TEXT | | HTML template content |
| is_default | INTEGER | DEFAULT 0 | 0 or 1 |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `badges`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Badge name |
| description | TEXT | | Description |
| icon | TEXT | | Icon identifier |
| criteria | TEXT | | Earning criteria |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `skills`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| student_id | TEXT | FK → students | |
| name | TEXT | NOT NULL | Skill name |
| category | TEXT | | academic / technical / soft-skill / creative / leadership |
| level | TEXT | DEFAULT 'beginner' | beginner / intermediate / advanced / expert |
| progress | INTEGER | DEFAULT 0 | 0–100 |
| verified | INTEGER | DEFAULT 0 | 0 or 1 |
| verified_by | TEXT | | Verifier user ID |
| notes | TEXT | | Additional notes |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Student Wellbeing & Development

### `wellness_records`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| student_id | TEXT | FK → students | |
| category | TEXT | NOT NULL | physical / mental / social / emotional / academic-stress |
| severity | TEXT | DEFAULT 'low' | low / moderate / high / critical |
| title | TEXT | NOT NULL | Record title |
| description | TEXT | | Details |
| recommendations | TEXT | | Counselor recommendations |
| resolved | INTEGER | DEFAULT 0 | 0 or 1 |
| resolved_at | DATETIME | | Resolution date |
| counselor_id | TEXT | | Assigned counselor |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `study_plans`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| student_id | TEXT | FK → students | |
| title | TEXT | NOT NULL | Plan title |
| description | TEXT | | Plan details |
| goals | TEXT | | Learning goals |
| schedule_json | TEXT | | JSON schedule data |
| ai_feedback | TEXT | | AI-generated feedback |
| status | TEXT | DEFAULT 'active' | active / completed / paused / archived |
| progress | INTEGER | DEFAULT 0 | 0–100 |
| start_date | TEXT | | |
| end_date | TEXT | | |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Strategic Goals & KPIs

### `objectives`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| title | TEXT | NOT NULL | Objective title |
| description | TEXT | | Details |
| target_date | TEXT | | Target completion date |
| status | TEXT | DEFAULT 'active' | active / completed / cancelled / on-hold |
| progress | INTEGER | DEFAULT 0 | 0–100 |
| owner_id | TEXT | | Responsible user |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `kpis`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | KPI name |
| value | REAL | DEFAULT 0 | Current value |
| target | REAL | DEFAULT 0 | Target value |
| unit | TEXT | | Unit of measure |
| category | TEXT | | KPI category |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `milestones`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| objective_id | TEXT | FK → objectives | |
| title | TEXT | NOT NULL | Milestone title |
| description | TEXT | | Details |
| due_date | TEXT | | Deadline |
| status | TEXT | DEFAULT 'pending' | pending / in-progress / completed / cancelled |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## AI Concierge & Knowledge Base

### `conversations`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| user_id | TEXT | FK → users | |
| title | TEXT | | Conversation title |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `chat_messages`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| conversation_id | TEXT | FK → conversations | |
| role | TEXT | NOT NULL | user / assistant |
| content | TEXT | NOT NULL | Message content |
| confidence_json | TEXT | | JSON confidence scores |
| citations_json | TEXT | | JSON citation references |
| search_method | TEXT | | Retrieval method used |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `documents`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| title | TEXT | NOT NULL | Document title |
| content | TEXT | | Full text content |
| type | TEXT | | Category |
| status | TEXT | DEFAULT 'active' | active / archived |
| file_url | TEXT | | Source file URL |
| uploaded_by | TEXT | | Uploader |
| chunk_count | INTEGER | DEFAULT 0 | Number of chunks |
| embedded | INTEGER | DEFAULT 0 | Whether processed |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `document_chunks`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| document_id | TEXT | FK → documents | |
| chunk_index | INTEGER | | Chunk position |
| content | TEXT | NOT NULL | Chunk text |
| embedding | TEXT | | Vector embedding |
| token_count | INTEGER | | Token count |
| chunk_type | TEXT | | Type of chunk |
| metadata | TEXT | | JSON metadata |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `document_summaries`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| document_id | TEXT | FK → documents | |
| summary | TEXT | | AI-generated summary |
| key_topics | TEXT | | Extracted topics |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `training_jobs`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| school_id | TEXT | NOT NULL | |
| status | TEXT | DEFAULT 'pending' | pending / processing / completed / failed |
| total_docs | INTEGER | DEFAULT 0 | |
| processed_docs | INTEGER | DEFAULT 0 | |
| total_chunks | INTEGER | DEFAULT 0 | |
| embedded_chunks | INTEGER | DEFAULT 0 | |
| started_by | TEXT | | Initiating user |
| model_name | TEXT | | AI model used |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `training_sources`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| school_id | TEXT | NOT NULL | |
| source_type | TEXT | | document / url / text / qa_pair |
| title | TEXT | | Source title |
| content | TEXT | | Source content |
| url | TEXT | | Source URL |
| question | TEXT | | Q&A question |
| answer | TEXT | | Q&A answer |
| status | TEXT | DEFAULT 'pending' | pending / processed / failed |
| chunk_count | INTEGER | DEFAULT 0 | |
| embedded | INTEGER | DEFAULT 0 | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `chat_feedback`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| message_id | TEXT | FK → chat_messages | |
| conversation_id | TEXT | FK → conversations | |
| user_id | TEXT | FK → users | |
| rating | TEXT | | up / down |
| comment | TEXT | | Feedback text |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `knowledge_entities`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| school_id | TEXT | NOT NULL | |
| name | TEXT | NOT NULL | Entity name |
| entity_type | TEXT | | Entity type |
| description | TEXT | | Description |
| source_document_id | TEXT | | Origin document |
| mentions | INTEGER | DEFAULT 0 | Mention count |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `entity_relations`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| school_id | TEXT | NOT NULL | |
| source_entity_id | TEXT | FK → knowledge_entities | |
| target_entity_id | TEXT | FK → knowledge_entities | |
| relation_type | TEXT | | Relationship type |
| confidence | REAL | | Confidence score |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `search_analytics`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| school_id | TEXT | NOT NULL | |
| query | TEXT | | Search query |
| results_count | INTEGER | | Result count |
| top_score | REAL | | Best match score |
| search_method | TEXT | | Method used |
| response_time_ms | INTEGER | | Response time |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Hostel & Housing

### `hostel_rooms`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| building_name | TEXT | NOT NULL | Building name |
| room_number | TEXT | NOT NULL | Room number |
| floor | INTEGER | | Floor level |
| room_type | TEXT | | single / double / dormitory |
| capacity | INTEGER | DEFAULT 1 | Bed count |
| occupied | INTEGER | DEFAULT 0 | Current occupancy |
| gender | TEXT | | male / female / any |
| monthly_fee | REAL | DEFAULT 0 | Monthly rent |
| status | TEXT | DEFAULT 'available' | available / full / maintenance |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `hostel_allocations`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| room_id | TEXT | FK → hostel_rooms | |
| student_id | TEXT | FK → students | |
| bed_number | INTEGER | | Bed assignment |
| check_in | TEXT | | Check-in date |
| meal_plan | TEXT | | Meal plan type |
| status | TEXT | DEFAULT 'active' | active / checked-out / transferred |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Community & Alumni

### `alumni`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Alumni name |
| email | TEXT | | Email |
| graduation_year | INTEGER | | Graduation year |
| degree | TEXT | | Degree obtained |
| department | TEXT | | Department |
| current_company | TEXT | | Current employer |
| current_position | TEXT | | Job title |
| location | TEXT | | City/country |
| engagement_level | TEXT | DEFAULT 'inactive' | active / moderate / inactive |
| total_donations | REAL | DEFAULT 0 | Lifetime donations |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `alumni_donations`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| alumni_id | TEXT | FK → alumni | |
| amount | REAL | NOT NULL | Donation amount |
| purpose | TEXT | | Donation purpose |
| date | TEXT | | Donation date |
| payment_method | TEXT | | Payment method |
| status | TEXT | DEFAULT 'completed' | completed / pending / refunded |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Forms, Cards & Assets

### `custom_forms`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| title | TEXT | NOT NULL | Form title |
| description | TEXT | | Form description |
| form_type | TEXT | | Form type |
| fields | TEXT | | JSON field definitions |
| target_audience | TEXT | DEFAULT 'all' | Target group |
| is_active | INTEGER | DEFAULT 1 | Active flag |
| response_count | INTEGER | DEFAULT 0 | Submissions |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `student_id_cards`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| student_id | TEXT | FK → students | |
| student_name | TEXT | | Name on card |
| class_name | TEXT | | Class label |
| photo_url | TEXT | | Photo URL |
| card_number | TEXT | | Unique card number |
| barcode_data | TEXT | | Barcode string |
| qr_data | TEXT | | QR code data |
| issue_date | TEXT | | Date issued |
| expiry_date | TEXT | | Expiry date |
| status | TEXT | DEFAULT 'active' | active / expired / revoked / lost |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `assets`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Asset name |
| asset_tag | TEXT | | Tag/barcode |
| category | TEXT | | laptop / projector / tablet / printer / camera / monitor / other |
| brand | TEXT | | Brand name |
| model | TEXT | | Model |
| serial_number | TEXT | | Serial number |
| purchase_date | TEXT | | Purchase date |
| purchase_cost | REAL | | Cost |
| warranty_expiry | TEXT | | Warranty end |
| condition | TEXT | DEFAULT 'good' | new / good / fair / poor / damaged |
| assigned_to | TEXT | | User or room |
| location | TEXT | | Physical location |
| status | TEXT | DEFAULT 'available' | available / in-use / maintenance / retired / lost |
| notes | TEXT | | Notes |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Academic Year Management

### `academic_years`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Year label (e.g., 2024-2025) |
| start_date | TEXT | NOT NULL | Year start |
| end_date | TEXT | NOT NULL | Year end |
| is_current | INTEGER | DEFAULT 0 | Active year flag |
| status | TEXT | DEFAULT 'planning' | planning / active / completed / archived |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `rollover_logs`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| from_year_id | TEXT | FK → academic_years | |
| to_year_id | TEXT | FK → academic_years | |
| action | TEXT | | promote / retain / transfer / archive |
| affected_students | INTEGER | DEFAULT 0 | Students affected |
| affected_sections | INTEGER | DEFAULT 0 | Sections affected |
| status | TEXT | DEFAULT 'completed' | |
| performed_by | TEXT | | Initiating user |
| details | TEXT | | JSON details |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Events & Notifications

### `events`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| title | TEXT | NOT NULL | Event title |
| description | TEXT | | Details |
| event_type | TEXT | | Event type |
| start_date | TEXT | | Start date |
| end_date | TEXT | | End date |
| start_time | TEXT | | Start time |
| end_time | TEXT | | End time |
| location | TEXT | | Venue |
| organizer_id | TEXT | | Organizer user ID |
| target_audience | TEXT | DEFAULT 'all' | Target group |
| is_holiday | INTEGER | DEFAULT 0 | Holiday flag |
| color | TEXT | | Calendar display color |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## System & Configuration

### `collaboration_rooms`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Room name |
| description | TEXT | | Room description |
| owner_id | TEXT | FK → users | |
| status | TEXT | DEFAULT 'active' | active / archived / closed |
| max_participants | INTEGER | DEFAULT 10 | |
| participant_ids | TEXT | | JSON array of user IDs |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `backups`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Backup name |
| type | TEXT | DEFAULT 'full' | full / incremental |
| file_path | TEXT | | File path |
| size_bytes | INTEGER | | File size |
| status | TEXT | DEFAULT 'completed' | completed / failed / in-progress |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `custom_reports`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| name | TEXT | NOT NULL | Report name |
| type | TEXT | | Report type |
| author | TEXT | | Creator |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

### `gamification`

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | TEXT | PK | UUID |
| user_id | TEXT | FK → users | |
| points | INTEGER | DEFAULT 0 | Total points |
| level | INTEGER | DEFAULT 1 | Current level |
| badges_json | TEXT | | JSON badges array |
| school_id | TEXT | NOT NULL | |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

---

## Indexes

Performance indexes are created on:
- `school_id` for every table
- `student_id` on enrollment, grades, attendance, assignments
- `course_id` on classes, grades, schedule
- `user_id` on audit_logs, messages, payroll, leave_requests
- `status` on applications, invoices, recruitment
- `date` fields on attendance, leave_requests, events
- `email` on users (UNIQUE)
- `code` on courses (UNIQUE)
