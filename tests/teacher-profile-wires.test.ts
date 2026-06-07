import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import userPreferencesRouter from "../backend/routes/user-preferences";
import teacherProfileRouter from "../backend/routes/teacher/profile";
import db from "../backend/db";
import type {
  TeacherNotificationPreferences,
  TeacherProfile,
  TeacherProfilePreferences,
} from "../shared/teacher-profile";
import type {
  TeacherMessageDefaultsPreference,
} from "../shared/teacher-message-preferences";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-teacher-profile-wires";
const OTHER_SCHOOL = "test-teacher-profile-wires-other";

const app = buildApp(
  {
    path: "/api/teacher/profile",
    router: teacherProfileRouter,
  },
  {
    path: "/api/user-preferences",
    router: userPreferencesRouter,
  },
);

function cleanTeacherProfileTables() {
  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(
      schoolId,
    );
    db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
  }
}

afterEach(() => {
  cleanTeacherProfileTables();
});

describe("teacher profile and preference wires", () => {
  it("returns and updates only the signed-in teacher profile", async () => {
    cleanTeacherProfileTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "teacher-profile-primary@test.edu",
      name: "Primary Teacher",
    });
    const conflict = createTestUser({
      role: "teacher",
      school_id: OTHER_SCHOOL,
      email: "teacher-profile-conflict@test.edu",
      name: "Conflict Teacher",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "teacher-profile-admin@test.edu",
      name: "Profile Admin",
    });

    const profileRes = await request(app)
      .get("/api/teacher/profile")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(profileRes.status).toBe(200);
    expect(profileRes.body.status).toBe("success");
    const profile = profileRes.body.data as TeacherProfile;
    expect(profile).toEqual(
      expect.objectContaining({
        id: teacher.id,
        name: "Primary Teacher",
        email: "teacher-profile-primary@test.edu",
        role: "teacher",
        school_id: SCHOOL,
      }),
    );
    expect(profile).not.toHaveProperty("subject");
    expect(profile).not.toHaveProperty("bio");

    const unsupportedQueryRes = await request(app)
      .get("/api/teacher/profile?unexpected=true")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(unsupportedQueryRes.status).toBe(400);

    const updateRes = await request(app)
      .put("/api/teacher/profile")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        name: "  Updated Teacher  ",
        phone: "",
        avatar_url: "/uploads/avatars/teacher-profile.png",
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toEqual(
      expect.objectContaining({
        id: teacher.id,
        name: "Updated Teacher",
        phone: null,
        avatar_url: "/uploads/avatars/teacher-profile.png",
      }),
    );

    const conflictRes = await request(app)
      .put("/api/teacher/profile")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ email: conflict.email });
    expect(conflictRes.status).toBe(409);

    const emptyRes = await request(app)
      .put("/api/teacher/profile")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({});
    expect(emptyRes.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/teacher/profile")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ name: "Valid Teacher", subject: "Math" });
    expect(unknownKeyRes.status).toBe(400);

    const adminReadRes = await request(app)
      .get("/api/teacher/profile")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminReadRes.status).toBe(403);

    const adminUpdateRes = await request(app)
      .put("/api/teacher/profile")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ name: "Not A Teacher" });
    expect(adminUpdateRes.status).toBe(403);
  });

  it("persists teacher profile preferences with strict role and payload scope", async () => {
    cleanTeacherProfileTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "teacher-profile-prefs@test.edu",
      name: "Preference Teacher",
    });
    const otherTeacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "teacher-profile-prefs-other@test.edu",
      name: "Other Preference Teacher",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "teacher-profile-prefs-admin@test.edu",
      name: "Preference Admin",
    });
    const student = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: "teacher-profile-prefs-student@test.edu",
      name: "Preference Student",
    });

    const defaultsRes = await request(app)
      .get("/api/user-preferences/teacher_preferences")
      .set("Authorization", `Bearer ${teacher.token}`);

    expect(defaultsRes.status).toBe(200);
    expect(defaultsRes.body.data).toEqual({
      language: "English",
      theme: "Light",
      timezone: "UTC",
      dateFormat: "MM/DD/YYYY",
      compactView: false,
      showAvatars: true,
    });

    const saved: TeacherProfilePreferences = {
      language: "French",
      theme: "System Default",
      timezone: "UTC+1 (CET)",
      dateFormat: "DD/MM/YYYY",
      compactView: true,
      showAvatars: false,
    };

    const saveRes = await request(app)
      .put("/api/user-preferences/teacher_preferences")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ preferences: saved });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body.data).toEqual(saved);

    const storedRes = await request(app)
      .get("/api/user-preferences/teacher_preferences")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(storedRes.status).toBe(200);
    expect(storedRes.body.data).toEqual(saved);

    const otherTeacherRes = await request(app)
      .get("/api/user-preferences/teacher_preferences")
      .set("Authorization", `Bearer ${otherTeacher.token}`);
    expect(otherTeacherRes.status).toBe(200);
    expect(otherTeacherRes.body.data).toEqual({
      language: "English",
      theme: "Light",
      timezone: "UTC",
      dateFormat: "MM/DD/YYYY",
      compactView: false,
      showAvatars: true,
    });

    const invalidTypeRes = await request(app)
      .put("/api/user-preferences/teacher_preferences")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...saved,
          compactView: "yes",
        },
      });
    expect(invalidTypeRes.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/user-preferences/teacher_preferences")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...saved,
          marketing: true,
        },
      });
    expect(unknownKeyRes.status).toBe(400);

    const adminTeacherPrefsRes = await request(app)
      .get("/api/user-preferences/teacher_preferences")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminTeacherPrefsRes.status).toBe(403);

    const studentTeacherPrefsRes = await request(app)
      .put("/api/user-preferences/teacher_preferences")
      .set("Authorization", `Bearer ${student.token}`)
      .send({ preferences: saved });
    expect(studentTeacherPrefsRes.status).toBe(403);

    const teacherStudentPrefsRes = await request(app)
      .get("/api/user-preferences/student_preferences")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(teacherStudentPrefsRes.status).toBe(403);

    const unsupportedQueryRes = await request(app)
      .get("/api/user-preferences/teacher_preferences?unexpected=true")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(unsupportedQueryRes.status).toBe(400);

    const invalidCategoryRes = await request(app)
      .get("/api/user-preferences/not_a_category")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(invalidCategoryRes.status).toBe(400);
  });

  it("persists teacher notification preferences and preserves nested teacher preference categories", async () => {
    cleanTeacherProfileTables();
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "teacher-profile-notifications@test.edu",
      name: "Notification Teacher",
    });

    const notificationDefaultsRes = await request(app)
      .get("/api/user-preferences/teacher_notifications")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(notificationDefaultsRes.status).toBe(200);
    expect(notificationDefaultsRes.body.data).toEqual({
      newMessage: true,
      gradeAlert: true,
      attendanceAlert: true,
      assignmentDue: true,
      announcements: false,
      systemUpdates: false,
      emailDigest: true,
      pushEnabled: false,
    });

    const notificationPrefs: TeacherNotificationPreferences = {
      newMessage: false,
      gradeAlert: true,
      attendanceAlert: false,
      assignmentDue: true,
      announcements: true,
      systemUpdates: false,
      emailDigest: false,
      pushEnabled: true,
    };

    const saveNotificationsRes = await request(app)
      .put("/api/user-preferences/teacher_notifications")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ preferences: notificationPrefs });
    expect(saveNotificationsRes.status).toBe(200);
    expect(saveNotificationsRes.body.data).toEqual(notificationPrefs);

    const invalidNotificationsRes = await request(app)
      .put("/api/user-preferences/teacher_notifications")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...notificationPrefs,
          pushEnabled: "enabled",
        },
      });
    expect(invalidNotificationsRes.status).toBe(400);

    const nestedPreferencePayload: TeacherMessageDefaultsPreference = {
      general: {
        signature: "Regards",
        defaultSubject: "Class update",
        autoReply: false,
      },
      reply: {
        replyDelay: "1h",
        includeOriginal: true,
      },
      scheduling: {
        sendAt: "09:00",
        timezone: "UTC",
      },
    };

    const nestedSaveRes = await request(app)
      .put("/api/user-preferences/teacher_message_defaults")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({ preferences: nestedPreferencePayload });
    expect(nestedSaveRes.status).toBe(200);
    expect(nestedSaveRes.body.data).toEqual(nestedPreferencePayload);

    const nestedReadRes = await request(app)
      .get("/api/user-preferences/teacher_message_defaults")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(nestedReadRes.status).toBe(200);
    expect(nestedReadRes.body.data).toEqual(nestedPreferencePayload);

    const nestedUnknownKeyRes = await request(app)
      .put("/api/user-preferences/teacher_message_defaults")
      .set("Authorization", `Bearer ${teacher.token}`)
      .send({
        preferences: {
          ...nestedPreferencePayload,
          labels: ["family", "classroom"],
        },
      });
    expect(nestedUnknownKeyRes.status).toBe(400);
  });
});
