import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin student growth wires", () => {
  it("uses shared contracts and typed hooks for skills, wellness, and study plans", () => {
    const shared = read("shared/admin-student-growth.ts");
    const skillsHook = read("apps/web/src/hooks/admin-school/useSkills.ts");
    const wellnessHook = read("apps/web/src/hooks/admin-school/useWellness.ts");
    const studyPlansHook = read("apps/web/src/hooks/admin-school/useStudyPlans.ts");

    expect(shared).toContain("adminSkillCategories");
    expect(shared).toContain('"soft-skill"');
    expect(shared).toContain('"leadership"');
    expect(shared).toContain("adminWellnessCategories");
    expect(shared).toContain('"academic-stress"');
    expect(shared).toContain("adminWellnessSeverities");
    expect(shared).toContain('"moderate"');
    expect(shared).toContain("adminStudyPlanStatuses");
    expect(shared).toContain("AdminStudentGrowthDeleteResult");
    expect(shared).not.toContain('"language"');
    expect(shared).not.toContain('"medium"');
    expect(shared).not.toContain('"draft"');

    for (const hook of [skillsHook, wellnessHook, studyPlansHook]) {
      expect(hook).toContain("../../../shared/admin-student-growth");
      expect(hook).toContain("UseQueryResult");
      expect(hook).toContain("UseMutationResult");
      expect(hook).toContain("return data.data");
      expect(hook).not.toContain("URLSearchParams");
      expect(hook).not.toContain("data.data as");
    }

    expect(skillsHook).toContain("buildSkillParams");
    expect(wellnessHook).toContain("buildWellnessParams");
    expect(studyPlansHook).toContain("buildStudyPlanParams");
  });

  it("hardens growth backend routes with strict admin-only validation", () => {
    const skillsRoute = read("backend/routes/skills.ts");
    const wellnessRoute = read("backend/routes/wellness.ts");
    const studyPlansRoute = read("backend/routes/studyplans.ts");
    const validations = read("backend/validations/index.ts");

    for (const route of [skillsRoute, wellnessRoute, studyPlansRoute]) {
      expect(route).toContain('router.use(restrictTo("admin"))');
      expect(route).toContain("School-scoped admin access required");
      expect(route).toContain("assertStudentBelongsToSchool");
      expect(route).toContain("WHERE id = ? AND school_id = ?");
      expect(route).toContain("data: getDeleteResult(req.params.id)");
      expect(route).not.toContain('restrictTo("admin", "teacher")');
      expect(route).not.toContain("results:");
      expect(route).not.toContain("SELECT *");
      expect(route).not.toContain('message: "');
    }

    expect(skillsRoute).toContain("validate(skillListSchema)");
    expect(skillsRoute).toContain("validate(skillCreateSchema)");
    expect(skillsRoute).toContain("validate(skillUpdateSchema)");
    expect(skillsRoute).toContain("validate(skillIdSchema)");
    expect(skillsRoute).toContain("body.progress ?? 0");
    expect(skillsRoute).not.toContain(".run(req.user.id, req.params.id)");

    expect(wellnessRoute).toContain("validate(wellnessListSchema)");
    expect(wellnessRoute).toContain("validate(wellnessCreateSchema)");
    expect(wellnessRoute).toContain("validate(wellnessUpdateSchema)");
    expect(wellnessRoute).toContain("validate(wellnessIdSchema)");
    expect(wellnessRoute).not.toContain(".run(req.user.id, req.params.id)");

    expect(studyPlansRoute).toContain("validate(studyPlanListSchema)");
    expect(studyPlansRoute).toContain("validate(studyPlanCreateSchema)");
    expect(studyPlansRoute).toContain("validate(studyPlanUpdateSchema)");
    expect(studyPlansRoute).toContain("validate(studyPlanProgressSchema)");
    expect(studyPlansRoute).toContain("status = ?");
    expect(studyPlansRoute).not.toContain("updates.join");

    expect(validations).toContain("export const skillListSchema");
    expect(validations).toContain("export const wellnessListSchema");
    expect(validations).toContain("export const studyPlanListSchema");
    expect(validations).toContain("adminSkillCategories");
    expect(validations).toContain("adminWellnessCategories");
    expect(validations).toContain("adminStudyPlanStatuses");
    expect(validations).toContain("At least one skill field is required");
    expect(validations).toContain("At least one wellness field is required");
    expect(validations).toContain("At least one study plan field is required");
    expect(validations).toContain("At least one study plan progress field is required");
  });

  it("wires pages to real student selectors and shared enum options", () => {
    const selector = read("apps/web/src/pages/admin-school/StudentPortal/StudentSelector.tsx");
    const skillsPage = read("apps/web/src/pages/admin-school/StudentPortal/Skills/index.tsx");
    const wellnessPage = read("apps/web/src/pages/admin-school/StudentPortal/Wellness/index.tsx");
    const studyPlansPage = read(
      "apps/web/src/pages/admin-school/StudentPortal/StudyPlans/index.tsx",
    );

    expect(selector).toContain("students.map");
    expect(selector).toContain("Select a student");
    expect(selector).toContain("No students are available");

    for (const page of [skillsPage, wellnessPage, studyPlansPage]) {
      expect(page).toContain("StudentSelector");
      expect(page).toContain("useStudentOptions");
      expect(page).not.toContain("useStudents()");
      expect(page).toContain("onRetryStudents");
      expect(page).not.toContain('placeholder="Enter student ID"');
      expect(page).not.toContain("Student ID *");
    }

    expect(skillsPage).toContain("adminSkillCategories");
    expect(skillsPage).toContain("adminSkillLevels");
    expect(skillsPage).toContain("isAdminSkillCategory");
    expect(skillsPage).not.toContain('value="language"');
    expect(skillsPage).not.toContain('value="other"');
    expect(skillsPage).not.toContain("as CreateSkillPayload");

    expect(wellnessPage).toContain("adminWellnessCategories");
    expect(wellnessPage).toContain("adminWellnessSeverities");
    expect(wellnessPage).toContain("isAdminWellnessSeverity");
    expect(wellnessPage).not.toContain("academic_stress");
    expect(wellnessPage).not.toContain('value="behavioral"');
    expect(wellnessPage).not.toContain('value="medium"');
    expect(wellnessPage).not.toContain("as CreateWellnessPayload");

    expect(studyPlansPage).toContain("start_date_required");
    expect(studyPlansPage).toContain('start_date: ""');
    expect(studyPlansPage).not.toContain('status: "draft"');
    expect(studyPlansPage).not.toContain('value="draft"');
  });
});
