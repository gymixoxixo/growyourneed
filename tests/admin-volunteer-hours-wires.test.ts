import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin volunteer hours wires", () => {
  it("uses shared volunteer-hour contracts in hooks and page wiring", () => {
    const shared = read("shared/admin-volunteer-hours.ts");
    const hook = read("apps/web/src/hooks/admin-school/useAdminVolunteerHours.ts");
    const page = read("apps/web/src/pages/admin-school/AdminOps/VolunteerHours/index.tsx");

    expect(shared).toContain("AdminVolunteerHoursSuccessResponse");
    expect(shared).toContain("AdminServiceHour");
    expect(shared).toContain("AdminServiceHourLeaderboardEntry");
    expect(shared).toContain("AdminServiceHourFilters");
    expect(shared).toContain("adminServiceHourUserTypes");
    expect(shared).toContain("adminServiceHourVerifiedFilters");

    expect(hook).toContain("../../../shared/admin-volunteer-hours");
    expect(hook).toContain("ServiceHourFilters = AdminServiceHourFilters");
    expect(hook).toContain("AdminServiceHourListResponse");
    expect(hook).toContain("AdminServiceHourLeaderboardResponse");
    expect(hook).toContain("AdminServiceHourDeleteResponse");
    expect(hook).toContain("textParam(filters?.user_id)");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("status: string");
    expect(hook).not.toContain("interface ServiceHour");
    expect(hook).not.toContain("URLSearchParams");
    expect(hook).not.toContain("|| undefined");

    expect(page).toContain("../../../../../shared/admin-volunteer-hours");
    expect(page).toContain("adminServiceHourUserTypes");
    expect(page).toContain("useVolunteerHours(activeFilters)");
    expect(page).toContain("ServiceHourFilters");
    expect(page).toContain("filterUserType");
    expect(page).toContain("filterUserId");
    expect(page).toContain("filterVerified");
    expect(page).toContain('setFilterUserId("")');
    expect(page).toContain("filterUserOptions.map");
    expect(page).toContain("resetFilters");
    expect(page).toContain("useUsers");
    expect(page).toContain("role: userType");
    expect(page).toContain('role: filterUserType === "all" ? undefined : filterUserType');
    expect(page).toContain("userOptions.map");
    expect(page).toContain("isError");
    expect(page).toContain("refetch");
    expect(page).toContain("readErrorMessage");
    expect(page).toContain("isServiceHourUserType");
    expect(page).toContain("isVolunteerVerificationFilter");
    expect(page).toContain("isSaveDisabled");
    expect(page).toContain("No volunteer records match these filters");
    expect(page).toContain("loading={deleteHour.isPending}");
    expect(page).not.toContain("catch {");
    expect(page).not.toContain("interface ServiceHour");
    expect(page).not.toContain("interface LeaderboardEntry");
    expect(page).not.toContain("const USER_TYPES = [");
    expect(page).not.toContain("User ID");
    expect(page).not.toContain("hours as ServiceHour");
    expect(page).not.toContain("leaderboard as LeaderboardEntry");
    expect(page).not.toContain("as ServiceHourUserType");
  });

  it("hardens volunteer-hour route and validation without removing existing staff access", () => {
    const route = read("backend/routes/admin/volunteer-hours.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin", "staff"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(serviceHourListSchema)");
    expect(route).toContain("validate(serviceHourLeaderboardSchema)");
    expect(route).toContain("validate(serviceHourCreateSchema)");
    expect(route).toContain("validate(serviceHourIdSchema)");
    expect(route).toContain("role = ?");
    expect(route).toContain("WHERE h.id = ? AND h.school_id = ?");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).not.toContain("SELECT h.*");
    expect(route).not.toContain("data: null");

    expect(validations).toContain("export const serviceHourListSchema");
    expect(validations).toContain("export const serviceHourLeaderboardSchema");
    expect(validations).toContain("export const serviceHourCreateSchema");
    expect(validations).toContain("export const serviceHourIdSchema");
    expect(validations).toContain("const serviceHourDateSchema");
    expect(validations).toContain("Date must use YYYY-MM-DD");
    expect(validations).toContain("activity_date: serviceHourDateSchema");
    expect(validations).toContain("adminServiceHourUserTypes");
    expect(validations).toContain("adminServiceHourVerifiedFilters");
  });
});
