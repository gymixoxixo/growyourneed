# EduFlow Pro – Project Guidelines

Full-stack school management ERP: React 18 SPA + Express API + SQLite (Better-SQLite3). Multi-tenant by `school_id` on every table.

## Build & Run

```bash
pnpm run dev          # Start dev server (tsx backend/server.ts → Express + Vite HMR on :5000)
pnpm run build        # Vite production build → dist/
pnpm run lint         # TypeScript type-check (tsc --noEmit)
pnpm run db:migrate   # Run Knex migrations
pnpm run db:rollback  # Rollback last migration
```

Default admin: `admin@school.edu` / `admin123` (auto-seeded on first run).

## Environment Variables

All config in `backend/config.ts` via `dotenv`. Key vars:

| Variable                   | Default                   | Description                                           |
| -------------------------- | ------------------------- | ----------------------------------------------------- |
| `NODE_ENV`                 | `development`             | `production` enables helmet CSP, HSTS, serves `dist/` |
| `PORT`                     | `5000`                    | Express server port                                   |
| `JWT_SECRET`               | `super-secret-key-unsafe` | **MUST** override in production                       |
| `JWT_EXPIRES_IN`           | `7d`                      | Token expiry duration                                 |
| `CORS_ORIGIN`              | `true` (dev)              | Allowed origins                                       |
| `AI_PROVIDER`              | `ollama`                  | `gemini` or `ollama`                                  |
| `GEMINI_API_KEY`           | —                         | Required if `AI_PROVIDER=gemini`                      |
| `OLLAMA_BASE_URL`          | `http://localhost:11434`  | Ollama server URL                                     |
| `OLLAMA_MODEL`             | `llama3`                  | LLM model name                                        |
| `SMTP_HOST/PORT/USER/PASS` | —                         | Email sending (nodemailer)                            |
| `FROM_EMAIL`               | `noreply@school.edu`      | Sender address                                        |
| `API_RATE_LIMIT`           | `500`                     | Max requests per 15 min window                        |
| `AUTH_RATE_LIMIT`          | `20`                      | Max auth attempts per 15 min                          |
| `MAX_UPLOAD_SIZE`          | `10485760`                | Upload limit in bytes (10 MB)                         |

## Architecture

```
backend/             # Express 4 REST API (TypeScript, tsx runner)
  server.ts          # Entry point – mounts 40+ route modules under /api/*
  db.ts              # Better-SQLite3 setup (WAL mode), schema DDL
  middleware/         # auth.ts (JWT protect + RBAC restrictTo), validate.ts (Zod)
  routes/            # One file per module, all follow same pattern
  validations/       # Zod schemas (index.ts)
  utils/             # AppError, catchAsync, Winston logger

src/                 # React 18 SPA (Vite, TypeScript)
  App.tsx            # Auth gate, sidebar layout, nested <Routes>
  main.tsx           # Providers: ErrorBoundary → QueryClient → Router → Toaster
  lib/               # api-client (Axios), query-client (TanStack), i18n (i18next)
  hooks/             # One hook file per module – TanStack Query queries + mutations
  pages/             # One folder per module with sub-routes
  components/        # Shared UI components

docs/                # Architecture, DB schema, API reference, deployment, user guide
```

## Database Tables (Quick Reference)

All tables live in `backend/db.ts`. Every table has `school_id TEXT NOT NULL` for tenant isolation.

**Core:** `users`, `students`, `courses`, `classes`, `grades`, `attendance`, `assignments`, `enrollments`, `schedule`
**Finance:** `invoices`, `payroll`, `budget`, `fee_structures` (if exists)
**HR:** `leave_requests`, `recruitment`
**Admissions:** `inquiries`, `applications`
**Communication:** `messages`, `announcements`, `notifications` (if exists)
**Facilities:** `facilities`, `buildings`, `transportation`, `inventory`
**Credentials:** `certificates`, `certificate_templates`, `badges`
**Strategic:** `objectives`, `kpis`, `milestones`
**System:** `users`, `settings` (key-value per school), `audit_logs`, `invitations`
**Student:** `skills`, `wellness_records`, `study_plans`
**Other:** `custom_reports`, `documents`

Key constraints:

- PKs: `id TEXT PRIMARY KEY` (UUID via `uuidv4()`)
- Status fields: string enums in CHECK constraints (e.g., `'active' | 'inactive'`)
- Foreign keys: `FOREIGN KEY (student_id) REFERENCES students(id)`
- Timestamps: `created_at DATETIME DEFAULT CURRENT_TIMESTAMP`, `updated_at DATETIME DEFAULT CURRENT_TIMESTAMP`

## API Route Map

61 route modules mounted in `backend/server.ts`. Pattern: `app.use("/api/<path>", <router>)`.

| API Path                     | Route File          | DB Table(s)                             |
| ---------------------------- | ------------------- | --------------------------------------- |
| `/api/auth`                  | `auth.ts`           | `users`                                 |
| `/api/users`                 | `users.ts`          | `users`                                 |
| `/api/students`              | `students.ts`       | `students`                              |
| `/api/courses`               | `courses.ts`        | `courses`                               |
| `/api/classes`               | `classes.ts`        | `classes`                               |
| `/api/grades`                | `grades.ts`         | `grades`                                |
| `/api/attendance`            | `attendance.ts`     | `attendance`                            |
| `/api/assignments`           | `assignments.ts`    | `assignments`                           |
| `/api/enrollment`            | `enrollment.ts`     | `enrollments`                           |
| `/api/schedule`              | `schedule.ts`       | `schedule`                              |
| `/api/invoices`              | `invoices.ts`       | `invoices`                              |
| `/api/payroll`               | `payroll.ts`        | `payroll`                               |
| `/api/budget`                | `budget.ts`         | `budget`                                |
| `/api/leave`                 | `leave.ts`          | `leave_requests`                        |
| `/api/recruitment`           | `recruitment.ts`    | `recruitment`                           |
| `/api/inquiries`             | `inquiries.ts`      | `inquiries`                             |
| `/api/applications`          | `applications.ts`   | `applications`                          |
| `/api/documents`             | `documents.ts`      | `documents`                             |
| `/api/messages`              | `messages.ts`       | `messages`                              |
| `/api/announcements`         | `announcements.ts`  | `announcements`                         |
| `/api/facilities`            | `facilities.ts`     | `facilities`                            |
| `/api/buildings`             | `buildings.ts`      | `buildings`                             |
| `/api/transportation`        | `transportation.ts` | `transportation`                        |
| `/api/inventory`             | `inventory.ts`      | `inventory`                             |
| `/api/certificates`          | `certificates.ts`   | `certificates`, `certificate_templates` |
| `/api/badges`                | `badges.ts`         | `badges`                                |
| `/api/objectives`            | `objectives.ts`     | `objectives`                            |
| `/api/kpis`                  | `kpis.ts`           | `kpis`                                  |
| `/api/milestones`            | `milestones.ts`     | `milestones`                            |
| `/api/skills`                | `skills.ts`         | `skills`                                |
| `/api/wellness`              | `wellness.ts`       | `wellness_records`                      |
| `/api/study-plans`           | `studyplans.ts`     | `study_plans`                           |
| `/api/custom-reports`        | `custom-reports.ts` | `custom_reports`                        |
| `/api/invitations`           | `invitations.ts`    | `invitations`                           |
| `/api/all-logs`              | `allLogs.ts`        | `audit_logs`                            |
| `/api/settings/general`      | `general.ts`        | `settings`                              |
| `/api/settings/security`     | `security.ts`       | `settings`                              |
| `/api/settings/localization` | `localization.ts`   | `settings`                              |
| `/api/settings/appearance`   | `appearance.ts`     | `settings`                              |
| `/api/hostel`                | `hostel.ts`         | hostel tables                           |
| `/api/alumni`                | `alumni.ts`         | alumni tables                           |
| `/api/id-cards`              | `id-cards.ts`       | id card tables                          |
| `/api/assets`                | `assets.ts`         | asset tables                            |
| `/api/academic-years`        | `academic-years.ts` | academic year tables                    |
| `/api/exams`                 | `exams.ts`          | exam tables                             |
| `/api/library`               | `library.ts`        | library tables                          |
| `/api/events`                | `events.ts`         | event tables                            |
| `/api/discipline`            | `discipline.ts`     | discipline tables                       |
| `/api/report-cards`          | `report-cards.ts`   | report card tables                      |
| `/api/visitors`              | `visitors.ts`       | visitor tables                          |
| `/api/fee-structures`        | `fee-structures.ts` | fee structure tables                    |
| `/api/timetable`             | `timetable.ts`      | timetable tables                        |
| `/api/health`                | inline in server.ts | — (health check)                        |

Settings sub-routes: `general`, `security`, `localization`, `appearance` all mount under `/api/settings/*`.

---

## Strict Typing Rules (MANDATORY)

**Zero tolerance for lazy types.** Every piece of code must use real, meaningful types.

### Forbidden patterns — NEVER use:

- `any`, `unknown` (as a cop-out), `as any`, `as unknown`
- `// @ts-ignore`, `// @ts-expect-error`
- `Record<string, any>` — define the real shape
- `useState<any[]>` — use `useState<Student[]>` etc.
- `req: any` — use `AuthRequest` (see below)
- Empty interfaces or `{}` as a type
- `void` on data values, `null` without union context

### Required patterns — ALWAYS use:

**Backend `AuthRequest`:**

```typescript
import { Request } from "express";

export interface AuthUser {
  id: string;
  email: string;
  role: "admin" | "teacher" | "student" | "parent" | "staff";
  school_id: string;
  name: string;
}

export interface AuthRequest extends Request {
  user: AuthUser;
}
```

Use `req: AuthRequest` on every route handler instead of `req: any`.

**DB row types:**

```typescript
interface StudentRow {
  id: string;
  name: string;
  email: string;
  school_id: string;
  status: "active" | "inactive" | "graduated";
  // ... every real column
}
const students = db.prepare("SELECT ...").all(sid) as StudentRow[];
```

**Frontend state & props:**

```typescript
interface Student {
  id: string;
  name: string;
  email: string;
  status: string;
}
const [students, setStudents] = useState<Student[]>([]);
```

**API response types:**

```typescript
interface ApiResponse<T> {
  status: "success" | "error";
  data: T;
  message?: string;
}
const { data } = await apiClient.get<ApiResponse<Student[]>>("/students");
```

### No stubs or placeholders

- Every function must have real implementation
- No `TODO`, `FIXME`, or `// implement later`
- No empty catch blocks — handle errors properly
- No unused imports — if imported, it must be used

---

## Key Conventions

### Backend Routes

Every route file follows this pattern:

```typescript
import { Router, Response } from 'express';
import db from '../db';
import { catchAsync } from '../utils/error-handler';
import { protect } from '../middleware/auth';
import { AuthRequest } from '../middleware/auth';
import { v4 as uuidv4 } from 'uuid';

const router = Router();
router.use(protect);  // All routes require auth (except /auth/login)

router.get('/', catchAsync(async (req: AuthRequest, res: Response) => {
  const data = db.prepare('SELECT * FROM table WHERE school_id = ?').all(req.user.school_id) as RowType[];
  res.json({ status: 'success', data });
}));

router.post('/', validate(schema), catchAsync(async (req: AuthRequest, res: Response) => {
  const id = uuidv4();
  db.prepare('INSERT INTO table (..., school_id) VALUES (?, ..., ?)')
    .run(id, ..., req.user.school_id);
  res.status(201).json({ status: 'success', data: { id } });
}));

export default router;
```

- **Always** scope queries by `req.user.school_id` (multi-tenancy)
- Wrap handlers with `catchAsync()` — never use try/catch in routes
- Use `AppError(message, statusCode)` for expected errors
- Use `validate(zodSchema)` middleware for input validation
- Response shape: `{ status: 'success', data }` or `{ status: 'error', message }`
- Use `uuidv4()` for all new record IDs
- Use prepared statements with `db.prepare().run/get/all()`

### Frontend Hooks (Data Layer)

```typescript
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../lib/api-client";

export function useModuleName() {
  return useQuery({
    queryKey: ["module-name"],
    queryFn: async () => {
      const { data } = await apiClient.get("/module-name");
      return data.data; // Unwrap { status, data } envelope
    },
  });
}

export function useCreateModuleName() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateModulePayload) => {
      const { data } = await apiClient.post("/module-name", payload);
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["module-name"] }),
  });
}
```

- Named exports (not default) for hooks
- Query keys are simple `['name']` arrays
- Always invalidate related queries `onSuccess`
- API calls go through `src/lib/api-client.ts` (auto-attaches JWT)

### Frontend Pages & Components

- Default exports for pages
- All user-facing text uses `t('key')` from `useTranslation()` (i18next)
- Icons from `lucide-react` only
- Tailwind CSS utilities; design tokens: `bg-[#4F46E5]` (indigo primary), `bg-[#F4F5F7]` (page bg), `rounded-2xl` / `rounded-[2rem]` (card radius)
- RTL support: use `start-*`/`end-*` instead of `left-*`/`right-*`
- Responsive: mobile-first with `md:` and `lg:` breakpoints
- Sub-routes rendered via nested `<Routes>` inside each page module

### Auth & Authorization

- JWT stored in `localStorage` as `auth_token`
- `protect` middleware validates token, attaches `req.user { id, email, role, school_id }`
- `restrictTo('admin', 'teacher')` for role gating
- Frontend: 401 response → auto-logout via Axios interceptor

### Database

- SQLite via Better-SQLite3 (synchronous API)
- All tables have `school_id` column for tenant isolation
- Primary keys: UUID strings
- Status fields use string enums (e.g., `'paid' | 'pending' | 'overdue'`)

### Error Handling

**Backend:**

- Use `AppError(message, statusCode)` for expected errors — imported from `utils/error-handler`
- Use `catchAsync()` wrapper on all route handlers — **never** use raw try/catch in routes
- `errorHandler` middleware (last in chain) catches all thrown/next'd errors
- Error response shape: `{ status: 'error', message, requestId, stack? }`
- Common status codes: `400` (bad input), `401` (not authenticated), `403` (forbidden role), `404` (not found), `409` (conflict/duplicate)

**Frontend:**

- `ErrorBoundary` wraps the entire app (catches React render errors)
- `ErrorState` component for query error UI states
- TanStack Query `retry: 1` — single retry then surface error
- Axios interceptor handles 401 → auto-logout; other errors bubble to components
- Use `react-hot-toast` for user-facing success/error messages: `toast.success()`, `toast.error()`

### File Naming Conventions

| Type                 | Convention          | Example                                     |
| -------------------- | ------------------- | ------------------------------------------- |
| Backend route        | kebab-case `.ts`    | `fee-structures.ts`, `academic-years.ts`    |
| Backend utility      | camelCase `.ts`     | `error-handler.ts`, `text-extractor.ts`     |
| Frontend page folder | PascalCase          | `src/pages/Finance/`, `src/pages/AdminOps/` |
| Frontend component   | PascalCase `.tsx`   | `ConfirmModal.tsx`, `ErrorBoundary.tsx`     |
| Frontend hook        | camelCase `use*.ts` | `useStudents.ts`, `useInvoices.ts`          |
| Frontend lib         | kebab-case `.ts`    | `api-client.ts`, `query-client.ts`          |
| i18n keys            | nested dot notation | `t('finance.budget_overview')`              |

### Component Patterns

**Page index (module entry point):**
Every page folder has an `index.tsx` that uses `useLocation()` to derive the active sub-page from the URL slug, with a `componentMap` object mapping slugs to lazy-loaded components.

```typescript
const componentMap: Record<string, React.ComponentType> = {
  overview: OverviewComponent,
  schedule: ScheduleComponent,
  // ... every sub-page
};

export default function ModulePage() {
  const location = useLocation();
  const slug = location.pathname.split('/').pop() || 'overview';
  const ActiveComponent = componentMap[slug] || componentMap.overview;
  return <ActiveComponent />;
}
```

**Data tables:**

- Use `<table>` with Tailwind styling, not third-party table libraries
- Always show loading skeleton or spinner during query fetches
- Empty state with descriptive message and action button
- Pagination via query params when > 50 rows

**Forms:**

- Use `react-hook-form` with `@hookform/resolvers` (Zod schemas)
- All labels use `t()` for i18n
- Submit buttons show loading spinner during mutation

**Modals:**

- Use shared `ConfirmModal` for delete/destructive actions
- Modal state managed via `useState<boolean>` in parent component
- Always provide cancel action

### Sidebar & Navigation Structure

The sidebar in `App.tsx` has these top-level sections, each with sub-pages:

- **Dashboard** → overview, realtime, analytics
- **Platform Core** → auth, profiles, campuses, notifications, audit, media, support
- **Finance** → budget, invoices, payroll, reports, fee-structures
- **HR & Staff** → directory, attendance, leave, recruitment
- **Admissions** → inquiries, applicants, guardians, stages, interviews, documents, decisions, enrollment, seats
- **Concierge AI** → chat, training
- **Student Portal** → academics, courses, grades, schedule, classes, assignments, grading, skills, wellness, studyplans, communication
- **Teacher Cockpit** → messages, certificates, verification
- **Credentials** → badges, approvals
- **Strategic Goals** → objectives, kpis, progress, milestones
- **Activity Logs** → allLogs, recent, filter, export
- **Settings** → general, security, data, localization, appearance
- **Exams** → results, report-cards
- **Library** → books, lending
- **School Life** → calendar, discipline, visitors, substitutions, timetable
- **Notifications** → bulk-notifications
- **Hostel** → rooms, allocations
- **Forms** → custom-forms
- **Alumni** → alumni
- **ID Cards** → id-cards
- **Assets** → assets
- **Academic Years** → years, rollover

### Tech Stack Reference

| Layer              | Technology                               | Config                                          |
| ------------------ | ---------------------------------------- | ----------------------------------------------- |
| Package manager    | pnpm                                     | `pnpm-lock.yaml`                                |
| Frontend framework | React 18.3                               | `src/main.tsx`                                  |
| Build tool         | Vite 5                                   | `vite.config.ts`                                |
| Styling            | Tailwind CSS 4 (via `@tailwindcss/vite`) | `src/index.css`                                 |
| State/data         | TanStack Query 5                         | `src/lib/query-client.ts` (5min stale, 1 retry) |
| Forms              | react-hook-form + Zod                    | `@hookform/resolvers`                           |
| i18n               | i18next + react-i18next                  | `src/lib/i18n.ts` (en, es, ar)                  |
| Icons              | lucide-react 0.412                       | **Only** icon library                           |
| Animation          | motion (Framer Motion)                   | `motion` package                                |
| Charts             | recharts 2.12                            | Used in dashboard/analytics                     |
| Routing            | react-router-dom 6                       | Nested `<Routes>` in each page                  |
| HTTP client        | axios                                    | `src/lib/api-client.ts` (auto JWT, refresh)     |
| Toasts             | react-hot-toast                          | `<Toaster>` in `main.tsx`                       |
| Backend runtime    | tsx (TypeScript executor)                | `pnpm run dev`                                  |
| Web framework      | Express 4                                | `backend/server.ts`                             |
| Database           | Better-SQLite3 (WAL mode)                | `backend/db.ts` → `school.db`                   |
| Auth               | jsonwebtoken + bcryptjs                  | JWT in `localStorage`                           |
| Validation         | Zod                                      | `backend/validations/index.ts`                  |
| Logging            | Winston                                  | `backend/utils/logger.ts`                       |
| File upload        | Multer                                   | `backend/middleware/upload.ts`                  |
| Real-time          | Socket.IO                                | `backend/socket.ts`                             |
| AI                 | Gemini / Ollama                          | `backend/config.ts` → `AI_PROVIDER`             |
| Email              | Nodemailer                               | `backend/utils/email.ts`                        |

## Pitfalls

- The JWT secret defaults to a hardcoded value in dev — **never deploy without setting `JWT_SECRET` env var**
- i18n translations for Spanish are incomplete (~60% coverage)
- Spanish i18n translations for other languages are incomplete

## Documentation

See [docs/](docs/) for detailed references:

- [ARCHITECTURE.md](docs/ARCHITECTURE.md) – System design & multi-tenancy model
- [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) – Full table definitions
- [API_REFERENCE.md](docs/API_REFERENCE.md) – Endpoint catalog
- [DEPLOYMENT.md](docs/DEPLOYMENT.md) – Deployment guide
- [GAP_ANALYSIS.md](GAP_ANALYSIS.md) – Feature status & roadmap
