import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import teacherProfileRouter from "../backend/routes/teacher/profile";
import userPreferencesRouter from "../backend/routes/user-preferences";
import type { TeacherMessageDefaultsPreference } from "../shared/teacher-message-preferences";
import type {
  TeacherNotificationPreferences,
  TeacherProfile,
  TeacherProfilePreferences,
} from "../shared/teacher-profile";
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

const defaultTeacherProfilePreferences: TeacherProfilePreferences = {
  language: "English",
  theme: "Light",
  timezone: "UTC",
  dateFormat: "MM/DD/YYYY",
  compactView: false,
  showAvatars: true,
};

const savedTeacherProfilePreferences: TeacherProfilePreferences = {
  language: "French",
  theme: "System Default",
  timezone: "UTC+1 (CET)",
  dateFormat: "DD/MM/YYYY",
  compactView: true,
  showAvatars: false,
};

const defaultTeacherNotificationPreferences: TeacherNotificationPreferences = {
  newMessage: true,
  gradeAlert: true,
  attendanceAlert: true,
  assignmentDue: true,
  announcements: false,
  systemUpdates: false,
  emailDigest: true,
  pushEnabled: false,
};

const savedTeacherNotificationPreferences: TeacherNotificationPreferences = {
  newMessage: false,
  gradeAlert: true,
  attendanceAlert: false,
  assignmentDue: true,
  announcements: true,
  systemUpdates: false,
  emailDigest: false,
  pushEnabled: true,
};

const nestedMessageDefaultsPreference: TeacherMessageDefaultsPreference = {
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

type TestUser = ReturnType<typeof createTestUser>;

interface TeacherProfileUsers {
  admin: TestUser;
  conflict: TestUser;
  teacher: TestUser;
}

interface TeacherPreferenceUsers {
  admin: TestUser;
  otherTeacher: TestUser;
  student: TestUser;
  teacher: TestUser;
}

function authorizationHeader(token: string) {
  return `Bearer ${token}`;
}

function cleanTeacherProfileTables() {
  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
  }
}

function createUser(
  role: "admin" | "student" | "teacher",
  schoolId: string,
  email: string,
  name: string,
) {
  return createTestUser({
    role,
    school_id: schoolId,
    email,
    name,
  });
}

function createTeacherProfileUsers(): TeacherProfileUsers {
  return {
    teacher: createUser("teacher", SCHOOL, "teacher-profile-primary@test.edu", "Primary Teacher"),
    conflict: createUser(
      "teacher",
      OTHER_SCHOOL,
      "teacher-profile-conflict@test.edu",
      "Conflict Teacher",
    ),
    admin: createUser("admin", SCHOOL, "teacher-profile-admin@test.edu", "Profile Admin"),
  };
}

function createTeacherPreferenceUsers(): TeacherPreferenceUsers {
  return {
    teacher: createUser("teacher", SCHOOL, "teacher-profile-prefs@test.edu", "Preference Teacher"),
    otherTeacher: createUser(
      "teacher",
      SCHOOL,
      "teacher-profile-prefs-other@test.edu",
      "Other Preference Teacher",
    ),
    admin: createUser("admin", SCHOOL, "teacher-profile-prefs-admin@test.edu", "Preference Admin"),
    student: createUser(
      "student",
      SCHOOL,
      "teacher-profile-prefs-student@test.edu",
      "Preference Student",
    ),
  };
}

function createNotificationPreferenceTeacher() {
  return createUser(
    "teacher",
    SCHOOL,
    "teacher-profile-notifications@test.edu",
    "Notification Teacher",
  );
}

function getTeacherProfile(token: string) {
  return request(app).get("/api/teacher/profile").set("Authorization", authorizationHeader(token));
}

function getUserPreference(token: string, category: string) {
  return request(app)
    .get(`/api/user-preferences/${category}`)
    .set("Authorization", authorizationHeader(token));
}

function putUserPreference(
  token: string,
  category: string,
  preferences:
    | TeacherMessageDefaultsPreference
    | TeacherNotificationPreferences
    | TeacherProfilePreferences,
) {
  return request(app)
    .put(`/api/user-preferences/${category}`)
    .set("Authorization", authorizationHeader(token))
    .send({ preferences });
}

async function expectTeacherProfileRead(teacher: TestUser) {
  const profileRes = await getTeacherProfile(teacher.token);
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
}

async function expectTeacherProfileUpdate(teacher: TestUser) {
  const updateRes = await request(app)
    .put("/api/teacher/profile")
    .set("Authorization", authorizationHeader(teacher.token))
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
}

async function expectTeacherProfileValidationRejections(teacher: TestUser, conflict: TestUser) {
  const conflictRes = await request(app)
    .put("/api/teacher/profile")
    .set("Authorization", authorizationHeader(teacher.token))
    .send({ email: conflict.email });
  expect(conflictRes.status).toBe(409);

  const emptyRes = await request(app)
    .put("/api/teacher/profile")
    .set("Authorization", authorizationHeader(teacher.token))
    .send({});
  expect(emptyRes.status).toBe(400);

  const unknownKeyRes = await request(app)
    .put("/api/teacher/profile")
    .set("Authorization", authorizationHeader(teacher.token))
    .send({ name: "Valid Teacher", subject: "Math" });
  expect(unknownKeyRes.status).toBe(400);
}

async function expectTeacherProfileRouteGuards(teacher: TestUser, admin: TestUser) {
  const unsupportedQueryRes = await request(app)
    .get("/api/teacher/profile?unexpected=true")
    .set("Authorization", authorizationHeader(teacher.token));
  expect(unsupportedQueryRes.status).toBe(400);

  const adminReadRes = await getTeacherProfile(admin.token);
  expect(adminReadRes.status).toBe(403);

  const adminUpdateRes = await request(app)
    .put("/api/teacher/profile")
    .set("Authorization", authorizationHeader(admin.token))
    .send({ name: "Not A Teacher" });
  expect(adminUpdateRes.status).toBe(403);
}

async function returnsAndUpdatesOnlySignedInTeacherProfile() {
  cleanTeacherProfileTables();
  const { admin, conflict, teacher } = createTeacherProfileUsers();

  await expectTeacherProfileRead(teacher);
  await expectTeacherProfileRouteGuards(teacher, admin);
  await expectTeacherProfileUpdate(teacher);
  await expectTeacherProfileValidationRejections(teacher, conflict);
}

async function expectTeacherPreferenceDefaults(teacher: TestUser) {
  const defaultsRes = await getUserPreference(teacher.token, "teacher_preferences");
  expect(defaultsRes.status).toBe(200);
  expect(defaultsRes.body.data).toEqual(defaultTeacherProfilePreferences);
}

async function expectTeacherPreferencePersistence(users: TeacherPreferenceUsers) {
  const saveRes = await putUserPreference(
    users.teacher.token,
    "teacher_preferences",
    savedTeacherProfilePreferences,
  );
  expect(saveRes.status).toBe(200);
  expect(saveRes.body.data).toEqual(savedTeacherProfilePreferences);

  const storedRes = await getUserPreference(users.teacher.token, "teacher_preferences");
  expect(storedRes.status).toBe(200);
  expect(storedRes.body.data).toEqual(savedTeacherProfilePreferences);

  const otherTeacherRes = await getUserPreference(users.otherTeacher.token, "teacher_preferences");
  expect(otherTeacherRes.status).toBe(200);
  expect(otherTeacherRes.body.data).toEqual(defaultTeacherProfilePreferences);
}

async function expectTeacherPreferencePayloadRejections(teacher: TestUser) {
  const invalidTypeRes = await request(app)
    .put("/api/user-preferences/teacher_preferences")
    .set("Authorization", authorizationHeader(teacher.token))
    .send({ preferences: { ...savedTeacherProfilePreferences, compactView: "yes" } });
  expect(invalidTypeRes.status).toBe(400);

  const unknownKeyRes = await request(app)
    .put("/api/user-preferences/teacher_preferences")
    .set("Authorization", authorizationHeader(teacher.token))
    .send({ preferences: { ...savedTeacherProfilePreferences, marketing: true } });
  expect(unknownKeyRes.status).toBe(400);
}

async function expectTeacherPreferenceRouteGuards(users: TeacherPreferenceUsers) {
  const adminTeacherPrefsRes = await getUserPreference(users.admin.token, "teacher_preferences");
  expect(adminTeacherPrefsRes.status).toBe(403);

  const studentTeacherPrefsRes = await putUserPreference(
    users.student.token,
    "teacher_preferences",
    savedTeacherProfilePreferences,
  );
  expect(studentTeacherPrefsRes.status).toBe(403);

  const teacherStudentPrefsRes = await getUserPreference(
    users.teacher.token,
    "student_preferences",
  );
  expect(teacherStudentPrefsRes.status).toBe(403);
}

async function expectTeacherPreferenceQueryValidation(teacher: TestUser) {
  const unsupportedQueryRes = await request(app)
    .get("/api/user-preferences/teacher_preferences?unexpected=true")
    .set("Authorization", authorizationHeader(teacher.token));
  expect(unsupportedQueryRes.status).toBe(400);

  const invalidCategoryRes = await getUserPreference(teacher.token, "not_a_category");
  expect(invalidCategoryRes.status).toBe(400);
}

async function persistsTeacherProfilePreferencesWithScope() {
  cleanTeacherProfileTables();
  const users = createTeacherPreferenceUsers();

  await expectTeacherPreferenceDefaults(users.teacher);
  await expectTeacherPreferencePersistence(users);
  await expectTeacherPreferencePayloadRejections(users.teacher);
  await expectTeacherPreferenceRouteGuards(users);
  await expectTeacherPreferenceQueryValidation(users.teacher);
}

async function expectTeacherNotificationDefaults(teacher: TestUser) {
  const notificationDefaultsRes = await getUserPreference(teacher.token, "teacher_notifications");
  expect(notificationDefaultsRes.status).toBe(200);
  expect(notificationDefaultsRes.body.data).toEqual(defaultTeacherNotificationPreferences);
}

async function expectTeacherNotificationPersistenceAndValidation(teacher: TestUser) {
  const saveNotificationsRes = await putUserPreference(
    teacher.token,
    "teacher_notifications",
    savedTeacherNotificationPreferences,
  );
  expect(saveNotificationsRes.status).toBe(200);
  expect(saveNotificationsRes.body.data).toEqual(savedTeacherNotificationPreferences);

  const invalidNotificationsRes = await request(app)
    .put("/api/user-preferences/teacher_notifications")
    .set("Authorization", authorizationHeader(teacher.token))
    .send({ preferences: { ...savedTeacherNotificationPreferences, pushEnabled: "enabled" } });
  expect(invalidNotificationsRes.status).toBe(400);
}

async function expectNestedMessageDefaultsPersistence(teacher: TestUser) {
  const nestedSaveRes = await putUserPreference(
    teacher.token,
    "teacher_message_defaults",
    nestedMessageDefaultsPreference,
  );
  expect(nestedSaveRes.status).toBe(200);
  expect(nestedSaveRes.body.data).toEqual(nestedMessageDefaultsPreference);

  const nestedReadRes = await getUserPreference(teacher.token, "teacher_message_defaults");
  expect(nestedReadRes.status).toBe(200);
  expect(nestedReadRes.body.data).toEqual(nestedMessageDefaultsPreference);
}

async function expectNestedMessageDefaultsValidation(teacher: TestUser) {
  const nestedUnknownKeyRes = await request(app)
    .put("/api/user-preferences/teacher_message_defaults")
    .set("Authorization", authorizationHeader(teacher.token))
    .send({
      preferences: {
        ...nestedMessageDefaultsPreference,
        labels: ["family", "classroom"],
      },
    });
  expect(nestedUnknownKeyRes.status).toBe(400);
}

async function persistsTeacherNotificationsAndNestedPreferences() {
  cleanTeacherProfileTables();
  const teacher = createNotificationPreferenceTeacher();

  await expectTeacherNotificationDefaults(teacher);
  await expectTeacherNotificationPersistenceAndValidation(teacher);
  await expectNestedMessageDefaultsPersistence(teacher);
  await expectNestedMessageDefaultsValidation(teacher);
}

afterEach(cleanTeacherProfileTables);

describe("teacher profile and preference wires", () => {
  it(
    "returns and updates only the signed-in teacher profile",
    returnsAndUpdatesOnlySignedInTeacherProfile,
  );
  it(
    "persists teacher profile preferences with strict role and payload scope",
    persistsTeacherProfilePreferencesWithScope,
  );
  it(
    "persists teacher notification preferences and preserves nested teacher preference categories",
    persistsTeacherNotificationsAndNestedPreferences,
  );
});
