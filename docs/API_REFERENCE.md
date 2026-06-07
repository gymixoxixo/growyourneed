# API Reference

> Last updated: March 2026

Base URL: `/api`

All protected routes require `Authorization: Bearer <token>` header. Responses follow the envelope: `{ "status": "success", "data": ... }` or `{ "status": "error", "message": "..." }`.

See `docs/INDIVIDUAL_DASHBOARD.md` for the full route and UX map of the `individual` account experience.

---

## Table of Contents

- [Authentication](#authentication)
- [Individual Accounts](#individual-accounts)
- [Billing Webhooks](#billing-webhooks)
- [Users](#users)
- [Students](#students)
- [Admissions](#admissions)
- [Academics](#academics)
- [Schedule & Timetable](#schedule--timetable)
- [Attendance](#attendance)
- [Exams & Results](#exams--results)
- [Grades & Grading](#grades--grading)
- [Report Cards](#report-cards)
- [Finance](#finance)
- [HR & Staff](#hr--staff)
- [Facilities & Operations](#facilities--operations)
- [Communication](#communication)
- [Credentials & Recognition](#credentials--recognition)
- [Strategic Goals](#strategic-goals)
- [Library](#library)
- [School Life](#school-life)
- [Hostel](#hostel)
- [Alumni](#alumni)
- [Custom Forms](#custom-forms)
- [ID Cards](#id-cards)
- [Assets](#assets)
- [Academic Years](#academic-years)
- [Notifications](#notifications)
- [AI Concierge](#ai-concierge)
- [Settings](#settings)
- [Dashboard & Analytics](#dashboard--analytics)
- [Activity Logs](#activity-logs)
- [System & Data](#system--data)
- [Uploads](#uploads)

---

## Authentication

Public auth endpoints also include `POST /auth/register`, which creates one personal individual account and one `individual` user. Request body: `{ "name": string, "email": string, "password": string }`. Response: `201 { status: "success", data: { user_id, school_id: null, individual_account_id, role: "individual" } }`.

Canonical auth boundary:

- `provider` users sign in as platform owners and do not belong to a school tenant
- `admin` means school-admin only
- public signup creates only `individual` accounts
- school-admin user management is limited to school-managed roles

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/login` | No | Login with email + password → returns JWT + user object |
| GET | `/auth/me` | Yes | Get current user profile |
| PATCH | `/auth/me` | Yes | Update profile (name, email, phone) |
| GET | `/auth/me/stats` | Yes | Get user stats (sessions, documents, days active) |
| POST | `/auth/change-password` | Yes | Change password (requires current + new password) |

**Login request:**
```json
POST /api/auth/login
{ "email": "user@example.com", "password": "your-password" }
```

**Login response:**
```json
{
  "status": "success",
  "token": "eyJhbGciOi...",
  "refreshToken": "opaque-refresh-token",
  "user": {
    "id": "...",
    "name": "School Admin",
    "email": "user@example.com",
    "role": "admin",
    "school_id": "school_1"
  }
}
```

Local demo accounts may be seeded for development or browser audits, but raw
demo passwords are intentionally not published in production-facing docs.

---

**Register request:**
```json
POST /api/auth/register
{ "name": "Amina Noor", "email": "amina@example.com", "password": "StrongPassword123!" }
```

**Register response:**
```json
{
  "status": "success",
  "data": {
    "user_id": "uuid",
    "school_id": null,
    "individual_account_id": "uuid",
    "role": "individual"
  }
}
```

---

## Individual Accounts

All routes in this section require an authenticated `individual` user.

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/individual/overview` | Yes | Personal account metrics, membership age, and recent activity |
| GET | `/individual/billing` | Yes | Account usage, billing history, subscription summary, payment method, invoices |
| GET | `/individual/billing/plans` | Yes | Available Starter, Professional, and Enterprise plans |
| GET | `/individual/billing/subscription` | Yes | Billing customer, subscription, payment method, invoice snapshot |
| POST | `/individual/billing/checkout-session` | Yes | Create hosted Stripe Checkout session for a selected price |
| POST | `/individual/billing/portal-session` | Yes | Create hosted Stripe Billing Portal session |
| GET | `/individual/help/articles` | Yes | Search and filter published help articles for `individual` and `all` audiences |

**Checkout request:**
```json
POST /api/individual/billing/checkout-session
{
  "price_id": "starter-monthly",
  "success_path": "/i/billing/plan?checkout=success",
  "cancel_path": "/i/billing/plan?checkout=cancelled"
}
```

**Checkout response:**
```json
{
  "status": "success",
  "data": {
    "id": "cs_test_individual",
    "url": "https://checkout.stripe.com/..."
  }
}
```

The individual dashboard also reuses these authenticated APIs, all scoped by `individual_account_id`:

- `/documents`
- `/training/*`
- `/support/tickets`
- `/notifications`
- `/concierge/*`
- `/search`

---

## Billing Webhooks

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/billing/stripe/webhook` | No | Verify Stripe signature, persist webhook event, and project customer, subscription, invoice, and payment method state into billing mirror tables |

Webhook processing guarantees:

- HMAC signature verification using `stripe-signature`
- raw payload persistence in `billing_webhook_events`
- idempotent processing by `provider_event_id`
- mirrored updates to `billing_customers`, `billing_subscriptions`, `billing_invoices`, and `billing_payment_methods`
- projection into `schools.plan`, `schools.status`, and `school_billing_events` for school customers, plus `individual_accounts.plan`, `individual_accounts.status`, and `account_billing_events` for consumer accounts

---

## Users

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/users` | Yes | List all users for the school |
| GET | `/users/:id` | Yes | Get single user |
| POST | `/users` | Yes | Create user (admin only, school-managed roles only) |
| PUT | `/users/:id` | Yes | Update user |
| DELETE | `/users/:id` | Yes | Delete user |

`/users` is the school-admin user-management surface. `POST /users` and `PUT /users/:id` accept only `teacher`, `parent`, and `student` roles. Provider-created school-admin accounts are provisioned through `/provider/schools`, while direct individual customers come from `POST /auth/register` or `/provider/individuals`.

---

## Students

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/students` | Yes | List all students |
| GET | `/students/:id` | Yes | Get single student |
| POST | `/students` | Yes | Create student |
| PUT | `/students/:id` | Yes | Update student |
| DELETE | `/students/:id` | Yes | Delete student |

---

## Admissions

### Inquiries

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/inquiries` | Yes | List all inquiries |
| GET | `/inquiries/:id` | Yes | Get single inquiry |
| POST | `/inquiries` | Yes | Create inquiry |
| PUT | `/inquiries/:id` | Yes | Update inquiry |
| DELETE | `/inquiries/:id` | Yes | Delete inquiry |

### Applications

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/applications` | Yes | List all applications |
| GET | `/applications/:id` | Yes | Get single application |
| POST | `/applications` | Yes | Create application |
| PUT | `/applications/:id` | Yes | Update application |
| PATCH | `/applications/:id/status` | Yes | Update application status |
| DELETE | `/applications/:id` | Yes | Delete application |

### Enrollment

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/enrollment` | Yes | List all enrollments |
| POST | `/enrollment` | Yes | Create enrollment |
| PUT | `/enrollment/:id` | Yes | Update enrollment |
| DELETE | `/enrollment/:id` | Yes | Delete enrollment |

---

## Academics

### Courses

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/courses` | Yes | List all courses |
| GET | `/courses/:id` | Yes | Get single course |
| POST | `/courses` | Yes | Create course |
| PUT | `/courses/:id` | Yes | Update course |
| DELETE | `/courses/:id` | Yes | Delete course |

### Classes

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/classes` | Yes | List all classes |
| POST | `/classes` | Yes | Create class |
| PUT | `/classes/:id` | Yes | Update class |
| DELETE | `/classes/:id` | Yes | Delete class |

### Assignments

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/assignments` | Yes | List all assignments |
| POST | `/assignments` | Yes | Create assignment |
| PUT | `/assignments/:id` | Yes | Update assignment |
| DELETE | `/assignments/:id` | Yes | Delete assignment |

### Academics (General)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/academics` | Yes | Get academic overview data |

---

## Schedule & Timetable

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/schedule` | Yes | List all schedule entries |
| POST | `/schedule` | Yes | Create schedule entry |
| PUT | `/schedule/:id` | Yes | Update schedule entry |
| DELETE | `/schedule/:id` | Yes | Delete schedule entry |
| GET | `/timetable` | Yes | List timetable slots |
| POST | `/timetable` | Yes | Create timetable slot |
| PUT | `/timetable/:id` | Yes | Update timetable slot |
| DELETE | `/timetable/:id` | Yes | Delete timetable slot |

---

## Attendance

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/attendance` | Yes | List attendance records |
| POST | `/attendance` | Yes | Record attendance |
| PUT | `/attendance/:id` | Yes | Update attendance |
| DELETE | `/attendance/:id` | Yes | Delete attendance record |

---

## Exams & Results

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/exams` | Yes | List all exams |
| GET | `/exams/:id` | Yes | Get single exam |
| POST | `/exams` | Yes | Create exam |
| PUT | `/exams/:id` | Yes | Update exam |
| DELETE | `/exams/:id` | Yes | Delete exam |
| GET | `/exams/:id/results` | Yes | Get results for an exam |
| POST | `/exams/:id/results` | Yes | Submit exam results |
| PUT | `/exams/results/:id` | Yes | Update a result |

---

## Grades & Grading

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/grades` | Yes | List all grades |
| POST | `/grades` | Yes | Record a grade |
| PUT | `/grades/:id` | Yes | Update a grade |
| DELETE | `/grades/:id` | Yes | Delete a grade |
| GET | `/grading` | Yes | List grading records |
| POST | `/grading` | Yes | Bulk submit grades |

---

## Report Cards

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/report-cards` | Yes | List all report cards |
| GET | `/report-cards/:id` | Yes | Get single report card |
| POST | `/report-cards` | Yes | Create report card |
| PUT | `/report-cards/:id` | Yes | Update report card |
| DELETE | `/report-cards/:id` | Yes | Delete report card |

---

## Finance

### Invoices

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/invoices` | Yes | List all invoices |
| GET | `/invoices/:id` | Yes | Get single invoice |
| POST | `/invoices` | Yes | Create invoice |
| PUT | `/invoices/:id` | Yes | Update invoice |
| DELETE | `/invoices/:id` | Yes | Delete invoice |

### Budget

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/budget` | Yes | List all budget entries |
| POST | `/budget` | Yes | Create budget entry |
| PUT | `/budget/:id` | Yes | Update budget |
| DELETE | `/budget/:id` | Yes | Delete budget entry |

### Payroll

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/payroll` | Yes | List payroll records |
| POST | `/payroll` | Yes | Create payroll entry |
| PUT | `/payroll/:id` | Yes | Update payroll |
| DELETE | `/payroll/:id` | Yes | Delete payroll entry |

### Fee Structures

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/fee-structures` | Yes | List fee structures |
| POST | `/fee-structures` | Yes | Create fee structure |
| PUT | `/fee-structures/:id` | Yes | Update fee structure |
| DELETE | `/fee-structures/:id` | Yes | Delete fee structure |

### Reports

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/reports` | Yes | List financial reports |
| POST | `/reports` | Yes | Generate report |

---

## HR & Staff

### Directory

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/directory` | Yes | List all staff members |

### Leave

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/leave` | Yes | List leave requests |
| POST | `/leave` | Yes | Submit leave request |
| PUT | `/leave/:id` | Yes | Update leave request |
| PATCH | `/leave/:id/status` | Yes | Approve/reject leave |
| DELETE | `/leave/:id` | Yes | Delete leave request |

### Recruitment

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/recruitment` | Yes | List job postings |
| POST | `/recruitment` | Yes | Create job posting |
| PUT | `/recruitment/:id` | Yes | Update job posting |
| DELETE | `/recruitment/:id` | Yes | Delete job posting |

### Invitations

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/invitations` | Yes | List all invitations |
| POST | `/invitations` | Yes | Send invitation |
| DELETE | `/invitations/:id` | Yes | Revoke invitation |
| POST | `/invitations/resend-all` | Yes | Resend all pending invitations |

### Training

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/training` | Yes | List training programs |
| POST | `/training` | Yes | Create training program |
| PUT | `/training/:id` | Yes | Update training |
| DELETE | `/training/:id` | Yes | Delete training |

---

## Facilities & Operations

### Buildings

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/buildings` | Yes | List buildings |
| POST | `/buildings` | Yes | Create building |
| PUT | `/buildings/:id` | Yes | Update building |
| DELETE | `/buildings/:id` | Yes | Delete building |

### Facilities

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/facilities` | Yes | List facilities |
| POST | `/facilities` | Yes | Create facility |
| PUT | `/facilities/:id` | Yes | Update facility |
| DELETE | `/facilities/:id` | Yes | Delete facility |

### Transportation

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/transportation` | Yes | List routes |
| POST | `/transportation` | Yes | Create route |
| PUT | `/transportation/:id` | Yes | Update route |
| DELETE | `/transportation/:id` | Yes | Delete route |

### Inventory

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/inventory` | Yes | List items |
| POST | `/inventory` | Yes | Create item |
| PUT | `/inventory/:id` | Yes | Update item |
| DELETE | `/inventory/:id` | Yes | Delete item |

---

## Communication

### Messages

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/messages` | Yes | List messages for current user |
| GET | `/messages/:id` | Yes | Get single message |
| POST | `/messages` | Yes | Send message |
| PATCH | `/messages/:id/read` | Yes | Mark as read |
| DELETE | `/messages/:id` | Yes | Delete message |

### Announcements

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/announcements` | Yes | List announcements |
| POST | `/announcements` | Yes | Create announcement |
| PUT | `/announcements/:id` | Yes | Update announcement |
| DELETE | `/announcements/:id` | Yes | Delete announcement |

---

## Credentials & Recognition

### Certificates

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/certificates` | Yes | List certificates |
| POST | `/certificates` | Yes | Issue certificate |
| PUT | `/certificates/:id` | Yes | Update certificate |
| DELETE | `/certificates/:id` | Yes | Delete certificate |

### Badges

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/badges` | Yes | List badges |
| POST | `/badges` | Yes | Create badge |
| PUT | `/badges/:id` | Yes | Update badge |
| DELETE | `/badges/:id` | Yes | Delete badge |

### Verification

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/verification` | Yes | List verification requests |
| POST | `/verification` | Yes | Submit verification |
| PUT | `/verification/:id` | Yes | Update verification |

### Approvals

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/approvals` | Yes | List pending approvals |
| POST | `/approvals` | Yes | Create approval request |
| PUT | `/approvals/:id` | Yes | Process approval |

### Skills

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/skills` | Yes | List student skills |
| POST | `/skills` | Yes | Add skill |
| PUT | `/skills/:id` | Yes | Update skill |
| DELETE | `/skills/:id` | Yes | Delete skill |

---

## Strategic Goals

### Objectives

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/objectives` | Yes | List objectives |
| POST | `/objectives` | Yes | Create objective |
| PUT | `/objectives/:id` | Yes | Update objective |
| DELETE | `/objectives/:id` | Yes | Delete objective |

### KPIs

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/kpis` | Yes | List KPIs |
| POST | `/kpis` | Yes | Create KPI |
| PUT | `/kpis/:id` | Yes | Update KPI |
| DELETE | `/kpis/:id` | Yes | Delete KPI |

### Milestones

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/milestones` | Yes | List milestones |
| POST | `/milestones` | Yes | Create milestone |
| PUT | `/milestones/:id` | Yes | Update milestone |
| DELETE | `/milestones/:id` | Yes | Delete milestone |

### Progress

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/progress` | Yes | Get objective progress data |

---

## Library

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/library` | Yes | List books / overview |
| GET | `/library/:id` | Yes | Get single book |
| POST | `/library` | Yes | Add book |
| PUT | `/library/:id` | Yes | Update book |
| DELETE | `/library/:id` | Yes | Delete book |
| GET | `/library/transactions` | Yes | List lending transactions |
| POST | `/library/issue` | Yes | Issue book |
| POST | `/library/return/:id` | Yes | Return book |

---

## School Life

### Events

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/events` | Yes | List events |
| POST | `/events` | Yes | Create event |
| PUT | `/events/:id` | Yes | Update event |
| DELETE | `/events/:id` | Yes | Delete event |

### Discipline

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/discipline` | Yes | List discipline records |
| POST | `/discipline` | Yes | Create record |
| PUT | `/discipline/:id` | Yes | Update record |
| DELETE | `/discipline/:id` | Yes | Delete record |

### Visitors

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/visitors` | Yes | List visitors |
| POST | `/visitors` | Yes | Register visitor |
| PUT | `/visitors/:id` | Yes | Update visitor |
| POST | `/visitors/:id/checkout` | Yes | Check out visitor |
| DELETE | `/visitors/:id` | Yes | Delete visitor |

### Substitutions

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/substitutions` | Yes | List substitutions |
| POST | `/substitutions` | Yes | Create substitution |
| PUT | `/substitutions/:id` | Yes | Update substitution |
| DELETE | `/substitutions/:id` | Yes | Delete substitution |

---

## Hostel

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/hostel/rooms` | Yes | List rooms |
| POST | `/hostel/rooms` | Yes | Create room |
| PUT | `/hostel/rooms/:id` | Yes | Update room |
| DELETE | `/hostel/rooms/:id` | Yes | Delete room |
| GET | `/hostel/allocations` | Yes | List allocations |
| POST | `/hostel/allocations` | Yes | Allocate student |
| PUT | `/hostel/allocations/:id` | Yes | Update allocation |
| DELETE | `/hostel/allocations/:id` | Yes | Remove allocation |

---

## Alumni

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/alumni` | Yes | List alumni |
| GET | `/alumni/:id` | Yes | Get single alumni |
| POST | `/alumni` | Yes | Add alumni |
| PUT | `/alumni/:id` | Yes | Update alumni |
| DELETE | `/alumni/:id` | Yes | Delete alumni |
| GET | `/alumni/donations` | Yes | List donations |
| POST | `/alumni/donations` | Yes | Record donation |

---

## Custom Forms

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/custom-forms` | Yes | List forms |
| GET | `/custom-forms/:id` | Yes | Get single form |
| POST | `/custom-forms` | Yes | Create form |
| PUT | `/custom-forms/:id` | Yes | Update form |
| DELETE | `/custom-forms/:id` | Yes | Delete form |

---

## ID Cards

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/id-cards` | Yes | List student ID cards |
| POST | `/id-cards` | Yes | Generate ID card |
| PUT | `/id-cards/:id` | Yes | Update ID card |
| DELETE | `/id-cards/:id` | Yes | Delete ID card |

---

## Assets

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/assets` | Yes | List assets |
| GET | `/assets/:id` | Yes | Get single asset |
| POST | `/assets` | Yes | Create asset |
| PUT | `/assets/:id` | Yes | Update asset |
| DELETE | `/assets/:id` | Yes | Delete asset |

---

## Academic Years

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/academic-years` | Yes | List academic years |
| POST | `/academic-years` | Yes | Create academic year |
| PUT | `/academic-years/:id` | Yes | Update academic year |
| DELETE | `/academic-years/:id` | Yes | Delete academic year |
| POST | `/academic-years/:id/activate` | Yes | Set as current year |
| POST | `/academic-years/:id/rollover` | Yes | Execute year rollover |
| GET | `/academic-years/rollover-logs` | Yes | List rollover history |

---

## Notifications

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/notifications` | Yes | List user notifications |
| PATCH | `/notifications/:id/read` | Yes | Mark notification read |
| PATCH | `/notifications/read-all` | Yes | Mark all as read |
| DELETE | `/notifications/:id` | Yes | Delete notification |

### Bulk Notifications

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/bulk-notifications` | Yes | List campaigns |
| POST | `/bulk-notifications` | Yes | Create campaign |
| POST | `/bulk-notifications/:id/send` | Yes | Execute send |
| DELETE | `/bulk-notifications/:id` | Yes | Delete campaign |

---

## AI Concierge

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/concierge/conversations` | Yes | List user's conversations |
| POST | `/concierge/conversations` | Yes | Create new conversation |
| GET | `/concierge/conversations/:id` | Yes | Get conversation with messages |
| DELETE | `/concierge/conversations/:id` | Yes | Delete conversation |
| POST | `/concierge/chat` | Yes | Send message (non-streaming) |
| POST | `/concierge/chat/stream` | Yes | Send message (SSE streaming) |
| POST | `/concierge/ingest` | Yes | Ingest document for RAG |
| GET | `/concierge/documents` | Yes | List ingested documents |
| DELETE | `/concierge/documents/:id` | Yes | Delete document |
| POST | `/concierge/feedback` | Yes | Submit chat feedback (up/down) |
| GET | `/concierge/training/sources` | Yes | List training sources |
| POST | `/concierge/training/sources` | Yes | Add training source |
| DELETE | `/concierge/training/sources/:id` | Yes | Delete training source |
| POST | `/concierge/training/start` | Yes | Start training job |
| GET | `/concierge/training/status` | Yes | Get training job status |

---

## Settings

### General

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/settings/general` | Yes | Get general settings (school name, email, phone, address, academic year) |
| POST | `/settings/general` | Yes | Save general settings |

### Security

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/settings/security` | Yes | Get security settings |
| POST | `/settings/security` | Yes | Save security settings |

### Appearance

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/settings/appearance` | Yes | Get all 38 appearance settings |
| POST | `/settings/appearance` | Yes | Save appearance settings |
| POST | `/settings/appearance/logo` | Yes | Upload school logo (multipart) |
| DELETE | `/settings/appearance/logo` | Yes | Delete logo |
| POST | `/settings/appearance/favicon` | Yes | Upload favicon (multipart) |
| POST | `/settings/appearance/reset` | Yes | Reset to defaults |

### Localization

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/settings/localization` | Yes | Get localization settings |
| POST | `/settings/localization` | Yes | Save localization settings |

### Data Management

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/data` | Yes | Get data/backup info |
| POST | `/data/backup` | Yes | Create backup |
| POST | `/data/export` | Yes | Export data |

---

## Dashboard & Analytics

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/overview` | Yes | Aggregated dashboard metrics (users, revenue, students, etc.) |
| GET | `/metrics` | Yes | Detailed metrics data |
| GET | `/analytics` | Yes | Analytics data (charts, trends) |

---

## Activity Logs

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/all-logs` | Yes | List all audit logs |
| GET | `/recent` | Yes | Get recent activity |
| GET | `/filter` | Yes | Global search across entities (`?q=search_term`) |
| GET | `/exports` | Yes | List/generate exports |

---

## System & Data

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/system` | Yes | System health and info |
| GET | `/health` | No | Health check (returns `{ status: 'ok' }`) |

---

## Uploads

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/uploads` | Yes | Upload file (multipart, max 50MB) |
| GET | `/uploads` | Yes | List uploaded files |
| DELETE | `/uploads/:id` | Yes | Delete uploaded file |

---

## Collaboration

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/collaboration` | Yes | List collaboration rooms |
| POST | `/collaboration` | Yes | Create room |
| PUT | `/collaboration/:id` | Yes | Update room |
| DELETE | `/collaboration/:id` | Yes | Delete room |

---

## Wellness & Study Plans

### Wellness

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/wellness` | Yes | List wellness records |
| POST | `/wellness` | Yes | Create wellness record |
| PUT | `/wellness/:id` | Yes | Update wellness record |
| DELETE | `/wellness/:id` | Yes | Delete wellness record |

### Study Plans

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/study-plans` | Yes | List study plans |
| POST | `/study-plans` | Yes | Create study plan |
| PUT | `/study-plans/:id` | Yes | Update study plan |
| DELETE | `/study-plans/:id` | Yes | Delete study plan |

---

## Gamification

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/gamification` | Yes | Get gamification data for user |
| POST | `/gamification` | Yes | Award points/badges |
| PUT | `/gamification/:id` | Yes | Update gamification record |

---

## Custom Reports

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/custom-reports` | Yes | List custom reports |
| POST | `/custom-reports` | Yes | Create report |
| PUT | `/custom-reports/:id` | Yes | Update report |
| DELETE | `/custom-reports/:id` | Yes | Delete report |

---

## Error Codes

| Status | Meaning |
|--------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request (validation error) |
| 401 | Unauthorized (missing/invalid token) |
| 403 | Forbidden (insufficient role) |
| 404 | Not Found |
| 429 | Rate Limited |
| 500 | Internal Server Error |

---

## Rate Limits

- **General API:** 100 requests per 15-minute window
- **Auth endpoints:** 20 requests per 15-minute window
- Rate limit headers are included in responses
