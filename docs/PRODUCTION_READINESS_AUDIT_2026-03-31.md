# Production Readiness Audit — March 31, 2026

This document is the truthful backlog and status snapshot after the provider-first production hardening pass.

## What Is Production-Ready Now

### Provider console

- Provider API routes now use Zod-backed request validation across overview, schools, clients, individuals, billing, broadcasts, support, compliance, marketplace, analytics, growth, and settings.
- Provider contracts are centralized in `shared/provider.ts` and consumed by the frontend through `src/types/provider.ts`.
- Provider settings now expose real integration health, per-integration live tests, and a readiness report:
  - `GET /api/provider/settings/integrations/health`
  - `POST /api/provider/settings/integrations/:key/test`
  - `GET /api/health/ready`
- Provider UI subroutes no longer collapse into a single generic panel. The audited `/pv/*` surface now renders route-specific views across overview, schools, clients, billing, growth, analytics, broadcasts, support, compliance, marketplace, and settings.
- Provider verification is now deeper than a route smoke test:
  - `tests/provider-console.test.ts`
  - `tests/provider-browser-audit.ts`
  - `scripts/verify-provider-types.ts`

### Production baseline enforcement

- Production config now fails fast unless PostgreSQL, Redis, S3-compatible object storage, SMTP, Stripe, and Sentry are configured.
- Runtime readiness and provider integration health now expose truthful degraded states instead of silently pretending production is healthy.

## Critical Remaining Gaps Outside Provider

### P1: Navigation still exposes "coming soon" affordances in non-provider shells

These areas still advertise unfinished user-facing routes and should not be presented as fully complete:

- `src/App.tsx`
- `src/pages/teacher/TeacherApp.tsx`
- `src/pages/student/StudentApp.tsx`
- `src/pages/admin-school/StudentPortal/Communication/index.tsx`

Impact:

- Users can see disabled or not-yet-shipped functionality in otherwise production-looking navigation.
- This is a product-completeness gap, not a provider-console bug.

### P1: Security sessions endpoint is still an approximation, not a true live session registry

- `backend/routes/security.ts` returns "active sessions" by deriving recent `LOGIN` audit rows.

Impact:

- The endpoint does not represent revocable, currently active server sessions.
- This is acceptable for basic visibility, but not for enterprise-grade session governance or incident response.

### P1: Documentation still has broader SQLite-era drift outside the two corrected top-level docs

The headline architecture and deployment guides now describe the enterprise production baseline, but deeper docs still reflect the older SQLite-first deployment story:

- `docs/DATABASE_SCHEMA.md`
- `docs/INDIVIDUAL_DASHBOARD.md`

Impact:

- Engineers can still infer that SQLite is the production target from secondary docs.
- This is documentation debt, not a runtime defect.

## Medium-Severity Product Debt

### P2: Some empty-state copy outside provider still reads like staged demo copy

Examples:

- `src/components/individual/TicketList.tsx`
- `src/components/individual/InvoiceList.tsx`

Impact:

- These are not broken flows, but the copy still reads more like a future promise than a polished production empty state.

### P2: Several role surfaces remain broad and feature-rich, but not yet audited to the provider level

The provider area now has stricter verification than the other shells. Equivalent completion work has not yet been done across:

- school admin
- teacher
- student
- parent
- individual

Impact:

- These areas may work well in practice, but they are not yet backed by the same route-specific, contract-specific completion pass that provider now has.

## Honest Scope Boundary

This pass makes the provider surface materially more production-ready and upgrades the production infrastructure baseline. It does **not** honestly justify claiming that every non-provider workflow in the application is fully complete.

The most accurate statement today is:

- provider: production-hardened and explicitly verified
- runtime baseline: production-enforced
- whole product: still needs additional completion passes for non-provider navigation, session governance, and deeper cross-role UX audits
