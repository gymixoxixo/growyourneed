# User Roles Analysis

Generated: 2026-06-01

## Summary

EduFlow Pro uses a shared `users` table and role-driven shells. The requested product roles map to the repository as follows:

| Requested role | Repository role mapping | Product |
| --- | --- | --- |
| Super Admin | `provider` with `is_super_admin = 1` where super-admin behavior is required | Platform / SaaS provider |
| School Admin | `admin` | School SaaS |
| Teacher | `teacher` | School SaaS |
| Student | `student` | School SaaS |
| Parent | `parent` | School SaaS |
| Individual User | `individual` with `individual_account_id` and `school_id = NULL` | Individual SaaS |

The repository also contains `staff`. It is a real backend role, but it is outside the role set requested for this analysis.

## Role Model Evidence

| Evidence | Meaning |
| --- | --- |
| `backend/middleware/auth.ts` | Defines `AuthUser`, role values, JWT protection, individual normalization, provider guards |
| `backend/routes/auth.ts` | Login, registration, refresh, session, account, and default user payload behavior |
| `src/lib/auth-routing.ts` | Default route for each frontend role |
| `src/App.tsx` | Main school admin shell and routing to provider, individual, teacher, student, parent shells |
| `src/pages/provider/ProviderApp.tsx` | Provider/super-admin frontend |
| `src/pages/teacher/TeacherApp.tsx` | Teacher frontend |
| `src/pages/student/StudentApp.tsx` | Student frontend |
| `src/pages/parent/ParentApp.tsx` | Parent frontend |
| `src/pages/individual/IndividualApp.tsx` | Individual frontend |

## Super Admin

Repository mapping: `role = "provider"` plus `is_super_admin = 1` for strict super-admin actions.

Primary frontend:

- `/pv/overview/*`
- `/pv/schools/*`
- `/pv/clients/*`
- `/pv/billing/*`
- `/pv/growth/*`
- `/pv/analytics/*`
- `/pv/broadcasts/*`
- `/pv/support/*`
- `/pv/compliance/*`
- `/pv/marketplace/*`
- `/pv/settings/*`
- `/pv/apps/:appId/:tabId`
- School SaaS admin area also contains `/saas/*` pages under `src/pages/admin-school/SaasAdmin`

Primary backend:

- `/api/provider`
- `/api/provider/schools`
- `/api/provider/clients`
- `/api/provider/billing`
- `/api/provider/analytics`
- `/api/provider/broadcasts`
- `/api/provider/support`
- `/api/provider/individuals`
- `/api/provider/growth`
- `/api/provider/compliance`
- `/api/provider/marketplace`
- `/api/provider/settings`
- `/api/provider/apps`
- `/api/saas`

Responsibilities visible in the repo:

- Manage school portfolio and individual accounts.
- View provider command center, analytics, growth, compliance, billing, support, and marketplace surfaces.
- Broadcast to schools and individuals.
- Monitor infrastructure/integration readiness.
- Manage shared footer apps and provider-scoped state.

## School Admin

Repository mapping: `role = "admin"`.

Primary frontend:

- `/dashboard/*`
- `/platform/*`
- `/finance/*`
- `/hr/*`
- `/admissions/*`
- `/student/*`
- `/teacher/*`
- `/credentials/*`
- `/logs/*`
- `/settings/*`
- `/ai/*`
- `/school-life/*`
- `/academic-years/*`
- `/hostel/*`
- `/analytics/*`
- `/admin/apps/:appId/:tabId`

Primary backend:

- Core school admin APIs under `/api/*`, including users, students, announcements, facilities, transportation, inventory, invoices, payroll, reports, attendance, courses, grades, assignments, messages, credentials, analytics, support, settings, and uploads.
- Admin-specific APIs under `/api/admin/*`, including medical, IEP, payments, footer apps, standards config, at-risk, reviews, professional development, substitutes, enrollment funnel, volunteer hours, fundraising, and compliance.

Responsibilities visible in the repo:

- Configure school settings, security, localization, modules, appearance, plugins, and webhooks.
- Manage students, classes, courses, admissions, academics, HR, finance, credentials, facilities, transport, library, hostel, alumni, custom forms, and activity logs.
- View dashboards, analytics, strategic goals, and school operational modules.

## Teacher

Repository mapping: `role = "teacher"`.

Primary frontend:

- `/t/today/*`
- `/t/my-classes/*`
- `/t/attendance/*`
- `/t/health/*`
- `/t/transport/*`
- `/t/lessons/*`
- `/t/assignments/*`
- `/t/gradebook/*`
- `/t/exams/*`
- `/t/messages/*`
- `/t/announce/*`
- `/t/behavior/*`
- `/t/meetings/*`
- `/t/reports/*`
- `/t/concierge/*`
- `/t/profile/*`
- `/t/support/*`
- `/t/portfolios/*`
- `/t/polls/*`
- `/t/seating/*`
- `/t/apps/:appId/:tabId`

Primary backend:

- `/api/teacher/announcements`
- `/api/teacher/apps`
- `/api/teacher/assignments`
- `/api/teacher/attendance`
- `/api/teacher/behavior`
- `/api/teacher/classes`
- `/api/teacher/exams`
- `/api/teacher/grades`
- `/api/teacher/health`
- `/api/teacher/messages`
- `/api/teacher/profile`
- `/api/teacher/reports`
- `/api/teacher/schedule`
- `/api/teacher/students`
- `/api/teacher/transport`
- `/api/teacher/lessons`
- `/api/teacher/meetings`
- `/api/teacher/standards-gradebook`
- `/api/teacher/speed-grader`
- `/api/teacher/ai-lesson-plans`
- `/api/teacher/ai-quiz-gen`
- `/api/teacher/rubrics`
- `/api/teacher/differentiated`
- `/api/teacher/ptc`
- `/api/teacher/portfolios`
- `/api/teacher/polls`
- `/api/teacher/seating`
- `/api/teacher/blueprints`
- `/api/teacher/integrity`

Responsibilities visible in the repo:

- Manage classes, attendance, assignments, grading, exams, lessons, messages, announcements, behavior, meetings, reports, profile, health visibility, transport, and class tools.
- Use advanced teaching tools such as differentiated assignments, speed grader, rubrics, standards gradebook, polls, seating, AI lesson plans, and AI quiz generation.

## Student

Repository mapping: `role = "student"`.

Primary frontend:

- `/s/today/*`
- `/s/my-courses/*`
- `/s/assignments/*`
- `/s/grades/*`
- `/s/attendance/*`
- `/s/health/*`
- `/s/transport/*`
- `/s/timetable/*`
- `/s/exams/*`
- `/s/messages/*`
- `/s/announcements/*`
- `/s/library/*`
- `/s/profile/*`
- `/s/support/*`
- `/s/ai-tutor/*`
- `/s/discussions/*`
- `/s/content/*`
- `/s/portfolio/*`
- `/s/standards/*`
- `/s/quizzes/*`
- `/s/career/*`
- `/s/goals/*`
- `/s/collaborate/*`
- `/s/virtual-class/*`
- `/s/apps/:appId/:tabId`

Primary backend:

- `/api/student/ai-tutor`
- `/api/student/apps`
- `/api/student/announcements`
- `/api/student/assignments`
- `/api/student/attendance`
- `/api/student/career`
- `/api/student/collaborate`
- `/api/student/content`
- `/api/student/courses`
- `/api/student/discussions`
- `/api/student/exams`
- `/api/student/goals`
- `/api/student/grades`
- `/api/student/health`
- `/api/student/messages`
- `/api/student/portfolio`
- `/api/student/profile`
- `/api/student/quizzes`
- `/api/student/schedule`
- `/api/student/standards`
- `/api/student/transcript-requests`
- `/api/student/transport`
- `/api/student/virtual-sessions`

Responsibilities visible in the repo:

- View today/command center, courses, assignments, grades, attendance, health, transport, timetable, exams, messages, announcements, library, profile, support, AI tutor, discussions, content, portfolio, standards, quizzes, career, goals, collaboration, and virtual class.

## Parent

Repository mapping: `role = "parent"`.

Primary frontend:

- `/p/dashboard/*`
- `/p/my-children/*`
- `/p/grades/*`
- `/p/attendance/*`
- `/p/assignments/*`
- `/p/exams/*`
- `/p/messages/*`
- `/p/fees/*`
- `/p/announcements/*`
- `/p/profile/*`
- `/p/support/*`
- `/p/safe-arrival/*`
- `/p/conferences/*`
- `/p/forms/*`
- `/p/volunteers/*`
- `/p/transport/*`
- `/p/compare/*`
- `/p/ai-assistant/*`

Primary backend:

- `/api/parent/announcements`
- `/api/parent/assignments`
- `/api/parent/attendance`
- `/api/parent/behavior`
- `/api/parent/children`
- `/api/parent/events`
- `/api/parent/exams`
- `/api/parent/fees`
- `/api/parent/grades`
- `/api/parent/health`
- `/api/parent/messages`
- `/api/parent/profile`
- `/api/parent/absences`
- `/api/parent/achievements`
- `/api/parent/conferences`
- `/api/parent/forms`
- `/api/parent/schedule`
- `/api/parent/volunteers`
- `/api/parent/transport`

Responsibilities visible in the repo:

- Monitor children, grades, attendance, assignments, exams, fees, announcements, messages, transport, conferences, forms, volunteering, safe arrival, profile, support, and parent AI assistant.

## Individual User

Repository mapping: `role = "individual"` with `school_id = NULL` and a required `individual_account_id`.

Primary frontend:

- `/i/home/*`
- `/i/documents/*`
- `/i/assistant/*`
- `/i/billing/*`
- `/i/finance/*`
- `/i/support/*`
- `/i/account/*`
- `/i/apps/:appId/:tabId`

Primary backend:

- `/api/individual`
- `/api/individual/billing`
- `/api/individual/overview`
- `/api/individual/help`
- `/api/individual/finance`
- `/api/individual/apps`
- Shared support, uploads, notifications, messaging, analytics, and auth APIs where explicitly individual-safe.

Responsibilities visible in the repo:

- Use a personal SaaS workspace, document library, AI assistant, billing, finance CRM/invoicing, support tickets, account/security settings, and individual footer apps.

## Role Boundary Notes

- School roles must remain scoped by `school_id`.
- Individual user data must remain scoped by `individual_account_id` and detached from school tenancy.
- Provider routes are platform-level and should not assume a school tenant unless managing a selected school.
- Parent routes must resolve child access through the authenticated parent relationship, not arbitrary student IDs.
- Teacher and student routes should filter through assigned classes/enrollments or the authenticated student user.
- Footer app routes must stay shared and role-backed rather than forked per role.
