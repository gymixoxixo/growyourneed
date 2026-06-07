import { describe, expect, it } from "vitest";
import {
  studentAnnouncementAudiences,
  studentAnnouncementPriorities,
  studentAnnouncementSearchMaxLength,
  type StudentAnnouncement,
  type StudentAnnouncementListResponse,
} from "../shared/student-announcements";
import { STUDENT_ANNOUNCEMENTS_QUERY_KEY } from "../src/hooks/student/useStudentAnnouncements";
import { studentAnnouncementListQuerySchema } from "../backend/validations";

const announcementId = "11111111-1111-4111-8111-111111111111";

function buildAnnouncement(): StudentAnnouncement {
  return {
    id: announcementId,
    title: "Schedule update",
    content: "The assembly starts after second period.",
    author_id: "teacher-1",
    author_name: "Announcement Teacher",
    target_audience: "students",
    priority: "high",
    status: "published",
    expires_at: null,
    school_id: "school-1",
    created_at: "2026-06-04T10:00:00.000Z",
    updated_at: "2026-06-04T10:00:00.000Z",
  };
}

describe("student announcement contracts", () => {
  it("keeps announcement unions, query key, and response envelope shared", () => {
    expect(STUDENT_ANNOUNCEMENTS_QUERY_KEY).toEqual([
      "student-announcements",
    ]);
    expect(Array.from(studentAnnouncementAudiences)).toEqual([
      "all",
      "students",
    ]);
    expect(Array.from(studentAnnouncementPriorities)).toEqual([
      "low",
      "normal",
      "high",
      "urgent",
    ]);

    const announcement = buildAnnouncement();
    const response = {
      status: "success",
      data: [announcement],
    } satisfies StudentAnnouncementListResponse;

    expect(response.data[0].status).toBe("published");
    expect(response.data[0].target_audience).toBe("students");
  });

  it("keeps announcement list validation strict and aligned with shared limits", () => {
    expect(
      studentAnnouncementListQuerySchema.safeParse({
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentAnnouncementListQuerySchema.safeParse({
        query: {
          q: "x".repeat(studentAnnouncementSearchMaxLength),
          target_audience: "students",
          priority: "urgent",
        },
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentAnnouncementListQuerySchema.safeParse({
        query: { q: "x".repeat(studentAnnouncementSearchMaxLength + 1) },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentAnnouncementListQuerySchema.safeParse({
        query: { target_audience: "parents" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentAnnouncementListQuerySchema.safeParse({
        query: { priority: "critical" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentAnnouncementListQuerySchema.safeParse({
        query: { status: "published" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentAnnouncementListQuerySchema.safeParse({
        query: {},
        body: { status: "published" },
      }).success,
    ).toBe(false);
  });
});
