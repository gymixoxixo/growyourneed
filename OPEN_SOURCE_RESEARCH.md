# Open Source Research

Generated: 2026-06-01

## Scope

This document starts the open source research system for the missing or incomplete school SaaS feature areas named for extraction:

- Attendance
- Grades and gradebook
- Timetable
- Parent portal
- Exams and assessments

Rules followed:

- Research first; do not import code into the application.
- Compare at least 10 GitHub repositories before selecting reusable reference files.
- Store extracted reference files only under `external_research/`.
- Keep all application code, API routes, schemas, hooks, and UI files unchanged.

## ghgrab Verification

`ghgrab` is installed globally through npm.

Verification:

```powershell
ghgrab --help
npm list -g @ghgrab/ghgrab --depth=0
```

Observed installed package:

```text
@ghgrab/ghgrab@2.0.1
```

Useful commands:

```powershell
ghgrab agent tree https://github.com/openeducat/openeducat_erp
ghgrab agent download https://github.com/openeducat/openeducat_erp `
  openeducat_attendance/models/attendance_sheet.py `
  --out external_research/attendance --no-folder
```

If GitHub API limits are exhausted, use an authenticated token:

```powershell
ghgrab agent download <repo-url> <paths...> --out external_research/<feature> --no-folder --token <github-token>
```

Extraction note: `ghgrab` initially hit an unauthenticated GitHub API limit after the first attendance batch, then extraction resumed after the limit window reopened. The current research set includes targeted files in all five requested folders. Later, a separate retry for a Windows case-colliding ClassSync file hit the same unauthenticated limit; the retained ClassSync timetable file is documented below.

## Repository Comparison

| Rank | Repository | Feature fit | Stack fit | Activity/licensing notes | Selection reason |
| --- | --- | --- | --- | --- | --- |
| 1 | https://github.com/openeducat/openeducat_erp | Attendance, timetable, parent, exams, assignments | Low direct stack fit: Odoo/Python/XML | Active in 2026; license metadata was not asserted by API, but files include LGPL notices | Best domain model coverage for the requested extraction buckets |
| 2 | https://github.com/frappe/education | Attendance, course schedule, guardians, assessments | Medium concept fit: Python plus JS DocTypes | Active in 2026; license metadata not asserted by API | Strong schema-style references for guardian relationships, assessment plans, and attendance tools |
| 3 | https://github.com/GibbonEdu/core | Attendance, markbook, timetable, parent-facing views, formal assessment | Low direct stack fit: PHP | Active in 2026; GPL-3.0 | Mature K-12 workflow reference with real modules and reports |
| 4 | https://github.com/OS4ED/openSIS-Classic | SIS, attendance, grades, scheduling, parent lookup | Low direct stack fit: PHP | Active in 2026; license metadata not asserted by API | Useful SIS-oriented process reference, especially for parent lookup and grade functions |
| 5 | https://github.com/Yogndrr/MERN-School-Management-System | Attendance UI, exam marks, student/teacher/admin flows | Medium stack fit: React/Node/Mongo JavaScript | Active in late 2025; license metadata not asserted by API | Closer frontend/backend shape than ERP projects, but much simpler and not tenant-ready |
| 6 | https://github.com/aialamin/schooladmin | Attendance, marks, student controllers/services | Medium stack fit: Node/JavaScript | Active in 2026; license metadata not asserted by API | Useful service/controller split reference for attendance and marks |
| 7 | https://github.com/sakaicontrib/attendance | Attendance statuses, records, stats, gradebook provider | Low direct stack fit: Java/Sakai | Active in 2026; ECL-2.0 | Strong attendance domain logic and statistics reference |
| 8 | https://github.com/DASSL/Gradebook | Gradebook, attendance import, course schedule import | Low direct app fit: PLpgSQL/Node pieces | Last push found in 2019; license metadata not asserted by API | Useful PostgreSQL-gradebook and import reference, but stale |
| 9 | https://github.com/Priyansh6747/ClassSync | Timetable UI | Medium frontend concept fit: React/JavaScript | Active in 2026; license metadata not asserted by API | Small but relevant timetable UI reference |
| 10 | https://github.com/crazymodifier/school-management-system | Parent portal, timetable, exams, attendance | Low direct stack fit: PHP | Active in 2025; license metadata not asserted by API | Useful only as a broad page-flow reference |
| 11 | https://github.com/jacksonrakena/gradekeeper | Grade tracking | Higher language fit: TypeScript | Active in 2026; license metadata not asserted by API | Potential TypeScript grade reference, but tree scan did not expose obvious school-SaaS reusable paths |
| 12 | https://github.com/ghaxvin/MERN-School-Management-System | Attendance UI and student flows | Medium stack fit: React/Node/Mongo JavaScript | Active in 2026; license metadata not asserted by API | Appears similar to the Yogndrr MERN project; use only if the higher-ranked MERN source is unavailable |

## Feature Research

### Attendance

Local project evidence:

- `backend/routes/attendance.ts`
- `backend/routes/teacher/attendance.ts`
- `backend/routes/student/attendance.ts`
- `backend/routes/parent/attendance.ts`
- `src/pages/teacher/Attendance/index.tsx`
- `src/pages/student/Attendance/*`
- `src/pages/parent/Attendance/index.tsx`
- `tests/attendance.test.ts`

Best repositories:

| Rank | Repository | Reusable reference files | Why selected |
| --- | --- | --- | --- |
| 1 | OpenEduCat | `openeducat_attendance/models/attendance_sheet.py`, `attendance_line.py`, `attendance_session.py`, `report/student_attendance_report.py`, `tests/test_attendance.py` | Covers attendance sheet lifecycle, per-student line state, session linkage, reporting, and tests |
| 2 | Gibbon | `modules/Attendance/attendance_take_byCourseClass.php`, `report_studentHistory.php`, `moduleFunctions.php` | Shows classroom attendance-taking and student history workflows |
| 3 | Sakai Attendance | `AttendanceRecord.java`, `AttendanceStatus.java`, `AttendanceStats.java`, `AttendanceStatCalcService.java` | Strong domain separation for records, statuses, and calculated attendance statistics |
| 4 | Yogndrr MERN | `attendanceCalculator.js`, `StudentAttendance.js`, `ViewStdAttendance.js` | UI/reference flow for admin and student attendance views |
| 5 | aialamin/schooladmin | `attendanceController.js`, `attendanceService.js`, `attendanceRoutes.js`, `EmployeeAttendance.js` | Node service/controller pattern that is easier to compare with the local Express backend |

Selection:

- Extract OpenEduCat first because it has the most complete attendance domain shape.
- Extract Gibbon and Sakai after the GitHub API reset for deeper reporting/statistics comparison.
- Extract MERN/aialamin only for UX and controller-shape ideas; neither should be copied directly.

### Grades And Gradebook

Local project evidence:

- `backend/routes/grades.ts`
- `backend/routes/teacher/grades.ts`
- `backend/routes/student/grades.ts`
- `backend/routes/parent/grades.ts`
- `backend/routes/teacher/standards-gradebook.ts`
- `src/pages/teacher/Gradebook/*`
- `src/pages/student/Grades/*`
- `src/pages/parent/Grades/index.tsx`

Best repositories:

| Rank | Repository | Reusable reference files | Why selected |
| --- | --- | --- | --- |
| 1 | Gibbon | `modules/Markbook/markbook_edit_data.php`, `markbook_view_myMarks.php`, `markbook_view_viewMyChildrensClasses.php`, `weighting_manage.php` | Mature markbook workflows across teacher, student, and parent perspectives |
| 2 | Frappe Education | `assessment_result.py/json`, `assessment_plan.py/json`, `assessment_result_tool.py/json` | Strong schema and assessment lifecycle reference |
| 3 | OpenEduCat | Exam marksheet/result files under `openeducat_exam/models/*` | Shows marksheet register and result-line modeling |
| 4 | DASSL Gradebook | `src/webapp/gradebookServer.js`, `src/db/addAttendanceMgmt.sql` | Useful gradebook/import data model ideas, especially for PostgreSQL considerations |
| 5 | aialamin/schooladmin | `markController.js`, `markService.js`, `markRoutes.js`, `ExamMark.js` | Simple service/controller split for marks |

Selection:

- Prefer Gibbon and Frappe for workflow/schema comparison.
- Use DASSL only as a database-shape reference because it is stale.
- Do not import GPL code into this project without an explicit license/legal decision.

### Timetable

Local project evidence:

- `backend/routes/timetable.ts`
- `backend/routes/schedule.ts`
- `backend/routes/teacher/schedule.ts`
- `backend/routes/student/schedule.ts`
- `backend/routes/parent/schedule.ts`
- `src/pages/student/Timetable/*`
- `src/hooks/parent/useParentSchedule.ts`

Best repositories:

| Rank | Repository | Reusable reference files | Why selected |
| --- | --- | --- | --- |
| 1 | OpenEduCat | `openeducat_timetable/models/timetable.py`, `models/timing.py`, `report/timetable_report_student.py`, `report/timetable_report_teacher.py` | Best fit for schedule data, timing slots, and role-specific reports |
| 2 | Gibbon | `modules/Timetable/tt_view.php`, `tt_master.php`, `report_viewAvailableTeachers.php`, `spaceBooking_manage.php` | Mature school timetable and resource availability workflows |
| 3 | Frappe Education | `course_schedule.py/json/js`, `course_schedule_calendar.js` | Good schedule schema and calendar behavior reference |
| 4 | ClassSync | `App/Components/Schedule.jsx`, `App/app/timetable.jsx`, `admin/src/Components/TimeTable.jsx` | Simple React timetable display and admin timetable UI reference |
| 5 | openSIS Classic | `CleanTempSchedule.php`, `MassScheduleModal.php`, `MassScheduleSessionSet.php`, `js/SchoolScheduleReportExport.js` | SIS scheduling process reference |

Selection:

- Extract OpenEduCat and Gibbon first for scheduling domain depth.
- Use ClassSync only as a visual interaction reference after local route contracts are settled.

### Parent Portal

Local project evidence:

- `src/pages/parent/ParentApp.tsx`
- `src/pages/parent/Children/index.tsx`
- `src/pages/parent/Attendance/index.tsx`
- `src/pages/parent/Grades/index.tsx`
- `src/pages/parent/Messages/index.tsx`
- `src/pages/parent/Fees/index.tsx`
- `backend/routes/parent/*`
- `tests/parent-dashboard-api.test.ts`
- `tests/parent-api-audit.ts`

Best repositories:

| Rank | Repository | Reusable reference files | Why selected |
| --- | --- | --- | --- |
| 1 | OpenEduCat | `openeducat_parent/models/parent.py`, `parent_relationship.py`, `views/parent_view.xml`, `tests/test_parent.py` | Strong parent and relationship model reference |
| 2 | Frappe Education | `guardian.py/json`, `guardian_student.py/json`, `guardian_interest.py/json`, `test_guardian.py` | Good guardian relationship and interest model reference |
| 3 | Gibbon | `modules/Markbook/markbook_view_viewMyChildrensClasses.php`, `modules/Students/report_student_emergencySummary.php` | Parent-facing child academic and emergency-summary workflows |
| 4 | openSIS Classic | `ParentLookup.php`, `SideForStudent.php` | Useful parent/student lookup process reference |
| 5 | crazymodifier/school-management-system | `parent/dashboard.php`, `parent/timetable.php`, `parent/periods.php`, `parent/sidebar.php` | Only useful for broad page inventory; code shape is not compatible |

Selection:

- Focus on guardian/child authorization, custody, and relationship modeling.
- Do not use page-flow-only PHP projects as implementation sources.

### Exams And Assessments

Local project evidence:

- `backend/routes/exams.ts`
- `backend/routes/teacher/exams.ts`
- `backend/routes/student/exams.ts`
- `backend/routes/parent/exams.ts`
- `src/pages/teacher/Exams/*`
- `src/pages/student/Exams/*`
- `src/pages/parent/Exams/index.tsx`

Best repositories:

| Rank | Repository | Reusable reference files | Why selected |
| --- | --- | --- | --- |
| 1 | OpenEduCat | `openeducat_exam/models/exam.py`, `exam_session.py`, `exam_attendees.py`, `marksheet_register.py`, `result_line.py`, `wizard/room_distribution.py`, `tests/test_exam.py` | Most complete exam, marksheet, room, and attendee model set |
| 2 | Frappe Education | `assessment_plan.py/json`, `assessment_result.py/json`, `assessment_result_detail.py/json`, `test_assessment_plan.py` | Strong assessment plan/result schema reference |
| 3 | Gibbon | `modules/Formal Assessment/internalAssessment_write.php`, `internalAssessment_write_data.php`, `externalAssessment.php` | Mature formal assessment workflows |
| 4 | OpenEduCat Timetable | Timetable files that affect exam scheduling | Useful for room/time conflict checks |
| 5 | Yogndrr MERN | `StudentExamMarks.js` | Simple exam-marks UI reference only |

Selection:

- Use OpenEduCat and Frappe to compare model completeness.
- Use Gibbon to compare assessment workflow states.
- Do not import any assessment logic until local grade publishing and permission rules are approved.

## Current Extraction Status

Created:

```text
external_research/
  attendance/
  grades/
  timetable/
  parent-portal/
  exams/
```

Extracted with `ghgrab`:

| Folder | Source | Files |
| --- | --- | --- |
| `external_research/attendance` | OpenEduCat | `attendance_sheet.py`, `attendance_line.py`, `attendance_session.py`, `student_attendance_report.py`, `test_attendance.py` |
| `external_research/attendance/gibbon-attendance` | Gibbon | `attendance_take_byCourseClass.php`, `report_studentHistory.php`, `moduleFunctions.php` |
| `external_research/attendance/sakai-attendance` | Sakai Attendance | `AttendanceRecord.java`, `AttendanceStatus.java`, `AttendanceStats.java`, `AttendanceStatCalcService.java`, `attendance-1.0-mysql.sql` |
| `external_research/attendance/aialamin-schooladmin` | aialamin/schooladmin | `attendanceController.js`, `attendanceRoutes.js`, `attendanceService.js`, `EmployeeAttendance.js` |
| `external_research/attendance/yogndrr-mern` | Yogndrr MERN | `attendanceCalculator.js`, `StudentAttendance.js`, `ViewStdAttendance.js` |
| `external_research/grades/gibbon-markbook` | Gibbon Markbook | `markbook_edit_data.php`, `markbook_view_myMarks.php`, `markbook_view_viewMyChildrensClasses.php`, `weighting_manage.php`, `moduleFunctions.php` |
| `external_research/grades/frappe-assessment` | Frappe Education | `assessment_plan.py`, `assessment_plan.json`, `assessment_result.py`, `assessment_result.json`, `assessment_result_detail.py`, `assessment_result_detail.json` |
| `external_research/grades/aialamin-schooladmin` | aialamin/schooladmin | `markController.js`, `markRoutes.js`, `markService.js`, `ExamMark.js` |
| `external_research/timetable/openeducat-timetable` | OpenEduCat | `timetable.py`, `timing.py`, `timetable_report_student.py`, `timetable_report_teacher.py`, `test_timetable.py` |
| `external_research/timetable/gibbon-timetable` | Gibbon Timetable | `tt_view.php`, `tt_master.php`, `report_viewAvailableTeachers.php`, `spaceBooking_manage.php`, `moduleFunctions.php` |
| `external_research/timetable/classsync` | ClassSync | `Schedule.jsx`, `timetable.jsx` |
| `external_research/parent-portal/openeducat-parent` | OpenEduCat | `parent.py`, `parent_relationship.py`, `parent_view.xml`, `parent_relationship_view.xml`, `test_parent.py` |
| `external_research/parent-portal/frappe-guardian` | Frappe Education | `guardian.py`, `guardian.json`, `guardian_student.py`, `guardian_student.json`, `test_guardian.py` |
| `external_research/parent-portal/gibbon-parent-markbook` | Gibbon Markbook | `markbook_view_myMarks.php`, `markbook_view_viewMyChildrensClasses.php` |
| `external_research/parent-portal/opensis-classic` | openSIS Classic | `ParentLookup.php`, `SideForStudent.php`, `GetGradeFnc.php`, `AttendanceFnc.php` |
| `external_research/exams/openeducat-exam` | OpenEduCat | `exam.py`, `exam_session.py`, `exam_attendees.py`, `marksheet_register.py`, `result_line.py`, `room_distribution.py`, `test_exam.py` |
| `external_research/exams/frappe-assessment` | Frappe Education | `assessment_plan.py`, `assessment_plan.json`, `assessment_result.py`, `assessment_result.json`, `assessment_result_tool.py`, `assessment_result_tool.json` |
| `external_research/exams/yogndrr-mern` | Yogndrr MERN | `StudentExamMarks.js`, `student_controller.js`, `studentSchema.js` |

Attempted but not completed:

| Source | Reason |
| --- | --- |
| openSIS Classic parent lookup extraction | The `ghgrab` command timed out after five minutes, but four selected files were present afterward and are included in this research set. Treat the source as partially extracted. |
| ClassSync separate admin timetable retry | The repo has `timetable.jsx` and `TimeTable.jsx`, which collide on Windows case-insensitive paths. The retained `external_research/timetable/classsync/timetable.jsx` is the admin timetable component; a separate retry for the alternate casing hit the GitHub rate limit. |

## Decision Rules For Future Extraction

- Download files only after the local purpose is clear.
- Avoid package manifests, lockfiles, images, generated assets, vendor directories, demos, and translations unless the specific file is needed for schema or workflow comparison.
- Prefer model, route/controller, service, validation, test, and report files over decorative UI.
- Keep external files in `external_research/`; never place them under `backend/`, `src/`, `shared/`, `tests/`, or `mobile/`.
- Treat licenses as a risk item. Research does not grant approval to copy code into the product.
