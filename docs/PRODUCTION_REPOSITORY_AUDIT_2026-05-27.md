# Production Repository Audit - 2026-05-27

This report is a verify-first production audit of the current working tree. It preserves all existing work and records stale or risky files as findings instead of deleting them.

## May 28 Addendum - Backend Hardening And Release Triage

Status after the strict backend hardening pass:

- Backend strictness findings are resolved for the audited hotspots. Typed CSV rows and generic CSV generation now live in `backend/workers/export-worker.ts:38`, plugin listing returns `PluginListItem[]` in `backend/services/plugin-manager.ts:26`, and `unknown` error handling is centralized in `backend/utils/error-details.ts:1`.
- `z.any()` was removed from the custom-form route contract. Structured form fields and JSON-safe answer values are validated in `backend/validations/index.ts:1042` and covered by `tests/custom-form-validation.test.ts:23`.
- Dynamic sorting and broad row selection were hardened in the audited routes. Evidence includes `backend/routes/users.ts:35`, `backend/routes/individual/finance-lib.ts:541`, `backend/routes/custom-reports.ts:155`, `backend/routes/webhooks.ts:18`, `backend/routes/user-preferences.ts:10`, `backend/routes/saas-admin.ts:52`, and `backend/utils/vector-engine.ts:41`.
- The export worker no longer silently swallows audit-log insert failures; it logs them at `backend/workers/export-worker.ts:133` while preserving non-fatal email behavior.
- Local SQLite schema drift for positive discipline records is guarded by `backend/db.ts:2712`; this keeps parent behavior summaries compatible with the current route and tests.
- Required verification after this hardening pass is green: `pnpm run lint`, `pnpm exec vitest run --maxWorkers=1 --minWorkers=1` (`20` files, `134` tests), `pnpm run agent:route-audit`, and `pnpm run audit:provider-types`.
- Default `pnpm test` was run on May 28 using the previous parallel Vitest script and failed with `4` failed files, `9` failed tests, `16` passed files, and `125` passed tests. The failure pattern was SQLite lock contention during parallel individual workspace provisioning and registration.
- Remediation: `pnpm test` now runs the reliable serial worker gate (`vitest run --maxWorkers=1 --minWorkers=1`). Raw parallel Vitest remains available as `pnpm run test:parallel` for diagnosing the known SQLite concurrency issue.

Current release-triage snapshot:

- Tracked drift is now `182` files changed with `23,728` insertions and `11,192` deletions.
- Untracked inventory is now `234` files: `uploads` 91, `src` 68, `backend` 41, `tests` 15, `scripts` 8, `shared` 5, `docs` 4, and 2 root-level files.
- Release slices to review without deleting: backend runtime/schema/security; provider console; individual finance; shared footer apps; parent dashboard/events/behavior; tests and browser audits; docs/deployment; mobile; local uploads/artifacts.
- Recommended next code-bearing slice: reconcile schema truth between `backend/db.ts`, Knex migrations `003` through `009`, and production docs before adding more feature surface.

## Executive Risk Summary

### P0 - Verification Blockers

- Resolved during this pass: `tests/server-health.test.ts` no longer imports the full server under incomplete production env. The mounted health route now runs under `NODE_ENV=test`, and production fail-fast is preserved by a separate guard assertion.
  - Evidence: `tests/server-health.test.ts:75`, `tests/server-health.test.ts:95`, `backend/config.ts:102`, `backend/config.ts:170`.
- Current status after repair: no remaining P0 verification blocker in the required gates.

### P1 - Release Readiness Risks

- The working tree is too large to treat as release-clean without review: `182` tracked files changed, `23,728` insertions, `11,192` deletions, and `234` untracked files. Four tracked provider hook files are deleted: `src/hooks/provider/useProviderAnalytics.ts`, `useProviderBilling.ts`, `useProviderSchools.ts`, and `useProviderStats.ts`.
- Local data readiness is thin relative to the product surface: `school.db` has `166` tables, `48` non-empty tables, `118` empty tables, and `7,486` total rows.
- Mobile is not production-implemented: `mobile/App.tsx:7` still renders the default Expo starter text.
- Strict typing debt identified in the first audit is resolved for the audited backend hotspots. Remaining static scan hits are documentation examples or intentional table-allowlisted exports.
- SQL hardening identified in the first audit is resolved for the audited route paths. Remaining `SELECT *` hits are `backend/routes/data.ts` backup/export exceptions that are already table allowlist-backed and explicitly documented.
- Demo credentials are seeded and exposed in docs/UI. Values are intentionally redacted here.
  - Evidence: `backend/db.ts:18`, `backend/db.ts:19`, `backend/db.ts:27`, `backend/db.ts:28`, `backend/db.ts:39`, `backend/routes/auth.ts:188`, `backend/routes/auth.ts:189`, `docs/API_REFERENCE.md:73`, `docs/DEPLOYMENT.md:97`, `docs/USER_GUIDE.md:57`, `src/pages/admin-school/Login.tsx:1532`.

### P2 - Product Completeness And Hygiene Risks

- Non-provider surfaces still contain hardcoded or future-facing copy:
  - `src/pages/admin-school/AcademicYears/Years.tsx:329`
  - `src/pages/teacher/Support/HelpCenter/index.tsx:20`
- Docs still drift between SQLite-local and PostgreSQL-production stories:
  - `docs/DATABASE_SCHEMA.md:5`
  - `docs/ARCHITECTURE.md:5`
  - `docs/DEPLOYMENT.md:262`
- Stale or generated artifacts remain and were preserved:
  - `src/hooks/provider copy`
  - `src/pages/provider copy`
  - `backend/routes/custom-reports.ts.bak`
  - `src/icon/report-Q1 Budget Report.csv`

## Verification Status

Required gates after the repair:

| Command | Result |
| --- | --- |
| `pnpm run lint` | Passed |
| `pnpm test` | Passed with serial default gate: 20 files, 134 tests |
| `pnpm run agent:route-audit` | Passed: all 77 navigation entries verified |
| `pnpm run audit:provider-types` | Passed: 35 provider TypeScript files |

Notes:

- Redis is unavailable in local verification and falls back in tests. This is expected in local mode but remains an ops dependency for production.
- A default parallel `pnpm test` run on May 28 failed due SQLite lock contention. The default `pnpm test` script now runs serially; use `pnpm run test:parallel` only to reproduce or diagnose the known parallel-worker issue.

## Current Vs HEAD Drift

Tracked drift:

- `182` tracked files changed.
- `23,728` insertions and `11,192` deletions.
- Large tracked change areas include `backend/server.ts`, `backend/db.ts`, provider pages, parent dashboard, individual assistant, provider console services, tests, docs, and lockfiles.
- Git reports broad LF-to-CRLF warnings across many changed files.

Untracked drift:

| Top-level area | Count |
| --- | ---: |
| `uploads` | 91 |
| `src` | 68 |
| `backend` | 41 |
| `tests` | 15 |
| `scripts` | 8 |
| `shared` | 5 |
| `docs` | 4 |
| Other root files | 2 |

Important untracked implementation surfaces:

- Migrations `003` through `009`.
- Shared footer-app routes and services.
- Individual finance routes, hooks, pages, and tests.
- Plugin infrastructure and queue/worker code.
- Browser audit scripts and role-boundary tests.

## Worktree Release Map

This map classifies current drift into reviewable slices. It does not authorize deletion of any file.

| Slice | Evidence | Release Action |
| --- | --- | --- |
| Backend runtime, schema, auth, security | `43` modified backend files and `41` untracked backend files, including migrations `003` through `009`, health/plugins/footer apps/finance routes, services, queue, and export worker. | Review as one backend platform hardening series; reconcile `backend/db.ts` with Knex migrations before release. |
| Provider console | Modified provider API routes/services plus provider pages and deleted old provider hooks. | Treat deleted hooks as intentional only after replacement provider API contract review; provider type audit currently passes. |
| Individual finance and account workspace | Modified individual pages/hooks plus untracked finance routes, finance hooks, finance pages, and finance tests. | Review as a data-backed vertical; keep finance API, hooks, and pages in the same release slice. |
| Shared footer apps | Untracked `shared`, backend footer-app routes/services, frontend footer-app platform/hooks/components, and footer app tests/docs. | Review as shared multi-role platform work; do not fork per role. |
| Parent dashboard, behavior, events, messages | Modified parent app/dashboard/messages plus untracked parent behavior/events route and hooks. | Keep parent UI, API, and dashboard tests together. |
| Tests and audit scripts | `9` modified tracked test files, `15` untracked tests, and `8` untracked scripts. | Preserve as verification assets; classify browser audits separately from unit/integration tests. |
| Docs and deployment | `5` modified tracked docs and `4` untracked docs, including this report and `docs/FOOTER_APPS.md`. | Refresh after schema truth is reconciled; do not publish raw demo credentials. |
| Mobile | Git reports modified `mobile` submodule/worktree state. | Decide whether mobile is in production scope before attempting verification. |
| Local artifacts and uploads | `91` untracked uploads plus `vite.config.ts.timestamp-1777243909500-9c6c4bbc996f5.mjs`. | Review before delete; classify as fixtures, tenant artifacts, generated local files, or discard candidates. |

## Full-Stack Feature Matrix

| Area | Current Evidence | Main Missing Pieces |
| --- | --- | --- |
| Admin | Routes are covered by the route audit; academic-year page is wired and typecheck passes. | Data-backed completeness is uneven; hardcoded placeholders remain; many admin domain tables are empty. |
| Provider | Provider type audit passes across 35 files; provider API and UI surfaces are heavily implemented. | Four old provider hook files are deleted while replacement provider API surfaces are untracked or modified; release review is required before merge. |
| Teacher | Routes and pages exist; tests include teacher audits. | Support/help copy still refers to future release work; teacher data tables such as lesson plans, reviews, office hours, substitutions, and timetable-related tables are empty. |
| Student | Routes and pages exist; student API audit script exists. | Academic workflow data is mostly absent locally: assignments, attendance, courses, grades, submissions, study plans, and quizzes are empty. |
| Parent | Dashboard type/build blockers were already repaired; parent API audit exists. | Parent workflow tables for absence reports, conferences, permission forms, and PTC scheduling are empty. |
| Individual | Individual API and finance tests exist; finance clients and invoices have local data. | Individual finance operations tables are empty; many individual finance/footer files are untracked and need integration review. |
| Footer Apps | Shared platform files, routes, tests, and docs exist. | State tables are empty: `individual_footer_app_preferences`, `individual_footer_saved_items`, `role_footer_app_preferences`, and `role_footer_saved_items`. |
| Mobile | Expo project exists. | App is still the starter screen at `mobile/App.tsx:7`; mobile product scope is not implemented. |

## Data And Schema Audit

Database inventory from read-only `school.db`:

- Tables: `166`
- Non-empty tables: `48`
- Empty tables: `118`
- Total rows: `7,486`

Top populated tables:

| Table | Rows |
| --- | ---: |
| `analytics_events` | 4,832 |
| `audit_logs` | 798 |
| `session_registry` | 298 |
| `users` | 291 |
| `users_legacy_roles` | 291 |
| `document_chunks` | 203 |
| `chat_messages` | 174 |
| `conversations` | 80 |
| `settings` | 69 |
| `documents` | 67 |
| `notifications` | 54 |
| `search_analytics` | 50 |
| `support_tickets` | 35 |
| `account_billing_events` | 26 |
| `school_billing_events` | 24 |

High-impact empty tables include:

- Academic core: `classes`, `courses`, `assignments`, `attendance`, `grades`, `submissions`, `schedule`, `timetable_slots`.
- Finance/ops: `invoices`, `budget`, `payroll`, `inventory`, `transportation`, `facilities`, `payment_transactions`.
- Parent/teacher/student workflows: `parent_absence_reports`, `conference_bookings`, `permission_forms`, `lesson_plans`, `teacher_reviews`, `study_plans`, `quiz_attempts`.
- Footer apps: `individual_footer_app_preferences`, `individual_footer_saved_items`, `role_footer_app_preferences`, `role_footer_saved_items`.
- Integrations: `webhooks`, `webhook_deliveries`, `oauth_sessions`, `oauth_handoffs`.

Upload inventory:

- `60` Markdown files.
- `28` text files.
- `3` PNG files.
- Most upload files are untracked and should be classified as fixtures, local data, or real tenant artifacts before any cleanup.

Schema drift:

- `backend/db.ts` is still a major SQLite schema source.
- Production docs now describe PostgreSQL and Knex migrations as production baseline, while `docs/DATABASE_SCHEMA.md:5` still presents SQLite as the database model.
- New migrations `003` through `009` are untracked, so production schema truth is not release-stable until those files are reviewed and committed.

## Concrete Findings

### Finding 1 - Server health verification mixed route contract with production config

- Category: build/test reliability.
- Status: repaired.
- Evidence before repair: `tests/server-health.test.ts` imported `backend/server` after setting `NODE_ENV=production`, which triggered `backend/config.ts:170`.
- Repair: route contract now runs under `NODE_ENV=test`, and production fail-fast is asserted separately.
- Acceptance: serial Vitest now passes 20 files and 134 tests.

### Finding 2 - Backend worker/service strict typing debt

- Category: implementation quality.
- Status: repaired in the strict backend hardening pass.
- Evidence after repair: `backend/workers/export-worker.ts:38`, `backend/services/plugin-manager.ts:26`, `backend/services/messaging.ts:519`, `backend/utils/individual-workspace.ts:294`, and `backend/utils/error-details.ts:1`.
- Impact addressed: weak row typing and `catch (err: any)` patterns were replaced by explicit row contracts and safe `unknown` error extraction.
- Acceptance: `pnpm run lint` passes, and the targeted static scan no longer reports audited `any`, `as any`, or `z.any()` backend violations.

### Finding 3 - SQL sorting and broad row selection need allowlist verification

- Category: security/ops risk.
- Status: repaired for audited route paths in the strict backend hardening pass.
- Evidence after repair: `backend/routes/users.ts:35`, `backend/routes/individual/finance-lib.ts:541`, `backend/routes/custom-reports.ts:155`, `backend/routes/webhooks.ts:18`, `backend/routes/user-preferences.ts:10`, `backend/routes/saas-admin.ts:52`, and `backend/utils/vector-engine.ts:41`.
- Impact addressed: dynamic ordering now resolves through closed maps/allowlisted dataset definitions, and broad non-export selects were replaced with explicit projection constants where practical.
- Acceptance: targeted static scan only reports documentation examples and the intentional `backend/routes/data.ts` backup/export exceptions.

### Finding 4 - Local data does not represent most shipped workflow surfaces

- Category: data/schema gap.
- Evidence: `118` of `166` local tables are empty.
- Impact: UI and API routes can pass structural audits while real workflow readiness remains unproven.
- Acceptance criteria: each role workflow has minimal fixtures or seed data that exercise list/detail/create/update/error/empty states.

### Finding 5 - Demo credentials are present in code, docs, and UI

- Category: security/docs risk.
- Evidence: `backend/db.ts:18`, `backend/db.ts:19`, `backend/routes/auth.ts:188`, `backend/routes/auth.ts:189`, `docs/USER_GUIDE.md:57`, `src/pages/admin-school/Login.tsx:1532`.
- Impact: acceptable for local development only if clearly gated and redacted from production-facing docs/UI.
- Acceptance criteria: production mode cannot seed demo accounts; docs and UI label local-only credentials and avoid publishing raw password values in production material.

### Finding 6 - Mobile is not a product implementation

- Category: product completeness.
- Evidence: `mobile/App.tsx:7`.
- Impact: mobile cannot be claimed as complete or production-ready.
- Acceptance criteria: either implement authenticated mobile role flows or explicitly remove mobile from production-complete scope.

### Finding 7 - Non-provider UI still has i18n/copy completeness gaps

- Category: UX/product completeness.
- Evidence: `src/pages/admin-school/AcademicYears/Years.tsx:329`, `src/pages/teacher/Support/HelpCenter/index.tsx:20`.
- Impact: polished production claims are weakened by hardcoded placeholders and future-release copy.
- Acceptance criteria: all touched UI text uses translation keys and truthful present-tense states.

### Finding 8 - Repository hygiene is not release-ready

- Category: repo hygiene.
- Evidence: 234 untracked files, 182 tracked changed files, broad CRLF warnings, 91 untracked uploads, and generated/local artifact candidate `vite.config.ts.timestamp-1777243909500-9c6c4bbc996f5.mjs`.
- Impact: review and release boundaries are hard to reason about.
- Acceptance criteria: classify every untracked file as implementation, fixture, local artifact, or discard candidate; normalize line-ending policy.

### Finding 9 - Default parallel Vitest is not SQLite-safe

- Category: build/test reliability.
- Status: repaired by changing the default full test gate to serial execution.
- Evidence before repair: previous `pnpm test` ran raw `vitest run` and failed with `4` failed files, `9` failed tests, `16` passed files, and `125` passed tests. The root failure pattern was `SqliteError: database is locked` during parallel individual workspace provisioning and registration.
- Repair: `package.json` now maps `pnpm test` to `vitest run --maxWorkers=1 --minWorkers=1` and keeps raw parallel Vitest behind `pnpm run test:parallel`.
- Acceptance: `pnpm test` passes the full `20` file / `134` test suite under the serial default gate.

## Repair Roadmap With Acceptance Criteria

1. Stabilize verification baseline.
   - Done for required gates in this pass.
   - Keep `pnpm run lint`, `pnpm test` as the serial default gate, route audit, and provider type audit green before any next repair slice.

2. Triage worktree drift without deletion.
   - Classify untracked files and stale directories.
   - Keep real functionality; only remove files after explicit review.
   - Acceptance: `git status --short` can be grouped into intentional change sets.

3. Harden backend contracts.
   - Status: done for the audited backend strictness and SQL hotspots.
   - Keep the static scan clean as new backend files are added.
   - Acceptance: targeted scans only report documented examples or intentional table-allowlisted export paths.

4. Reconcile schema truth.
   - Align `backend/db.ts`, Knex migrations, and database docs.
   - Recommended as the next code-bearing production-hardening slice.
   - Acceptance: fresh SQLite dev DB and PostgreSQL migration path produce compatible required tables.

5. Complete role workflows by data-backed verticals.
   - Suggested order: provider, parent, admin academic years, individual finance/footer apps, teacher/student.
   - Acceptance per vertical: route, validation, API response, hook contract, UI states, fixtures, tests.

6. Resolve mobile scope.
   - Either implement a real mobile shell with auth and role routing or mark mobile out of production scope.
   - Acceptance: `pnpm run verify:mobile` is meaningful and passes for the chosen scope.

7. Refresh docs after implementation.
   - Update schema, deployment, API, user guide, footer apps, and readiness docs.
   - Acceptance: docs no longer conflict on SQLite/PostgreSQL production story, and credentials are redacted or local-only.
