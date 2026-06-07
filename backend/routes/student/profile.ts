import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  StudentProfilePreferences,
  StudentProfilePreferencesResponse,
  StudentProfileRecord,
  StudentProfileResponse,
  StudentProfileStatus,
  StudentProfileUpdatePayload,
  StudentProfileUser,
} from "../../../shared/student-profile";
import { studentProfilePreferenceDefaults } from "../../../shared/student-profile";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { requireStudentSchoolId } from "../../utils/student-identity";
import {
  studentProfilePreferencesQuerySchema,
  studentProfilePreferencesStoredSchema,
  studentProfilePreferencesUpdateSchema,
  studentProfileQuerySchema,
  studentProfileUpdateSchema,
} from "../../validations";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: "student";
  phone: string | null;
  avatar_url: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StudentRow {
  id: string;
  name: string;
  email: string;
  grade: string | null;
  status: StudentProfileStatus;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
  date_of_birth: string | null;
  address: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface UserPreferenceRow {
  preferences: string;
}

const USER_COLS =
  "id, name, email, role, phone, avatar_url, school_id, created_at, updated_at";
const STUDENT_COLS =
  "id, name, email, grade, status, parent_name, parent_email, parent_phone, date_of_birth, address, school_id, created_at, updated_at";
const STUDENT_PREFERENCES_CATEGORY = "student_preferences";

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

function normalizeOptionalText(
  value: string | null | undefined,
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function normalizeOptionalRequiredText(
  value: string | undefined,
): string | undefined {
  if (value === undefined) return undefined;
  return value.trim();
}

function normalizeProfilePayload(
  payload: StudentProfileUpdatePayload,
): StudentProfileUpdatePayload {
  const normalized: StudentProfileUpdatePayload = {};
  const name = normalizeOptionalRequiredText(payload.name);
  const email = normalizeOptionalRequiredText(payload.email);
  const phone = normalizeOptionalText(payload.phone);
  const avatarUrl = normalizeOptionalText(payload.avatar_url);

  if (name !== undefined) normalized.name = name;
  if (email !== undefined) normalized.email = email;
  if (phone !== undefined) normalized.phone = phone;
  if (avatarUrl !== undefined) normalized.avatar_url = avatarUrl;

  return normalized;
}

function serializeProfile(
  user: UserRow,
  student: StudentRow | undefined,
): StudentProfileUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    avatar_url: user.avatar_url,
    school_id: user.school_id,
    created_at: user.created_at,
    updated_at: user.updated_at,
    student_record: student ? serializeStudentRecord(student) : null,
  };
}

function serializeStudentRecord(student: StudentRow): StudentProfileRecord {
  return {
    id: student.id,
    name: student.name,
    email: student.email,
    grade: student.grade,
    status: student.status,
    parent_name: student.parent_name,
    parent_email: student.parent_email,
    parent_phone: student.parent_phone,
    date_of_birth: student.date_of_birth,
    address: student.address,
    school_id: student.school_id,
    created_at: student.created_at,
    updated_at: student.updated_at,
  };
}

function getStudentUser(userId: string, schoolId: string): UserRow {
  const user = db
    .prepare(
      `SELECT ${USER_COLS}
       FROM users
       WHERE id = ? AND school_id = ? AND role = 'student'`,
    )
    .get(userId, schoolId) as UserRow | undefined;

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return user;
}

function getStudentRecordByEmail(
  email: string,
  schoolId: string,
): StudentRow | undefined {
  return db
    .prepare(
      `SELECT ${STUDENT_COLS}
       FROM students
       WHERE email = ? AND school_id = ?
       LIMIT 1`,
    )
    .get(email, schoolId) as StudentRow | undefined;
}

function getStudentRecordById(
  id: string,
  schoolId: string,
): StudentRow | undefined {
  return db
    .prepare(
      `SELECT ${STUDENT_COLS}
       FROM students
       WHERE id = ? AND school_id = ?
       LIMIT 1`,
    )
    .get(id, schoolId) as StudentRow | undefined;
}

function readStudentPreferences(
  userId: string,
  schoolId: string,
): StudentProfilePreferences {
  const row = db
    .prepare(
      `SELECT preferences
       FROM user_preferences
       WHERE user_id = ? AND category = ? AND school_id = ?`,
    )
    .get(userId, STUDENT_PREFERENCES_CATEGORY, schoolId) as
    | UserPreferenceRow
    | undefined;

  if (!row) {
    return { ...studentProfilePreferenceDefaults };
  }

  const parsedJson = (() => {
    try {
      return JSON.parse(row.preferences);
    } catch {
      throw new AppError("Student preferences are malformed", 500);
    }
  })();

  const parsed = studentProfilePreferencesStoredSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new AppError("Student preferences are malformed", 500);
  }

  const preferences = parsed.data;

  return {
    assignmentReminders:
      preferences.assignmentReminders ??
      studentProfilePreferenceDefaults.assignmentReminders,
    gradeNotifications:
      preferences.gradeNotifications ??
      studentProfilePreferenceDefaults.gradeNotifications,
    emailAnnouncements:
      preferences.emailAnnouncements ??
      studentProfilePreferenceDefaults.emailAnnouncements,
  };
}

function saveStudentPreferences(
  userId: string,
  schoolId: string,
  preferences: StudentProfilePreferences,
) {
  db.prepare(
    `INSERT INTO user_preferences (
       id,
       user_id,
       category,
       preferences,
       school_id
     ) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, category, school_id)
     DO UPDATE SET preferences = excluded.preferences,
                   updated_at = CURRENT_TIMESTAMP`,
  ).run(
    uuidv4(),
    userId,
    STUDENT_PREFERENCES_CATEGORY,
    JSON.stringify(preferences),
    schoolId,
  );
}

router.get(
  "/",
  validate(studentProfileQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentProfileResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const user = getStudentUser(req.user.id, schoolId);
    const student = getStudentRecordByEmail(user.email, schoolId);
    const response: StudentProfileResponse = {
      status: "success",
      data: serializeProfile(user, student),
    };

    res.json(response);
  }),
);

router.put(
  "/",
  validate(studentProfileUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentProfileResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const existingUser = getStudentUser(req.user.id, schoolId);
    const existingStudent = getStudentRecordByEmail(
      existingUser.email,
      schoolId,
    );
    const payload = normalizeProfilePayload(
      req.body as StudentProfileUpdatePayload,
    );

    if (payload.email) {
      const conflict = db
        .prepare(
          `SELECT id
           FROM users
           WHERE email = ?
             AND id != ?
             AND school_id = ?`,
        )
        .get(payload.email, req.user.id, schoolId) as
        | { id: string }
        | undefined;

      if (conflict) {
        throw new AppError("Email already in use", 409);
      }

      const studentConflict = db
        .prepare(
          `SELECT id
           FROM students
           WHERE email = ?
             AND school_id = ?
             AND id != ?`,
        )
        .get(payload.email, schoolId, existingStudent?.id ?? "") as
        | { id: string }
        | undefined;

      if (studentConflict) {
        throw new AppError("Email already in use", 409);
      }
    }

    const updates: string[] = [];
    const params: Array<string | null> = [];

    if (payload.name !== undefined) {
      updates.push("name = ?");
      params.push(payload.name);
    }
    if (payload.email !== undefined) {
      updates.push("email = ?");
      params.push(payload.email);
    }
    if (payload.phone !== undefined) {
      updates.push("phone = ?");
      params.push(payload.phone);
    }
    if (payload.avatar_url !== undefined) {
      updates.push("avatar_url = ?");
      params.push(payload.avatar_url);
    }

    const updateProfile = db.transaction(() => {
      if (updates.length > 0) {
        db.prepare(
          `UPDATE users
           SET ${updates.join(", ")}, updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND school_id = ? AND role = 'student'`,
        ).run(...params, req.user.id, schoolId);
      }

      if (existingStudent && payload.email !== undefined) {
        db.prepare(
          `UPDATE students
           SET email = ?, updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND school_id = ?`,
        ).run(payload.email, existingStudent.id, schoolId);
      }
    });

    updateProfile();

    const updatedUser = getStudentUser(req.user.id, schoolId);
    const updatedStudent = existingStudent
      ? getStudentRecordById(existingStudent.id, schoolId)
      : getStudentRecordByEmail(updatedUser.email, schoolId);
    const response: StudentProfileResponse = {
      status: "success",
      data: serializeProfile(updatedUser, updatedStudent),
    };

    res.json(response);
  }),
);

router.get(
  "/preferences",
  validate(studentProfilePreferencesQuerySchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentProfilePreferencesResponse>,
    ) => {
      const schoolId = requireStudentSchoolId(req);
      getStudentUser(req.user.id, schoolId);
      const response: StudentProfilePreferencesResponse = {
        status: "success",
        data: readStudentPreferences(req.user.id, schoolId),
      };

      res.json(response);
    },
  ),
);

router.put(
  "/preferences",
  validate(studentProfilePreferencesUpdateSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentProfilePreferencesResponse>,
    ) => {
      const schoolId = requireStudentSchoolId(req);
      getStudentUser(req.user.id, schoolId);
      const preferences = req.body as StudentProfilePreferences;
      saveStudentPreferences(req.user.id, schoolId, preferences);

      const response: StudentProfilePreferencesResponse = {
        status: "success",
        data: preferences,
      };

      res.json(response);
    },
  ),
);

export default router;
