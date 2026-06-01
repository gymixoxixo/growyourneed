# Feature Inventory

Generated: 2026-06-01

## Summary

This inventory marks features as existing only when there is repository evidence such as a frontend page, hook, backend route, shared type, database table, or test. It does not claim production completeness unless the route, UI, and data model are visibly connected.

Evidence conventions:

- Page evidence: `src/pages/...`
- Hook evidence: `src/hooks/...`
- API evidence: `backend/routes/...`
- Data evidence: table names from `backend/db.ts`
- Shared contract evidence: `shared/...` or `src/types/...`
- Test/audit evidence: `tests/...` or `docs/...`

## Platform And Cross-Cutting Features

| Feature | Status | Evidence |
| --- | --- | --- |
| JWT login and protected API requests | Existing | `backend/routes/auth.ts`, `backend/middleware/auth.ts`, `src/lib/api-client.ts` |
| Role-based default routing | Existing | `src/lib/auth-routing.ts`, `src/App.tsx` |
| Session registry and revocation support | Existing, audit notes historical approximation risk | `backend/services/sessions.ts`, `session_registry`, `docs/PRODUCTION_READINESS_AUDIT_2026-03-31.md` |
| OAuth handoffs | Existing | `backend/utils/oauth.ts`, `backend/services/oauth-handoffs.ts`, `oauth_handoffs` |
| Messaging threads and calls | Existing | `backend/services/messaging.ts`, `message_threads`, `message_thread_participants`, `call_sessions`, `src/components/messaging/*` |
| Notifications | Existing | `backend/routes/notifications.ts`, `notifications`, `src/components/NotificationCenterPanel.tsx` |
| Analytics events | Existing | `backend/routes/analytics.ts`, `backend/services/analytics.ts`, `analytics_events`, `src/lib/analytics.ts` |
| Uploads and local storage | Existing | `backend/routes/uploads.ts`, `backend/utils/storage.ts`, `uploaded_files`, `uploads/` |
| Webhooks | Existing | `backend/routes/webhooks.ts`, `webhooks`, `webhook_deliveries` |
| Plugin manager | Existing | `backend/services/plugin-manager.ts`, `backend/routes/plugins.ts`, `src/pages/admin-school/SettingsPage/Plugins.tsx` |
| PWA runtime | Existing | `public/sw.js`, `public/manifest.json`, `src/lib/pwa-runtime.ts` |
| Mobile app | Incomplete | `mobile/App.tsx`; existing audit notes it is not a production implementation |

## Super Admin / Provider Feature Inventory

| Feature | Status | Evidence |
| --- | --- | --- |
| Provider dashboard and command center | Existing | `src/pages/provider/Overview/index.tsx`, `src/pages/provider/Overview/ExecutiveDashboard.tsx`, `backend/routes/provider/index.ts`, `backend/services/provider-console.ts` |
| School portfolio management | Existing | `src/pages/provider/Schools/index.tsx`, `backend/routes/provider/schools.ts`, `schools` |
| Client/account management | Existing | `src/pages/provider/Clients/index.tsx`, `backend/routes/provider/clients.ts`, `individual_accounts`, `schools` |
| Billing overview and billing operations | Existing | `src/pages/provider/Billing/index.tsx`, `backend/routes/provider/billing.ts`, billing tables |
| Analytics | Existing | `src/pages/provider/Analytics/index.tsx`, `backend/routes/provider/analytics.ts`, `analytics_events` |
| Broadcasts | Existing | `src/pages/provider/Broadcasts/index.tsx`, `backend/routes/provider/broadcasts.ts`, `provider_broadcasts` |
| Support operations | Existing | `src/pages/provider/Support/index.tsx`, `backend/routes/provider/support.ts`, `support_tickets` |
| Growth tracking | Existing | `src/pages/provider/Growth/index.tsx`, `backend/routes/provider/growth.ts`, inquiries/applications/enrollment data |
| Compliance | Existing | `src/pages/provider/Compliance/index.tsx`, `backend/routes/provider/compliance.ts`, `compliance_exports` |
| Marketplace/module catalog | Existing | `src/pages/provider/Marketplace/index.tsx`, `backend/routes/provider/marketplace.ts`, `provider_module_catalog` |
| Provider settings/integrations | Existing | `src/pages/provider/SettingsPage/index.tsx`, `backend/routes/provider/settings.ts`, `backend/services/provider/infrastructure.ts` |
| Provider footer apps | Existing | `src/pages/provider/ProviderApp.tsx`, `backend/routes/provider/apps.ts`, `role_footer_app_preferences` |
| Full entitlement/subscription enforcement | Incomplete | Billing catalog and events exist, but feature gating must be verified per module |

## School Admin Feature Inventory

| Feature | Status | Evidence |
| --- | --- | --- |
| Dashboard and metrics | Existing | `src/pages/admin-school/Dashboard/*`, `backend/routes/overview.ts`, `backend/routes/metrics.ts`, `backend/routes/pulse.ts` |
| Students and student portal management | Existing | `src/pages/admin-school/StudentPortal/*`, `backend/routes/students.ts`, `students` |
| Users and roles | Existing | `src/pages/admin-school/AdminOps/Users/index.tsx`, `backend/routes/users.ts`, `users` |
| Facilities and buildings | Existing | `src/pages/admin-school/AdminOps/Facilities/*`, `backend/routes/facilities.ts`, `backend/routes/buildings.ts`, `facilities`, `buildings` |
| Announcements | Existing | `src/pages/admin-school/AdminOps/Announcements/*`, `backend/routes/announcements.ts`, `announcements` |
| Inventory and assets | Existing | `src/pages/admin-school/AdminOps/Inventory/*`, `src/pages/admin-school/Assets/*`, `backend/routes/inventory.ts`, `backend/routes/assets.ts`, `inventory`, `assets` |
| Transportation | Existing | `src/pages/admin-school/AdminOps/Transportation/*`, `backend/routes/transportation.ts`, `transportation`, `student_transport_assignments` |
| Finance, invoices, payments, payroll, budget | Existing | `src/pages/admin-school/Finance/*`, `backend/routes/invoices.ts`, `backend/routes/payroll.ts`, `backend/routes/budget.ts`, `backend/routes/admin/payments.ts` |
| Admissions | Existing | `src/pages/admin-school/Admissions/*`, `backend/routes/inquiries.ts`, `backend/routes/applications.ts`, `backend/routes/enrollment.ts` |
| HR and staff | Existing | `src/pages/admin-school/HRStaff/*`, `backend/routes/directory.ts`, `backend/routes/leave.ts`, `backend/routes/recruitment.ts`, admin HR routes |
| Academic years and rollover | Existing | `src/pages/admin-school/AcademicYears/*`, `backend/routes/academic-years.ts`, `academic_years`, `rollover_logs` |
| Credentials, badges, certificates | Existing | `src/pages/admin-school/Credentials/*`, `backend/routes/certificates.ts`, `backend/routes/badges.ts`, `certificates`, `badges` |
| Activity logs | Existing | `src/pages/admin-school/ActivityLogs/*`, `backend/routes/allLogs.ts`, `audit_logs` |
| Settings and modules | Existing | `src/pages/admin-school/SettingsPage/*`, settings/module routes, `settings`, `module_config` |
| Concierge AI and training | Existing | `src/pages/admin-school/ConciergeAI/*`, `backend/routes/concierge.ts`, `backend/routes/training.ts`, AI/training tables |
| School life, library, exams, discipline, visitors, substitutions | Existing | `src/pages/admin-school/SchoolLife/*`, related route files, matching domain tables |
| Hostel | Existing | `src/pages/admin-school/Hostel/*`, `backend/routes/hostel.ts`, `hostel_rooms`, `hostel_allocations` |
| Custom forms and reports | Existing | `src/pages/admin-school/CustomForms/*`, `backend/routes/custom-forms.ts`, `backend/routes/custom-reports.ts` |
| Data-backed production completeness across all admin modules | Incomplete | Existing audit notes uneven data-backed completeness and hardcoded placeholders |

## Teacher Feature Inventory

| Feature | Status | Evidence |
| --- | --- | --- |
| Today command center | Existing | `src/pages/teacher/Today/index.tsx`, teacher hooks |
| My classes and timetable | Existing | `src/pages/teacher/MyClasses/*`, `backend/routes/teacher/classes.ts`, `backend/routes/teacher/schedule.ts` |
| Attendance | Existing | `src/pages/teacher/Attendance/*`, `backend/routes/teacher/attendance.ts`, `attendance` |
| Health visibility | Existing | `src/pages/teacher/Health/index.tsx`, `backend/routes/teacher/health.ts`, `medical_records` |
| Transport visibility | Existing | `src/pages/teacher/Transport/index.tsx`, `backend/routes/teacher/transport.ts`, `transportation` |
| Lessons and AI lesson plans | Existing | `src/pages/teacher/Lessons/*`, `backend/routes/teacher/lessons.ts`, `backend/routes/teacher/ai-lesson-plans.ts`, `lesson_plans`, `ai_lesson_plans` |
| Assignments and submissions | Existing | `src/pages/teacher/Assignments/*`, `backend/routes/teacher/assignments.ts`, `submissions` |
| Gradebook and standards | Existing | `src/pages/teacher/Gradebook/*`, `backend/routes/teacher/grades.ts`, `backend/routes/teacher/standards-gradebook.ts` |
| Exams and quiz generation | Existing | `src/pages/teacher/Exams/*`, `backend/routes/teacher/exams.ts`, `backend/routes/teacher/ai-quiz-gen.ts` |
| Messages and announcements | Existing | `src/pages/teacher/Messages/*`, `src/pages/teacher/Announce/*`, teacher message/announcement routes |
| Behavior | Existing | `src/pages/teacher/Behavior/*`, `backend/routes/teacher/behavior.ts`, `discipline_records` |
| Meetings and PTC | Existing | `src/pages/teacher/Meetings/*`, `backend/routes/teacher/meetings.ts`, `backend/routes/teacher/ptc.ts` |
| Reports | Existing | `src/pages/teacher/Reports/*`, `backend/routes/teacher/reports.ts` |
| Differentiated assignments and speed grader | Existing | `backend/routes/teacher/differentiated.ts`, `backend/routes/teacher/speed-grader.ts`, tests |
| Polls, seating, portfolios, blueprints, integrity | Existing | teacher route files and page folders |
| Teacher mobile workflow | Missing/In scope unclear | Mobile app exists but is not production-implemented |

## Student Feature Inventory

| Feature | Status | Evidence |
| --- | --- | --- |
| Today command center | Existing | `src/pages/student/Today/index.tsx` |
| Courses and content | Existing | `src/pages/student/MyCourses/*`, `src/pages/student/Content/*`, `backend/routes/student/courses.ts`, `backend/routes/student/content.ts` |
| Assignments | Existing | `src/pages/student/Assignments/index.tsx`, `backend/routes/student/assignments.ts` |
| Grades and standards | Existing | `src/pages/student/Grades/*`, `src/pages/student/Standards/*`, student grade/standard routes |
| Attendance | Existing | `src/pages/student/Attendance/*`, `backend/routes/student/attendance.ts` |
| Health and transport | Existing | `src/pages/student/Health/index.tsx`, `src/pages/student/Transport/index.tsx`, student health/transport routes |
| Timetable and exams | Existing | `src/pages/student/Timetable/*`, `src/pages/student/Exams/*`, student schedule/exam routes |
| Messages and announcements | Existing | `src/pages/student/Messages/*`, `src/pages/student/Announcements/*`, student message/announcement routes |
| Library and support | Existing | `src/pages/student/Library/*`, `src/pages/student/Support/*` |
| AI tutor | Existing | `src/pages/student/AITutor/*`, `backend/routes/student/ai-tutor.ts` |
| Discussions and collaboration | Existing | `src/pages/student/Discussions/*`, `src/pages/student/Collaborate/*`, related tables |
| Portfolio, quizzes, goals, career, transcript requests, virtual class | Existing | student page and route folders, matching tables |
| Student native mobile app | Missing/In scope unclear | Mobile project is not production-implemented |

## Parent Feature Inventory

| Feature | Status | Evidence |
| --- | --- | --- |
| Parent dashboard | Existing | `src/pages/parent/Dashboard/index.tsx`, `backend/routes/parent/*`, `tests/parent-dashboard-api.test.ts` |
| Children overview | Existing | `src/pages/parent/Children/index.tsx`, `backend/routes/parent/children.ts` |
| Grades, attendance, assignments, exams | Existing | parent pages and role routes for grades, attendance, assignments, exams |
| Fees and payments visibility | Existing | `src/pages/parent/Fees/index.tsx`, `backend/routes/parent/fees.ts` |
| Messages and announcements | Existing | parent pages and role routes |
| Profile and support | Existing | `src/pages/parent/Profile/*`, `src/pages/parent/Support/*`, parent profile/support routes |
| Safe arrival / absences | Existing | `src/pages/parent/SafeArrival/index.tsx`, `backend/routes/parent/absences.ts` |
| Conferences | Existing | `src/pages/parent/Conferences/index.tsx`, `backend/routes/parent/conferences.ts` |
| Forms and volunteers | Existing | `src/pages/parent/Forms/index.tsx`, `src/pages/parent/Volunteers/*`, parent forms/volunteers routes |
| Transport | Existing | `src/pages/parent/Transport/index.tsx`, `backend/routes/parent/transport.ts` |
| Compare and AI assistant | Existing | `src/pages/parent/Compare/index.tsx`, `src/pages/parent/ConciergeAI/index.tsx`, `src/hooks/parent/useParentAIProvider.ts` |
| Parent footer apps | Not implemented as shared route in current parent shell | Footer platform supports provider, teacher, student, admin, and individual route shapes; parent has a panel file but no `/p/apps/:appId/:tabId` route in `ParentApp.tsx` |

## Individual User Feature Inventory

| Feature | Status | Evidence |
| --- | --- | --- |
| Individual home/overview | Existing | `src/pages/individual/Home/index.tsx`, `backend/routes/individual/overview.ts` |
| Documents | Existing | `src/pages/individual/Documents/index.tsx`, `backend/routes/documents.ts`, `documents`, upload tables |
| AI assistant | Existing | `src/pages/individual/Assistant/index.tsx`, `backend/routes/individual/index.ts`, concierge/training tables |
| Billing | Existing | `src/pages/individual/Billing/index.tsx`, `backend/routes/individual/billing.ts`, billing tables |
| Finance CRM/invoicing | Existing | `src/pages/individual/Finance/*`, `backend/routes/individual/finance.ts`, finance tables |
| Support | Existing | `src/pages/individual/Support/index.tsx`, `backend/routes/support.ts`, `support_tickets` |
| Account and security | Existing | `src/pages/individual/Account/index.tsx`, `src/hooks/individual/useIndividualSecurity.ts` |
| OAuth callback | Existing | `src/pages/individual/OAuthCallback.tsx`, OAuth handoff services |
| Individual footer apps | Existing | `src/pages/individual/footer-apps/*`, `backend/routes/individual/apps/index.ts`, individual footer app tables |
| External footer providers | Incomplete/conditional | `docs/FOOTER_APPS.md` requires truthful unavailable state when providers are disabled or unconfigured |

## Tests And Audits

| Area | Evidence |
| --- | --- |
| Auth and users | `tests/auth.test.ts`, `tests/users.test.ts` |
| Provider | `tests/provider-console.test.ts`, `tests/provider-browser-audit.ts` |
| Individual | `tests/individual-api.test.ts`, `tests/individual-finance.test.ts`, `tests/individual-footer-apps.test.ts`, `tests/individual-browser-audit.ts` |
| Parent | `tests/parent-dashboard-api.test.ts`, `tests/parent-api-audit.ts` |
| Teacher | `tests/teacher-api-audit.ts`, `tests/teacher-header-audit.ts`, `tests/teacher-differentiated.test.ts` |
| Student | `tests/student-api-audit.ts`, `tests/school-health-transport-roles.test.ts` |
| Footer apps | `tests/multirole-footer-apps.test.ts` |
| Runtime and role boundaries | `tests/runtime-browser-audit.ts`, `tests/role-login-browser-audit.ts`, `tests/role-boundary-browser-audit.ts` |
| Production readiness | `docs/PRODUCTION_READINESS_AUDIT_2026-03-31.md`, `docs/PRODUCTION_REPOSITORY_AUDIT_2026-05-27.md` |

## Incomplete Or Missing Areas

- Mobile app is present but not production-implemented.
- Some admin and non-provider surfaces have audit-documented hardcoded or staged copy and uneven data-backed completeness.
- Parent footer app routing is not present in `ParentApp.tsx`, despite a parent footer panel file.
- End-to-end entitlement and plan gating should be verified before claiming full SaaS billing enforcement.
- PostgreSQL parity should be verified for routes still using direct Better-SQLite3 patterns.
