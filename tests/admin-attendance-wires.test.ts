import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin attendance wires", () => {
  it("uses shared attendance contracts and typed hook envelopes", assertSharedAttendanceContracts);
  it("uses real student selector wiring in the HR attendance page", assertAttendancePageSelector);
  it("wires the existing attendance update hook into the HR attendance page", assertUpdateHookWire);
  it("hardens attendance route validation and response envelopes", assertBackendHardening);
});

function assertSharedAttendanceContracts() {
  const shared = read("shared/admin-attendance.ts");
  const types = read("apps/web/src/types/index.ts");
  const hook = read("apps/web/src/hooks/admin-school/useAttendance.ts");

  expect(shared).toContain("AdminAttendanceSuccessResponse");
  expect(shared).toContain("adminAttendanceStatuses");
  expect(shared).toContain("AdminAttendanceRecord");
  expect(shared).toContain("AdminAttendanceCreatePayload");
  expect(shared).toContain("AdminAttendanceBulkCreatePayload");
  expect(shared).toContain("AdminAttendanceUpdatePayload");
  expect(shared).toContain("AdminAttendanceListResponse");
  expect(shared).toContain("AdminAttendanceBulkCreateResponse");
  expect(shared).toContain("AdminAttendanceDeleteResponse");
  expect(types).toContain('from "../../shared/admin-attendance"');
  expect(types).toContain("AdminAttendanceRecord as AttendanceRecord");
  expect(types).toContain("AdminAttendanceCreatePayload as CreateAttendancePayload");
  assertAttendanceHookContracts(hook);
}

function assertAttendanceHookContracts(hook: string) {
  expect(hook).toContain("../../../shared/admin-attendance");
  expect(hook).toContain("ADMIN_ATTENDANCE_QUERY_KEY");
  expect(hook).toContain("AdminAttendanceListResponse");
  expect(hook).toContain("AdminAttendanceRecordResponse");
  expect(hook).toContain("AdminAttendanceBulkCreateResponse");
  expect(hook).toContain("AdminAttendanceDeleteResponse");
  expect(hook).toContain("useRecordAttendanceBatch");
  expect(hook).toContain('"/attendance/bulk"');
  expect(hook).toContain("return data.data");
  expect(hook).toContain("buildAttendanceParams");
  expect(hook).not.toContain("as AttendanceRecord");
  expect(hook).not.toContain("data.data as");
}

function assertAttendancePageSelector() {
  const page = read("apps/web/src/pages/admin-school/HRStaff/Attendance/index.tsx");

  expect(page).toContain("useStudentOptions");
  expect(page).toContain("StudentSelector");
  expect(page).toContain("adminAttendanceStatuses");
  expect(page).toContain("type AdminAttendanceFilters");
  expect(page).toContain("activeAttendanceFilters");
  expect(page).toContain("allAttendance");
  expect(page).toContain("useAttendance(activeAttendanceFilters)");
  expect(page).toContain("students = []");
  expect(page).toContain("isStudentsLoading");
  expect(page).toContain("isStudentsError");
  expect(page).toContain("retryStudents");
  expect(page).toContain("students.length === 0");
  expect(page).not.toContain("void refetchStudents()");
  expect(page).not.toContain("attendance.enter_student_id");
  expect(page).not.toContain("useRef<HTMLInputElement>");
  expect(page).not.toContain(["as", "AttendanceStatus"].join(" "));
}

function assertUpdateHookWire() {
  const page = read("apps/web/src/pages/admin-school/HRStaff/Attendance/index.tsx");

  expect(page).toContain("useUpdateAttendance");
  expect(page).toContain("const updateAttendance = useUpdateAttendance()");
  expect(page).toContain("editTarget");
  expect(page).toContain("setEditTarget(record)");
  expect(page).toContain("updateAttendance.mutate");
  expect(page).toContain('"attendance.edit_attendance"');
  expect(page).toContain("Pencil");
  expect(page).toContain("isSaving");
  expect(page).toContain("closeForm()");
  expect(page).not.toContain("setFormStatus(e.target.value as");
}

function assertBackendHardening() {
  const route = read("backend/routes/attendance.ts");
  const validations = read("backend/validations/index.ts");

  expect(route).toContain("validate(attendanceListSchema)");
  expect(route).toContain("validate(attendanceReportSchema)");
  expect(route).toContain("validate(attendanceBulkSchema)");
  expect(route).toContain("validate(attendanceIdSchema)");
  expect(route).toContain("validate(attendanceUpdateSchema)");
  expect(route).toContain("validate(attendanceDeleteSchema)");
  expect(route).toContain("AdminAttendanceRecord");
  expect(route).toContain("logAsyncFailure");
  expect(route).toContain("s.name as student_name");
  expect(route).toContain('res.json({ status: "success", data: { id: req.params.id } })');
  expect(route).not.toContain("catch(() => undefined)");
  assertAttendanceValidationContracts(validations);
}

function assertAttendanceValidationContracts(validations: string) {
  expect(validations).toContain("adminAttendanceStatuses");
  expect(validations).toContain("export const attendanceListSchema");
  expect(validations).toContain("export const attendanceReportSchema");
  expect(validations).toContain("export const attendanceBulkSchema");
  expect(validations).toContain("export const attendanceIdSchema");
  expect(validations).toContain("export const attendanceUpdateSchema");
  expect(validations).toContain("export const attendanceDeleteSchema");
  expect(validations).toContain("Invalid attendance record ID");
  expect(validations).toContain("Invalid attendance date");
  expect(validations).toContain("date_from must be on or before date_to");
}
