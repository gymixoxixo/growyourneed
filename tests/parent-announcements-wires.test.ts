import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { parentAnnouncementsListSchema } from "../backend/validations";
import {
  PARENT_ANNOUNCEMENTS_QUERY_KEY,
  useParentAnnouncements,
  type ParentAnnouncementListResponse,
} from "../src/hooks/parent";

describe("parent announcements contract wires", () => {
  it("models parent-visible announcements as a shared success envelope", () => {
    const response: ParentAnnouncementListResponse = {
      status: "success",
      data: [
        {
          id: "announcement-1",
          title: "Family Math Night",
          content: "Parents are invited to family math night.",
          author_id: "admin-1",
          author_name: "School Admin",
          target_audience: "parents",
          status: "published",
          school_id: "school-1",
          created_at: "2026-06-07T06:00:00.000Z",
          updated_at: "2026-06-07T06:00:00.000Z",
        },
      ],
    };

    expect(response.data[0].target_audience).toBe("parents");
    expect(response.data[0].status).toBe("published");
    expect(PARENT_ANNOUNCEMENTS_QUERY_KEY).toEqual(["parent-announcements"]);
    expect(typeof useParentAnnouncements).toBe("function");
  });

  it("rejects unsupported parent announcement request inputs", () => {
    expect(
      parentAnnouncementsListSchema.safeParse({
        params: {},
        query: {},
        body: undefined,
      }).success,
    ).toBe(true);
    expect(
      parentAnnouncementsListSchema.safeParse({
        params: {},
        query: { target_audience: "parents" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      parentAnnouncementsListSchema.safeParse({
        params: {},
        query: {},
        body: { status: "published" },
      }).success,
    ).toBe(false);
  });

  it("keeps route, hook, page, and server wired to the shared contract", () => {
    const sharedContract = readFileSync(
      "shared/parent-announcements.ts",
      "utf8",
    );
    const route = readFileSync(
      "backend/routes/parent/announcements.ts",
      "utf8",
    );
    const hook = readFileSync(
      "src/hooks/parent/useParentAnnouncements.ts",
      "utf8",
    );
    const page = readFileSync(
      "src/pages/parent/Announcements/index.tsx",
      "utf8",
    );
    const server = readFileSync("backend/server.ts", "utf8");

    expect(sharedContract).toContain("interface ParentAnnouncement");
    expect(route).toContain("restrictTo(\"parent\")");
    expect(route).toContain("validate(parentAnnouncementsListSchema)");
    expect(route).toContain("ParentAnnouncementListResponse");
    expect(hook).toContain("ParentAnnouncementListResponse");
    expect(hook).toContain("PARENT_ANNOUNCEMENTS_QUERY_KEY");
    expect(hook).not.toContain("status: string");
    expect(page).toContain("ParentDataErrorState");
    expect(page).toContain("useParentAnnouncements");
    expect(server).toContain(
      'app.use("/api/parent/announcements", parentAnnouncementsRouter)',
    );
  });
});
