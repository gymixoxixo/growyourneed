# Integration Report

Generated: 2026-06-01

## Status

Controlled integration packages 1 and 2 have been implemented:

- Parent and guardian authorization.
- Attendance authorization and reporting.

## What Changed

The parent portal now supports explicit guardian-to-student relationships with per-feature permissions while preserving legacy `students.parent_email` fallback when no explicit relationship exists for that guardian/student pair.

The implementation adds a first-class `guardian_student_relationships` table, SQLite bootstrap support, a Knex migration, a shared guardian access helper, route-level authorization updates, and focused API tests.

Attendance access is now role-scoped:

- School admins retain school-wide attendance access.
- Teachers can read, create, update, delete, and report attendance only for students actively enrolled in their courses.
- Students can read only their own attendance through the student route.
- Parents can read only authorized child attendance through the guardian access model.

Attendance reports now calculate date-range summaries, status counts, and per-student summaries from existing `attendance` rows without adding sheet/session tables.

## Approved Integrations

- Parent and guardian authorization: approved by user command `proceed next`.
- Attendance authorization and reporting: approved by user command `proceed next`.

## Application Files Changed

- `backend/db.ts`
- `backend/migrations/011_guardian_relationships.ts`
- `backend/services/attendance-access.ts`
- `backend/services/guardian-access.ts`
- `backend/routes/attendance.ts`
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
- `backend/routes/student/attendance.ts`
- `backend/routes/teacher/attendance.ts`
- `tests/attendance-authorization-reporting.test.ts`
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

1. Grade publishing and weighting.
2. Timetable conflict and resource management.
3. Exam session, attendees, and result publishing.

## Verification

Passed:

- `pnpm test tests/parent-guardian-access.test.ts`
- `pnpm test tests/attendance-authorization-reporting.test.ts`
- `pnpm test tests/attendance.test.ts`
- `pnpm run lint`
- `pnpm test tests/parent-dashboard-api.test.ts`
- `pnpm exec knex migrate:up 011_guardian_relationships.ts --knexfile backend/knexfile.ts` against an app-bootstrapped temp SQLite database

Notes:

- `pnpm run db:migrate` on a completely empty temp SQLite database still fails before this new migration at existing migration `002_extended_schema.ts` because it alters `training_jobs` before that table exists.
- The new migration was therefore verified directly against a temp database initialized by the app's current schema bootstrap.
