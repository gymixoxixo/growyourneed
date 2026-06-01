# Project Architecture

Generated: 2026-06-01

## Summary

EduFlow Pro is a production-oriented, multi-tenant school management and individual SaaS platform. The repository contains a TypeScript Express API, a React 18 Vite web app, shared contracts, a nested mobile app, tests, migrations, documentation, upload storage, and local SQLite data.

The current codebase supports two major products:

- School SaaS: provider/super-admin, school admin, teacher, student, parent, and staff-facing school operations.
- Individual SaaS: direct self-service individual accounts with personal workspace, documents, assistant, billing, finance, support, account, and footer apps.

## Technology Stack

| Layer | Current implementation |
| --- | --- |
| Web frontend | React 18, Vite 5, TypeScript, React Router, Tailwind CSS, TanStack Query, Axios |
| Frontend UX libraries | lucide-react, react-i18next, react-hot-toast, recharts, motion |
| Backend API | Express 4, TypeScript via tsx, Zod validation, JWT auth, express-session, Passport OAuth |
| Database | Better-SQLite3 local database in `backend/db.ts`; Knex bridge in `backend/db-knex.ts` and `backend/db-query.ts`; PostgreSQL production path via `DB_CLIENT=pg` |
| Realtime and workers | Socket.IO, BullMQ, Redis adapter/store support, export worker |
| Observability and security | Helmet, CORS allowlist helper, rate limiting, Morgan, Winston, Sentry, response-time |
| External integrations | SMTP/Nodemailer, Stripe-like billing services, LiveKit, Google OAuth, Google GenAI, Ollama-compatible concierge provider, webhooks |
| Testing | Vitest, Supertest, route/browser audit scripts, provider/role-specific audit scripts |
| Mobile | Nested `mobile/` React Native/Expo-style app with its own Git repository |

## Repository Structure

| Path | Purpose |
| --- | --- |
| `backend/` | Express API, SQLite bootstrap, Knex bridge, middleware, route modules, services, workers, utilities, migrations |
| `backend/routes/` | Core school admin APIs plus role-specific API folders: `admin`, `teacher`, `student`, `parent`, `provider`, `individual`, and footer-app routing |
| `backend/services/` | Provider console aggregation, messaging, sessions, OAuth handoffs, footer apps, individual apps, security policy, analytics, transport |
| `backend/migrations/` | Knex migrations from initial school schema through platform messaging, OAuth, individual finance, and footer app state |
| `src/` | React web app, routes, hooks, shared shell components, i18n, API client, role pages |
| `src/pages/admin-school/` | School admin shell modules, including SaaS admin pages under `SaasAdmin` |
| `src/pages/provider/` | Provider/super-admin console at `/pv/*` |
| `src/pages/teacher/`, `src/pages/student/`, `src/pages/parent/` | Role-specific school portals |
| `src/pages/individual/` | Individual SaaS workspace at `/i/*` |
| `src/footer-apps/` and `src/components/workspace-shell/` | Shared footer app platform and shell window frame |
| `src/hooks/` | TanStack Query hooks grouped by role and domain |
| `shared/` | Shared TypeScript contracts for platform messaging, provider data, individual data, and footer apps |
| `tests/` | Vitest API tests, audits, browser audit scripts, route boundary checks |
| `docs/` | Existing product, schema, API, deployment, footer app, and production-readiness documentation |
| `uploads/` | Local uploaded avatars, documents, and general files |
| `mobile/` | Nested mobile app repository |

## Runtime Entry Points

| Entry point | Role |
| --- | --- |
| `backend/server.ts` | Main Express app, middleware, rate limits, sessions, route mounting, Socket.IO, Vite integration |
| `backend/db.ts` | Local Better-SQLite3 database bootstrap, table creation, seed/default records, schema repair helpers |
| `backend/db-knex.ts` | Knex connection factory for SQLite or PostgreSQL |
| `backend/db-query.ts` | Async query helpers over Knex for database-portable route code |
| `src/main.tsx` | React app mount |
| `src/App.tsx` | Main web routing shell for login, school admin routes, footer app routes, provider, individual, teacher, student, and parent shells |
| `src/lib/api-client.ts` | Axios client with JWT/session interceptors |
| `src/lib/auth-routing.ts` | Default route mapping by stored auth role |

## Authentication And Role Routing

Authentication is JWT-based and enforced by `protect` in `backend/middleware/auth.ts`. Authenticated users are loaded from `users`, normalized for individual accounts, and attached to `req.user`.

Recognized backend roles are:

- `provider`
- `admin`
- `teacher`
- `student`
- `parent`
- `staff`
- `individual`

Frontend default route mapping is in `src/lib/auth-routing.ts`:

| Role | Default route |
| --- | --- |
| `provider` | `/pv/overview/dashboard` |
| `individual` | `/i/home/overview` |
| `teacher` | `/t/today/command-center` |
| `student` | `/s/today/command-center` |
| `parent` | `/p/dashboard/overview` |
| fallback admin/staff | `/dashboard/overview` |

The requested "Super Admin" product role maps to the provider/SaaS admin surface: `role = "provider"` with `is_super_admin` enforced by `restrictToSuperAdmin` where required.

## API Surface

`backend/server.ts` mounts the API by domain and role. The current route file distribution is broad:

| Route area | Evidence |
| --- | --- |
| Core school/admin APIs | `backend/routes/*.ts`, mounted under `/api/*` |
| Admin extensions | `backend/routes/admin/*.ts`, mounted under `/api/admin/*` |
| Teacher APIs | `backend/routes/teacher/*.ts`, mounted under `/api/teacher/*` |
| Student APIs | `backend/routes/student/*.ts`, mounted under `/api/student/*` |
| Parent APIs | `backend/routes/parent/*.ts`, mounted under `/api/parent/*` |
| Provider APIs | `backend/routes/provider/*.ts`, mounted under `/api/provider/*` |
| Individual APIs | `backend/routes/individual/*.ts`, mounted under `/api/individual/*` |
| SaaS admin APIs | `backend/routes/saas-admin.ts`, mounted under `/api/saas` |
| Footer app APIs | `backend/routes/footer-apps/create-router.ts` plus role mounts under `/api/*/apps` |
| Health, plugins, webhooks | `backend/routes/health.ts`, `backend/routes/plugins.ts`, `backend/routes/webhooks.ts` |

Key API groups include auth, billing, students, users, announcements, transportation, inventory, finance, HR/staff, admissions, academics, assignments, messaging, credentials, analytics, support, notifications, health, provider console, individual workspace, and footer apps.

## Frontend Shells

| Shell | Primary paths | Evidence |
| --- | --- | --- |
| School admin | `/dashboard`, `/platform`, `/finance`, `/hr`, `/admissions`, `/student`, `/teacher`, `/credentials`, `/logs`, `/settings`, `/ai`, `/school-life`, `/academic-years`, `/hostel`, `/saas`, `/analytics` | `src/App.tsx`, `src/pages/admin-school/*` |
| Provider / Super Admin | `/pv/overview`, `/pv/schools`, `/pv/clients`, `/pv/billing`, `/pv/growth`, `/pv/analytics`, `/pv/broadcasts`, `/pv/support`, `/pv/compliance`, `/pv/marketplace`, `/pv/settings`, `/pv/apps/:appId/:tabId` | `src/pages/provider/ProviderApp.tsx` |
| Teacher | `/t/today`, `/t/my-classes`, `/t/attendance`, `/t/health`, `/t/transport`, `/t/lessons`, `/t/assignments`, `/t/gradebook`, `/t/exams`, `/t/messages`, `/t/announce`, `/t/behavior`, `/t/meetings`, `/t/reports`, `/t/concierge`, `/t/profile`, `/t/support`, `/t/portfolios`, `/t/polls`, `/t/seating`, `/t/apps/:appId/:tabId` | `src/pages/teacher/TeacherApp.tsx` |
| Student | `/s/today`, `/s/my-courses`, `/s/assignments`, `/s/grades`, `/s/attendance`, `/s/health`, `/s/transport`, `/s/timetable`, `/s/exams`, `/s/messages`, `/s/announcements`, `/s/library`, `/s/profile`, `/s/support`, `/s/ai-tutor`, `/s/discussions`, `/s/content`, `/s/portfolio`, `/s/standards`, `/s/quizzes`, `/s/career`, `/s/goals`, `/s/collaborate`, `/s/virtual-class`, `/s/apps/:appId/:tabId` | `src/pages/student/StudentApp.tsx` |
| Parent | `/p/dashboard`, `/p/my-children`, `/p/grades`, `/p/attendance`, `/p/assignments`, `/p/exams`, `/p/messages`, `/p/fees`, `/p/announcements`, `/p/profile`, `/p/support`, `/p/safe-arrival`, `/p/conferences`, `/p/forms`, `/p/volunteers`, `/p/transport`, `/p/compare`, `/p/ai-assistant` | `src/pages/parent/ParentApp.tsx` |
| Individual | `/i/home`, `/i/documents`, `/i/assistant`, `/i/billing`, `/i/finance`, `/i/support`, `/i/account`, `/i/apps/:appId/:tabId` | `src/pages/individual/IndividualApp.tsx` |

## Shared Footer App Platform

The shared footer app system is not role-forked. It is implemented through:

- `shared/footer-apps.ts`
- `src/footer-apps/platform.tsx`
- `src/footer-apps/FooterAppsPanel.tsx`
- `src/components/workspace-shell/FooterAppWindows.tsx`
- `backend/routes/footer-apps/create-router.ts`
- `backend/services/footer-apps/index.ts`

Supported app IDs are `media`, `studio`, `market`, `food`, `booking`, `wallet`, `religion`, and `sport`. Individual state is scoped by `individual_account_id`; school roles use `user_id`, `workspace_role`, and `school_id`; provider is detached from school tenancy.

## Development Commands

| Command | Purpose |
| --- | --- |
| `pnpm install` | Install dependencies |
| `pnpm run dev` | Run Express plus Vite middleware |
| `pnpm run build` | Production web build |
| `pnpm run lint` | TypeScript type check |
| `pnpm run db:migrate` | Run Knex migrations |
| `pnpm test` | Vitest suite with single worker |
| `pnpm run verify:all` | Web verification, audits, production runtime audit, mobile checks |

## Current Architecture Risks

- The project has both direct Better-SQLite3 route code and newer Knex-backed helpers. New code should prefer `backend/db-query.ts` or Knex-compatible access when possible.
- Existing audits note uneven data-backed completeness in some admin areas, demo/staged copy outside provider, and mobile not being a full production implementation.
- Route coverage is broad, but feature completeness should be judged only where frontend pages, hooks, backend routes, and tables all exist together.
- Local SQLite is useful for development, but production architecture expects PostgreSQL-compatible query paths.
