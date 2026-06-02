# Integration Report

Generated: 2026-06-02

## Status

Controlled integration packages 1 through 5 have been implemented:

- Parent and guardian authorization.
- Attendance authorization and reporting.
- Grade publishing and weighting.
- Timetable conflict and resource management.
- Exam attendees and result publishing.

## What Changed

The parent portal now supports explicit guardian-to-student relationships with per-feature permissions while preserving legacy `students.parent_email` fallback when no explicit relationship exists for that guardian/student pair.

The implementation adds a first-class `guardian_student_relationships` table, SQLite bootstrap support, a Knex migration, a shared guardian access helper, route-level authorization updates, and focused API tests.

Attendance access is now role-scoped:

- School admins retain school-wide attendance access.
- Teachers can read, create, update, delete, and report attendance only for students actively enrolled in their courses.
- Students can read only their own attendance through the student route.
- Parents can read only authorized child attendance through the guardian access model.

Attendance reports now calculate date-range summaries, status counts, and per-student summaries from existing `attendance` rows without adding sheet/session tables.

Gradebooks now support draft, published, and finalized states. Teacher and admin grade entry creates drafts by default, published/finalized grades are visible to students and parents, and finalized grades are locked from teacher edits until a school admin reopens them.

Grade categories and weights now support weighted grade summaries. Report-card generation and PDFs use only published/finalized grades, and generated report cards calculate GPA, total marks, and percentage from the weighted grade policy when visible grade data exists.

Timetable writes now use a shared conflict service for day/time normalization, teacher ownership, course validation, and teacher, room, and course overlap checks. The admin timetable route and legacy schedule route both reject conflicting periods or overlapping time ranges, while teacher, student, and parent schedule views continue to read from `timetable_slots` with role-safe scoping.

Exam management now has normalized attendee rows and explicit result publishing. Course exams seed attendees from active enrollments, teacher/admin result entry verifies attendee or active enrollment eligibility, and new results default to draft. Student and parent exam result APIs only expose published results, while legacy NULL `publish_status` result rows remain visible for backward compatibility. Admin and teacher result screens now expose route-backed publish/withhold actions.

## Approved Integrations

- Parent and guardian authorization: approved by user command `proceed next`.
- Attendance authorization and reporting: approved by user command `proceed next`.
- Grade publishing and weighting: approved by user command `proceed next`.
- Timetable conflict and resource management: approved by user command `proceed next`.
- Exam session, attendees, and result publishing: approved by user command `proceed next`.

## Application Files Changed

- `backend/db.ts`
- `backend/migrations/011_guardian_relationships.ts`
- `backend/migrations/012_grade_publishing_weighting.ts`
- `backend/migrations/013_timetable_conflict_indexes.ts`
- `backend/migrations/014_exam_attendees_result_publishing.ts`
- `backend/services/attendance-access.ts`
- `backend/services/exam-access.ts`
- `backend/services/gradebook.ts`
- `backend/services/guardian-access.ts`
- `backend/services/timetable-conflicts.ts`
- `backend/routes/attendance.ts`
- `backend/routes/grades.ts`
- `backend/routes/grading.ts`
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
- `backend/routes/student/grades.ts`
- `backend/routes/student/exams.ts`
- `backend/routes/student/schedule.ts`
- `backend/routes/teacher/attendance.ts`
- `backend/routes/teacher/grades.ts`
- `backend/routes/teacher/exams.ts`
- `backend/routes/teacher/schedule.ts`
- `backend/routes/exams.ts`
- `backend/routes/schedule.ts`
- `backend/routes/timetable.ts`
- `backend/routes/report-cards.ts`
- `backend/validations/index.ts`
- `src/hooks/admin-school/useTimetable.ts`
- `src/hooks/admin-school/useExams.ts`
- `src/hooks/parent/useParentExams.ts`
- `src/hooks/parent/useParentGrades.ts`
- `src/hooks/student/useStudentExams.ts`
- `src/hooks/student/useStudentGrades.ts`
- `src/hooks/teacher/useTeacherExams.ts`
- `src/hooks/teacher/useTeacherGrades.ts`
- `src/pages/admin-school/Exams/ExamResults.tsx`
- `src/pages/student/Exams/index.tsx`
- `src/pages/teacher/Exams/MarksEntry/index.tsx`
- `src/pages/teacher/Exams/Results/index.tsx`
- `src/types/index.ts`
- `tests/attendance-authorization-reporting.test.ts`
- `tests/exam-attendees-results-publishing.test.ts`
- `tests/grade-publishing-weighting.test.ts`
- `tests/parent-guardian-access.test.ts`
- `tests/parent-dashboard-api.test.ts`
- `tests/timetable-conflict-resource.test.ts`

## Migrations Created

- `backend/migrations/011_guardian_relationships.ts`
- `backend/migrations/012_grade_publishing_weighting.ts`
- `backend/migrations/013_timetable_conflict_indexes.ts`
- `backend/migrations/014_exam_attendees_result_publishing.ts`

## Files Overwritten

None.

## External Files Imported Into Application Code

None.

External files remain isolated under `external_research/`.

## Current Approval Queue

No remaining approval packages are queued in this integration sequence.

## Verification

Passed:

- `pnpm run verify:all`
- `pnpm test tests/parent-guardian-access.test.ts`
- `pnpm test tests/attendance-authorization-reporting.test.ts`
- `pnpm test tests/attendance.test.ts`
- `pnpm run lint`
- `pnpm test tests/parent-dashboard-api.test.ts`
- `pnpm test tests/grade-publishing-weighting.test.ts`
- `pnpm test tests/report-cards.test.ts`
- `pnpm test tests/timetable-conflict-resource.test.ts`
- `pnpm test tests/exam-attendees-results-publishing.test.ts`
- `pnpm exec knex migrate:up 011_guardian_relationships.ts --knexfile backend/knexfile.ts` against an app-bootstrapped temp SQLite database
- `pnpm exec knex migrate:up 012_grade_publishing_weighting.ts --knexfile backend/knexfile.ts` against an app-bootstrapped temp SQLite database
- `pnpm exec knex migrate:up 013_timetable_conflict_indexes.ts --knexfile backend/knexfile.ts` against an app-bootstrapped temp SQLite database
- Migration `014_exam_attendees_result_publishing.ts` direct up/down check against a temp SQLite database

Notes:

- `pnpm run db:migrate` on a completely empty temp SQLite database still fails before this new migration at existing migration `002_extended_schema.ts` because it alters `training_jobs` before that table exists.
- The new migration was therefore verified directly against a temp database initialized by the app's current schema bootstrap.
