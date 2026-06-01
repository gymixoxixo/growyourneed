# Repository Guidelines

## Project Structure & Module Organization
EduFlow Pro is a multi-tenant, full-stack school management ERP.

- **`backend/`**: Express API (TypeScript).
  - **`routes/`**: Scoped by `school_id` for multi-tenancy. Uses `catchAsync` for error handling.
  - **`db.ts`**: Better-SQLite3 local dev database. PostgreSQL in production.
  - **`validations/`**: Centralized Zod schemas.
- **`src/`**: React 18 SPA (Vite).
  - **`hooks/`**: TanStack Query for data fetching/mutations.
  - **`lib/api-client.ts`**: Axios with JWT interceptors.
- **`shared/`**: Common types/logic between frontend and backend.
- **`docs/`**: Detailed architecture and schema documentation.

Multi-tenancy is enforced via `school_id` on all tables. Direct self-service customers have `school_id = NULL` and an `individual_account_id`.

## Build, Test, and Development Commands
- **Install dependencies**: `pnpm install`
- **Development server**: `pnpm run dev` (Express + Vite HMR)
- **Production build**: `pnpm run build`
- **Type-check**: `pnpm run lint`
- **Database migrations**: `pnpm run db:migrate`
- **Run all tests**: `pnpm test`
- **Verify all**: `pnpm run verify:all` (lint + audit + test + build)

## Coding Style & Naming Conventions
- **Strict Typing**: Zero tolerance for `any` or `@ts-ignore`. Use real types (e.g., `AuthRequest`, `StudentRow`).
- **Backend Patterns**:
  - Always wrap routes in `catchAsync()`.
  - Use `protect` middleware for JWT validation.
  - Scope all queries by `req.user.school_id`.
  - Response format: `{ status: 'success', data }` or `{ status: 'error', message }`.
- **Frontend Patterns**:
  - Use TanStack Query hooks (e.g., `useQuery`, `useMutation`).
  - Use `lucide-react` for icons.
  - Tailwind CSS for styling: use `start-*`/`end-*` for RTL support.
  - Internationalization: All text via `t('key')` from `useTranslation()`.

## Testing Guidelines
- **Framework**: Vitest for unit and integration tests.
- **Audit Scripts**: Use `pnpm run audit:*` for specific feature audits (e.g., `audit:provider-types`, `audit:runtime-browser`).
- **Coverage**: No specific coverage tool, but ensure critical logic and API endpoints have tests in `tests/`.

## Commit & Pull Request Guidelines
- Follow standard descriptive commit messages (e.g., `feat: add student enrollment`, `fix: handle 404 in attendance`).
- Currently in early development; preserve clean history.

## Agent Execution Policy
- Treat this repository as a real production-oriented codebase, not a demo or concept prototype.
- Work from the actual existing code only. Do not invent unsupported architecture, backend behavior, API contracts, database shape, env variables, or business rules.
- Do not claim work is complete if wiring, types, routes, handlers, or verification are still missing.
- Preserve correct existing logic. Remove or replace only what is broken, duplicated, unsafe, weak, or incomplete.
- Do not simplify by deleting real functionality unless the change explicitly requires it.

## Implementation Constraints
- Do not use `any`, `as any`, fake placeholder logic, fake loading timers, fake success states, mock business data, or decorative filler code.
- Do not add `TODO` or `FIXME` comments instead of real implementation.
- Do not leave partial wiring, orphaned code paths, dead code, or silent fallback hacks.
- Do not swallow failures with empty catches or hidden no-op returns.
- Keep code fully typed, internally consistent, production-safe, and integrated with the current project structure.
- Use the existing naming conventions, file organization, hooks, utilities, route patterns, and response shapes unless a real change is necessary.

## UI and Frontend Expectations
- Keep empty, loading, error, and success states truthful to real application state.
- Keep responsive behavior realistic, layout stable, and accessibility sane.
- Avoid unnecessary re-renders, broken conditional class logic, and visual-only code with no functional meaning.
- Do not add frontend flows that depend on backend behavior that does not actually exist in this repository.
- Footer app identity icons are an explicit exception to the normal icon rule: the footer dock/window/header uses the custom illustrated SVG set in `src/footer-apps/icons.tsx`, while subnav tabs and general shell actions still use `lucide-react`.

## Footer App Platform
- The footer is a shared multi-role app platform, not an individual-only shortcut bar.
- Supported roles are `individual`, `provider`, `teacher`, `student`, and school `admin`.
- Supported app ids are `media`, `studio`, `market`, `food`, `booking`, `wallet`, `religion`, and `sport`.
- The shared platform entry points are:
  - `src/footer-apps/platform.tsx`
  - `src/footer-apps/FooterAppsPanel.tsx`
  - `src/components/workspace-shell/FooterAppWindows.tsx`
  - `shared/footer-apps.ts`
  - `backend/routes/footer-apps/create-router.ts`
  - `backend/services/footer-apps/index.ts`
- Do not fork the footer app system per role. Extend the shared platform and keep role-specific code limited to shell integration and auth/context resolution.
- Footer app routes must stay route-backed:
  - `Individual`: `/i/apps/:appId/:tabId`
  - `Provider`: `/pv/apps/:appId/:tabId`
  - `Teacher`: `/t/apps/:appId/:tabId`
  - `Student`: `/s/apps/:appId/:tabId`
  - `Admin`: `/admin/apps/:appId/:tabId`
- Footer app APIs must use the shared routers and response shape:
  - `/api/individual/apps/:appId`
  - `/api/provider/apps/:appId`
  - `/api/teacher/apps/:appId`
  - `/api/student/apps/:appId`
  - `/api/admin/apps/:appId`
- Footer app state is tenant-sensitive:
  - `individual` state is stored by `individual_account_id`
  - non-individual state is stored by `user_id` + `workspace_role`
  - school roles remain scoped by `school_id`
  - provider stays detached from school tenancy
- Footer app providers must use the shared `FOOTER_<APP>_*` env surface in `backend/config.ts`. Legacy `INDIVIDUAL_<APP>_*` aliases may be read for backward compatibility, but new work should document and prefer the shared names.
- When a footer provider is disabled or unconfigured, show truthful unavailable state. Do not invent fake products, media, bookings, sports data, or religion content.
- `wallet` is hybrid and must preserve real internal billing/finance data while allowing external provider enrichment.
- The footer window supports `settings`, `maximize`, `minimize`, and `close`. Keep those controls functional when editing the shared frame.
- Use `docs/FOOTER_APPS.md` as the primary repo guide before changing footer routes, tabs, state, providers, or shell integration.

## Constants and Configuration Expectations
- When editing route maps, config arrays, tokens, or option lists, remove duplicates and weak values while preserving the real export shape.
- Do not fabricate configuration just to satisfy a hypothetical future use case.

## Blocking Rule
- If a task cannot be completed safely from the available repository context, state exactly what is missing.
- Only ask for the minimum missing file, API contract, type, route, dependency, or business rule needed to continue.
- Do not guess and disguise the guess as a finished implementation.
