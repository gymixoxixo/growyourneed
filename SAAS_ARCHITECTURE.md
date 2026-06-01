# SaaS Architecture

Generated: 2026-06-01

## Summary

EduFlow Pro is structured as a two-product SaaS platform:

- Product 1: School SaaS for schools and their administrators, teachers, students, and parents.
- Product 2: Individual SaaS for direct self-service users outside a school tenant.

The platform uses a shared codebase, shared authentication, shared messaging/support/analytics infrastructure, shared billing primitives, and role-specific web shells. Tenant separation is enforced through `school_id` for schools and `individual_account_id` for individuals.

## Product 1: School SaaS

School SaaS is the multi-tenant school ERP product. Its tenant anchor is `school_id`.

### Roles

| Role | Repository mapping | Primary UI |
| --- | --- | --- |
| Super Admin | `provider`, usually with `is_super_admin = 1` for strict provider-only operations | `/pv/*`, `/saas/*` |
| School Admin | `admin` | `/dashboard/*`, `/platform/*`, `/finance/*`, `/settings/*`, and other admin modules |
| Teacher | `teacher` | `/t/*` |
| Student | `student` | `/s/*` |
| Parent | `parent` | `/p/*` |

`staff` also exists in the backend role enum, but it is outside the requested product role list.

### School Tenant Boundary

School-owned data must remain scoped by `school_id`. This includes:

- Students, users, courses, classes, enrollments, grades, attendance, schedules, and academic years.
- Finance records such as invoices, budget, payments, payroll, fee structures, and school billing events.
- Operations records such as facilities, buildings, inventory, assets, transport, hostel, visitors, substitutions, and service hours.
- Communications and engagement records such as announcements, messages, notifications, parent conferences, forms, volunteering, and support tickets.
- Health and support records such as medical records, IEP records, wellness records, at-risk flags, and behavior/discipline records.

### School SaaS Subsystems

| Subsystem | Main evidence |
| --- | --- |
| Admin ERP | `src/pages/admin-school/*`, `backend/routes/*.ts`, admin-specific route files |
| SaaS/admin provider oversight | `src/pages/provider/*`, `src/pages/admin-school/SaasAdmin/*`, `backend/routes/provider/*`, `backend/routes/saas-admin.ts` |
| Teacher portal | `src/pages/teacher/*`, `backend/routes/teacher/*`, `src/hooks/teacher/*` |
| Student portal | `src/pages/student/*`, `backend/routes/student/*`, `src/hooks/student/*` |
| Parent portal | `src/pages/parent/*`, `backend/routes/parent/*`, `src/hooks/parent/*` |
| Messaging and realtime | `backend/services/messaging.ts`, `src/components/messaging/*`, Socket.IO setup |
| Analytics and monitoring | `backend/services/analytics.ts`, `src/lib/analytics.ts`, `backend/socket.ts`, Sentry setup |
| Billing | `backend/services/billing/*`, billing tables, provider billing routes |
| Integrations | SMTP, webhooks, OAuth, Redis, LiveKit, AI provider configuration |

## Product 2: Individual SaaS

Individual SaaS is the direct self-service product. Its tenant anchor is `individual_account_id`, and individual users must have `school_id = NULL`.

### Role

| Role | Repository mapping | Primary UI |
| --- | --- | --- |
| Individual User | `individual` | `/i/*` |

### Individual Tenant Boundary

Individual data must remain scoped by `individual_account_id`. This includes:

- Individual account and profile data.
- Individual overview, billing, support, documents, and assistant state.
- Individual finance clients, invoices, line items, payments, deliveries, templates, reports, and import runs.
- Individual footer app preferences and saved items.

The auth middleware rejects individual users without an `individual_account_id`, which is an important protection for this product boundary.

### Individual SaaS Subsystems

| Subsystem | Main evidence |
| --- | --- |
| Individual shell | `src/pages/individual/IndividualApp.tsx` |
| Home/overview | `src/pages/individual/Home/index.tsx`, `backend/routes/individual/overview.ts` |
| Documents | `src/pages/individual/Documents/index.tsx`, `documents`, upload infrastructure |
| AI assistant | `src/pages/individual/Assistant/index.tsx`, concierge/training tables and routes |
| Billing | `src/pages/individual/Billing/index.tsx`, `backend/routes/individual/billing.ts` |
| Finance | `src/pages/individual/Finance/*`, `backend/routes/individual/finance.ts`, finance tables |
| Support | `src/pages/individual/Support/index.tsx`, shared support routes |
| Account/security | `src/pages/individual/Account/index.tsx`, individual account/security hooks |
| Footer apps | `src/pages/individual/footer-apps/*`, `backend/routes/individual/apps/index.ts`, individual footer app tables |

## Shared Platform Architecture

| Shared service | Scope |
| --- | --- |
| Authentication | Shared JWT/session system across provider, school, and individual users |
| Messaging | Shared message threads, participants, attachments, call sessions, LiveKit provider metadata |
| Notifications | Shared notification storage and delivery events |
| Uploads | Shared upload route and local storage, with owner metadata |
| Analytics | Shared event capture by route, entity, user, school, individual account, and session |
| Support | Shared support ticket model with role/product-specific views |
| Billing | Shared billing catalog plus school and account billing events |
| Footer apps | Shared app IDs, shared backend router factory, shared frontend platform |
| Webhooks | Shared webhook registration and delivery records |

## Footer App Platform

The footer app platform is shared and role-backed. It should not be forked per role.

Supported app IDs:

- `media`
- `studio`
- `market`
- `food`
- `booking`
- `wallet`
- `religion`
- `sport`

Supported route shapes:

| Role | Route shape |
| --- | --- |
| Individual | `/i/apps/:appId/:tabId` |
| Provider | `/pv/apps/:appId/:tabId` |
| Teacher | `/t/apps/:appId/:tabId` |
| Student | `/s/apps/:appId/:tabId` |
| Admin | `/admin/apps/:appId/:tabId` |

Supported API route groups:

| Role | API shape |
| --- | --- |
| Individual | `/api/individual/apps/:appId` |
| Provider | `/api/provider/apps/:appId` |
| Teacher | `/api/teacher/apps/:appId` |
| Student | `/api/student/apps/:appId` |
| Admin | `/api/admin/apps/:appId` |

State rules:

- Individual footer state is stored by `individual_account_id`.
- School-role footer state is stored by `user_id`, `workspace_role`, and `school_id`.
- Provider remains detached from school tenancy.
- Wallet is hybrid and must preserve internal billing/finance data while allowing external enrichment.

## Data Ownership Model

| Data type | Owner |
| --- | --- |
| School ERP records | `school_id` |
| Direct individual records | `individual_account_id` |
| Provider portfolio records | Provider/platform scope; school and account records selected explicitly |
| Shared uploads | Owner metadata plus route-level access checks |
| Shared messages | Participant membership plus school/account context |
| Analytics | User, session, route, and optional school/account context |
| Billing | Billing customer/subscription plus school or account event association |

## Deployment And Runtime Model

Local development runs the Express server with Vite middleware through `pnpm run dev`. The local database defaults to Better-SQLite3 and `school.db`.

Production-oriented paths exist for:

- PostgreSQL via `DB_CLIENT=pg` and `PG_*` or `PG_CONNECTION_STRING`.
- Redis for sessions, rate limiting, Socket.IO adapter, and BullMQ.
- Sentry for backend and frontend monitoring.
- SMTP for outbound email.
- LiveKit for realtime audio/video calls.
- Webhooks for external integrations.
- External AI providers through Google GenAI/Ollama-compatible concierge configuration.

## Architecture Rules For Future Work

- Never create role-specific forks of the footer app system.
- Keep school records scoped by `school_id`.
- Keep individual records scoped by `individual_account_id`.
- Keep provider operations platform-scoped unless explicitly selecting a school/account.
- Prefer shared contracts in `shared/` and existing hooks/services over duplicated DTOs.
- Prefer route-backed real states over mock data, fake products, fake success states, or decorative-only workflows.
- When adding PostgreSQL-sensitive behavior, use Knex or `backend/db-query.ts` patterns rather than SQLite-only assumptions.
