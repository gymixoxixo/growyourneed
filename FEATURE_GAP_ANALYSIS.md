# Feature Gap Analysis

Generated: 2026-06-01

## Summary

This gap analysis compares the current repository against common capabilities in modern school SaaS and SIS platforms, using the actual codebase evidence from `FEATURE_INVENTORY.md`.

Benchmark references used:

- PowerSchool SIS: https://www1.powerschool.com/operations/student-information-systems/
- Blackbaud K-12 education management: https://www.blackbaud.com/solutions/organizational-and-program-management/education-management/k-12
- Veracross school information system: https://www.veracross.com/homepage/
- FACTS school management: https://factsmgt.com/products/school-management
- Aeries SIS: https://www.aeries.com/

Priority scale:

- Critical: needed to safely operate or sell the SaaS product.
- High: expected in a competitive modern school SaaS.
- Medium: valuable for adoption, retention, or workflow depth.
- Low: nice-to-have polish or expansion.

## Cross-Platform Gaps

| Priority | Gap | Current evidence |
| --- | --- | --- |
| Critical | Complete production verification across all roles | Tests and audits exist, but production audit docs still call out uneven data-backed completeness and route/workflow verification gaps |
| Critical | PostgreSQL parity for all production routes | Knex/PostgreSQL path exists, but many routes still use direct Better-SQLite3 style access |
| Critical | Tenant isolation audit for every role and shared table | Auth and route patterns exist, but shared messages, uploads, analytics, support, and footer apps require constant tenant checks |
| Critical | Remove demo/default credential exposure before deployment | Existing audits identify demo credentials in code/docs/UI |
| High | Native mobile product | `mobile/` exists, but audit notes it is not a product implementation |
| High | Unified entitlement and module gating | Billing and module catalog exist; per-module plan enforcement needs verification |
| High | Full i18n and hardcoded-copy cleanup | Existing audit notes hardcoded/future-facing copy outside provider |
| Medium | Operational reporting depth and export scheduling UX | Export workers and reports exist; end-user workflow completeness should be verified |

## Super Admin / Provider

### Existing Features

| Feature | Evidence |
| --- | --- |
| Provider dashboard and command center | `/pv/overview/*`, provider overview route/service |
| School and individual portfolio management | Provider schools, clients, individuals routes/pages |
| Billing oversight | Provider billing page/routes, billing tables |
| Analytics and adoption metrics | Provider analytics route/page, analytics events |
| Broadcasts and support operations | Provider broadcasts/support routes/pages |
| Compliance and infrastructure readiness | Provider compliance/settings pages and services |
| Marketplace/module catalog | Provider marketplace route/page and catalog table |
| Shared provider footer apps | `/pv/apps/:appId/:tabId`, provider app route |

### Incomplete Features

| Priority | Feature | Reason |
| --- | --- | --- |
| Critical | Production-grade tenant and permission audit dashboard | Data exists, but no explicit platform-wide tenant isolation verification console is visible |
| Critical | Billing entitlement enforcement across all role modules | Billing and module catalog exist; per-route/per-page enforcement needs full verification |
| High | Automated onboarding and provisioning workflow depth | Schools and individuals can be managed, but full provisioning lifecycle should be validated end to end |
| High | Incident/readiness management | Infrastructure checks exist, but no full incident workflow is evident |
| Medium | Customer success health scoring | Analytics and support data exist, but full customer health lifecycle is not clearly implemented |

### Missing Features

| Priority | Feature |
| --- | --- |
| Critical | Formal audit export for tenant access and data isolation by account |
| High | Contract/subscription lifecycle with approvals, renewals, discounts, and dunning workflow |
| High | Marketplace install/approval governance for school tenants |
| Medium | Account success playbooks and churn-risk automation |
| Low | Public status page management from provider console |

## School Admin

### Existing Features

| Feature | Evidence |
| --- | --- |
| Admin dashboard, metrics, analytics | Admin dashboard pages and overview/metrics routes |
| Student, user, class, academic, and admissions management | Admin modules, student tables, admissions routes |
| Finance, invoices, payments, budget, payroll, fee structures | Finance pages and finance/payment tables |
| HR/staff, recruitment, leave, reviews, professional development | HR pages and admin HR routes |
| Facilities, inventory, assets, transport, hostel | Admin operations pages and matching routes/tables |
| Announcements, messages, notifications, bulk notifications | Communication routes/pages/tables |
| Exams, report cards, library, discipline, visitors, substitutions | School life pages and matching tables |
| Settings, localization, appearance, webhooks, modules, plugins | Settings pages and routes |
| Credentials, certificates, badges, ID cards | Credentials pages/routes/tables |
| Concierge AI and training | Concierge/training routes and pages |

### Incomplete Features

| Priority | Feature | Reason |
| --- | --- | --- |
| Critical | Data-backed completeness across every admin module | Existing audit states admin data-backed completeness is uneven and many admin tables may be empty |
| Critical | End-to-end school setup wizard | Settings and modules exist, but no single guided school launch checklist is visible |
| High | SIS-grade transcript and graduation lifecycle | Grades, report cards, standards, academic years exist, but transcript/graduation workflows are not fully visible for admins |
| High | Full compliance reporting workflow | Compliance tables/routes exist, but regulator-ready workflows need verification |
| High | Deep finance reconciliation | Invoices/payments/budget/payroll exist; accounting reconciliation and audit trails need verification |
| Medium | Workflow approvals beyond credentials/billing | Approval primitives exist, but broad admin approval workflows are not obvious |

### Missing Features

| Priority | Feature |
| --- | --- |
| Critical | Production launch checklist covering tenants, security, billing, modules, users, and data import |
| High | Full SIS transcript/graduation/credits management |
| High | Advanced master scheduling and room/resource optimization |
| High | Standards-based curriculum map with admin approval lifecycle |
| Medium | Procurement/vendor management |
| Medium | Incident management and emergency communications workflow |
| Low | Alumni engagement CRM depth beyond directory/donations |

## Teacher

### Existing Features

| Feature | Evidence |
| --- | --- |
| Today dashboard and class management | Teacher app routes and class pages |
| Attendance | Teacher attendance page/route/table |
| Assignments, submissions, rubrics, speed grader | Teacher assignment pages/routes/tests |
| Gradebook and standards | Gradebook pages and standards-gradebook route |
| Exams and AI quiz generation | Teacher exams pages/routes |
| Lessons and AI lesson plans | Lesson pages and AI lesson route/table |
| Differentiated assignments | Route, hook, page, and tests |
| Messages, announcements, meetings, PTC | Teacher communication/meeting routes/pages |
| Behavior, health, transport visibility | Teacher role pages/routes |
| Polls, seating, portfolios, reports | Teacher route/page folders |

### Incomplete Features

| Priority | Feature | Reason |
| --- | --- | --- |
| Critical | Grade publishing and transcript-grade approval chain | Gradebook exists, but admin/teacher finalization workflow is not clearly documented |
| High | LMS-grade content sequencing and mastery analytics | Lessons, content, standards exist; deep mastery pathways need verification |
| High | Parent communication logging and policy enforcement | Messaging exists; formal communication compliance workflows need verification |
| Medium | Substitute handoff workflow | Substitute/admin tables exist; teacher-facing handoff depth is not obvious |
| Medium | Offline classroom mode | No production mobile/offline workflow is evident |

### Missing Features

| Priority | Feature |
| --- | --- |
| High | Native mobile teacher workflow |
| High | Deep plagiarism/originality workflow beyond integrity route evidence |
| Medium | Standards remediation recommendations tied to gradebook analytics |
| Medium | Classroom resource checkout/reservation workflow |
| Low | Teacher professional portfolio tied to HR review cycle |

## Student

### Existing Features

| Feature | Evidence |
| --- | --- |
| Today dashboard and courses | Student app and route folders |
| Assignments, grades, attendance, timetable, exams | Student pages/routes/tables |
| Messages and announcements | Student communication pages/routes |
| Health and transport visibility | Student health/transport pages/routes |
| Library and support | Student pages |
| AI tutor, discussions, content, quizzes, standards | Student route/page folders |
| Portfolio, goals, career, collaboration, virtual class | Student route/page folders and tables |
| Footer apps | `/s/apps/:appId/:tabId` and student app route |

### Incomplete Features

| Priority | Feature | Reason |
| --- | --- | --- |
| Critical | Student data privacy and consent UX | Backend scoping exists, but consent/privacy workflows are not clearly visible |
| High | Personalized learning plan execution | Goals, standards, content, AI tutor exist; adaptive plan workflow needs verification |
| High | Transcript request lifecycle | Transcript request route exists; full approval/delivery workflow needs verification |
| Medium | Offline/mobile learning access | Mobile app is not production-implemented |
| Medium | Student notifications preference center depth | Notifications exist; student-specific preference depth needs verification |

### Missing Features

| Priority | Feature |
| --- | --- |
| High | Native mobile student app |
| High | Secure assessment lockdown/proctoring depth |
| Medium | Skill/pathway recommendation engine tied to career goals |
| Medium | Student self-service document vault with approval status |
| Low | Student clubs/activities marketplace |

## Parent

### Existing Features

| Feature | Evidence |
| --- | --- |
| Parent dashboard and children overview | Parent dashboard/children pages and routes |
| Grades, attendance, assignments, exams | Parent pages/routes |
| Fees and messages | Parent fees/messages pages/routes |
| Announcements and profile | Parent pages/routes |
| Support | Parent support page |
| Safe arrival/absences | Parent safe arrival page and absences route |
| Conferences, forms, volunteers | Parent pages/routes/tables |
| Transport | Parent transport page/route |
| Behavior, achievements, health, schedule | Parent route/hook coverage |
| AI assistant and compare | Parent AI/compare pages |

### Incomplete Features

| Priority | Feature | Reason |
| --- | --- | --- |
| Critical | Parent-child relationship and authorization audit | Parent routes exist, but every query must prove child ownership |
| High | Payments workflow completeness | Fees visibility exists; payment processor and reconciliation depth need verification |
| High | Parent footer apps | Parent panel file exists, but `ParentApp.tsx` does not expose `/p/apps/:appId/:tabId` |
| High | Multi-child comparative analytics | Compare exists, but data-backed depth needs verification |
| Medium | Consent and e-signature workflow | Forms exist, but legally robust e-signature flow is not evident |

### Missing Features

| Priority | Feature |
| --- | --- |
| Critical | Formal guardian access management and custody/permission rules |
| High | Native mobile parent app |
| High | End-to-end online payments with receipts, refunds, and disputes |
| High | Emergency contact and pickup authorization workflow |
| Medium | Parent community/group messaging controls |
| Low | Parent volunteer hour certificates or recognition |

## Individual User

### Existing Features

| Feature | Evidence |
| --- | --- |
| Individual home dashboard | Individual home page and overview route |
| Documents and AI assistant | Individual documents/assistant pages and backend routes |
| Billing | Individual billing page/route and billing tables |
| Finance CRM/invoicing | Individual finance pages/routes/tables |
| Support | Individual support page and shared support route |
| Account and security | Individual account page and hooks |
| OAuth callback | Individual OAuth page/service |
| Individual footer apps | Individual footer app pages, hooks, backend route, footer app tables |

### Incomplete Features

| Priority | Feature | Reason |
| --- | --- | --- |
| Critical | Individual tenant isolation audit | Strict isolation migration exists; all shared routes still need ongoing audit |
| High | External footer provider availability | Footer docs require unavailable state when providers are not configured |
| High | Finance compliance and tax workflows | Finance/invoicing exists; tax, compliance, and accounting export depth need verification |
| Medium | Document lifecycle governance | Documents exist; versioning/retention/e-signature depth is not evident |
| Medium | Subscription self-service completeness | Billing exists; payment portal/provider behavior needs verification |

### Missing Features

| Priority | Feature |
| --- | --- |
| High | Native mobile individual workspace |
| High | Full accounting integrations and tax reports |
| Medium | Contract/e-signature workflow for clients |
| Medium | Advanced automation/workflow builder for personal SaaS tasks |
| Low | Public client portal for invoice recipients |

## Recommended Roadmap

| Priority | Recommendation |
| --- | --- |
| Critical | Run and fix `pnpm run verify:all`, then keep it green before new feature work |
| Critical | Create tenant-isolation tests for provider, school admin, teacher, student, parent, individual, shared messaging, uploads, support, analytics, and footer apps |
| Critical | Complete PostgreSQL parity audit for direct SQLite route usage |
| Critical | Remove demo/default credentials from production-facing code, docs, and UI paths |
| High | Build production mobile scope or explicitly mark mobile out of scope |
| High | Add subscription/module entitlement checks across provider, school admin, and role shells |
| High | Harden admin data-backed workflows for launch-critical modules: users, students, admissions, finance, attendance, grades, messaging, health, transport |
| Medium | Expand workflow approval systems: transcripts, grade publishing, forms/e-signatures, finance exceptions, compliance exports |
| Low | Add adoption polish: onboarding tours, public status links, recognition workflows, community features |
