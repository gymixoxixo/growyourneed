# Database Analysis

Generated: 2026-06-01

## Summary

The repository does not currently implement a MySQL schema. The actual stack is:

- Local development database: Better-SQLite3 opened from `backend/db.ts`.
- Local database file: `school.db` by default, overrideable through `DB_PATH`.
- Migration path: Knex migrations in `backend/migrations`.
- Production database path: PostgreSQL through `DB_CLIENT=pg` and `backend/db-knex.ts`.

`backend/db.ts` creates 166 tables directly with `CREATE TABLE IF NOT EXISTS`. Migrations currently run from `001_initial_schema.ts` through `010_parent_dashboard_live_data.ts`.

## Database Entry Points

| File | Role |
| --- | --- |
| `backend/db.ts` | Better-SQLite3 connection, local schema bootstrap, seed/default data, compatibility repairs |
| `backend/db-knex.ts` | Knex instance for SQLite or PostgreSQL |
| `backend/db-query.ts` | Async query helpers over Knex, including row normalization for SQLite and PostgreSQL |
| `backend/knexfile.ts` | Knex migration configuration |
| `backend/migrations/*.ts` | Migration history for schema evolution |
| `scripts/backup.sh` | Existing database backup script, written for `sqlite3` CLI or `pg_dump` |

## Tenancy Model

School SaaS and individual SaaS share the `users` table but use different tenant anchors.

| Tenant type | Main keys | Meaning |
| --- | --- | --- |
| School tenant | `school_id` | Required on school-owned records such as students, courses, attendance, invoices, transportation, health, exams, and most admin modules |
| Individual tenant | `individual_account_id`, `school_id = NULL` | Direct self-service accounts not attached to a school |
| Provider / Super Admin | `role = "provider"`, usually `school_id = NULL`, `is_super_admin = 1` for super-admin behavior | Platform-level console and SaaS oversight |
| Footer app state | `individual_account_id` for individuals; `user_id + workspace_role + school_id` for school roles | Tenant-sensitive shared footer app persistence |

`backend/middleware/auth.ts` normalizes individual users so `school_id` is null and requires `individual_account_id` for individual sessions.

## Core Identity And Auth Tables

| Table | Purpose |
| --- | --- |
| `users` | All authenticated users across provider, school, and individual products |
| `individual_accounts` | Direct individual tenant records |
| `individual_profiles` | Individual account profile data |
| `provider_profiles` | Provider organization/operator data |
| `schools` | School tenant records for SaaS-managed schools |
| `session_registry` | Session tracking for JWT/session lifecycle |
| `oauth_handoffs` | OAuth callback handoff state |
| `audit_logs` | User/system activity audit log |
| `user_preferences` | User preference state |

## School SaaS Domain Tables

| Domain | Representative tables |
| --- | --- |
| Student information | `students`, `enrollments`, `courses`, `classes`, `grades`, `attendance`, `schedule`, `timetable_slots`, `academic_years`, `rollover_logs` |
| Learning and assignments | `assignments`, `submissions`, `submission_annotations`, `lesson_plans`, `course_content`, `discussion_posts`, `virtual_sessions` |
| Assessments and standards | `exams`, `exam_results`, `exam_sessions`, `report_cards`, `standards`, `standard_grades`, `rubrics`, `rubric_criteria`, `grading_standards_config` |
| Teacher tools | `ai_lesson_plans`, `ai_quiz_questions`, `differentiated_assignments`, `classroom_polls`, `poll_responses`, `seating_charts`, `seating_seats`, `curriculum_blueprints` |
| Parent engagement | `parent_absence_reports`, `conference_slots`, `conference_bookings`, `permission_forms`, `permission_form_responses`, `volunteer_opportunities`, `volunteer_signups` |
| Health and support | `medical_records`, `iep_records`, `wellness_records`, `at_risk_flags`, `support_tickets` |
| Finance | `invoices`, `budget`, `payroll`, `fee_structures`, `payment_transactions`, `fundraising_campaigns`, `fundraising_donations`, `school_billing_events` |
| Operations | `transportation`, `student_transport_assignments`, `facilities`, `buildings`, `inventory`, `assets`, `hostel_rooms`, `hostel_allocations`, `visitors`, `substitutions`, `substitute_requests` |
| Communications | `announcements`, `messages`, `conversations`, `chat_messages`, `message_threads`, `message_thread_participants`, `call_sessions`, `notifications`, `bulk_notifications` |
| Admissions and HR | `inquiries`, `applications`, `enrollment_leads`, `recruitment`, `leave_requests`, `teacher_reviews`, `professional_development`, `service_hours` |
| Library, alumni, credentials | `library_books`, `library_transactions`, `alumni`, `alumni_donations`, `certificates`, `certificate_templates`, `badges`, `badge_awards`, `student_id_cards` |
| Customization and compliance | `settings`, `module_config`, `custom_forms`, `form_responses`, `custom_reports`, `compliance_exports`, `webhooks`, `webhook_deliveries` |

## Individual SaaS Domain Tables

| Domain | Representative tables |
| --- | --- |
| Individual workspace | `individual_accounts`, `individual_profiles`, `account_billing_events`, `help_articles` |
| Personal finance | `finance_clients`, `finance_invoices`, `finance_invoice_line_items`, `finance_templates`, `finance_invoice_payments`, `finance_invoice_deliveries`, `finance_client_import_runs` |
| Documents and assistant | `documents`, `document_chunks`, `training_jobs`, `training_sources`, `chat_feedback`, `knowledge_entities`, `entity_relations`, `document_summaries`, `search_analytics` |
| Shared communication | `support_tickets`, `notifications`, `message_threads`, `message_thread_participants`, `call_sessions`, `uploaded_files` |
| Footer apps | `individual_footer_app_preferences`, `individual_footer_saved_items` |

## Provider And Billing Tables

| Domain | Representative tables |
| --- | --- |
| Provider portfolio | `schools`, `individual_accounts`, `provider_profiles`, `provider_module_catalog`, `provider_broadcasts`, `platform_settings` |
| Billing catalog | `billing_plans`, `billing_plan_prices` |
| Customer billing | `billing_customers`, `billing_subscriptions`, `billing_invoices`, `billing_payment_methods` |
| Billing events | `school_billing_events`, `account_billing_events`, `billing_webhook_events` |
| Operations analytics | `analytics_events`, `session_registry`, `support_tickets`, `compliance_exports`, `webhook_deliveries` |

## Migration History

| Migration | Purpose inferred from filename |
| --- | --- |
| `001_initial_schema.ts` | Initial schema baseline |
| `002_extended_schema.ts` | Expanded school ERP schema |
| `003_platform_messaging_and_runtime.ts` | Platform messaging and runtime/session support |
| `004_auth_oauth_handoffs.ts` | OAuth handoff support |
| `005_individual_finance.ts` | Individual finance tables |
| `006_strict_individual_isolation.ts` | Individual tenant isolation hardening |
| `007_individual_finance_operations.ts` | Individual finance operations |
| `008_individual_footer_apps.ts` | Individual footer app state |
| `009_role_footer_apps.ts` | Role-based footer app state |
| `010_parent_dashboard_live_data.ts` | Parent dashboard live data support |

## Multi-Tenancy Rules Observed In Code

- `users.role` is constrained to `provider`, `admin`, `teacher`, `parent`, `student`, `staff`, or `individual`.
- School records should be scoped by `school_id`.
- Direct individual users must have `school_id = NULL` and a valid `individual_account_id`.
- Provider routes use provider-specific guards such as `restrictToProvider` and `restrictToSuperAdmin`.
- Parent, teacher, and student APIs use role-specific route folders and should derive data from the authenticated user context.
- Footer app persistence follows a shared model rather than one implementation per role.

## Data And Schema Risks

| Risk | Evidence | Impact |
| --- | --- | --- |
| Dual database access patterns | Direct Better-SQLite3 in many routes plus Knex helpers | Production PostgreSQL compatibility depends on continuing migration away from SQLite-specific assumptions |
| Broad local bootstrap schema | `backend/db.ts` creates 166 tables directly | Local schema and migration schema can drift if changes are not mirrored |
| Uneven data-backed completeness | Existing audit docs note many admin domain tables can be empty and some UI copy remains staged | Feature inventory should distinguish wired surfaces from production-ready workflows |
| Tenant leakage risk | Multi-role system shares `users`, messaging, uploads, analytics, and support tables | Queries must always include tenant and role filters |
| SQLite concurrency limits | Tests run single worker by default; audit notes parallel Vitest is not SQLite-safe | High-concurrency workflows should be validated on PostgreSQL |
| Demo/default credentials | Existing audit docs identify demo credentials in code/docs/UI | Production setup needs credential cleanup before real deployment |

## Backup Notes

For this implementation pass, a Git backup commit was created before documentation edits, and a sibling physical snapshot was created at:

`C:\Users\Gymix\Desktop\growyourneed-backup\snapshot-20260601-163452`

That snapshot includes source, docs, uploads, environment files, SQLite database files, and a Better-SQLite3 backup file named `school.sqlite-backup.db`.
