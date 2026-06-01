# Integration Plan

Generated: 2026-06-01

## Status

This is a comparison plan only. No application code, migrations, API contracts, UI files, or configuration files have been changed.

External files were downloaded with `ghgrab` into:

```text
external_research/
  attendance/
  grades/
  timetable/
  parent-portal/
  exams/
```

No controlled integration is approved yet.

## Local Architecture Baseline

| Feature area | Local evidence | Current local model |
| --- | --- | --- |
| Attendance | `backend/routes/attendance.ts`, `backend/routes/teacher/attendance.ts`, `backend/routes/student/attendance.ts`, `backend/routes/parent/attendance.ts`, `src/hooks/*Attendance.ts`, `tests/attendance.test.ts` | Direct `attendance` rows by `school_id`, `student_id`, `date`, `status`, notes, and timestamps |
| Grades | `backend/routes/grades.ts`, `backend/routes/teacher/grades.ts`, `backend/routes/student/grades.ts`, `backend/routes/parent/grades.ts`, `backend/routes/teacher/standards-gradebook.ts`, `src/pages/teacher/Gradebook/*` | Direct grade rows plus standards-gradebook support |
| Timetable | `backend/routes/timetable.ts`, `backend/routes/schedule.ts`, role schedule routes, `src/hooks/admin-school/useTimetable.ts` | `timetable_slots` by `school_id`, course, teacher, day, period, room, and time |
| Parent portal | `backend/routes/parent/*`, `src/pages/parent/*`, `tests/parent-api-audit.ts` | Parent access largely resolves children from student relationships such as `parent_email` |
| Exams | `backend/routes/exams.ts`, role exam routes, `src/pages/teacher/Exams/*`, `src/pages/student/Exams/*`, `src/pages/parent/Exams/*` | Exam and exam-result tables with role-specific visibility |

## File Matrix

### Attendance

| File | Purpose | Compatibility | Dependencies | Risks | Database changes |
| --- | --- | --- | --- | --- | --- |
| `external_research/attendance/attendance_sheet.py` | Attendance sheet/header lifecycle | Concept only; Odoo/Python is not compatible with local Express/TypeScript | Odoo ORM, course, batch, register, session, faculty | LGPL/license review; would change local direct-row model if copied | Possible future `attendance_sheets`; not required now |
| `external_research/attendance/attendance_line.py` | Per-student attendance line and mutually exclusive status flags | Concept aligns with local status enum; implementation shape does not | Odoo ORM, attendance sheet, student, attendance type | Boolean flags could regress current enum validation | None if local enum remains; optional `attendance_types` later |
| `external_research/attendance/attendance_session.py` | Connects timetable/session context to attendance sheets | Concept aligns with `timetable_slots`; Odoo UI actions are incompatible | Odoo session/register/action APIs | Requires date-specific session semantics not currently proven | Possible `class_sessions` if approved |
| `external_research/attendance/student_attendance_report.py` | Student absence report by date range | Concept can map to local reports | Odoo report model and attendance sheets | Must not leak parent/student data; report focuses only on absences | None for first local report |
| `external_research/attendance/test_attendance.py` | Smoke tests for attendance sheet and report workflow | Test ideas only; local stack is Vitest/Supertest | Odoo test fixtures | Does not cover local tenant or role isolation | None |
| `external_research/attendance/gibbon-attendance/attendance_take_byCourseClass.php` | Course-class attendance-taking workflow | Workflow reference only; PHP/Gibbon incompatible | Gibbon PHP app, database, permissions | GPL license; avoid direct code reuse | Possible class-session model only if approved |
| `external_research/attendance/gibbon-attendance/moduleFunctions.php` | Shared attendance helper behavior | Concept reference only | Gibbon PHP helpers and schema | GPL license; helper assumptions differ from local tenancy | None directly |
| `external_research/attendance/gibbon-attendance/report_studentHistory.php` | Student attendance history report | Useful report reference | Gibbon PHP reporting and permissions | Must translate to local parent/student authorization | None for query-only report |
| `external_research/attendance/sakai-attendance/AttendanceRecord.java` | Attendance record domain model | Domain concept only; Java/Sakai incompatible | Sakai entities | ECL license; model lacks local `school_id` pattern | None directly |
| `external_research/attendance/sakai-attendance/AttendanceStatus.java` | Attendance status domain object | Concept aligns with local enum | Sakai model layer | Status vocabulary may not match local statuses | None unless adding status catalog |
| `external_research/attendance/sakai-attendance/AttendanceStats.java` | Attendance statistics model | Useful for reporting concepts | Sakai model layer | Stats must be recalculated tenant-safely | Optional reporting/cache table later |
| `external_research/attendance/sakai-attendance/AttendanceStatCalcService.java` | Attendance statistics calculation service | Algorithmic reference only | Sakai services and DAO | Java service cannot be copied; calculation rules need product approval | Optional report cache only if approved |
| `external_research/attendance/sakai-attendance/attendance-1.0-mysql.sql` | Attendance SQL schema reference | Schema idea only; local uses SQLite/PostgreSQL path | MySQL schema | MySQL-specific, not tenant-ready as-is | Compare before any migration |
| `external_research/attendance/aialamin-schooladmin/attendanceController.js` | Node attendance controller reference | Closer language, but not typed or tenant-ready | Express-style Node app | No local `catchAsync`, Zod, response, or tenant pattern | None directly |
| `external_research/attendance/aialamin-schooladmin/attendanceRoutes.js` | Attendance route mapping | Route-shape reference only | Express-style router | Must not bypass local auth or validation | None |
| `external_research/attendance/aialamin-schooladmin/attendanceService.js` | Attendance service-layer reference | Could inspire local service extraction | Project-specific DB/service code | Unknown license; no local `school_id` proof | None unless service refactor approved |
| `external_research/attendance/aialamin-schooladmin/EmployeeAttendance.js` | Attendance data model | Low fit because employee attendance differs from student attendance | Mongo/Mongoose-style model | Wrong domain if copied | None |
| `external_research/attendance/yogndrr-mern/attendanceCalculator.js` | Attendance percentage helper | Possible UI calculation reference | React/JS helper | Untyped, must verify formula and edge cases | None |
| `external_research/attendance/yogndrr-mern/StudentAttendance.js` | Admin student attendance UI | UI flow reference only | React, Redux/MUI-like stack | Not i18n/TanStack/Tailwind-compatible | None |
| `external_research/attendance/yogndrr-mern/ViewStdAttendance.js` | Student attendance view | UI flow reference only | React, Redux/MUI-like stack | Not tenant-aware; do not copy | None |

### Grades

| File | Purpose | Compatibility | Dependencies | Risks | Database changes |
| --- | --- | --- | --- | --- | --- |
| `external_research/grades/gibbon-markbook/markbook_edit_data.php` | Teacher mark entry/editing | Workflow reference only | Gibbon Markbook PHP | GPL license; direct copy impossible | Possible grade-entry states only if approved |
| `external_research/grades/gibbon-markbook/markbook_view_myMarks.php` | Student mark visibility | Useful visibility reference | Gibbon PHP permissions | Must map to local published-grade policy | None unless visibility state added |
| `external_research/grades/gibbon-markbook/markbook_view_viewMyChildrensClasses.php` | Parent child-grade visibility | Useful parent authorization reference | Gibbon PHP permissions | Must not replace local guardian rules | None unless guardian model changes |
| `external_research/grades/gibbon-markbook/moduleFunctions.php` | Markbook helpers | Concept reference | Gibbon PHP app | GPL license; assumptions differ | None |
| `external_research/grades/gibbon-markbook/weighting_manage.php` | Grade weighting workflow | Valuable weighting reference | Gibbon markbook schema | Weighting affects GPA/report cards and needs product policy | Possible grade category/weight tables |
| `external_research/grades/frappe-assessment/assessment_plan.py` | Assessment plan logic | Concept/reference only | Frappe framework | Framework-specific; not tenant-aware locally | Possible `assessment_plans` if approved |
| `external_research/grades/frappe-assessment/assessment_plan.json` | Assessment plan schema | Good schema reference | Frappe DocType | Field names and permissions need translation | Possible migration reference |
| `external_research/grades/frappe-assessment/assessment_result.py` | Assessment result logic | Concept/reference only | Frappe framework | Must not bypass grade publish/approval rules | Possible `assessment_results` if approved |
| `external_research/grades/frappe-assessment/assessment_result.json` | Assessment result schema | Good schema reference | Frappe DocType | Needs local Zod and SQL mapping | Possible migration reference |
| `external_research/grades/frappe-assessment/assessment_result_detail.py` | Result detail logic | Concept/reference only | Frappe framework | Detail rows may duplicate local grade rows | Possible child detail table only if needed |
| `external_research/grades/frappe-assessment/assessment_result_detail.json` | Result detail schema | Schema reference | Frappe DocType | Could overcomplicate current gradebook | Possible migration reference |
| `external_research/grades/aialamin-schooladmin/ExamMark.js` | Marks data model | Low to medium fit; likely Mongo/Mongoose | Node/Mongo model | No local tenant scoping; exam marks may duplicate `exam_results` | None directly |
| `external_research/grades/aialamin-schooladmin/markController.js` | Marks controller | Route logic reference | Node controller/service stack | Untyped and not local response shape | None |
| `external_research/grades/aialamin-schooladmin/markRoutes.js` | Marks route mapping | Route-shape reference | Express-style router | Must not bypass local role authorization | None |
| `external_research/grades/aialamin-schooladmin/markService.js` | Marks service logic | Could inspire service extraction | Project-specific DB/service code | Unknown license; local gradebook already exists | None unless service refactor approved |

### Timetable

| File | Purpose | Compatibility | Dependencies | Risks | Database changes |
| --- | --- | --- | --- | --- | --- |
| `external_research/timetable/openeducat-timetable/timetable.py` | Timetable domain model | Concept only; Odoo/Python incompatible | Odoo ORM, faculty, course, batch, timing | LGPL/license review; may conflict with local `timetable_slots` | Possible room/conflict fields later |
| `external_research/timetable/openeducat-timetable/timing.py` | Timing slot model | Useful slot concept | Odoo ORM | Must map to local day/period/start/end fields | None or timing catalog if approved |
| `external_research/timetable/openeducat-timetable/timetable_report_student.py` | Student timetable report | Reporting concept | Odoo report model | Must preserve student enrollment scope | None for query-only report |
| `external_research/timetable/openeducat-timetable/timetable_report_teacher.py` | Teacher timetable report | Reporting concept | Odoo report model | Must preserve teacher ownership scope | None for query-only report |
| `external_research/timetable/openeducat-timetable/test_timetable.py` | Timetable workflow smoke tests | Test ideas only | Odoo tests | Does not prove local conflict or tenant rules | None |
| `external_research/timetable/gibbon-timetable/tt_view.php` | Timetable view | Workflow/UI reference | Gibbon PHP | GPL license; direct copy not allowed without decision | None |
| `external_research/timetable/gibbon-timetable/tt_master.php` | Master timetable view | Scheduling reference | Gibbon PHP | Master schedule complexity could exceed current scope | Possible master schedule tables only if approved |
| `external_research/timetable/gibbon-timetable/report_viewAvailableTeachers.php` | Available-teacher report | Useful conflict/availability reference | Gibbon timetable schema | Requires local availability model not currently proven | Possible availability constraints later |
| `external_research/timetable/gibbon-timetable/spaceBooking_manage.php` | Room/space booking workflow | Useful room/resource reference | Gibbon spaces schema | Could require new resource booking subsystem | Possible resource booking tables |
| `external_research/timetable/gibbon-timetable/moduleFunctions.php` | Timetable helpers | Concept reference | Gibbon PHP app | GPL license and incompatible helpers | None |
| `external_research/timetable/classsync/Schedule.jsx` | Schedule UI component | React UI concept, but not local stack-ready | React/JS, project-specific styles | Not i18n/Tailwind/TanStack by default | None |
| `external_research/timetable/classsync/timetable.jsx` | Admin timetable UI retained under lowercase name on Windows | UI interaction reference | React/JS admin app | May rely on incompatible data shape; original repo casing collides with another timetable file on Windows | None |

### Parent Portal

| File | Purpose | Compatibility | Dependencies | Risks | Database changes |
| --- | --- | --- | --- | --- | --- |
| `external_research/parent-portal/openeducat-parent/parent.py` | Parent model | Guardian concept reference | Odoo ORM, partner/user models | LGPL/license review; not local tenant-aware | Possible guardian table if approved |
| `external_research/parent-portal/openeducat-parent/parent_relationship.py` | Parent relationship model | Strong concept fit | Odoo ORM | Must translate to local custody/permission rules | Likely `guardian_relationships` table |
| `external_research/parent-portal/openeducat-parent/parent_view.xml` | Parent UI/view schema | UI/schema reference | Odoo XML views | Not compatible with React UI | None directly |
| `external_research/parent-portal/openeducat-parent/parent_relationship_view.xml` | Relationship UI/view schema | UI/schema reference | Odoo XML views | Must not drive local schema without product approval | None directly |
| `external_research/parent-portal/openeducat-parent/test_parent.py` | Parent model tests | Test ideas | Odoo tests | Does not cover local parent route authorization | None |
| `external_research/parent-portal/frappe-guardian/guardian.py` | Guardian model logic | Strong guardian concept reference | Frappe framework | Framework-specific and not local auth-aware | Possible guardian table |
| `external_research/parent-portal/frappe-guardian/guardian.json` | Guardian schema | Good schema reference | Frappe DocType | Must map to local SQL and validation | Possible migration reference |
| `external_research/parent-portal/frappe-guardian/guardian_student.py` | Guardian-student link logic | Strong relationship concept | Frappe framework | Needs custody/access policy design | Likely link table if approved |
| `external_research/parent-portal/frappe-guardian/guardian_student.json` | Guardian-student link schema | Good schema reference | Frappe DocType | Must map to local ownership checks | Possible migration reference |
| `external_research/parent-portal/frappe-guardian/test_guardian.py` | Guardian tests | Test ideas | Frappe tests | Must be rewritten in Vitest/Supertest | None |
| `external_research/parent-portal/gibbon-parent-markbook/markbook_view_myMarks.php` | Student marks view also useful for parent visibility comparison | Concept/reference only | Gibbon PHP | GPL license; local published-state rules required | None directly |
| `external_research/parent-portal/gibbon-parent-markbook/markbook_view_viewMyChildrensClasses.php` | Parent child-class/marks view | Useful parent-child workflow reference | Gibbon PHP permissions | Must not replace local guardian/custody model | Possible guardian model only if approved |
| `external_research/parent-portal/opensis-classic/ParentLookup.php` | Parent lookup and parent portal entry process | Workflow reference only | openSIS PHP app, session/request helpers | GPL-2.0; direct reuse is not appropriate; request-driven flow is not local API style | Possible guardian lookup improvements only after schema approval |
| `external_research/parent-portal/opensis-classic/SideForStudent.php` | Student-side navigation handoff for selected student context | Concept reference only | openSIS PHP session state | Session mutation differs from local JWT/TanStack flow | None directly |
| `external_research/parent-portal/opensis-classic/GetGradeFnc.php` | Grade helper for parent/student academic views | Helper concept only | openSIS PHP gradebook functions | GPL-2.0; local grade publishing and tenant rules required | None directly |
| `external_research/parent-portal/opensis-classic/AttendanceFnc.php` | Attendance helper for parent/student views | Helper concept only | openSIS PHP attendance functions | GPL-2.0; local child authorization must be stronger than helper-level logic | None directly |

### Exams

| File | Purpose | Compatibility | Dependencies | Risks | Database changes |
| --- | --- | --- | --- | --- | --- |
| `external_research/exams/openeducat-exam/exam.py` | Exam model | Concept only; Odoo/Python incompatible | Odoo ORM, courses, sessions, rooms | LGPL/license review; local exam model already exists | Possible status/room fields if approved |
| `external_research/exams/openeducat-exam/exam_session.py` | Exam session model | Useful session concept | Odoo ORM | Requires date/time/room conflict policy | Possible exam-session table |
| `external_research/exams/openeducat-exam/exam_attendees.py` | Exam attendee model | Strong attendee concept | Odoo ORM | Local exams need enrollment/attendance visibility rules | Possible attendee table if current results are insufficient |
| `external_research/exams/openeducat-exam/marksheet_register.py` | Marksheet register | Grade publishing/reporting concept | Odoo ORM | Could duplicate gradebook/report cards | Possible marksheet table only if approved |
| `external_research/exams/openeducat-exam/result_line.py` | Exam result line | Concept overlaps local `exam_results` | Odoo ORM | Must avoid duplicating local result rows | None unless adding result details |
| `external_research/exams/openeducat-exam/room_distribution.py` | Room distribution wizard | Useful room assignment concept | Odoo wizard framework | Requires local room capacity and conflict data | Possible room assignment table |
| `external_research/exams/openeducat-exam/test_exam.py` | Exam workflow tests | Test ideas | Odoo tests | Must be rewritten for local routes and tenancy | None |
| `external_research/exams/frappe-assessment/assessment_plan.py` | Assessment plan logic | Concept/reference only | Frappe framework | Duplicates grade assessment plan source | Possible `assessment_plans` if approved |
| `external_research/exams/frappe-assessment/assessment_plan.json` | Assessment plan schema | Schema reference | Frappe DocType | Must map to local SQL/Zod | Possible migration reference |
| `external_research/exams/frappe-assessment/assessment_result.py` | Assessment result logic | Concept/reference only | Frappe framework | Must align with exam and grade publishing | Possible result detail fields |
| `external_research/exams/frappe-assessment/assessment_result.json` | Assessment result schema | Schema reference | Frappe DocType | Could duplicate `exam_results` | Possible migration reference |
| `external_research/exams/frappe-assessment/assessment_result_tool.py` | Result tool workflow | Workflow concept | Frappe framework | Batch result logic needs strong authorization | None unless batch-result tool approved |
| `external_research/exams/frappe-assessment/assessment_result_tool.json` | Result tool schema | Tool schema reference | Frappe DocType | Not local UI/API compatible | Possible migration reference only if tool approved |
| `external_research/exams/yogndrr-mern/StudentExamMarks.js` | Exam marks UI | UI flow reference | React/JS, Redux/MUI-like stack | Not local i18n/TanStack/Tailwind; no tenant proof | None |
| `external_research/exams/yogndrr-mern/student_controller.js` | Student/exam marks controller behavior | Controller reference only | Node/Mongo app | Untyped and not local response or tenant shape | None |
| `external_research/exams/yogndrr-mern/studentSchema.js` | Student schema including exam/attendance concepts | Schema idea only | Mongo/Mongoose | Wrong persistence model for local SQLite/PostgreSQL | None directly |

## Cross-File Findings

The external files are useful as architecture and workflow references, not as drop-in code.

Primary reusable concepts:

- Attendance session/sheet separation for future class-session attendance.
- Attendance reports and statistics.
- Gradebook weighting, student view, and parent child-grade view.
- Guardian/parent relationship tables instead of relying only on `students.parent_email`.
- Timetable timing catalogs, teacher availability checks, and room/resource booking.
- Exam attendee, exam session, room distribution, marksheet, and result-line workflows.

Primary incompatibilities:

- Most sources are Odoo/Python, Frappe/Python, Gibbon/PHP, Sakai/Java, or Mongo/JS.
- Local product requires Express TypeScript, Zod validation, TanStack Query hooks, SQLite/PostgreSQL parity, and explicit `school_id` or `individual_account_id` scoping.
- Licenses are mixed or unknown. GPL/LGPL/ECL and unasserted licenses require review before any code reuse.

## Suggested Approval Packages

### Package 1: Parent And Guardian Authorization

Business value:

- Critical for parent portal safety.

Scope:

- Design guardian relationship tables and route checks.
- Replace or supplement `students.parent_email` lookup.
- Add parent route tests for attendance, grades, schedule, messages, assignments, exams, forms, and fees.

Likely database changes:

- `guardians`
- `guardian_student_relationships`
- Optional custody/access flags and pickup authorization fields

### Package 2: Attendance Authorization And Reporting

Business value:

- High for school daily operations.

Scope:

- Add tests for teacher class ownership, student self-access, and parent child-access.
- Add date-range attendance reporting using current `attendance` rows.
- Defer sheet/session schema until timetable semantics are approved.

Likely database changes:

- None for reporting.
- Optional `attendance_sheets` or `class_sessions` only after approval.

### Package 3: Grade Publishing And Weighting

Business value:

- High for teacher, student, and parent trust.

Scope:

- Define grade publish/finalization states.
- Add grade weighting/category policy.
- Confirm parent/student visibility and report-card impact.

Likely database changes:

- Optional grade categories/weights.
- Optional publish/finalized fields if current schema is insufficient.

### Package 4: Timetable Conflict And Resource Management

Business value:

- Medium to high after baseline timetable is stable.

Scope:

- Add conflict checks for teacher, room, course, and period.
- Add room/resource metadata only if needed.
- Keep student, parent, and teacher schedule views backed by the same source.

Likely database changes:

- Optional room/resource tables.
- Optional timing catalog.

### Package 5: Exam Session, Attendees, And Result Publishing

Business value:

- High for assessment completeness.

Scope:

- Add attendee rules and room distribution if local exam model lacks them.
- Add result publishing workflow and gradebook/report-card alignment.
- Add parent/student visibility tests.

Likely database changes:

- Optional exam attendees.
- Optional room assignments.
- Optional marksheet/register tables if required.

## Integration Rules

- Do not integrate any external file without explicit approval.
- Do not overwrite local files.
- Do not copy GPL/LGPL/ECL or unknown-license code into the product without a license decision.
- Reimplement concepts in local TypeScript using existing route, hook, validation, migration, and response-shape patterns.
- Create a fresh backup before approved integration work.
- Create migration scripts for schema changes.
- Generate `INTEGRATION_REPORT.md` after approved integrations.
- Run relevant tests first, then `pnpm run verify:all` for completed implementation batches.
