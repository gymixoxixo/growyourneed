# Role Completion Audit

Generated: 2026-06-01

## Scope

This audit covers Phases 10 through 15 from the roadmap objective:

- Phase 10: Super Admin completion
- Phase 11: School Admin completion
- Phase 12: Teacher completion
- Phase 13: Student completion
- Phase 14: Parent completion
- Phase 15: Individual SaaS completion

This file is documentation only. It does not approve or perform integration work.

Status meanings:

- Existing: local page, hook, route, table, or test evidence exists.
- Incomplete: evidence exists, but the control is partial, weakly verified, or missing a required workflow.
- Missing: no sufficient local evidence found for the required capability.

## Phase 10: Super Admin Completion

Repository role mapping: `provider`, with `is_super_admin` required for provider portal access in `src/App.tsx`.

| Required control | Status | Evidence | Gap / next action |
| --- | --- | --- | --- |
| Schools | Existing | `src/pages/provider/Schools/index.tsx`, `backend/routes/provider/schools.ts`, `backend/services/provider-console.ts` | Verify lifecycle actions, tenant creation, plan changes, and audit events end to end in provider tests. |
| Subscriptions | Incomplete | `backend/routes/provider/billing.ts`, `backend/routes/provider/schools.ts`, billing tables from `DATABASE_ANALYSIS.md` | Provider can view billing summary/plans and record school billing events, but subscription lifecycle approvals, renewals, dunning, cancellation policy, and payment-provider reconciliation need explicit verification. |
| Plans | Existing, needs enforcement audit | `backend/routes/provider/billing.ts`, `backend/routes/provider/schools.ts`, `src/pages/provider/Billing/index.tsx` | Confirm plan selection changes actually gate modules and limits across all school roles. |
| Users | Incomplete | `src/pages/provider/Clients/index.tsx`, `backend/routes/provider/clients.ts`, `backend/routes/provider/individuals.ts`, `backend/routes/users.ts` | School user CRUD is school-admin scoped through `/api/users`; provider-wide user impersonation, account-level user lifecycle, and cross-tenant user audit controls are not proven. |
| Revenue | Existing | `src/pages/provider/Billing/index.tsx`, `src/pages/provider/Analytics/index.tsx`, `src/pages/provider/Overview/ExecutiveDashboard.tsx`, `backend/routes/provider/billing.ts`, `backend/routes/provider/analytics.ts` | Add tests for revenue aggregation boundaries between school SaaS and individual SaaS. |
| Analytics | Existing | `backend/routes/provider/analytics.ts`, `backend/services/provider-console.ts`, `shared/provider.ts` | Verify analytics are tenant-safe and include adoption, revenue, top schools, and individual account metrics without leaking raw tenant data. |
| Feature flags | Incomplete | `backend/routes/provider/marketplace.ts`, `backend/routes/modules.ts`, `src/pages/provider/Marketplace/index.tsx`, `src/hooks/admin-school/useModuleConfig.ts` | Provider module catalog exists and school module config exists, but global feature flags and tenant-level entitlement enforcement are not fully proven. |
| Tenant management | Existing, needs hardening | `backend/routes/provider/schools.ts`, `backend/routes/saas-admin.ts`, `src/pages/admin-school/SaasAdmin/*` | Confirm provider-only access, audit exports, lifecycle history, and data-isolation reports. |

Highest-value Super Admin next work:

1. Add a provider entitlement audit covering plan -> module -> route/page access.
2. Add provider user/tenant audit exports.
3. Verify provider school lifecycle, billing-event, plan-change, and trial-extension flows with tests.
4. Confirm revenue and analytics never mix school tenant data with individual account data unless intentionally aggregated.

## Phase 11: School Admin Completion

Repository role mapping: `admin`.

| Required control | Status | Evidence | Gap / next action |
| --- | --- | --- | --- |
| Teachers | Existing | `backend/routes/users.ts`, `src/pages/admin-school/TeacherCockpit/*`, teacher route groups | `/api/users` allows school-admin user management; verify role restrictions prevent creating provider or cross-tenant users. |
| Students | Existing | `backend/routes/students.ts`, `src/hooks/admin-school/useStudents.ts`, `src/pages/admin-school/StudentPortal/*` | Student CRUD is admin-only in `backend/routes/students.ts`; verify import/enrollment lifecycle and parent linkage. |
| Parents | Incomplete | `backend/routes/users.ts`, parent pages/routes, `students.parent_email` usage in parent routes | Parent accounts exist through user management, but guardian relationship, custody, pickup authorization, and multi-child ownership rules need stronger schema and tests. |
| Classes | Existing | `backend/routes/classes.ts`, `src/hooks/admin-school/useClasses.ts`, `src/pages/admin-school/TeacherCockpit/Classes/*` | `backend/routes/classes.ts` allows admin and teacher writes; decide whether teachers should retain write access or be limited by school policy. |
| Subjects | Incomplete | `backend/routes/courses.ts`, `src/hooks/admin-school/useCourses.ts`, student/teacher course pages | Courses provide subject-like control, but a distinct subject catalog/approval workflow is not clearly proven. |
| Timetables | Existing, needs scheduling depth | `backend/routes/timetable.ts`, `src/hooks/admin-school/useTimetable.ts`, `src/pages/admin-school/TeacherCockpit/Timetable/index.tsx` | Timetable CRUD exists; advanced conflict checks, room/resource constraints, and student/parent consistency should be verified. |

Highest-value School Admin next work:

1. Harden guardian/parent relationship modeling.
2. Verify teacher/student/parent/class/course/timetable CRUD through role and tenant tests.
3. Decide whether `classes`, `courses`, and `timetable` writes should remain open to teachers.
4. Add school launch checklist covering users, classes, subjects/courses, timetable, billing, and modules.

## Phase 12: Teacher Completion

Repository role mapping: `teacher`.

| Required control | Status | Evidence | Gap / next action |
| --- | --- | --- | --- |
| Attendance | Existing, needs authorization depth | `backend/routes/teacher/attendance.ts`, `src/hooks/teacher/useTeacherAttendance.ts`, `src/pages/teacher/Attendance/*` | Add tests that a teacher can write only for assigned classes/students. |
| Grades | Existing, needs publishing workflow | `backend/routes/teacher/grades.ts`, `backend/routes/teacher/standards-gradebook.ts`, `src/hooks/teacher/useTeacherGrades.ts`, `src/pages/teacher/Gradebook/*` | Grade entry exists; publish/finalize/admin approval and transcript impact are not fully proven. |
| Homework | Existing through assignments | `backend/routes/teacher/assignments.ts`, `src/hooks/teacher/useTeacherAssignments.ts`, `src/pages/teacher/Assignments/*` | Confirm homework naming and parent/student visibility; avoid creating a duplicate homework subsystem if assignments already cover it. |
| Exams | Existing | `backend/routes/teacher/exams.ts`, `src/hooks/teacher/useTeacherExams.ts`, `src/pages/teacher/Exams/*` | Verify exam attendee rules, marks entry, result publishing, and parent/student visibility. |
| Messaging | Existing | `backend/routes/teacher/messages.ts`, `src/hooks/teacher/useTeacherMessages.ts`, `src/pages/teacher/Messages/*` | Verify parent/student recipient authorization and communication audit policy. |

Highest-value Teacher next work:

1. Add teacher authorization tests for attendance, grades, assignments, exams, and messages.
2. Define grade publishing and exam result publishing states.
3. Map homework to the existing assignment system before adding new tables.

## Phase 13: Student Completion

Repository role mapping: `student`.

| Required access | Status | Evidence | Gap / next action |
| --- | --- | --- | --- |
| Grades | Existing | `backend/routes/student/grades.ts`, `src/hooks/student/useStudentGrades.ts`, `src/pages/student/Grades/index.tsx` | Verify students see only their own published/allowed grades. |
| Attendance | Existing | `backend/routes/student/attendance.ts`, `src/hooks/student/useStudentAttendance.ts`, `src/pages/student/Attendance/index.tsx` | Student lookup is based on email matching; verify this is safe for all tenants and account changes. |
| Homework | Existing through assignments | `backend/routes/student/assignments.ts`, `src/hooks/student/useStudentAssignments.ts`, `src/pages/student/Assignments/index.tsx` | Confirm assignment submission status and due-date behavior are complete. |
| Timetable | Existing | `backend/routes/student/schedule.ts`, `src/hooks/student/useStudentSchedule.ts`, `src/pages/student/Timetable/index.tsx` | Verify timetable source matches admin timetable and enrolled courses. |
| Messages | Existing | `backend/routes/student/messages.ts`, `src/hooks/student/useStudentMessages.ts`, `src/pages/student/Messages/index.tsx` | Verify message participant checks prevent cross-student or cross-tenant access. |

Highest-value Student next work:

1. Prove own-data isolation for grades, attendance, assignments, timetable, and messages.
2. Verify published-only visibility rules for grades and exam results.
3. Decide whether student goals and AI tutor should influence Individual SaaS or remain school-tenant scoped.

## Phase 14: Parent Completion

Repository role mapping: `parent`.

| Required access | Status | Evidence | Gap / next action |
| --- | --- | --- | --- |
| Child attendance | Existing, needs stronger guardian model | `backend/routes/parent/attendance.ts`, `src/hooks/parent/useParentAttendance.ts`, `src/pages/parent/Attendance/index.tsx` | Current route resolves children by `students.parent_email`; formal guardian/custody rules are missing. |
| Child grades | Existing, needs published visibility rules | `backend/routes/parent/grades.ts`, `src/hooks/parent/useParentGrades.ts`, `src/pages/parent/Grades/index.tsx` | Verify parent sees only authorized child grades and only allowed publishing states. |
| Child timetable | Existing | `backend/routes/parent/schedule.ts`, `src/hooks/parent/useParentSchedule.ts`, `src/pages/parent/Children/index.tsx` | Parent shell has no direct `/p/timetable` route; timetable is available through schedule/child pages. Decide whether a dedicated timetable page is required. |
| Child messages | Existing | `backend/routes/parent/messages.ts`, `src/hooks/parent/useParentMessages.ts`, `src/pages/parent/Messages/index.tsx` | Verify participant checks, school scoping, and teacher/parent communication logging. |

Highest-value Parent next work:

1. Add guardian relationship tables or prove existing `parent_email` is sufficient for the product policy.
2. Add custody, emergency contact, and pickup authorization workflows.
3. Add parent route tests for every child-scoped query.
4. Decide whether parent footer apps should be added; current shared footer platform does not list parent as a supported role.

## Phase 15: Individual SaaS Completion

Repository role mapping: `individual`, with `individual_account_id` and `school_id = NULL`.

| Possible feature | Status | Evidence | Gap / next action |
| --- | --- | --- | --- |
| Personal learning dashboard | Incomplete | `src/pages/individual/Home/index.tsx`, `backend/routes/individual/overview.ts`, `src/hooks/individual/useIndividualOverview.ts` | Dashboard exists for account/docs/support/assistant activity, but learning-specific progress and study state are not proven. |
| Notes | Existing as assistant/document knowledge, not a standalone notes app | `src/pages/individual/Documents/index.tsx`, `src/pages/individual/Assistant/index.tsx`, `src/hooks/individual/useIndividualDocuments.ts`, `src/hooks/individual/useIndividualAssistant.ts` | Notes can be added to assistant knowledge, but a standalone notes product is not evident. |
| AI tutor | Existing as AI assistant | `src/pages/individual/Assistant/index.tsx`, `src/hooks/individual/useIndividualAssistant.ts`, assistant routes from `backend/routes/individual/index.ts` | Rebrand or extend only if Product 2 needs tutor-specific learning workflows. |
| Study planner | Missing for Individual SaaS | School-scoped `backend/routes/studyplans.ts` and `src/pages/admin-school/StudentPortal/StudyPlans/index.tsx` | Study plans are school-tenant scoped, not individual-account scoped. |
| Progress tracking | Incomplete | Individual overview counts and assistant analytics; school-scoped study plan progress exists | Individual learning progress is not clearly modeled under `individual_account_id`. |
| Goal management | Missing for Individual SaaS | Student school portal has goals; no individual goal route/page evidence found | Add only after individual learning product requirements are approved. |

Highest-value Individual SaaS next work:

1. Decide whether Individual SaaS is productivity/account support or personal learning.
2. If personal learning is approved, add individual-scoped goals, study planner, progress tracking, and AI tutor learning context.
3. Keep all individual records scoped by `individual_account_id`, never `school_id`.
4. Avoid reusing school-scoped study plans without a new individual tenant model and migrations.

## Recommended Implementation Order

1. Super Admin entitlement and tenant audit.
2. Parent/guardian relationship hardening.
3. Teacher authorization and publishing workflows.
4. School Admin setup completeness for users, classes, courses/subjects, and timetables.
5. Student own-data and published-state verification.
6. Individual SaaS learning-product decision and individual-scoped planning/progress model.

## Approval Boundary

No controlled integration is approved yet.

Before implementing any of the above:

1. Create a fresh backup.
2. Select one approval package.
3. Create migrations if schema changes are required.
4. Reuse existing route, hook, validation, response, and tenancy patterns.
5. Generate `INTEGRATION_REPORT.md`.
6. Run relevant tests and then `pnpm run verify:all` for completed batches.
