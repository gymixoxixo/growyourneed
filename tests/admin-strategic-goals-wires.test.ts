import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin strategic goals wires", () => {
  it("uses shared strategic-goals contracts in types, hooks, and pages", () => {
    const shared = read("shared/admin-strategic-goals.ts");
    const srcTypes = read("src/types/index.ts");
    const objectivesHook = read("src/hooks/admin-school/useObjectives.ts");
    const kpisHook = read("src/hooks/admin-school/useKPIs.ts");
    const strategicHook = read("src/hooks/admin-school/useStrategic.ts");
    const objectivesPage = read(
      "src/pages/admin-school/StrategicGoals/Objectives/index.tsx",
    );
    const kpisPage = read("src/pages/admin-school/StrategicGoals/KPIs/index.tsx");
    const milestonesPage = read(
      "src/pages/admin-school/StrategicGoals/Milestones/index.tsx",
    );
    const createMilestoneModal = read(
      "src/pages/admin-school/StrategicGoals/Milestones/CreateMilestoneModal.tsx",
    );
    const progressPage = read(
      "src/pages/admin-school/StrategicGoals/Progress/index.tsx",
    );

    expect(shared).toContain("AdminStrategicSuccessResponse");
    expect(shared).toContain("AdminObjective");
    expect(shared).toContain("AdminKpi");
    expect(shared).toContain("AdminMilestone");
    expect(shared).toContain("AdminSchoolProgressData");
    expect(shared).toContain("adminObjectiveStatuses");
    expect(shared).toContain("adminMilestoneStatuses");

    expect(srcTypes).toContain("../../shared/admin-strategic-goals");
    expect(srcTypes).toContain("export type Objective = AdminObjective");
    expect(srcTypes).toContain("export type KPI = AdminKpi");
    expect(srcTypes).toContain("export type Milestone = AdminMilestone");

    for (const hook of [objectivesHook, kpisHook, strategicHook]) {
      expect(hook).toContain("../../../shared/admin-strategic-goals");
      expect(hook).not.toContain("data.data as");
    }

    expect(objectivesHook).toContain("AdminObjectiveListResponse");
    expect(objectivesHook).toContain("AdminObjectiveDeleteResponse");
    expect(objectivesHook).toContain("objectivesQueryKey");
    expect(kpisHook).toContain("AdminKpiListResponse");
    expect(kpisHook).toContain("AdminKpiDeleteResponse");
    expect(kpisHook).toContain("kpisQueryKey");
    expect(strategicHook).toContain("AdminMilestoneListResponse");
    expect(strategicHook).toContain("AdminSchoolProgressResponse");
    expect(strategicHook).toContain("AdminStudentProgressResponse");
    expect(strategicHook).toContain("milestonesQueryKey");
    expect(strategicHook).toContain("progressQueryKey");

    expect(objectivesPage).toContain("adminObjectiveStatuses");
    expect(objectivesPage).toContain("statusFilter");
    expect(objectivesPage).toContain("useObjectives(listFilters)");
    expect(objectivesPage).toContain("refetchObjectives");
    expect(objectivesPage).toContain("refetchAllObjectives");
    expect(objectivesPage).toContain("objectives_load_failed");
    expect(objectivesPage).toContain("getErrorMessage");
    expect(objectivesPage).toContain("isAxiosError");
    expect(objectivesPage).not.toContain('"in_progress"');
    expect(objectivesPage).not.toContain("ObjTab");
    expect(kpisPage).toContain("AdminKpiCreatePayload");
    expect(kpisPage).toContain("categoryFilter");
    expect(kpisPage).toContain("useKPIs(kpiFilters)");
    expect(kpisPage).toContain("refetchKpis");
    expect(kpisPage).toContain("refetchAllKpis");
    expect(kpisPage).toContain("categoryOptions");
    expect(kpisPage).toContain('formValue !== ""');
    expect(kpisPage).toContain("kpis_load_failed");
    expect(kpisPage).not.toContain('"—"');
    expect(milestonesPage).toContain("statusFilter");
    expect(milestonesPage).toContain("useMilestones(listFilters)");
    expect(milestonesPage).toContain("refetchMilestones");
    expect(milestonesPage).toContain("refetchAllMilestones");
    expect(milestonesPage).toContain("milestones_load_failed");
    expect(milestonesPage).not.toContain("filteredMilestones");
    expect(milestonesPage).not.toContain('useState("Upcoming")');
    expect(objectivesPage).toContain("firstInputRef.current?.focus()");
    expect(kpisPage).toContain("firstInputRef.current?.focus()");
    expect(milestonesPage).toContain("firstInputRef.current?.focus()");
    expect(createMilestoneModal).toContain("titleRef.current?.focus()");
    for (const file of [
      objectivesPage,
      kpisPage,
      milestonesPage,
      createMilestoneModal,
    ]) {
      expect(file).not.toContain("setTimeout");
      expect(file).not.toContain("window.clearTimeout");
    }
    expect(createMilestoneModal).toContain("createMilestone.isPending");
    expect(createMilestoneModal).toContain("closeModal(true)");
    expect(progressPage).toContain("AdminObjectiveProgress");
    expect(progressPage).toContain("onRetry={() => void refetch()}");
    expect(progressPage).not.toContain("in_progress");
    for (const page of [
      objectivesPage,
      kpisPage,
      milestonesPage,
      progressPage,
    ]) {
      expect(page).not.toContain("<ErrorState />");
    }
  });

  it("wires milestone create and edit forms to real objective selectors", () => {
    const milestonesPage = read(
      "src/pages/admin-school/StrategicGoals/Milestones/index.tsx",
    );
    const createModal = read(
      "src/pages/admin-school/StrategicGoals/Milestones/CreateMilestoneModal.tsx",
    );

    for (const file of [milestonesPage, createModal]) {
      expect(file).toContain("useObjectives");
      expect(file).toContain("No linked objective");
      expect(file).not.toContain("Objective ID");
      expect(file).not.toContain("Link to objective UUID");
      expect(file).not.toContain("as CreateMilestonePayload");
    }

    expect(milestonesPage).toContain("setEditObjectiveId");
    expect(milestonesPage).toContain("objective_id: editObjectiveId || null");
    expect(createModal).toContain("AdminMilestoneCreatePayload");
    expect(createModal).toContain("payload.objective_id = form.objective_id");
  });

  it("hardens strategic backend routes as admin-only and strictly validated", () => {
    const objectivesRoute = read("backend/routes/objectives.ts");
    const kpisRoute = read("backend/routes/kpis.ts");
    const milestonesRoute = read("backend/routes/milestones.ts");
    const progressRoute = read("backend/routes/progress.ts");
    const validations = read("backend/validations/index.ts");

    for (const route of [
      objectivesRoute,
      kpisRoute,
      milestonesRoute,
      progressRoute,
    ]) {
      expect(route).toContain('router.use(restrictTo("admin"))');
      expect(route).toContain("School-scoped admin access required");
      expect(route).toContain('status: "success"');
      expect(route).toContain("data");
      expect(route).not.toContain("SELECT *");
      expect(route).not.toContain("results:");
      expect(route).not.toContain('message: "Objective deleted"');
      expect(route).not.toContain('message: "KPI deleted"');
      expect(route).not.toContain('message: "Milestone deleted"');
    }

    expect(objectivesRoute).toContain("validate(objectiveListSchema)");
    expect(objectivesRoute).toContain("validate(objectiveIdSchema)");
    expect(objectivesRoute).toContain("validate(objectiveCreateSchema)");
    expect(objectivesRoute).toContain("validate(objectiveUpdateSchema)");
    expect(objectivesRoute).toContain("payload.progress ?? 0");

    expect(kpisRoute).toContain("validate(kpiListSchema)");
    expect(kpisRoute).toContain("validate(kpiIdSchema)");
    expect(kpisRoute).toContain("validate(kpiCreateSchema)");
    expect(kpisRoute).toContain("validate(kpiUpdateSchema)");
    expect(kpisRoute).toContain("payload.value ?? 0");

    expect(milestonesRoute).toContain("validate(milestoneListSchema)");
    expect(milestonesRoute).toContain("validate(milestoneIdSchema)");
    expect(milestonesRoute).toContain("validate(milestoneCreateSchema)");
    expect(milestonesRoute).toContain("validate(milestoneUpdateSchema)");
    expect(milestonesRoute).toContain("assertObjectiveInSchool");

    expect(progressRoute).toContain("validate(progressListSchema)");
    expect(progressRoute).toContain("assertStudentInSchool");
    expect(progressRoute).toContain("AND c.school_id = g.school_id");
    expect(progressRoute).toContain("AND c.school_id = a.school_id");

    expect(validations).toContain("export const objectiveListSchema");
    expect(validations).toContain("export const objectiveUpdateSchema");
    expect(validations).toContain("export const kpiListSchema");
    expect(validations).toContain("export const kpiUpdateSchema");
    expect(validations).toContain("export const milestoneListSchema");
    expect(validations).toContain("export const milestoneUpdateSchema");
    expect(validations).toContain("export const progressListSchema");
    expect(validations).toContain("adminObjectiveStatuses");
    expect(validations).toContain("adminMilestoneStatuses");
    expect(validations).toContain("strategicDateSchema");
    expect(validations).toContain("strategicDateSchema.safeParse");
    expect(validations).toContain("Date must use YYYY-MM-DD");
    expect(validations).toContain("Invalid strategic date");
  });
});
