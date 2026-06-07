import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  studentNotificationPreferencesDataSchema,
  studentProfilePreferencesQuerySchema,
  studentProfilePreferencesUpdateSchema,
  studentProfileQuerySchema,
  studentProfileUpdateSchema,
} from "../backend/validations";
import {
  STUDENT_NOTIFICATION_PREFERENCES_QUERY_KEY,
  STUDENT_PROFILE_PREFERENCES_QUERY_KEY,
  STUDENT_PROFILE_QUERY_KEY,
  type StudentNotificationPreferences,
  type StudentProfilePreferencesResponse,
  type StudentProfileResponse,
} from "../src/hooks/student/useStudentProfile";
import {
  studentNotificationPreferenceDefaults,
  studentProfilePreferenceDefaults,
  studentProfileStatuses,
  type StudentProfileStatus,
} from "../shared/student-profile";

describe("student profile contracts", () => {
  it("uses student-specific profile query keys", () => {
    expect(STUDENT_PROFILE_QUERY_KEY).toEqual(["student-profile"]);
    expect(STUDENT_PROFILE_PREFERENCES_QUERY_KEY).toEqual([
      "student-profile",
      "preferences",
    ]);
    expect(STUDENT_NOTIFICATION_PREFERENCES_QUERY_KEY).toEqual([
      "student-profile",
      "notification-preferences",
    ]);
  });

  it("models profile and preference responses as success envelopes", () => {
    const status: StudentProfileStatus = "active";
    const profileResponse: StudentProfileResponse = {
      status: "success",
      data: {
        id: "user-1",
        name: "Student",
        email: "student@example.com",
        role: "student",
        phone: null,
        avatar_url: null,
        school_id: "school-1",
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-02T00:00:00.000Z",
        student_record: {
          id: "student-1",
          name: "Student",
          email: "student@example.com",
          grade: "Grade 10",
          status,
          parent_name: null,
          parent_email: null,
          parent_phone: null,
          date_of_birth: null,
          address: null,
          school_id: "school-1",
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-02T00:00:00.000Z",
        },
      },
    };
    const preferencesResponse: StudentProfilePreferencesResponse = {
      status: "success",
      data: { ...studentProfilePreferenceDefaults },
    };

    expect(profileResponse.data.role).toBe("student");
    expect(profileResponse.data.student_record?.status).toBe("active");
    expect(preferencesResponse.data.assignmentReminders).toBe(true);

    const notificationPreferences: StudentNotificationPreferences = {
      ...studentNotificationPreferenceDefaults,
    };
    expect(notificationPreferences.newMessage).toBe(true);
  });

  it("keeps profile status aligned with the students table check constraint", () => {
    expect(studentProfileStatuses).toEqual([
      "active",
      "inactive",
      "graduated",
      "transferred",
    ]);
  });

  it("renders profile status through the typed student label map", () => {
    const profilePage = readFileSync(
      "src/pages/student/Profile/index.tsx",
      "utf8",
    );

    expect(profilePage).toContain("studentProfileStatusLabels");
    expect(profilePage).toContain("formatStudentProfileStatus(record.status, t)");
    expect(profilePage).toContain("student.profile.statusTransferred");
    expect(profilePage).not.toContain("value: displayValue(record.status");
  });

  it("rejects unsupported profile and preference inputs", () => {
    expect(
      studentProfileQuerySchema.safeParse({
        query: { include: "student" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentProfileUpdateSchema.safeParse({
        body: {},
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentProfileUpdateSchema.safeParse({
        body: { name: "Valid Name", role: "admin" },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentProfilePreferencesQuerySchema.safeParse({
        query: { include: "all" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentProfilePreferencesUpdateSchema.safeParse({
        body: {
          assignmentReminders: true,
          gradeNotifications: true,
          emailAnnouncements: false,
          marketing: true,
        },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentNotificationPreferencesDataSchema.safeParse({
        ...studentNotificationPreferenceDefaults,
        pushEnabled: "enabled",
      }).success,
    ).toBe(false);
  });
});
