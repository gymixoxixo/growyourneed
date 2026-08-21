import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin course and schedule wires", () => {
  it("uses shared course and schedule contracts in legacy type exports and hooks", () => {
    const shared = read("shared/admin-course-schedule.ts");
    const types = read("apps/web/src/types/index.ts");
    const courseHook = read("apps/web/src/hooks/admin-school/useCourses.ts");
    const scheduleHook = read("apps/web/src/hooks/admin-school/useSchedule.ts");

    expect(shared).toContain("AdminCourse");
    expect(shared).toContain("AdminScheduleEntry");
    expect(shared).toContain("adminCourseStatuses");
    expect(shared).toContain("adminScheduleDays");
    expect(shared).toContain("AdminCourseDeleteResponse");
    expect(shared).toContain("AdminScheduleDeleteResponse");

    expect(types).toContain("AdminCourse as Course");
    expect(types).toContain("AdminScheduleEntry as ScheduleEntry");
    expect(types).not.toContain("export interface Course extends BaseEntity");
    expect(types).not.toContain("export interface ScheduleEntry extends BaseEntity");

    expect(courseHook).toContain("../../../shared/admin-course-schedule");
    expect(courseHook).toContain("AdminCourseListResponse");
    expect(courseHook).toContain("AdminCourseDeleteResponse");
    expect(courseHook).toContain("courseFiltersKey");
    expect(courseHook).toContain("return data.data");
    expect(courseHook).not.toContain("data.data as Course");
    expect(courseHook).not.toContain("await apiClient.delete(`/courses/${id}`)");

    expect(scheduleHook).toContain("../../../shared/admin-course-schedule");
    expect(scheduleHook).toContain("AdminScheduleListResponse");
    expect(scheduleHook).toContain("AdminScheduleDeleteResponse");
    expect(scheduleHook).toContain("scheduleFiltersKey");
    expect(scheduleHook).toContain("return data.data");
    expect(scheduleHook).not.toContain("data.data as ScheduleEntry");
    expect(scheduleHook).not.toContain("await apiClient.delete(`/schedule/${id}`)");
  });

  it("hardens course and schedule routes with strict validation and typed envelopes", () => {
    const courseRoute = read("backend/routes/courses.ts");
    const scheduleRoute = read("backend/routes/schedule.ts");
    const validations = read("backend/validations/index.ts");

    expect(courseRoute).toContain('router.use(restrictTo("admin", "teacher"))');
    expect(courseRoute).toContain("School-scoped course access required");
    expect(courseRoute).toContain("validate(courseListSchema)");
    expect(courseRoute).toContain("validate(courseCreateSchema)");
    expect(courseRoute).toContain("validate(courseUpdateSchema)");
    expect(courseRoute).toContain("validate(courseDeleteSchema)");
    expect(courseRoute).toContain("Course teacher not found for this school");
    expect(courseRoute).toContain("c.school_id = u.school_id");
    expect(courseRoute).toContain("data: { id: req.params.id }");
    expect(courseRoute).not.toContain("results:");
    expect(courseRoute).not.toContain('message: "Course deleted"');
    expect(courseRoute).not.toContain("credits || 0");

    expect(scheduleRoute).toContain('router.use(restrictTo("admin", "teacher"))');
    expect(scheduleRoute).toContain("validate(scheduleListSchema)");
    expect(scheduleRoute).toContain("validate(scheduleIdSchema)");
    expect(scheduleRoute).toContain("validate(scheduleCreateSchema)");
    expect(scheduleRoute).toContain("validate(scheduleUpdateSchema)");
    expect(scheduleRoute).toContain("validate(scheduleDeleteSchema)");
    expect(scheduleRoute).toContain("getScheduleEntry");
    expect(scheduleRoute).toContain("data: { id: req.params.id }");
    expect(scheduleRoute).not.toContain("results:");
    expect(scheduleRoute).not.toContain('message: "Schedule entry deleted"');
    expect(scheduleRoute).not.toContain("SELECT *");

    expect(validations).toContain("export const courseListSchema");
    expect(validations).toContain("export const courseUpdateSchema");
    expect(validations).toContain("export const scheduleListSchema");
    expect(validations).toContain("export const scheduleUpdateSchema");
    expect(validations).toContain("adminCourseStatuses");
    expect(validations).toContain("adminScheduleDays");
    expect(validations).toContain("At least one course field is required");
    expect(validations).toContain("At least one schedule field is required");
  });
});
