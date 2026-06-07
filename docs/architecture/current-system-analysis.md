# Individual Platform Current-System Analysis

Generated: 2026-06-03

This document is the required pre-implementation analysis for the Individual Platform. It describes what is present in the repository now and marks larger requested systems as existing, partial, or missing based on actual files, routes, hooks, shared types, and schema evidence.

## 1. Executive Summary

EduFlow Pro already contains a real individual SaaS surface, but it is not yet a complete AI-powered personal operating system.

Existing individual platform capabilities include:

- Authenticated individual workspace shell under `src/pages/individual/IndividualApp.tsx`.
- Individual backend route island under `backend/routes/individual`.
- Role protection through `protect` and `restrictTo("individual")` in `backend/routes/individual/index.ts`.
- Individual account tenancy through `individual_account_id` with `school_id = NULL` for direct self-service users.
- Pages and hooks for home overview, documents, AI assistant/knowledge, billing/subscription, finance, support, account/security, notifications, global search, and shared footer apps.
- Database support for individual accounts, profiles, documents, conversations, chat messages, training sources/jobs, knowledge graph records, support tickets, notifications, billing records, finance records, audit logs, and footer app state.
- Shared footer app platform integration for `media`, `studio`, `market`, `food`, `booking`, `wallet`, `religion`, and `sport`.

Requested but not fully present yet:

- Digital twin service with scoring and prediction models.
- Dedicated `/services/ai`, `/services/knowledge`, `/services/search`, `/services/analytics`, and `/services/gamification` modules for the individual OS.
- Full goals, habits, courses, learning paths, certificates, communities, XP, badges, challenges, and rewards systems scoped to individual accounts.
- Versioned `/api/v1` and `/api/v2` individual APIs.
- Generated OpenAPI documentation for the individual platform.
- Complete ERD diagrams and admin CRUD/reporting/monitoring compatibility for every requested future entity.
- Verified Lighthouse 95+, API < 200ms, search < 500ms, and full responsive viewport evidence.

## 2. Repository Dependency Map

### Runtime Stack

- Frontend: React 18, Vite, TypeScript, React Router, TanStack Query, Axios, Tailwind CSS, `lucide-react`, i18next.
- Backend: Express, TypeScript, Better-SQLite3 for local runtime, Knex/PostgreSQL migration path for production.
- Shared contracts: `shared/` and `src/types/`.
- Testing and audits: Vitest plus repo audit scripts in `package.json`.
- Realtime and background infrastructure exists in dependencies and backend folders through Socket.io, Redis adapter, BullMQ, workers, queues, and runtime routes, but individual-specific live AI/progress events are only partial.

### Individual Request Flow

1. User enters the workspace through React routes under `/i/...`.
2. `src/pages/individual/IndividualApp.tsx` renders `WorkspaceShell`, right rail, header subnav, search, notifications, footer dock, and nested page routes.
3. Individual pages call hooks in `src/hooks/individual`.
4. Hooks call `src/lib/api-client.ts`, which applies JWT/session handling.
5. Backend requests reach `backend/server.ts`, where `/api/individual` is mounted to `backend/routes/individual`.
6. `backend/routes/individual/index.ts` applies `protect` and `restrictTo("individual")` before mounting overview, billing, subscription, help, finance, and shared footer app routers.
7. Routes read/write Better-SQLite3 through `backend/db.ts` and individual-specific data access helpers such as `backend/routes/individual/finance-lib.ts`.
8. Data is scoped by `req.user.individual_account_id`; individual users are normalized to no school tenancy.

### Shared Footer App Flow

1. Individual footer app config is rendered by `src/pages/individual/footer-apps`.
2. State and app data are loaded through `src/hooks/individual/useIndividual*App.ts` and shared footer hooks.
3. `/api/individual/apps/:appId` reaches `backend/routes/individual/apps/index.ts`.
4. The individual app route uses `backend/routes/footer-apps/create-router.ts`.
5. Shared services in `backend/services/footer-apps` resolve app provider state, saved items, preferences, and wallet internals.
6. Individual footer app state is stored by `individual_account_id`; non-individual footer app state is stored separately by user/workspace role.

## 3. Existing Layouts

### Individual Workspace Shell

Evidence: `src/pages/individual/IndividualApp.tsx`

- Lazy-loads individual page modules for home, documents, assistant, billing, finance, support, and account.
- Uses `WorkspaceShell` from `src/components/workspace-shell`.
- Provides:
  - Header subnavigation.
  - Debounced global search.
  - Notification drawer trigger.
  - Profile dropdown and logout.
  - Right sidebar rail.
  - Footer app dock.
  - Footer app window frame with settings, maximize, minimize, and close controls.

### Individual Page Routes

Evidence: `src/pages/individual/IndividualApp.tsx`

- `/i/home/*`
- `/i/documents/*`
- `/i/assistant/*`
- `/i/billing/*`
- `/i/finance/*`
- `/i/support/*`
- `/i/account/*`
- `/i/apps/:appId`
- `/i/apps/:appId/:tabId`

### Shared Workspace Components

Evidence: `src/components/workspace-shell`

- `WorkspaceShell`
- `RightSidebarRail`
- `ActionToolbar`
- `FooterAppWindowFrame`
- `SubnavTabs`
- `useFooterAppManager`

These are shared workspace primitives, not individual-only forks.

## 4. Existing Components

### Individual Components

Evidence: `src/components/individual`

- `CheckoutCTA.tsx`
- `DataTable.tsx`
- `FormField.tsx`
- `FormSection.tsx`
- `InvoiceList.tsx`
- `PlanCard.tsx`
- `SplitPaneEditor.tsx`
- `TicketList.tsx`
- `Timeline.tsx`

These support billing, support, finance, forms, table presentation, timelines, and editor-style layouts.

### Individual Page Components

Evidence: `src/pages/individual`

- `Home/index.tsx`
- `Documents/index.tsx`
- `Assistant/index.tsx`
- `Billing/index.tsx`
- `Finance/*`
- `Support/index.tsx`
- `Account/index.tsx`
- `IndividualFooterAppsPanel.tsx`
- `footer-apps/*`
- `ui.tsx`

The individual app already has real page surfaces, but there is not yet a single formal individual design token module containing spacing, typography, radius, shadow, animation, and gradient definitions as requested in Phase 2.

## 5. Existing Frontend Hooks And State

Evidence: `src/hooks/individual` and `src/types/individual.ts`

Existing hook domains:

- Account/profile/security: `useIndividualAccount.ts`, `useIndividualSecurity.ts`.
- Overview: `useIndividualOverview.ts`.
- Billing/subscription: `useIndividualBilling.ts`.
- Documents/training/knowledge: `useIndividualDocuments.ts`.
- Assistant/conversations/feedback/knowledge graph: `useIndividualAssistant.ts`.
- Support/help: `useIndividualSupport.ts`, `useIndividualHelp.ts`.
- Notifications: `useIndividualNotifications.ts`.
- Global search: `useIndividualSearch.ts`.
- Finance clients, invoices, templates, import, reports: `useIndividualClients.ts`, `useIndividualInvoices.ts`, `useIndividualFinanceTemplates.ts`, `useIndividualFinanceImport.ts`, `useIndividualFinanceReports.ts`.
- Footer app data and preferences: `useIndividualFooterAppState.ts`, `useIndividualMediaApp.ts`, `useIndividualStudioApp.ts`, `useIndividualMarketApp.ts`, `useIndividualFoodApp.ts`, `useIndividualBookingApp.ts`, `useIndividualWalletApp.ts`, `useIndividualReligionApp.ts`, `useIndividualSportApp.ts`.

State model:

- Server state uses TanStack Query.
- Cache keys are centralized in `individualQueryKeys` in `src/types/individual.ts`.
- Auth/session state comes from `src/lib/auth-session`.
- Page-local UI state is held in React state for subnav, search, profile menu, notification drawer, and footer dock state.
- Footer app preferences and saved items are persisted through backend footer app state services.

Known hook gap:

- `src/hooks/individual/useIndividualOverview.ts` still reads `/individual/overview` without a typed response envelope, unlike most other individual hooks. This is a concrete next hardening candidate.

## 6. Existing Backend APIs

### Individual API Mount

Evidence: `backend/server.ts`, `backend/routes/individual/index.ts`

- `/api/individual` is mounted to `individualRouter`.
- The individual router applies:
  - `protect`
  - `restrictTo("individual")`

Mounted route groups:

- `/api/individual/overview`
- `/api/individual/billing`
- `/api/individual/subscription`
- `/api/individual/help`
- `/api/individual/finance`
- `/api/individual/apps/:appId`

### Overview

Evidence: `backend/routes/individual/overview.ts`

- `GET /api/individual/overview`
- Requires `req.user.individual_account_id`.
- Loads the individual account.
- Counts documents, open support tickets, unread notifications, AI conversations, and training sources.
- Returns recent activity from `audit_logs` scoped by `individual_account_id`.

### Billing And Subscription

Evidence: `backend/routes/individual/billing.ts`, `backend/routes/individual/subscription.ts`

- Billing summary and plan listing.
- Subscription snapshot.
- Checkout session creation.
- Billing portal session creation.
- Provider configuration awareness is present; unavailable paths should stay truthful instead of faking payment behavior.

### Finance

Evidence: `backend/routes/individual/finance.ts`, `backend/routes/individual/finance-lib.ts`

Existing finance API includes:

- Client list/create/detail/update/delete.
- Invoice list/create/detail/update/delete.
- Invoice line item create/update/delete.
- Send invoice workflow.
- Record payment/refund workflow.
- Template list/create/update/delete.
- Client CSV import preview, commit, and history.
- Reports and export.

This is one of the most complete individual platform modules.

### Help And Support

Evidence: `backend/routes/individual/help.ts`, shared support routes/types, `src/hooks/individual/useIndividualSupport.ts`

- Help article retrieval exists.
- Individual support tickets are represented in shared types and frontend hooks.
- Support routes are integrated through global support infrastructure, not only the individual route island.

### Search, Notifications, And Gamification

Evidence: `backend/server.ts`

- `/api/search` is mounted globally and consumed by `useIndividualSearch`.
- `/api/notifications` is mounted globally and consumed by individual notification hooks.
- `/api/gamification` exists globally, but an individual OS XP/badge/challenge integration was not found in the individual shell, individual pages, or individual route island.

## 7. Existing Database Models

Evidence: `backend/db.ts` and `backend/migrations`

### Individual Tenancy

- `users.individual_account_id`
- `individual_accounts`
- `individual_profiles`
- Individual users should have `school_id = NULL`.
- Auth normalization requires individual users to have an `individual_account_id`.

### Individual Content And Knowledge

- `documents.individual_account_id`
- `uploaded_files.individual_account_id`
- `document_chunks.individual_account_id`
- `document_summaries.individual_account_id`
- `training_sources.individual_account_id`
- `training_jobs.individual_account_id`
- `conversations.individual_account_id`
- `chat_messages.individual_account_id`
- `chat_feedback.individual_account_id`
- `knowledge_entities.individual_account_id`
- `entity_relations.individual_account_id`
- `search_analytics.individual_account_id`

### Individual Billing

- `account_billing_events.individual_account_id`
- `billing_customers.individual_account_id`
- `billing_subscriptions.individual_account_id`
- `billing_invoices.individual_account_id`
- `billing_payment_methods.individual_account_id`
- `billing_webhook_events.individual_account_id`

### Individual Finance

- `finance_clients`
- `finance_invoices`
- `finance_invoice_line_items`
- `finance_templates`
- `finance_invoice_payments`
- `finance_invoice_deliveries`
- `finance_client_import_runs`

These records are account-scoped through `individual_account_id`.

### Individual Support, Notifications, Audit

- `support_tickets.individual_account_id`
- `notifications.individual_account_id`
- `audit_logs.individual_account_id`

### Footer App State

- `individual_footer_app_preferences`
- `individual_footer_saved_items`
- `role_footer_app_preferences`
- `role_footer_saved_items`

The shared footer platform has separate persistence paths for individual and school-role workspaces.

### Missing Requested Database Domains

The requested plan lists entities that are not fully present as individual platform domains:

- `goals`
- `habits`
- `collections`
- `courses`
- `learning_paths`
- `certificates`
- `communities`
- `groups`
- `events`
- `ai_memories`
- `ai_recommendations`
- `activities` as a full product domain separate from audit logs
- `achievements`
- `badges`
- `xp_logs`
- `analytics_events`

Some equivalent or adjacent school/global features may exist elsewhere in the repo, but a full individual-account-scoped implementation was not found in the individual platform surface inspected here.

## 8. Existing Permissions And Authentication

Evidence: `backend/middleware/auth.ts`, `backend/routes/individual/index.ts`

- Authentication uses JWT/session middleware through `protect`.
- Authorization uses `restrictTo(...)`.
- Individual routes require `role = "individual"`.
- Individual users must resolve an `individual_account_id`; otherwise access is rejected.
- For individual users, school tenancy is normalized away.
- Backend routes should continue scoping all individual data access by `req.user.individual_account_id`.

Security risks to keep auditing:

- Global routes consumed by the individual UI, such as search, notifications, account, support, upload, and training, must be checked individually for correct `individual_account_id` scoping.
- Any new admin/provider oversight for individual records must not expose cross-account data.
- Future AI/search/vector/analytics systems must avoid mixing school tenancy and individual tenancy.

## 9. Existing UI Patterns

- Icons use `lucide-react`, except footer app identity icons, which are custom SVGs per repo rules.
- Styling uses Tailwind utility classes.
- Shell components are shared and role-aware.
- Individual pages use dashboard-style panels, lists, tabs, forms, tables, empty states, loading states, and error states.
- Internationalization exists through `useTranslation`, but not every visible string in the inspected individual shell is translated yet.
- Responsive behavior exists through Tailwind breakpoints, but no full viewport audit evidence is present for all requested widths.

## 10. Foundation Audit

### Architecture Audit

Status: partial.

The individual platform has a real route island, workspace shell, hooks, shared types, and database tenancy. It does not yet have the full requested personal OS architecture split into dedicated digital twin, AI, knowledge, search, analytics, and gamification services.

### Database Audit

Status: partial.

The database already supports individual accounts, profiles, documents, assistant knowledge, billing, finance, support, notifications, search analytics, audit logs, and footer app state. It does not yet contain the full requested individual domains for goals, habits, learning, communities, AI memories/recommendations, XP, badges, and analytics events.

### Component Audit

Status: partial.

Reusable individual components and page modules exist. A formal individual design system with tokenized spacing, typography, radius, shadows, animations, and gradients is not yet established as a dedicated module.

### Security Audit

Status: partial.

The route island is protected and role-restricted. Individual account scoping exists in schema and route patterns. Global routes used by the individual UI still need continuous endpoint-level checks before claiming complete isolation.

### Performance Audit

Status: not verified.

The app uses lazy page loading and TanStack Query caching. There is no current evidence in this pass of Lighthouse 95+, first load under 2 seconds, API response under 200ms, search under 500ms, no layout shift, or no unnecessary re-renders across all requested breakpoints.

## 11. Phase Gap Matrix

| Phase | Requested Outcome | Current Status | Evidence |
| --- | --- | --- | --- |
| Phase 1 Foundation Audit | Architecture, DB, component, security, performance audit | Partial | This document plus inspected routes/schema/hooks; performance still unverified |
| Phase 2 Design System Upgrade | Single individual design system with tokens | Partial | `src/components/individual`, `src/pages/individual/ui.tsx`; no complete token system |
| Phase 3 Individual OS Core | Full personal OS modules | Partial | Home, documents, assistant, billing, finance, support, account, footer apps exist |
| Phase 4 Digital Twin Engine | Usage/productivity/engagement/learning/habit tracking and predictions | Missing | No individual digital twin service found |
| Phase 5 AI Infrastructure | Chat, memory, recommendations, insights, automation services | Partial | Assistant, conversations, knowledge, training exist; no dedicated complete AI service suite |
| Phase 6 Knowledge Vault | Parsing, OCR, chunking, embeddings, vector search, summaries, flashcards, quizzes, study guides | Partial | Documents, chunks, summaries, training, knowledge graph exist; no full multimedia/OCR/study generator proof |
| Phase 7 Real-Time Systems | WebSockets, notifications, activity, progress, AI events | Partial | Realtime dependencies/routes exist; individual live AI/progress coverage not complete |
| Phase 8 Global Search | Fuzzy/semantic instant search across documents, courses, goals, users, conversations, notes, activities | Partial | `/api/search`, `useIndividualSearch`, `search_analytics`; missing requested entity domains |
| Phase 9 Analytics Platform | Page views, activity, learning, goals, finance, AI, community metrics | Partial | Finance reports and search analytics exist; no complete individual analytics service |
| Phase 10 Gamification Engine | XP, levels, achievements, badges, challenges, rewards, leaderboards | Missing for individual OS | Global gamification route exists; no individual OS integration found |

## 12. Implementation Order Recommended From Current State

1. Harden existing individual contracts before adding new product domains.
2. Fix known hook/API envelope drift such as `useIndividualOverview.ts`.
3. Audit global individual-consumed routes one by one: search, notifications, documents/upload, assistant/training, support, account/security.
4. Add individual design tokens only if they consolidate existing UI patterns without breaking the shared workspace shell.
5. Add missing database domains in small vertical slices, starting with the lowest-risk domain that has a clear UI/API need.
6. For each new domain, implement in strict order: shared types, migration/schema, validations, backend route/service, hook, page/component, tests, docs.
7. Do not create digital twin, AI memory, recommendation, analytics, or gamification tables until their source events, privacy boundaries, and UI behaviors are defined in repo-backed contracts.

## 13. Truthful Current Conclusion

The Individual Platform is a real production-oriented SaaS surface with meaningful full-stack wiring. It is currently strongest in billing, finance, support, documents, assistant/knowledge, account/security, search, notifications, and footer apps.

It is not yet a fully operational AI-powered personal operating system. The next safe production move is to continue hardening the existing individual platform contracts and then add missing domains as complete vertical slices, not broad placeholder scaffolding.
