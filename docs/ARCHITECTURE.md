# Architecture Overview

> Last updated: March 2026

EduFlow Pro is a full-stack, multi-tenant platform built as a React 18 SPA with an Express REST API. The production runtime is designed around PostgreSQL, Redis, object storage, SMTP, Stripe webhooks, and Sentry, while local development can still fall back to Better-SQLite3 and local disk for fast single-machine setup. It serves three operating layers in one product: the provider control plane, school-admin school operations, and an `individual` self-service workspace.

See `docs/INDIVIDUAL_DASHBOARD.md` for the detailed implementation map of the personal SaaS workspace.

---

## Tech Stack

### Frontend

| Technology | Purpose |
|---|---|
| **React 18.3** | Component-based SPA with hooks |
| **Vite 5.3** | Build tool, dev server, HMR |
| **Tailwind CSS 4.2** | Utility-first styling (with `@tailwindcss/vite` plugin) |
| **React Router 6.25** | Client-side routing, nested routes, protected routes |
| **TanStack Query 5.51** | Server-state management, caching, mutations, query invalidation |
| **Axios 1.7** | HTTP client with JWT interceptors |
| **i18next 23 + react-i18next 14** | Internationalization (en, es, fr, ru, ar) with RTL support |
| **Lucide React 0.412** | Icon library (only icon source used) |
| **react-hot-toast 2.4** | Toast notification system |
| **Recharts 2.12** | Charting for dashboard analytics |
| **Motion 11.3** | Animation library |
| **react-markdown 9** | Markdown rendering (AI chat) |
| **react-hook-form 7.52 + @hookform/resolvers 3.9** | Form management with Zod integration |

### Backend

| Technology | Purpose |
|---|---|
| **Node.js + Express 4.19** | REST API server |
| **TypeScript** | Type safety across backend (compiled via `tsx`) |
| **PostgreSQL 16 + `pg`** | Production relational database |
| **Better-SQLite3 12.6** | Local-development fallback database |
| **Redis 5 + BullMQ** | Distributed sessions, queues, and Socket.IO fanout |
| **JSON Web Tokens 9** | Stateless authentication |
| **bcryptjs 2.4** | Password hashing |
| **Zod 3.23** | Runtime request validation (75+ schemas) |
| **Winston 3.13** | Structured logging (file + console) |
| **Morgan 1.10** | HTTP request logging |
| **Helmet 8.1** | Security headers |
| **CORS 2.8** | Cross-origin support |
| **express-rate-limit 8.3** | Rate limiting (general + auth) |
| **Multer** | File upload middleware |
| **uuid 10** | UUID v4 primary keys |
| **Socket.io 4.8** | Real-time WebSocket notifications |
| **AWS S3 compatible storage** | Production file/object storage |
| **Nodemailer** | SMTP transport and delivery verification |
| **Stripe** | Billing, checkout, customer, invoice, and webhook sync |
| **Sentry** | Production error monitoring and alerting |

### AI Integration

| Technology | Purpose |
|---|---|
| **@google/genai 1.45** (Gemini 1.5 Flash) | LLM for Concierge AI |
| **RAG pipeline** | Document ingestion, chunking, keyword-based retrieval |
| **SSE streaming** | Real-time token-by-token AI response rendering |
| **mammoth 1.12** | DOCX text extraction for document ingestion |
| **pdf-parse 2.4** | PDF text extraction for document ingestion |

---

## Architectural Patterns

### Multi-Tenancy

Institutional tenants live in the `schools` table. Direct self-service customers live in `individual_accounts` and `individual_profiles`, with their user row carrying `school_id = NULL` and a populated `individual_account_id`.

Most domain tables contain a `school_id` column. The JWT payload includes the user's `school_id`, and every scoped query resolves against that tenant:

```sql
SELECT * FROM students WHERE school_id = ?
```

This provides logical data isolation without separate databases per tenant. Shared tables that serve both school and direct-individual flows now carry `individual_account_id` as well, so account-owned records do not need a school tenant.

### Runtime Profiles

- Development can run with Better-SQLite3, local uploads, and optional Redis so contributors can boot the app on one machine.
- Production is expected to run with PostgreSQL, Redis, S3-compatible object storage, SMTP, Stripe secrets/webhooks, and Sentry. The runtime now fails fast when those dependencies are missing.

Additional tenancy rules:

- School-managed dashboards operate on `tenant_type = 'school'`
- Self-service personal workspaces scope primarily by `individual_account_id`
- Provider school lists and institutional metrics filter to `tenant_type = 'school'` so direct individual customers do not skew school reporting
- Some legacy migration paths still recognize `tenant_type = 'individual'`, but the canonical direct-consumer model is `users` + `individual_accounts`, not a school tenant

### Role-Based Access Control (RBAC)

Canonical roles: `provider`, `admin`, `teacher`, `student`, `parent`, `individual`

Operating layers:

- `provider` is the platform-owner role. Provider users operate the `/pv/*` console, create schools, provision the first school-admin account, and manage direct individual customers.
- `admin` means school-admin only. School admins belong to one school tenant through `school_id` and can create and manage only `teacher`, `parent`, and `student` users through `/users`.
- `individual` is a direct self-service customer role. Individual users have `school_id = NULL`, are scoped by `individual_account_id`, and land in `/i/*`.

Legacy code paths still mention `staff`, but it is not part of the current school-admin provisioning flow.

Two middleware layers enforce access:
1. **`protect`** — Validates JWT, attaches `req.user { id, email, role, school_id }` to every request
2. **`restrictTo('admin', 'teacher')`** — Allows only specific roles past the middleware

Provider controls are enforced through dedicated platform routes plus `restrictToProvider` and `restrictToSuperAdmin` where required.

### API-First Design

The frontend communicates exclusively through the `/api/*` REST endpoints. The Express server serves both the API and the production React build from `dist/`. In development, Vite HMR middleware is attached to Express.

### Global Error Handling

```
catchAsync(handler) → AppError(message, statusCode) → errorHandler middleware
```

- `catchAsync` wraps every route handler — no try/catch in routes
- `AppError` represents expected errors with HTTP status codes
- The global error handler returns `{ status: 'error', message }` and logs 500s to `error.log`

### Response Envelope

All API responses follow:
```json
{ "status": "success", "data": { ... } }
{ "status": "error", "message": "..." }
```

### Request Validation

Zod schemas are applied via `validate(schema)` middleware. 75+ schemas cover body, query, and params validation. Failed validation returns 400 with structured error messages.

---

## Project Structure

```
growyourneed/
├── backend/                    # Express API (TypeScript, tsx runner)
│   ├── server.ts               # Entry — mounts 78 route modules, middleware stack
│   ├── db.ts                   # Better-SQLite3 setup, 75+ CREATE TABLE DDL, indexes
│   ├── middleware/
│   │   ├── auth.ts             # JWT protect + restrictTo RBAC
│   │   └── validate.ts         # Zod validation middleware
│   ├── routes/                 # 78 route files (one per module)
│   │   ├── auth.ts             # Login, profile, password change
│   │   ├── users.ts            # User CRUD
│   │   ├── students.ts         # Student CRUD
│   │   ├── appearance.ts       # Theme/branding settings (38 keys)
│   │   ├── concierge.ts        # AI chat, RAG, streaming
│   │   └── ...                 # 73 more route files
│   ├── utils/
│   │   ├── error-handler.ts    # AppError, catchAsync, errorHandler
│   │   └── logger.ts           # Winston logger configuration
│   └── validations/
│       └── index.ts            # 75+ Zod schemas
│
├── src/                        # React 18 SPA (Vite, TypeScript)
│   ├── App.tsx                 # Auth gate, sidebar, header, routes, CSS var theming
│   ├── main.tsx                # Providers: ErrorBoundary → QueryClient → Router → Toaster
│   ├── index.css               # Global styles, Tailwind imports
│   ├── components/             # Shared UI components
│   │   ├── ConfirmModal.tsx    # Reusable confirmation dialog
│   │   ├── ErrorBoundary.tsx   # React error boundary
│   │   ├── ErrorState.tsx      # Error state placeholder
│   │   ├── NotificationDrawer.tsx # Notification slide-over panel
│   │   └── Skeleton.tsx        # Loading skeleton component
│   ├── hooks/                  # 59 hook files — TanStack Query queries + mutations
│   │   ├── useSettings.ts      # Appearance, general, security, localization settings
│   │   ├── useStudents.ts      # Student CRUD hooks
│   │   └── ...                 # 57 more hook files
│   ├── lib/
│   │   ├── api-client.ts       # Axios instance (baseURL: /api, JWT interceptor)
│   │   ├── query-client.ts     # TanStack Query config (5min stale, 1 retry)
│   │   └── i18n.ts             # i18next setup (en, es, fr, ru, ar)
│   ├── pages/                  # 25 page modules with sub-routes
│   │   ├── Dashboard/          # Overview, Analytics, Metrics
│   │   ├── AdminOps/           # Users, Announcements, Facilities, Inventory, Transportation, System
│   │   ├── Finance/            # Invoices, Budget, Payroll, Reports, FeeStructures
│   │   ├── HRStaff/            # Directory, Attendance, Leave, Recruitment
│   │   ├── Admissions/         # Inquiries, Applications, Enrollment, Documents
│   │   ├── StudentPortal/      # Academics, Courses, Grades, Schedule, Skills, StudyPlans, Wellness, Communication
│   │   ├── TeacherCockpit/     # Classes, Assignments, Grading, Messages, Timetable
│   │   ├── Credentials/        # Certificates, Badges, Verification, Approvals
│   │   ├── StrategicGoals/     # Objectives, KPIs, Milestones, Progress
│   │   ├── ConciergeAI/        # AI chat with RAG and streaming
│   │   ├── Exams/              # ExamSchedule, ExamResults, ReportCards
│   │   ├── Library/            # Overview, Books, Lending
│   │   ├── SchoolLife/         # Calendar, Discipline, Substitutions, Visitors
│   │   ├── BulkNotifications/  # Bulk SMS/Email notifications
│   │   ├── Hostel/             # Rooms, Allocations
│   │   ├── CustomForms/        # Dynamic form builder
│   │   ├── Alumni/             # Directory, Donations
│   │   ├── IdCards/            # Student ID card generation
│   │   ├── Assets/             # Asset tracking
│   │   ├── AcademicYears/      # Year management, Rollover
│   │   ├── ActivityLogs/       # AllLogs, Recent, Filter, Export
│   │   ├── SettingsPage/       # General, Security, Data, Localization, Appearance
│   │   ├── Login.tsx           # Authentication page
│   │   └── Profile.tsx         # User profile page
│   ├── types/                  # TypeScript type definitions
│   └── utils/                  # Frontend utility functions
│
├── docs/                       # Documentation
├── dist/                       # Production build output (Vite)
├── uploads/                    # File upload storage (logos, documents)
├── school.db                   # SQLite database file
├── package.json                # Dependencies and scripts
├── vite.config.ts              # Vite configuration
├── GAP_ANALYSIS.md             # Feature status and roadmap
└── index.html                  # Vite HTML entry point
```

---

### Individual Workspace Modules

The `individual` self-service workspace adds a dedicated feature slice without forking the app architecture:

```text
src/components/workspace-shell/   # Shared shell primitives used by the individual dashboard
src/components/individual/        # Tables, forms, billing cards, timelines, split panes
src/hooks/individual/             # Overview, billing, help, account, and document hooks
src/pages/individual/             # Home, Documents, Assistant, Billing, Support, Account
src/types/individual.ts           # Frontend individual and billing contracts
src/lib/auth-session.tsx          # Shared session storage/provider for role-aware redirects

backend/routes/individual/        # Overview, billing, subscription, help endpoints
backend/routes/billing/           # Stripe webhook entrypoint
backend/services/billing/         # Catalog, checkout, portal, projection, webhook processing
backend/types/individual.ts       # Backend row and response contracts
backend/types/billing.ts          # Billing mirror table contracts
backend/utils/individual-workspace.ts  # Personal tenant provisioning transaction
```

---

## Data Flow

```
User Action → React Component → TanStack Query Hook → Axios (api-client.ts)
    → Express Route Handler → Zod Validation → Better-SQLite3 Query
    → JSON Response → TanStack Cache Update → React Re-render
```

### Authentication Flow

```
1. POST /api/auth/login { email, password }
2. Server: bcrypt.compare → JWT sign({ id, role, school_id })
3. Client: stores token in localStorage as 'auth_token'
4. Every subsequent request: Axios interceptor adds Authorization: Bearer <token>
5. Server: protect middleware decodes JWT → attaches req.user
6. 401 response → Axios interceptor removes token → redirect to /login
```

### Appearance/Theme Flow

```
1. On app load: GET /api/settings/appearance → applyAppearanceVars() sets CSS variables on :root
2. User changes setting → live preview via local state → CSS vars update instantly
3. User clicks Save → POST /api/settings/appearance → persisted in settings table
4. 38 customizable variables: theme, colors, typography, cards, content text, layout, branding
```

### AI Concierge Flow

```
1. User sends message → POST /api/concierge/chat/stream (SSE)
2. Server: retrieves relevant document chunks via keyword search (RAG)
3. Server: constructs prompt with context → Gemini 1.5 Flash API
4. Server: streams tokens via SSE → client renders in real-time
5. Conversation history persisted in conversations + chat_messages tables
```

---

## Security Measures

| Layer | Implementation |
|---|---|
| **Auth** | JWT with configurable secret and expiry |
| **Passwords** | bcrypt hashing (never stored in plain text) |
| **RBAC** | Role-based middleware on every protected route |
| **Multi-tenancy** | All queries scoped by school_id |
| **Rate limiting** | 15-minute windows, stricter on auth endpoints |
| **Headers** | Helmet (HSTS in production) |
| **CORS** | Configurable origin with credentials |
| **Input validation** | Zod schemas on all write endpoints |
| **File uploads** | Size limits (5MB logos, 2MB favicons, 50MB documents) |
| **Logging** | Winston structured logs + Morgan HTTP logs |
| **Error handling** | No stack traces in production responses |

---

## Internationalization

| Language | Code | Direction | Coverage |
|---|---|---|---|
| English | en | LTR | 100% |
| Spanish | es | LTR | ~80% |
| French | fr | LTR | ~80% |
| Russian | ru | LTR | ~80% |
| Arabic | ar | RTL | ~80% |

RTL support uses `start-*`/`end-*` Tailwind utilities instead of `left-*`/`right-*`. The `dir` attribute is set dynamically based on the active language.
