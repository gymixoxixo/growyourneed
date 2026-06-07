import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  adminHostelAllocationStatuses,
  adminHostelMealPlans,
  adminHostelRoomStatuses,
  adminHostelRoomTypes,
} from "../shared/admin-hostel";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin hostel wires", () => {
  it("defines shared Hostel contracts and literal unions", () => {
    expect(adminHostelRoomTypes).toEqual([
      "single",
      "double",
      "shared",
      "dormitory",
    ]);
    expect(adminHostelRoomStatuses).toEqual([
      "available",
      "full",
      "maintenance",
      "closed",
    ]);
    expect(adminHostelAllocationStatuses).toEqual([
      "active",
      "vacated",
      "transferred",
    ]);
    expect(adminHostelMealPlans).toEqual([
      "full",
      "breakfast-only",
      "none",
    ]);

    const shared = read("shared/admin-hostel.ts");
    expect(shared).toContain("export interface AdminHostelRoom");
    expect(shared).toContain("export interface AdminHostelAllocation");
    expect(shared).toContain("export interface AdminHostelStats");
    expect(shared).toContain("export type AdminHostelRoomDeleteResponse");
    expect(shared).toContain("AdminHostelSuccessResponse");
  });

  it("types the Hostel hook from shared contracts and unwraps success envelopes", () => {
    const hook = read("src/hooks/admin-school/useHostel.ts");

    expect(hook).toContain("../../../shared/admin-hostel");
    expect(hook).toContain("AdminHostelRoomListResponse");
    expect(hook).toContain("AdminHostelAllocationListResponse");
    expect(hook).toContain("AdminHostelStatsResponse");
    expect(hook).toContain("params: cleanRoomParams(filters)");
    expect(hook).toContain("return data.data");
    expect(hook).toContain("return data.data.id");
    expect(hook).not.toContain("export interface HostelRoom");
    expect(hook).not.toContain("URLSearchParams");
    expect(hook).not.toContain("as HostelRoom");
    expect(hook).not.toContain("as HostelAllocation");
  });

  it("keeps Hostel routes admin-only, school-scoped, strictly validated, and envelope-based", () => {
    const route = read("backend/routes/hostel.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped hostel access required");
    expect(route).toContain("validate(hostelRoomListSchema)");
    expect(route).toContain("validate(hostelRoomCreateSchema)");
    expect(route).toContain("validate(hostelRoomUpdateSchema)");
    expect(route).toContain("validate(hostelAllocationCreateSchema)");
    expect(route).toContain("validate(hostelAllocationVacateSchema)");
    expect(route).toContain("validate(hostelStatsSchema)");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("s.school_id = a.school_id");
    expect(route).toContain("Student already has an active hostel allocation");
    expect(route).toContain("data: { id: existing.id }");
    expect(route).not.toContain("data: null");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain('restrictTo("admin", "staff")');

    expect(validations).toContain("export const hostelRoomListSchema");
    expect(validations).toContain("export const hostelRoomUpdateSchema");
    expect(validations).toContain("export const hostelAllocationListSchema");
    expect(validations).toContain("export const hostelAllocationCreateSchema");
    expect(validations).toContain("export const hostelAllocationVacateSchema");
    expect(validations).toContain("export const hostelStatsSchema");
    expect(validations).toContain("z.enum(adminHostelMealPlans)");
    expect(validations).toContain("z.enum(adminHostelRoomStatuses)");
    expect(validations).toContain(".strict()");
    expect(validations).not.toContain("meal_plan: z.enum([\"full\", \"half\"");
  });

  it("wires Hostel pages to route-backed filters, real student selectors, and delete/vacate loading", () => {
    const roomsPage = read("src/pages/admin-school/Hostel/Rooms.tsx");
    const allocationsPage = read("src/pages/admin-school/Hostel/Allocations.tsx");

    expect(roomsPage).toContain("useHostelRooms(roomFilters)");
    expect(roomsPage).toContain("search: search.trim() || undefined");
    expect(roomsPage).toContain("adminHostelRoomStatuses.find");
    expect(roomsPage).toContain("isAxiosError");
    expect(roomsPage).toContain("hostel.rooms_load_error");
    expect(roomsPage).toContain("refetchStats");
    expect(roomsPage).toContain("loading={deleteRoom.isPending}");
    expect(roomsPage).not.toContain("unknown");
    expect(roomsPage).not.toContain("filtered =");

    expect(allocationsPage).toContain("useStudents");
    expect(allocationsPage).toContain("students.map((student)");
    expect(allocationsPage).toContain("{...register(\"student_id\")}");
    expect(allocationsPage).toContain("useHostelRooms({ status: \"available\" })");
    expect(allocationsPage).toContain("isAxiosError");
    expect(allocationsPage).toContain("hostel.allocations_load_error");
    expect(allocationsPage).toContain("hostel.rooms_source_error");
    expect(allocationsPage).toContain("hostel.students_source_error");
    expect(allocationsPage).toContain("refetchRooms");
    expect(allocationsPage).toContain("refetchStudents");
    expect(allocationsPage).toContain("loading={vacate.isPending}");
    expect(allocationsPage).not.toContain("unknown");
    expect(allocationsPage).not.toContain("enter_student_id");
    expect(allocationsPage).not.toContain("title=\"Vacate\"");
    expect(allocationsPage).not.toContain("â€“");
  });
});
