import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin school events wires", () => {
  it("uses shared event contracts in hooks and Calendar page wiring", () => {
    const shared = read("shared/admin-events.ts");
    const hook = read("apps/web/src/hooks/admin-school/useEvents.ts");
    const page = read("apps/web/src/pages/admin-school/SchoolLife/Calendar.tsx");

    expect(shared).toContain("AdminEventSuccessResponse");
    expect(shared).toContain("AdminSchoolEvent");
    expect(shared).toContain("AdminEventBaseFilters");
    expect(shared).toContain("AdminEventDateFilters");
    expect(shared).toContain("adminEventTypes");
    expect(shared).toContain('"exam"');
    expect(shared).toContain("adminEventTargetAudiences");
    expect(shared).toContain("AdminEventDeleteResponse");

    expect(hook).toContain("../../../shared/admin-events");
    expect(hook).toContain("AdminEventListResponse");
    expect(hook).toContain("AdminEventBaseFilters");
    expect(hook).toContain("AdminEventResponse");
    expect(hook).toContain("AdminEventDeleteResponse");
    expect(hook).toContain("buildEventParams");
    expect(hook).toContain("params");
    expect(hook).toContain("UseQueryResult<SchoolEvent[], Error>");
    expect(hook).toContain("UseMutationResult");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("URLSearchParams");
    expect(hook).not.toContain("params: filters");
    expect(hook).not.toContain("event_type: string");
    expect(hook).not.toContain("as SchoolEvent");

    expect(page).toContain("adminEventTypes");
    expect(page).toContain("isAxiosError");
    expect(page).toContain("getApiErrorMessage");
    expect(page).toContain("const saving = createEvent.isPending || updateEvent.isPending");
    expect(page).toContain("closeEventModal");
    expect(page).toContain("adminEventTargetAudiences");
    expect(page).toContain("useUsers({ limit: 100");
    expect(page).toContain("organizer_id");
    expect(page).toContain("formatOrganizerOption");
    expect(page).toContain("buildCreateEventPayload");
    expect(page).toContain("buildUpdateEventPayload");
    expect(page).toContain("isEventFilterType");
    expect(page).toContain("useEvents({");
    expect(page).toContain("month: viewMonth + 1");
    expect(page).toContain("year: viewYear");
    expect(page).toContain("deleteEvent.isPending");
    expect(page).toContain("disabled={saving}");
    expect(page).toContain('aria-label={`${t("common.edit")} ${ev.title}`}');
    expect(page).not.toContain("err instanceof Error ? err.message");
    expect(page).toContain("no_events_for_month");
    expect(page).not.toContain("const EVENT_TYPES");
    expect(page).not.toContain("formData.description || undefined");
  });

  it("hardens event routes and validation for admin school scope", () => {
    const route = read("backend/routes/events.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(eventListSchema)");
    expect(route).toContain("validate(eventUpcomingSchema)");
    expect(route).toContain("validate(eventIdSchema)");
    expect(route).toContain("validate(eventCreateSchema)");
    expect(route).toContain("validate(eventUpdateSchema)");
    expect(route).toContain("assertOrganizerBelongsToSchool");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("data: getDeleteResult(req.params.id)");
    expect(route).not.toContain("results:");
    expect(route).not.toContain('message: "Event deleted"');
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain(
      '.enum(["academic", "cultural", "sports", "holiday", "meeting", "other"])',
    );

    expect(validations).toContain("export const eventListSchema");
    expect(validations).toContain("export const eventIdSchema");
    expect(validations).toContain("export const eventCreateSchema");
    expect(validations).toContain("export const eventUpdateSchema");
    expect(validations).toContain("export const eventUpcomingSchema");
    expect(validations).toContain("adminEventTypes");
    expect(validations).toContain("adminEventTargetAudiences");
    expect(validations).toContain("At least one event field is required");
    expect(validations).toContain("Event year is required when filtering by month");
  });
});
