import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentProfileRouter from "../backend/routes/student/profile";
import type {
  StudentProfilePreferences,
  StudentProfileStatus,
  StudentProfileUser,
} from "../shared/student-profile";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-profile-wires";
const OTHER_SCHOOL = "test-student-profile-wires-other";

const app = buildApp({
  path: "/api/student/profile",
  router: studentProfileRouter,
});

function cleanStudentProfileTables() {
  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    db.prepare("DELETE FROM user_preferences WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
  }
}

function createStudentWorkspace({
  email,
  schoolId = SCHOOL,
  seedStudent = true,
  studentStatus = "active",
  name = "Profile Student",
}: {
  email: string;
  schoolId?: string;
  seedStudent?: boolean;
  studentStatus?: StudentProfileStatus;
  name?: string;
}) {
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name,
  });
  const studentId = uuidv4();

  if (seedStudent) {
    db.prepare(
      `INSERT INTO students (
         id,
         name,
         email,
         grade,
         status,
         parent_name,
         parent_email,
         parent_phone,
         date_of_birth,
         address,
         school_id
       ) VALUES (?, ?, ?, 'Grade 10', ?, 'Guardian Name', 'guardian@example.com', '555-0100', '2010-01-02', '12 Student Way', ?)`,
    ).run(studentId, name, email, studentStatus, schoolId);
  }

  return { user, studentId };
}

afterEach(() => {
  cleanStudentProfileTables();
});

describe("student profile wires", () => {
  it("returns the signed-in student's account profile and linked school record", async () => {
    cleanStudentProfileTables();
    const { user, studentId } = createStudentWorkspace({
      email: "student-profile-primary@test.edu",
      name: "Primary Profile Student",
    });
    createStudentWorkspace({
      email: "student-profile-other@test.edu",
      name: "Other Profile Student",
    });

    const res = await request(app)
      .get("/api/student/profile")
      .set("Authorization", `Bearer ${user.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");
    const profile = res.body.data as StudentProfileUser;
    expect(profile).toEqual(
      expect.objectContaining({
        id: user.id,
        name: "Primary Profile Student",
        email: "student-profile-primary@test.edu",
        role: "student",
        school_id: SCHOOL,
      }),
    );
    expect(profile.student_record).toEqual(
      expect.objectContaining({
        id: studentId,
        name: "Primary Profile Student",
        email: "student-profile-primary@test.edu",
        grade: "Grade 10",
        status: "active",
        parent_email: "guardian@example.com",
        school_id: SCHOOL,
      }),
    );

    const unsupportedProfileQuery = await request(app)
      .get("/api/student/profile?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedProfileQuery.status).toBe(400);
  });

  it("updates the account profile with strict validation and keeps the student email link intact", async () => {
    cleanStudentProfileTables();
    const { user, studentId } = createStudentWorkspace({
      email: "student-profile-update@test.edu",
      name: "Update Profile Student",
    });
    createStudentWorkspace({
      email: "student-profile-conflict@test.edu",
      name: "Conflict Profile Student",
    });

    const updateRes = await request(app)
      .put("/api/student/profile")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        name: "  Updated Student  ",
        email: "  student-profile-updated@test.edu  ",
        phone: "",
      });

    expect(updateRes.status).toBe(200);
    const updatedProfile = updateRes.body.data as StudentProfileUser;
    expect(updatedProfile).toEqual(
      expect.objectContaining({
        id: user.id,
        name: "Updated Student",
        email: "student-profile-updated@test.edu",
        phone: null,
      }),
    );
    expect(updatedProfile.student_record).toEqual(
      expect.objectContaining({
        id: studentId,
        email: "student-profile-updated@test.edu",
      }),
    );

    const studentRow = db
      .prepare("SELECT email FROM students WHERE id = ? AND school_id = ?")
      .get(studentId, SCHOOL) as { email: string } | undefined;
    expect(studentRow?.email).toBe("student-profile-updated@test.edu");

    const conflictRes = await request(app)
      .put("/api/student/profile")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ email: "student-profile-conflict@test.edu" });
    expect(conflictRes.status).toBe(409);

    const emptyRes = await request(app)
      .put("/api/student/profile")
      .set("Authorization", `Bearer ${user.token}`)
      .send({});
    expect(emptyRes.status).toBe(400);

    const unsupportedUpdateQuery = await request(app)
      .put("/api/student/profile?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ name: "Valid Name" });
    expect(unsupportedUpdateQuery.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/student/profile")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ name: "Valid Name", role: "admin" });
    expect(unknownKeyRes.status).toBe(400);
  });

  it("persists student preferences through the backend without cross-user or cross-school leakage", async () => {
    cleanStudentProfileTables();
    const { user } = createStudentWorkspace({
      email: "student-profile-prefs@test.edu",
    });
    const { user: classmate } = createStudentWorkspace({
      email: "student-profile-prefs-classmate@test.edu",
    });
    const { user: otherSchoolUser } = createStudentWorkspace({
      email: "student-profile-prefs-other-school@test.edu",
      schoolId: OTHER_SCHOOL,
    });

    const defaultsRes = await request(app)
      .get("/api/student/profile/preferences")
      .set("Authorization", `Bearer ${user.token}`);

    expect(defaultsRes.status).toBe(200);
    expect(defaultsRes.body.data).toEqual({
      assignmentReminders: true,
      gradeNotifications: true,
      emailAnnouncements: false,
    });

    const unsupportedPreferencesQuery = await request(app)
      .get("/api/student/profile/preferences?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedPreferencesQuery.status).toBe(400);

    const saved: StudentProfilePreferences = {
      assignmentReminders: false,
      gradeNotifications: true,
      emailAnnouncements: true,
    };
    const saveRes = await request(app)
      .put("/api/student/profile/preferences")
      .set("Authorization", `Bearer ${user.token}`)
      .send(saved);

    expect(saveRes.status).toBe(200);
    expect(saveRes.body.data).toEqual(saved);

    const storedRes = await request(app)
      .get("/api/student/profile/preferences")
      .set("Authorization", `Bearer ${user.token}`);
    expect(storedRes.status).toBe(200);
    expect(storedRes.body.data).toEqual(saved);

    const classmateRes = await request(app)
      .get("/api/student/profile/preferences")
      .set("Authorization", `Bearer ${classmate.token}`);
    expect(classmateRes.status).toBe(200);
    expect(classmateRes.body.data).toEqual({
      assignmentReminders: true,
      gradeNotifications: true,
      emailAnnouncements: false,
    });

    const otherSchoolRes = await request(app)
      .get("/api/student/profile/preferences")
      .set("Authorization", `Bearer ${otherSchoolUser.token}`);
    expect(otherSchoolRes.status).toBe(200);
    expect(otherSchoolRes.body.data).toEqual({
      assignmentReminders: true,
      gradeNotifications: true,
      emailAnnouncements: false,
    });

    const invalidTypeRes = await request(app)
      .put("/api/student/profile/preferences")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        assignmentReminders: "yes",
        gradeNotifications: true,
        emailAnnouncements: false,
      });
    expect(invalidTypeRes.status).toBe(400);

    const unsupportedPreferencesUpdateQuery = await request(app)
      .put("/api/student/profile/preferences?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`)
      .send(saved);
    expect(unsupportedPreferencesUpdateQuery.status).toBe(400);

    const unknownKeyRes = await request(app)
      .put("/api/student/profile/preferences")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        assignmentReminders: true,
        gradeNotifications: true,
        emailAnnouncements: false,
        marketing: true,
      });
    expect(unknownKeyRes.status).toBe(400);
  });

  it("enforces student-only access", async () => {
    cleanStudentProfileTables();
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: "student-profile-admin@test.edu",
      name: "Student Profile Admin",
    });

    const profileRes = await request(app)
      .get("/api/student/profile")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(profileRes.status).toBe(403);

    const preferencesRes = await request(app)
      .get("/api/student/profile/preferences")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(preferencesRes.status).toBe(403);
  });
});
