import request from "supertest";
import { describe, expect, it, afterEach } from "vitest";
import db from "../backend/db";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type {
  StudentNotificationPreferences,
  StudentProfilePreferences,
} from "../shared/student-profile";
import {
  studentNotificationPreferenceDefaults,
  studentProfilePreferenceDefaults,
} from "../shared/student-profile";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-notification-preferences";
const OTHER_SCHOOL = "test-student-notification-preferences-other";

const app = buildApp({
  path: "/api/user-preferences",
  router: userPreferencesRouter,
});

function cleanStudentPreferenceTables() {
  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
  }
  db.prepare(
    "DELETE FROM users WHERE email LIKE 'student-notification-%@test.edu'",
  ).run();
}

afterEach(() => {
  cleanStudentPreferenceTables();
});

describe("student notification preference wires", () => {
  it("persists student notification preferences without cross-user or cross-school leakage", async () => {
    cleanStudentPreferenceTables();
    const student = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: "student-notification-preferences@test.edu",
    });
    const classmate = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: "student-notification-preferences-classmate@test.edu",
    });
    const otherSchoolStudent = createTestUser({
      role: "student",
      school_id: OTHER_SCHOOL,
      email: "student-notification-preferences-other@test.edu",
    });

    const defaultsRes = await request(app)
      .get("/api/user-preferences/student_notifications")
      .set("Authorization", `Bearer ${student.token}`);
    expect(defaultsRes.status).toBe(200);
    expect(defaultsRes.body.data).toEqual(studentNotificationPreferenceDefaults);

    const saved: StudentNotificationPreferences = {
      newMessage: false,
      gradeAlert: true,
      attendanceAlert: false,
      assignmentDue: true,
      announcements: true,
      emailDigest: false,
      pushEnabled: true,
    };

    const saveRes = await request(app)
      .put("/api/user-preferences/student_notifications")
      .set("Authorization", `Bearer ${student.token}`)
      .send({ preferences: saved });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.data).toEqual(saved);

    const storedRes = await request(app)
      .get("/api/user-preferences/student_notifications")
      .set("Authorization", `Bearer ${student.token}`);
    expect(storedRes.status).toBe(200);
    expect(storedRes.body.data).toEqual(saved);

    const classmateRes = await request(app)
      .get("/api/user-preferences/student_notifications")
      .set("Authorization", `Bearer ${classmate.token}`);
    expect(classmateRes.status).toBe(200);
    expect(classmateRes.body.data).toEqual(studentNotificationPreferenceDefaults);

    const otherSchoolRes = await request(app)
      .get("/api/user-preferences/student_notifications")
      .set("Authorization", `Bearer ${otherSchoolStudent.token}`);
    expect(otherSchoolRes.status).toBe(200);
    expect(otherSchoolRes.body.data).toEqual(
      studentNotificationPreferenceDefaults,
    );
  });

  it("strictly validates student notification and profile preference categories", async () => {
    cleanStudentPreferenceTables();
    const student = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: "student-notification-validation@test.edu",
    });

    const profileDefaultsRes = await request(app)
      .get("/api/user-preferences/student_preferences")
      .set("Authorization", `Bearer ${student.token}`);
    expect(profileDefaultsRes.status).toBe(200);
    expect(profileDefaultsRes.body.data).toEqual(studentProfilePreferenceDefaults);

    const profilePreferences: StudentProfilePreferences = {
      assignmentReminders: false,
      gradeNotifications: true,
      emailAnnouncements: true,
    };
    const profileSaveRes = await request(app)
      .put("/api/user-preferences/student_preferences")
      .set("Authorization", `Bearer ${student.token}`)
      .send({ preferences: profilePreferences });
    expect(profileSaveRes.status).toBe(200);
    expect(profileSaveRes.body.data).toEqual(profilePreferences);

    const invalidNotificationRes = await request(app)
      .put("/api/user-preferences/student_notifications")
      .set("Authorization", `Bearer ${student.token}`)
      .send({
        preferences: {
          ...studentNotificationPreferenceDefaults,
          pushEnabled: "enabled",
        },
      });
    expect(invalidNotificationRes.status).toBe(400);

    const unknownNotificationKeyRes = await request(app)
      .put("/api/user-preferences/student_notifications")
      .set("Authorization", `Bearer ${student.token}`)
      .send({
        preferences: {
          ...studentNotificationPreferenceDefaults,
          marketingEmails: true,
        },
      });
    expect(unknownNotificationKeyRes.status).toBe(400);

    const missingNotificationKeyRes = await request(app)
      .put("/api/user-preferences/student_notifications")
      .set("Authorization", `Bearer ${student.token}`)
      .send({
        preferences: {
          newMessage: true,
          gradeAlert: true,
          attendanceAlert: true,
          assignmentDue: true,
          announcements: true,
          emailDigest: true,
        },
      });
    expect(missingNotificationKeyRes.status).toBe(400);
  });

  it("enforces role and school context for student preference categories", async () => {
    cleanStudentPreferenceTables();
    const student = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: "student-notification-access@test.edu",
    });
    const teacher = createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: "student-notification-teacher@test.edu",
    });
    const unscopedStudent = createTestUser({
      role: "student",
      school_id: null,
      email: "student-notification-unscoped@test.edu",
    });

    const teacherStudentPrefsRes = await request(app)
      .get("/api/user-preferences/student_notifications")
      .set("Authorization", `Bearer ${teacher.token}`);
    expect(teacherStudentPrefsRes.status).toBe(403);

    const studentTeacherPrefsRes = await request(app)
      .get("/api/user-preferences/teacher_notifications")
      .set("Authorization", `Bearer ${student.token}`);
    expect(studentTeacherPrefsRes.status).toBe(403);

    const unscopedStudentPrefsRes = await request(app)
      .get("/api/user-preferences/student_notifications")
      .set("Authorization", `Bearer ${unscopedStudent.token}`);
    expect(unscopedStudentPrefsRes.status).toBe(403);
  });
});
