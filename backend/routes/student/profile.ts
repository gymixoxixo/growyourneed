import { type Response, Router } from "express";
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
import { knex, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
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

interface UserUpdateStatement {
  clauses: string[];
  params: Array<string | null>;
}

const USER_COLS = "id, name, email, role, phone, avatar_url, school_id, created_at, updated_at";
const STUDENT_COLS =
  "id, name, email, grade, status, parent_name, parent_email, parent_phone, date_of_birth, address, school_id, created_at, updated_at";
const STUDENT_PREFERENCES_CATEGORY = "student_preferences";

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

function normalizeOptionalText(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function normalizeOptionalRequiredText(value: string | undefined): string | undefined {
  if (value === undefined) return;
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

function serializeProfile(user: UserRow, student: StudentRow | undefined): StudentProfileUser {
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

async function getStudentUser(userId: string, schoolId: string): Promise<UserRow> {
  const user = await qGet<UserRow>(
    `SELECT ${USER_COLS}
       FROM users
       WHERE id = ? AND school_id = ? AND role = 'student'`,
    [userId, schoolId],
  );

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return user;
}

function getStudentRecordByEmail(email: string, schoolId: string): Promise<StudentRow | undefined> {
  return qGet<StudentRow>(
    `SELECT ${STUDENT_COLS}
       FROM students
       WHERE email = ? AND school_id = ?
       LIMIT 1`,
    [email, schoolId],
  );
}

function getStudentRecordById(id: string, schoolId: string): Promise<StudentRow | undefined> {
  return qGet<StudentRow>(
    `SELECT ${STUDENT_COLS}
       FROM students
       WHERE id = ? AND school_id = ?
       LIMIT 1`,
    [id, schoolId],
  );
}

async function readStudentPreferences(
  userId: string,
  schoolId: string,
): Promise<StudentProfilePreferences> {
  const row = await qGet<UserPreferenceRow>(
    `SELECT preferences
       FROM user_preferences
       WHERE user_id = ? AND category = ? AND school_id = ?`,
    [userId, STUDENT_PREFERENCES_CATEGORY, schoolId],
  );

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
      preferences.assignmentReminders ?? studentProfilePreferenceDefaults.assignmentReminders,
    gradeNotifications:
      preferences.gradeNotifications ?? studentProfilePreferenceDefaults.gradeNotifications,
    emailAnnouncements:
      preferences.emailAnnouncements ?? studentProfilePreferenceDefaults.emailAnnouncements,
  };
}

async function saveStudentPreferences(
  userId: string,
  schoolId: string,
  preferences: StudentProfilePreferences,
) {
  await qRun(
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
    [uuidv4(), userId, STUDENT_PREFERENCES_CATEGORY, JSON.stringify(preferences), schoolId],
  );
}

async function assertProfileEmailAvailable(
  payload: StudentProfileUpdatePayload,
  userId: string,
  schoolId: string,
  existingStudentId: string | undefined,
) {
  if (!payload.email) {
    return;
  }

  const conflict = await qGet<{ id: string }>(
    `SELECT id
       FROM users
       WHERE email = ?
         AND id != ?
         AND school_id = ?`,
    [payload.email, userId, schoolId],
  );

  if (conflict) {
    throw new AppError("Email already in use", 409);
  }

  const studentConflict = await qGet<{ id: string }>(
    `SELECT id
       FROM students
       WHERE email = ?
         AND school_id = ?
         AND id != ?`,
    [payload.email, schoolId, existingStudentId ?? ""],
  );

  if (studentConflict) {
    throw new AppError("Email already in use", 409);
  }
}

function buildUserUpdateStatement(payload: StudentProfileUpdatePayload): UserUpdateStatement {
  const statement: UserUpdateStatement = { clauses: [], params: [] };

  if (payload.name !== undefined) {
    statement.clauses.push("name = ?");
    statement.params.push(payload.name);
  }
  if (payload.email !== undefined) {
    statement.clauses.push("email = ?");
    statement.params.push(payload.email);
  }
  if (payload.phone !== undefined) {
    statement.clauses.push("phone = ?");
    statement.params.push(payload.phone);
  }
  if (payload.avatar_url !== undefined) {
    statement.clauses.push("avatar_url = ?");
    statement.params.push(payload.avatar_url);
  }

  return statement;
}

async function persistProfileUpdate({
  existingStudent,
  payload,
  schoolId,
  statement,
  userId,
}: {
  existingStudent: StudentRow | undefined;
  payload: StudentProfileUpdatePayload;
  schoolId: string;
  statement: UserUpdateStatement;
  userId: string;
}) {
  await knex.transaction(async (trx) => {
    if (statement.clauses.length > 0) {
      await trx.raw(
        `UPDATE users
         SET ${statement.clauses.join(", ")}, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ? AND role = 'student'`,
        [...statement.params, userId, schoolId],
      );
    }

    if (existingStudent && payload.email !== undefined) {
      await trx.raw(
        `UPDATE students
         SET email = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [payload.email, existingStudent.id, schoolId],
      );
    }
  });
}

async function loadProfileResponse(
  userId: string,
  schoolId: string,
  studentId?: string,
): Promise<StudentProfileResponse> {
  const user = await getStudentUser(userId, schoolId);
  const student = studentId
    ? await getStudentRecordById(studentId, schoolId)
    : await getStudentRecordByEmail(user.email, schoolId);

  return {
    status: "success",
    data: serializeProfile(user, student),
  };
}

router.get(
  "/",
  validate(studentProfileQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentProfileResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    res.json(await loadProfileResponse(req.user.id, schoolId));
  }),
);

router.put(
  "/",
  validate(studentProfileUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentProfileResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const existingUser = await getStudentUser(req.user.id, schoolId);
    const existingStudent = await getStudentRecordByEmail(existingUser.email, schoolId);
    const payload = normalizeProfilePayload(req.body as StudentProfileUpdatePayload);
    await assertProfileEmailAvailable(payload, req.user.id, schoolId, existingStudent?.id);

    await persistProfileUpdate({
      existingStudent,
      payload,
      schoolId,
      statement: buildUserUpdateStatement(payload),
      userId: req.user.id,
    });

    res.json(await loadProfileResponse(req.user.id, schoolId, existingStudent?.id));
  }),
);

router.get(
  "/preferences",
  validate(studentProfilePreferencesQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentProfilePreferencesResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    await getStudentUser(req.user.id, schoolId);
    const response: StudentProfilePreferencesResponse = {
      status: "success",
      data: await readStudentPreferences(req.user.id, schoolId),
    };

    res.json(response);
  }),
);

router.put(
  "/preferences",
  validate(studentProfilePreferencesUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentProfilePreferencesResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    await getStudentUser(req.user.id, schoolId);
    const preferences = req.body as StudentProfilePreferences;
    await saveStudentPreferences(req.user.id, schoolId, preferences);

    const response: StudentProfilePreferencesResponse = {
      status: "success",
      data: preferences,
    };

    res.json(response);
  }),
);

export default router;
