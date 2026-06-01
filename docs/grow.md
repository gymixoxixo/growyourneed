# Grow Your Need Company And Platform Overview

> Last updated: April 2026
> This is the plain-English business and role guide for the platform.

## Purpose

This document explains who we are, what we provide, who our customers are, how the role model works, and how the platform is structured at a high level.

For this document:

- `Grow Your Need` is treated as the company and service operator
- `EduFlow Pro` is the platform/product name used across the app and technical docs

## Company Snapshot

Grow Your Need operates a multi-tenant SaaS platform that serves both:

- schools as institutional customers
- direct individual customers as self-service users

The company does not only provide school software. It also operates a personal workspace product for normal people who register from the public website.

In simple terms, the business has three operating layers:

1. the provider layer
2. the school layer
3. the individual layer

## What We Provide

### 1. School SaaS

We provide schools with a full operational platform for:

- administration
- academics
- attendance
- finance
- HR
- admissions
- communication
- analytics
- AI-assisted workflows

Each school is its own tenant and is managed through school-specific users and data.

### 2. Individual SaaS

We also provide a direct self-service product for normal people who register from the website.

These users are called `individual` users. They do not belong to a school tenant. They get their own personal workspace and account-level data.

### 3. Provider Control Plane

We operate the whole platform through the provider console.

This includes:

- creating and managing schools
- creating the first school-admin account for each school
- managing direct individual customers
- billing oversight
- support and compliance
- platform-wide visibility and controls

## Who We Serve

### Institutional customers

- schools
- school leadership
- teachers
- parents
- students

### Direct customers

- individuals who sign up from the public website for their own SaaS workspace

## Canonical Role Model

This is the source-of-truth role model for the platform.

| Role | Who they are | Who creates them | Main access |
|------|--------------|------------------|-------------|
| `provider` | Platform owner/operator | Internal company control | `/pv/*` |
| `admin` | School admin for one school | Provider creates the first one for each school | `/dashboard/*` |
| `teacher` | School teaching user | School admin | `/t/*` |
| `parent` | School parent/guardian user | School admin | `/p/*` |
| `student` | School student user | School admin | `/s/*` |
| `individual` | Direct self-service customer | Usually public website registration, with provider oversight/support when needed | `/i/*` |

## The Most Important Role Rules

### Provider

`provider` is you, the platform owner.

Provider responsibilities include:

- operating the platform
- onboarding schools
- creating the first school-admin account
- managing direct individual customers
- overseeing support, billing, growth, and compliance

Provider is not a school-admin role. It is a separate platform-level role.

### Admin

`admin` means school-admin only.

It does not mean platform admin.

School admins:

- belong to one school tenant
- manage school operations
- can create only `teacher`, `parent`, and `student` accounts

School admins cannot create:

- `provider`
- `individual`
- another platform-level admin role

### Individual

`individual` means a direct consumer account.

These are normal people who register from the public website and receive their own SaaS app/workspace.

An individual user:

- is not a school tenant
- does not belong to a school through `school_id`
- uses account-scoped data and workflows
- lands inside the `/i/*` experience

## Account Creation Rules

This is the correct creation chain for the platform:

1. Provider creates a school tenant.
2. Provider creates the first `admin` account for that school.
3. School admin creates the school's `teacher`, `parent`, and `student` users.
4. Individual users normally self-register from the website and get their own personal account.

That means:

- provider creates school-admin access
- school-admin creates school user access
- individuals do not come from school-admin flows

## Platform Structure

### Provider layer

The provider layer is the company operations layer.

Typical provider capabilities:

- school provisioning
- school lifecycle management
- direct individual lifecycle management
- platform analytics
- billing controls
- broadcast communication
- support and compliance

### School layer

The school layer is the tenant workspace for each institution.

Typical school-admin capabilities:

- user management for school roles
- school operations
- finance and reporting
- attendance and academics
- school communication

### Individual layer

The individual layer is the personal customer workspace.

Typical individual capabilities:

- personal dashboard
- documents
- support
- billing
- AI or assistant features
- account management

## Route And Workspace Map

| Role | Main route family | Meaning |
|------|-------------------|---------|
| `provider` | `/pv/*` | Provider console |
| `admin` | `/dashboard/*`, `/platform/*`, other school modules | School-admin application |
| `teacher` | `/t/*` | Teacher app |
| `parent` | `/p/*` | Parent app |
| `student` | `/s/*` | Student app |
| `individual` | `/i/*` | Individual self-service workspace |

## Data Ownership Model

The system has two main ownership scopes:

### School-owned data

School data is scoped by `school_id`.

Examples:

- school users
- students
- school finance records
- school attendance and academic operations

### Individual-owned data

Individual data is scoped by `individual_account_id`.

Examples:

- personal workspace records
- individual billing
- individual support history
- account-owned documents and notifications

This separation is important because individual users are not school tenants.

## Customer And Billing Model

The platform supports two customer models:

### School customer model

- the customer is the school
- the tenant is institutional
- the school has its own admins, teachers, parents, and students

### Individual customer model

- the customer is one person
- the account is personal
- billing and lifecycle are handled at the account level

## Core Business Rules

These rules should stay true across docs, code, UI, and backend behavior:

- `provider` is the platform owner
- `admin` means school-admin only
- school-admin can create only `teacher`, `parent`, and `student`
- `individual` is a direct self-service customer role
- individuals are not school tenants
- provider creates the first school-admin account
- school data scopes by `school_id`
- individual data scopes by `individual_account_id`

## Short Business Story

Grow Your Need runs EduFlow Pro as both:

- a B2B platform for schools
- a B2C platform for direct individuals

The provider layer runs the company side of the platform.
The school layer serves institutional customers.
The individual layer serves normal people who register directly from the website.

That is the clearest way to understand the business.

## Related Docs

- `docs/USER_GUIDE.md` for end-user product behavior
- `docs/ARCHITECTURE.md` for technical structure
- `docs/API_REFERENCE.md` for API behavior
- `docs/individual` for the individual account model
