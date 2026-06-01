# Integration Report

Generated: 2026-06-01

## Status

Controlled integration package 1 has been implemented:

- Parent and guardian authorization.

## What Changed

The parent portal now supports explicit guardian-to-student relationships with per-feature permissions while preserving legacy `students.parent_email` fallback when no explicit relationship exists for that guardian/student pair.

The implementation adds a first-class `guardian_student_relationships` table, SQLite bootstrap support, a Knex migration, a shared guardian access helper, route-level authorization updates, and focused API tests.

## Approved Integrations

- Parent and guardian authorization: approved by user command `proceed next`.

## Application Files Changed

- `backend/db.ts`
- `backend/migrations/011_guardian_relationships.ts`
- `backend/services/guardian-access.ts`
- `backend/routes/parent/absences.ts`
- `backend/routes/parent/achievements.ts`
- `backend/routes/parent/assignments.ts`
- `backend/routes/parent/attendance.ts`
- `backend/routes/parent/behavior.ts`
- `backend/routes/parent/children.ts`
- `backend/routes/parent/exams.ts`
- `backend/routes/parent/fees.ts`
- `backend/routes/parent/forms.ts`
- `backend/routes/parent/grades.ts`
- `backend/routes/parent/health.ts`
- `backend/routes/parent/schedule.ts`
- `backend/routes/parent/transport.ts`
- `tests/parent-guardian-access.test.ts`

## Migrations Created

- `backend/migrations/011_guardian_relationships.ts`

## Files Overwritten

None.

## External Files Imported Into Application Code

None.

External files remain isolated under `external_research/`.

## Current Approval Queue

Suggested approval packages from `INTEGRATION_PLAN.md`:

1. Attendance authorization and reporting.
2. Grade publishing and weighting.
3. Timetable conflict and resource management.
4. Exam session, attendees, and result publishing.

## Verification

Passed:

- `pnpm test tests/parent-guardian-access.test.ts`
- `pnpm run lint`
- `pnpm test tests/parent-dashboard-api.test.ts`
- `pnpm exec knex migrate:up 011_guardian_relationships.ts --knexfile backend/knexfile.ts` against an app-bootstrapped temp SQLite database

Notes:

- `pnpm run db:migrate` on a completely empty temp SQLite database still fails before this new migration at existing migration `002_extended_schema.ts` because it alters `training_jobs` before that table exists.
- The new migration was therefore verified directly against a temp database initialized by the app's current schema bootstrap.
