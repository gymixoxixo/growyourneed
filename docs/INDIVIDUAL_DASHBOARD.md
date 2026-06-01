# Individual Dashboard

> Last updated: April 1, 2026

This document is the implementation reference for the `individual` self-service workspace. It maps the production code in the repo to the architecture, routing, UI system, data contracts, billing model, permissions, and operating rules that power the personal SaaS experience.

---

## 1. Full Application Architecture

The individual workspace uses the same production stack as the school admin suite:

- Frontend: React 18 SPA, React Router, TanStack Query, Tailwind CSS 4, Motion, React Hook Form, Zod
- Backend: Express, Better-SQLite3, JWT auth, Zod validation, Stripe-hosted checkout and billing portal
- Data model: institutions live in `schools`, while direct self-service customers live in `individual_accounts` and `individual_profiles`
- Auth model: self-registration or OAuth creates exactly one personal account and one `individual` user with `school_id = NULL`
- Billing model: Stripe is the payment surface; the app mirrors customer, subscription, invoice, payment method, and webhook state into SQLite for queries and audits

The application is split into four layers:

1. Shared shell and primitives
2. Individual feature modules
3. API and billing services
4. Persistence and seeded platform metadata

### Frontend architecture

- `src/pages/individual/IndividualApp.tsx` owns the workspace shell, route switching, right rail, search, notification drawer, profile controls, and sub-navigation
- `src/components/workspace-shell/*` contains shell-level layout primitives reused by the individual dashboard
- `src/components/individual/*` contains feature-grade cards, tables, forms, timelines, split panes, and billing widgets
- `src/hooks/individual/*` provides TanStack Query hooks for overview, documents, assistant, billing, support, notifications, account security, and help content
- `src/lib/auth-session.tsx` centralizes auth session storage and exposes the shared `AuthSessionProvider`

### Backend architecture

- `backend/routes/auth.ts` handles register, login, profile, stats, password change, and OAuth
- `backend/routes/individual/*` exposes overview, billing, subscription, and help APIs for the individual workspace
- Shared route surfaces such as `/documents`, `/support`, `/notifications`, `/search`, `/training`, `/concierge`, and `/settings/security` are individual-safe through `individual_account_id` ownership scoping
- `backend/routes/billing/stripe-webhook.ts` verifies Stripe signatures and processes webhook events
- `backend/services/billing/*` isolates plan catalog reads, checkout creation, billing portal creation, webhook projection, and mirrored billing queries
- `backend/utils/individual-workspace.ts` provisions a personal tenant, user, welcome notification, audit log, and starter billing event in a single transaction

### Tenant architecture

- `school` tenants represent institution workspaces stored in `schools`
- personal self-service workspaces are account-based and stored in `individual_accounts`
- shared operational tables now support nullable `school_id` plus `individual_account_id` ownership so direct customers do not need a school tenant
- provider reporting filters to institutional tenants so direct customer workspaces do not pollute school metrics

---

## 2. Folder Structure

```text
src/
  components/
    individual/
      CheckoutCTA.tsx
      DataTable.tsx
      FormField.tsx
      FormSection.tsx
      InvoiceList.tsx
      PlanCard.tsx
      SplitPaneEditor.tsx
      TicketList.tsx
      Timeline.tsx
    workspace-shell/
      ActionToolbar.tsx
      RightSidebarRail.tsx
      SubnavTabs.tsx
      WorkspaceShell.tsx
  hooks/
    individual/
      useIndividualAccount.ts
      useIndividualBilling.ts
      useIndividualDocuments.ts
      useIndividualHelp.ts
      useIndividualOverview.ts
  lib/
    auth-session.tsx
  pages/
    individual/
      Account/
      Assistant/
      Billing/
      Documents/
      Home/
      IndividualApp.tsx
      OAuthCallback.tsx
      Support/
      ui.tsx
  types/
    individual.ts

backend/
  routes/
    billing/
      index.ts
      stripe-webhook.ts
    individual/
      billing.ts
      help.ts
      index.ts
      overview.ts
      subscription.ts
  services/
    billing/
      catalog.ts
      checkout.ts
      portal.ts
      projection.ts
      webhooks.ts
  types/
    billing.ts
    db-rows.ts
    individual.ts
  utils/
    individual-workspace.ts

tests/
  auth.test.ts
  billing.test.ts
  individual-api.test.ts
  helpers.ts
```

---

## 3. Route Map

### Frontend route map

| Route | Purpose |
|---|---|
| `/i/home/overview` | Workspace KPI overview |
| `/i/home/activity` | Recent workspace activity |
| `/i/home/notifications` | Personal notifications feed |
| `/i/documents/library` | Searchable document library with editor |
| `/i/documents/uploads` | Quick note creation and knowledge uploads |
| `/i/assistant/chat` | Streaming AI chat and conversation history |
| `/i/assistant/knowledge` | Knowledge operations, sources, jobs, indexed docs |
| `/i/billing/plan` | Plan selection, subscription status, checkout, portal |
| `/i/billing/history` | Invoice and billing event history |
| `/i/support/tickets` | Ticket creation and ticket history |
| `/i/support/help` | Help article library |
| `/i/account/profile` | Profile settings and account stats |
| `/i/account/security` | Password change and auth details |
| `/auth/callback` | OAuth session handoff, redirects `individual` to `/i/home/overview` |

### Route behavior

- Default individual landing route: `/i/home/overview`
- Login redirect: `individual` users are redirected into `/i/*`
- OAuth redirect: new OAuth identities create individual workspaces and land in `/i/home/overview`
- Command palette and global search expose only individual-safe destinations for this role

---

## 4. Page Map

### Home

- `Overview`: KPI cards, membership age, workspace snapshot, quick facts, recent activity preview
- `Activity`: timeline of audit-style workspace events
- `Notifications`: real notification feed with mark-read and mark-all-read actions

### Documents

- `Library`: searchable list of documents, master-detail editor, update and delete actions
- `Uploads`: quick-note form plus file upload flow for knowledge ingestion

### AI Assistant

- `Chat`: streaming concierge chat, saved conversations, file-assisted prompts
- `Knowledge`: manual training source form, training job launch, indexed document list, knowledge stats

### Billing

- `Plan`: live plans, monthly or annual interval switch, checkout CTA, portal CTA, subscription and payment method summary
- `History`: invoice list and account-scoped billing event timeline

### Support

- `Tickets`: validated ticket form plus status table
- `Help`: searchable markdown help article library backed by `help_articles`

### Account

- `Profile`: profile update form, avatar upload, account stats
- `Security`: password change form, active session list, and revoke-session controls

---

## 5. Reusable Component System

### Workspace shell primitives

| Component | Responsibility |
|---|---|
| `WorkspaceShell` | Main chrome, page frame, content slot, right rail support |
| `SubnavTabs` | Top-level section tabs for each page family |
| `ActionToolbar` | Small action strip for search-adjacent quick actions |
| `RightSidebarRail` | Persistent section switcher with accent actions |

### Individual feature primitives

| Component | Responsibility |
|---|---|
| `MetricCard` | KPI display card with icon, value, hint |
| `StatusPill` | Consistent state badge |
| `SectionCard` | Elevated content section container |
| `DataTable` | Typed data grid surface |
| `Timeline` | Ordered activity and billing history feed |
| `SplitPaneEditor` | Two-panel layout for forms or record detail |
| `EmptyState` | Empty-state copy with CTA-ready visual rhythm |
| `PlanCard` | Billing plan card with features and price state |
| `CheckoutCTA` | Checkout and billing-portal action group |
| `FormField` | Shared label, input, error, helper structure |
| `FormSection` | Form grouping with visual framing |
| `InvoiceList` | Invoice table/list surface |
| `TicketList` | Support ticket table/list surface |

The system is intentionally shared: the shell components stabilize the admin-grade frame, while individual components keep forms, tables, and status views visually consistent.

---

## 6. Design Tokens

The semantic design token set lives in `src/index.css` and is exposed as both Tailwind theme values and CSS custom properties.

| Token | Value | Usage |
|---|---|---|
| `canvas` | `#f4f7fb` | Global page background |
| `surface` | `#ffffff` | Primary cards and forms |
| `panel` | `#eef4fb` | Secondary panels and section backdrops |
| `glass` | `rgba(255, 255, 255, 0.68)` | Shell overlays and chrome |
| `brand` | `#2563eb` | Primary action color |
| `ai` | `#0891b2` | AI surfaces and accent states |
| `success` | `#059669` | Positive state |
| `warning` | `#d97706` | Pending and trial state |
| `danger` | `#dc2626` | Destructive or failed state |
| `ink` | `#0f172a` | Main text |
| `muted` | `#64748b` | Supporting text |
| `line` | `rgba(148, 163, 184, 0.22)` | Borders and dividers |
| `focus` | `rgba(37, 99, 235, 0.2)` | Focus ring layer |
| `shadow-glass` | `0 12px 40px rgba(15, 23, 42, 0.08)` | Glass surfaces |
| `shadow-lift` | `0 18px 48px rgba(15, 23, 42, 0.12)` | Elevated cards |
| `radius-card` | `1.5rem` | Major card radius |
| `radius-pill` | `999px` | Pills, chips, rounded actions |
| `blur-glass` | `20px` | Shell blur depth |
| `motion-fast` | `160ms` | Micro interactions |
| `motion-base` | `240ms` | Tabs and page transitions |
| `motion-slow` | `320ms` | Panel reveals |

Typography uses:

- Body: `Inter`
- Headings: `Outfit`

---

## 7. Tailwind Theme Tokens

Tailwind 4 theme tokens are declared via `@theme` in `src/index.css`.

### Token aliases

- `--font-sans`
- `--font-heading`
- `--color-canvas`
- `--color-surface`
- `--color-panel`
- `--color-glass`
- `--color-brand`
- `--color-ai`
- `--color-success`
- `--color-warning`
- `--color-danger`
- `--color-ink`
- `--color-muted`
- `--color-line`
- `--color-focus`
- `--shadow-glass`
- `--shadow-lift`
- `--radius-card`
- `--radius-pill`
- `--blur-glass`
- `--motion-fast`
- `--motion-base`
- `--motion-slow`

### Reusable utility classes

- `.glass-panel`
- `.glass-header`
- `.surface-panel`
- `.rounded-card`
- `.rounded-pill`
- `.shadow-glass`
- `.shadow-lift`
- `.motion-page`
- `.motion-panel`
- `.motion-drawer`
- `.bg-mesh-light`
- `.bg-dot-pattern`
- `.btn-magnetic`
- `.glow-primary`

These utilities are the approved surface language for the individual dashboard.

---

## 8. TypeScript Types

### Shared contracts

- `UserRole` includes `individual`
- `TenantType` is `school | individual`

### Frontend individual contracts

Defined in `src/types/individual.ts`:

- `BillingPlan`
- `BillingInterval`
- `SubscriptionStatus`
- `IndividualWorkspaceSummary`
- `IndividualOverviewData`
- `IndividualUsageSummary`
- `IndividualBillingEvent`
- `BillingPlanSummary`
- `IndividualCustomerSnapshot`
- `IndividualSubscription`
- `IndividualPaymentMethod`
- `IndividualInvoice`
- `IndividualBillingData`
- `IndividualSubscriptionSnapshot`
- `CheckoutSessionRequest`
- `CheckoutSessionResponse`
- `BillingPortalSessionRequest`
- `BillingPortalSessionResponse`
- `HelpArticle`
- `individualQueryKeys`

### Backend individual contracts

Defined in `backend/types/individual.ts`:

- `IndividualWorkspaceRow`
- `IndividualActivityRow`
- `IndividualBillingEventRow`
- `IndividualHelpArticleRow`
- `IndividualSubscriptionSnapshot`

### Backend billing contracts

Defined in `backend/types/billing.ts`:

- `BillingPlanRow`
- `BillingPlanPriceRow`
- `BillingCustomerRow`
- `BillingSubscriptionRow`
- `BillingInvoiceRow`
- `BillingPaymentMethodRow`
- `BillingWebhookEventRow`
- `BillingPlanSummary`
- `BillingPlanPriceSummary`

---

## 9. Database Schema

### Core tenant model

| Table | Purpose |
|---|---|
| `schools` | Tenant source of truth for institutional workspaces |
| `users` | Authenticated identities for provider, school, and individual roles |
| `individual_accounts` | Direct self-service account records |
| `individual_profiles` | Profile metadata for direct self-service accounts |
| `audit_logs` | Cross-cutting activity log |
| `notifications` | User and workspace notices |

### Individual-specific tenancy rules

- `users.role` includes `individual`
- `users.school_id` stays `NULL` for direct self-service customers
- one self-service signup creates:
  - one `individual_accounts` row
  - one `individual_profiles` row
  - one `users` row with `role = 'individual'`
  - one welcome notification
  - audit log entries
  - one starter account billing note

### Billing mirror tables

| Table | Purpose |
|---|---|
| `billing_plans` | Internal catalog of named plans |
| `billing_plan_prices` | Monthly and annual price points with Stripe price IDs |
| `billing_customers` | Mirrored Stripe customer profiles |
| `billing_subscriptions` | Mirrored Stripe subscription state |
| `billing_invoices` | Mirrored Stripe invoices |
| `billing_payment_methods` | Mirrored default and known payment methods |
| `billing_webhook_events` | Raw Stripe webhook events with processing and idempotency state |
| `account_billing_events` | Human-readable billing timeline used in the individual app |

### Help content table

| Table | Purpose |
|---|---|
| `help_articles` | Markdown help content scoped by audience and optionally tenant |

---

## 10. API Route Map

### Authentication

| Method | Endpoint | Notes |
|---|---|---|
| `POST` | `/api/auth/register` | Creates personal account + `individual` user |
| `POST` | `/api/auth/login` | Returns tokens and user |
| `GET` | `/api/auth/me` | Current profile |
| `PATCH` | `/api/auth/me` | Profile update |
| `GET` | `/api/auth/me/stats` | Usage stats |
| `POST` | `/api/auth/change-password` | Password rotation |
| `GET` | `/api/auth/google` | OAuth start |
| `GET` | `/api/auth/microsoft` | OAuth start |

### Individual workspace

| Method | Endpoint | Notes |
|---|---|---|
| `GET` | `/api/individual/overview` | Workspace summary, counts, recent activity |
| `GET` | `/api/individual/billing` | Usage, billing history, payment snapshot, invoices |
| `GET` | `/api/individual/billing/plans` | Catalog of available plans and prices |
| `GET` | `/api/individual/billing/subscription` | Subscription mirror snapshot |
| `POST` | `/api/individual/billing/checkout-session` | Hosted Stripe Checkout session |
| `POST` | `/api/individual/billing/portal-session` | Hosted Stripe Billing Portal session |
| `GET` | `/api/individual/help/articles` | Search and filter individual help articles |

### Shared individual-safe APIs reused by the dashboard

| Area | Endpoints |
|---|---|
| Documents | `/api/documents`, `/api/training/*` |
| Support | `/api/support/tickets` |
| Notifications | `/api/notifications` |
| Search | `/api/search` |
| AI | `/api/concierge/*` |

### Billing webhooks

| Method | Endpoint | Notes |
|---|---|---|
| `POST` | `/api/billing/stripe/webhook` | Verifies signature, stores event, projects Stripe state into app tables |

---

## 11. Permission Matrix

| Capability | individual | admin | teacher | student | parent | provider / super-admin |
|---|---|---|---|---|---|---|
| Self-register | Yes | No | No | No | No | No |
| Own-tenant documents | Yes | No | No | No | No | Inspect only |
| Own billing | Yes | No | No | No | No | Support / inspect |
| Own help center | Yes | No | No | No | No | Inspect only |
| Own support tickets | Yes | No | No | No | No | Inspect only |
| School user management | No | Yes | No | No | No | Platform only |
| Create `individual` via admin users flow | No | No | No | No | No | No |
| SaaS tenant oversight | No | Limited school scope | No | No | No | Yes |

Rules:

- `individual` routes require `protect` plus `restrictTo("individual")`
- school admin flows must not offer `individual` as an invite or create role
- school analytics and tenant lists exclude personal workspaces by default

---

## 12. Motion System

### Duration scale

- Micro feedback: `160ms`
- Page and tab transitions: `240ms`
- Panel reveals: `320ms`
- Drawer spring transitions: `420ms`

### Approved motion zones

- Shell chrome
- Header and tab transitions
- Billing plan emphasis
- Right rail and drawer entry
- AI panel state changes

### Motion rules

- Motion should support hierarchy, not distract from form completion
- CRUD surfaces stay calm
- All transitions must respect `prefers-reduced-motion`

---

## 13. 3D System Usage Rules

The individual dashboard uses perceived depth rather than literal 3D rendering.

Allowed:

- layered glass surfaces
- soft mesh backgrounds
- shadow elevation
- subtle parallax-like depth in shell chrome
- one decorative animated accent per section at most

Not allowed:

- WebGL for CRUD pages
- spinning 3D objects inside forms or tables
- dense neon overload
- motion-heavy backgrounds behind data tables

Design intent:

- futuristic but believable
- premium and calm
- physical without becoming theatrical

---

## 14. Seed Data Structure

### Production seed content

- Billing plans:
  - `starter`
  - `professional`
  - `enterprise`
- Billing prices:
  - monthly and annual variants for each plan
  - Stripe price IDs read from environment variables
- Help articles:
  - uploading knowledge files
  - managing subscriptions
  - using AI over workspace content
  - contacting support

### Provisioned per new individual workspace

- `individual_accounts` row with starter plan
- `individual_profiles` row for preferences and profile state
- `users` row with role `individual`
- welcome notification
- audit log entries
- starter note in `account_billing_events`

### Test seed helpers

- `tests/helpers.ts` includes helpers that provision disposable individual workspaces for API and billing test coverage

---

## 15. Responsive Rules

| Breakpoint | Behavior |
|---|---|
| `sm` | Cards stack, forms collapse to one column, header controls compress |
| `md` | Metrics and forms can split into two columns |
| `lg` | Editors and library views switch to split-pane layouts |
| `xl` | Right rail remains persistently visible and shell spacing opens up |

Rules:

- Dense table views degrade to stacked record cards below `md`
- Primary actions stay visible without horizontal scrolling
- Search, notification, and account controls remain reachable in compact headers

---

## 16. Role-Based Dashboard Definitions

| Role | Dashboard definition |
|---|---|
| `admin` | School operating suite |
| `teacher` | Teaching cockpit |
| `student` | Learner workspace |
| `parent` | Family oversight workspace |
| `individual` | Personal self-service SaaS workspace |
| `provider` / `super-admin` | Platform control plane |

The `individual` dashboard is intentionally consumer-safe: it keeps the flagship shell language without exposing school-ops features.

---

## 17. Real UI Pages

The shipped individual UI is not a mockup. These pages are backed by live routes and hooks:

- `Home`
- `Documents`
- `Assistant`
- `Billing`
- `Support`
- `Account`

Each page includes real loading, error, empty, and success states.

---

## 18. Real Forms and Tables

### Forms

- Profile update form
- Avatar upload form
- Password change form
- Support ticket creation form
- Quick note creation form
- AI training source form
- Stripe checkout and billing portal actions

### Tables and list surfaces

- Invoice list
- Ticket list
- Document list
- Help article library
- Billing history timeline
- Activity timeline
- Conversation history list
- Training job list

Validation stack:

- Client forms use `react-hook-form` and Zod where implemented
- Server writes use Zod validation middleware

---

## 19. Real State Management

### Client state

- local UI state for tabs, search text, selected records, drawers, and streaming text
- auth session state via `AuthSessionProvider`

### Server state

- TanStack Query for all persisted server resources
- targeted invalidation after writes
- non-optimistic billing refresh after checkout and portal flows

### Streaming state

- AI chat uses the existing concierge streaming hook
- streaming deltas are merged into the active assistant message in real time

### Route-driven state

- page families are keyed from `/i/.../...`
- subpage selection comes from the URL, not hidden local state

---

## 20. Production-Grade Notes

The individual dashboard is production-oriented because it includes:

- real tenant provisioning
- real role enforcement
- real persistence
- real Stripe integration points
- mirrored billing state for auditability
- validated forms
- typed API contracts
- non-placeholder navigation
- reusable shell primitives
- test coverage for auth, individual APIs, checkout, portal, webhook processing, and webhook idempotency

### Quality gate

The completion standard for this module is:

- `npm run lint`
- `npm test`
- `npm run build`

If these pass, the individual dashboard is considered code-complete for the current implementation surface.

---

## Related Docs

- `docs/ARCHITECTURE.md`
- `docs/DATABASE_SCHEMA.md`
- `docs/API_REFERENCE.md`
