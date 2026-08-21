import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin timetable wires", () => {
  it("uses shared timetable contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-timetable.ts");
    const hook = read("apps/web/src/hooks/admin-school/useTimetable.ts");

    expect(shared).toContain("AdminTimetableSlot");
    expect(shared).toContain("adminTimetableDays");
    expect(shared).toContain("AdminTimetableGrid");
    expect(shared).toContain("AdminTimetableDeleteResponse");

    expect(hook).toContain("../../../shared/admin-timetable");
    expect(hook).toContain("AdminTimetableListResponse");
    expect(hook).toContain("AdminTimetableGridResponse");
    expect(hook).toContain("AdminTimetableDeleteResponse");
    expect(hook).toContain("adminTimetableKeys");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("data.data as");
    expect(hook).not.toContain("new URLSearchParams");
  });

  it("wires the admin timetable page to real course and teacher selectors", () => {
    const page = read("apps/web/src/pages/admin-school/TeacherCockpit/Timetable/index.tsx");

    expect(page).toContain("useCourses");
    expect(page).toContain("useUsers");
    expect(page).toContain('role: "teacher"');
    expect(page).toContain("Select a course");
    expect(page).toContain("Select a teacher");
    expect(page).toContain("<Pencil");
    expect(page).not.toContain("Course ID");
    expect(page).not.toContain("Teacher ID");
    expect(page).not.toContain("FormData");
    expect(page).not.toContain("mutateAsync");
    expect(page).not.toContain("catch {");
    expect(page).not.toContain("Ãƒ");
    expect(page).not.toContain("Ã¢");
  });

  it("hardens timetable routes with strict validation, scoped reads, and shared teacher ownership", () => {
    const route = read("backend/routes/timetable.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin", "teacher"))');
    expect(route).toContain("validate(timetableListSchema)");
    expect(route).toContain("validate(timetableGridSchema)");
    expect(route).toContain("validate(timetableIdSchema)");
    expect(route).toContain("validate(timetableCreateSchema)");
    expect(route).toContain("validate(timetableUpdateSchema)");
    expect(route).toContain("LEFT JOIN courses");
    expect(route).toContain("LEFT JOIN users");
    expect(route).toContain("WHERE ts.id = ? AND ts.school_id = ?");
    expect(route).toContain('req.user.role === "teacher"');
    expect(route).toContain("assertCanManageTimetableSlot");
    expect(route).toContain('res.json({ status: "success", data');
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("results:");
    expect(route).not.toContain('message: "Timetable slot deleted"');

    expect(validations).toContain("export const timetableListSchema");
    expect(validations).toContain("export const timetableGridSchema");
    expect(validations).toContain("export const timetableIdSchema");
    expect(validations).toContain("export const timetableCreateSchema");
    expect(validations).toContain("export const timetableUpdateSchema");
    expect(validations).toContain("adminTimetableDays");
    expect(validations).toContain("At least one timetable field is required");
  });
});
