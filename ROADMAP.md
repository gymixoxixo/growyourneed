# Roadmap

Generated: 2026-06-01

## Planning Rules

This roadmap is ordered by business value and risk reduction. It uses the existing analysis documents as evidence:

- `FEATURE_GAP_ANALYSIS.md`
- `FEATURE_INVENTORY.md`
- `SAAS_ARCHITECTURE.md`
- `USER_ROLES_ANALYSIS.md`
- `DATABASE_ANALYSIS.md`
- `PROJECT_ARCHITECTURE.md`

Every implementation phase should follow:

Analyze -> Research -> Extract -> Compare -> Plan -> Approve -> Integrate -> Test

No integration work should start without a current Git backup and a focused implementation approval.

## Phase A: Platform Trust, Revenue, And Launch Readiness

Business value: protects the SaaS business, tenant data, billing, and user trust before feature expansion.

### A1. Authentication And Session Hardening

- Verify JWT login, refresh, logout, session registry, and account security behavior for all requested roles.
- Remove or quarantine demo/default credential exposure before production deployment.
- Confirm role default routing and protected API requests remain aligned with `src/lib/auth-routing.ts`, `src/App.tsx`, and `backend/middleware/auth.ts`.

### A2. Permissions And Tenant Isolation

- Audit every provider, school admin, teacher, student, parent, and individual API for correct tenant scoping.
- Prove school data stays scoped by `school_id`.
- Prove individual SaaS data stays scoped by `individual_account_id` with `school_id = NULL`.
- Add route-level tests where current evidence is weak.

### A3. Super Admin Completion

- Complete provider control over schools, subscriptions, plans, users, revenue, analytics, feature flags, and tenant management.
- Verify provider-only actions use provider or super-admin guards rather than school tenancy assumptions.
- Add formal tenant access and data-isolation export workflows if still missing.

### A4. Billing, Plans, And Entitlements

- Verify subscription, plan, billing event, and module catalog behavior.
- Enforce plan/module access consistently across provider, school admin, teacher, student, parent, and individual surfaces.
- Add dunning, renewal, discount, and approval workflows only after current billing behavior is fully mapped.

### A5. User Management And Provisioning

- Complete school onboarding and setup checklist covering tenant creation, roles, modules, billing, users, and data import.
- Verify school admin control over teachers, students, parents, classes, and subjects.
- Ensure staff remains documented as a real repo role while staying outside the requested role set unless explicitly approved.

### A6. Production And Database Parity

- Prove PostgreSQL parity for production routes that still depend on direct Better-SQLite3 patterns.
- Keep migration scripts explicit and reversible.
- Run `pnpm run verify:all` after each approved implementation batch.

## Phase B: Core School Operations

Business value: delivers the daily workflows schools expect before broader engagement polish.

### B1. Attendance

- Complete teacher attendance taking, admin review, student visibility, and parent child-attendance visibility.
- Verify safe-arrival and absence flows connect to attendance records and authorization rules.
- Add custody/guardian checks for parent attendance access.

### B2. Gradebook And Report Cards

- Complete teacher grade entry, grade publishing, standards gradebook, report cards, and admin approval.
- Add transcript/credits/graduation workflows after grade publishing is stable.
- Ensure students and parents only see authorized published grade data.

### B3. Homework, Assignments, And Submissions

- Complete assignment creation, differentiated assignments, submission workflows, rubrics, feedback, and speed grading.
- Verify student submission state and parent assignment visibility are data-backed.
- Add plagiarism/originality workflow only after assignment lifecycle is verified.

### B4. Exams And Assessments

- Complete exam setup, scheduling, student access, teacher grading, and parent visibility.
- Validate quiz generation and assessment data flow before adding proctoring or lockdown features.
- Ensure exam permissions are scoped by role and class enrollment.

### B5. Timetable, Classes, And Subjects

- Complete admin control of classes, subjects, room/resource assignment, and timetable scheduling.
- Verify teacher, student, and parent timetable views are consistent with the same schedule source.
- Defer advanced master scheduling optimization until the baseline timetable workflow is stable.

## Phase C: Portals, Engagement, And Communication

Business value: increases adoption and retention for families, students, and teachers after the operational core is reliable.

### C1. Parent Portal Completion

- Complete guardian access management, custody/permission rules, pickup authorization, and emergency contacts.
- Verify child grades, attendance, timetable, assignments, messages, fees, forms, and conferences.
- Add legally robust consent and e-signature workflows if still missing.

### C2. Student Portal Completion

- Complete student access to grades, attendance, homework, timetable, exams, messages, goals, and learning content.
- Verify student privacy and consent UX.
- Add pathway recommendations only after baseline portal data is reliable.

### C3. Teacher Portal Completion

- Complete attendance, grades, homework, exams, messaging, meetings, behavior, lessons, reports, and parent communication workflows.
- Add substitute handoff and communication compliance logging where current evidence is incomplete.

### C4. Messaging And Notifications

- Verify shared messaging threads, participants, attachments, call sessions, notifications, and role visibility.
- Add parent community/group messaging controls after participant authorization is proven.
- Keep message access tenant-sensitive and role-sensitive.

### C5. Native Mobile And Offline Readiness

- Turn `mobile/` from audit-present into a real product only after the web role workflows are stable.
- Prioritize parent, student, and teacher mobile workflows.
- Add offline classroom mode only after conflict rules and sync behavior are designed.

## Phase D: Intelligence, Reporting, Expansion, And Controlled Integration

Business value: differentiates the product after the platform, core workflows, and portals are dependable.

### D1. Analytics And Reports

- Complete provider revenue, adoption, school health, and tenant analytics.
- Complete school admin operational reports for attendance, grades, finance, HR, admissions, facilities, and compliance.
- Add scheduled exports and regulator-ready report packs after report sources are verified.

### D2. Individual SaaS Completion

- Treat Individual SaaS as a separate product from School SaaS.
- Complete personal learning dashboard, notes, AI tutor, study planner, progress tracking, goal management, documents, billing, support, and finance workflows.
- Keep individual data scoped by `individual_account_id`.

### D3. Open Source Research System

- For each missing feature, search GitHub and compare at least 10 repositories.
- Rank repositories by compatibility with this repo's React, Express, TypeScript, tenancy, SQLite/PostgreSQL, and test patterns.
- Use `ghgrab` to extract only relevant files into `external_research/`.
- Do not import external code into application files without approval.

### D4. Integration Planning

- Compare every extracted file against the local architecture.
- Document purpose, compatibility, dependencies, risks, and database changes in `INTEGRATION_PLAN.md`.
- Require explicit approval before controlled integration.

### D5. Controlled Integration

- Never overwrite project files.
- Reuse existing architecture, route shapes, hooks, validations, and response formats.
- Create backups before every implementation batch.
- Create migration scripts for database changes.
- Generate `INTEGRATION_REPORT.md` after approved integrations.

### D6. Optional MCP System

- Only after Phases A through D5 work and pass verification, create a separate custom MCP server.
- Keep the MCP outside this SaaS project.
- Capabilities should include GitHub search, repository ranking, `ghgrab` extraction, architecture comparison, and integration-plan generation.
