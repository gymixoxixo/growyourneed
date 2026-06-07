import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import {
  studentCareerMaxSteps,
  studentCareerStepMaxLength,
  type StudentCareerGoal,
  type StudentCareerGoalCreatePayload,
  type StudentCareerGoalEmptyResponse,
  type StudentCareerGoalListResponse,
  type StudentCareerGoalMutationResponse,
  type StudentCareerGoalResponse,
  type StudentCareerGoalUpdatePayload,
  type StudentCareerStatus,
} from "../../../shared/student-career";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import {
  studentCareerGoalCreateSchema,
  studentCareerGoalItemParamsSchema,
  studentCareerGoalListQuerySchema,
  studentCareerGoalUpdateSchema,
} from "../../validations";

interface CareerGoalRow {
  id: string;
  student_id: string;
  career_title: string;
  description: string | null;
  steps_json: string | null;
  target_year: number | null;
  status: StudentCareerStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

function nullableTrimmed(value: string | null | undefined): string | null {
  if (value === null) return null;
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function stepsToJson(steps: string[] | null | undefined): string | null {
  if (!steps || steps.length === 0) return null;
  const cleaned = steps
    .map((step) => step.trim())
    .filter((step) => step.length > 0);
  return cleaned.length > 0 ? JSON.stringify(cleaned) : null;
}

function parseStepsJson(stepsJson: string | null): string[] {
  if (!stepsJson) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(stepsJson);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new AppError(
      `Stored career goal steps are malformed: ${message}`,
      500,
    );
  }

  if (!Array.isArray(parsed)) {
    throw new AppError("Stored career goal steps must be an array", 500);
  }

  if (parsed.length > studentCareerMaxSteps) {
    throw new AppError(
      `Stored career goal steps exceed ${studentCareerMaxSteps} items`,
      500,
    );
  }

  return parsed.map((step) => {
    if (typeof step !== "string") {
      throw new AppError("Stored career goal steps must be strings", 500);
    }

    const trimmed = step.trim();
    if (trimmed.length === 0) {
      throw new AppError("Stored career goal steps cannot be empty", 500);
    }

    if (trimmed.length > studentCareerStepMaxLength) {
      throw new AppError(
        `Stored career goal steps must be ${studentCareerStepMaxLength} characters or fewer`,
        500,
      );
    }

    return trimmed;
  });
}

function mapCareerGoal(row: CareerGoalRow): StudentCareerGoal {
  return {
    id: row.id,
    student_id: row.student_id,
    career_title: row.career_title,
    description: row.description,
    steps: parseStepsJson(row.steps_json),
    target_year: row.target_year,
    status: row.status,
    school_id: row.school_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function getOwnedCareerGoalRow(
  goalId: string,
  studentId: string,
  schoolId: string,
): CareerGoalRow | undefined {
  return db
    .prepare(
      `SELECT id,
              student_id,
              career_title,
              description,
              steps_json,
              target_year,
              status,
              school_id,
              created_at,
              updated_at
       FROM career_goals
       WHERE id = ? AND student_id = ? AND school_id = ?`,
    )
    .get(goalId, studentId, schoolId) as CareerGoalRow | undefined;
}

router.get(
  "/",
  validate(studentCareerGoalListQuerySchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentCareerGoalListResponse>) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        const response: StudentCareerGoalListResponse = {
          status: "success",
          data: [],
        };
        res.json(response);
        return;
      }

      const goals = db
        .prepare(
          `SELECT id,
                student_id,
                career_title,
                description,
                steps_json,
                target_year,
                status,
                school_id,
                created_at,
                updated_at
         FROM career_goals
         WHERE student_id = ? AND school_id = ?
         ORDER BY created_at DESC`,
        )
        .all(student.id, schoolId) as CareerGoalRow[];

      const response: StudentCareerGoalListResponse = {
        status: "success",
        data: goals.map(mapCareerGoal),
      };
      res.json(response);
    },
  ),
);

router.post(
  "/",
  validate(studentCareerGoalCreateSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentCareerGoalMutationResponse>,
    ) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        throw new AppError("Student profile not found", 404);
      }

      const { career_title, description, steps, target_year, status } =
        req.body as StudentCareerGoalCreatePayload;
      const id = uuidv4();

      db.prepare(
        `INSERT INTO career_goals (
         id,
         student_id,
         career_title,
         description,
         steps_json,
         target_year,
         status,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        student.id,
        career_title.trim(),
        nullableTrimmed(description),
        stepsToJson(steps),
        target_year ?? null,
        status ?? "exploring",
        schoolId,
      );

      const createdGoal = getOwnedCareerGoalRow(id, student.id, schoolId);
      if (!createdGoal) {
        throw new AppError("Career goal could not be loaded", 500);
      }

      const response: StudentCareerGoalMutationResponse = {
        status: "success",
        data: mapCareerGoal(createdGoal),
      };
      res.status(201).json(response);
    },
  ),
);

router.put(
  "/:id",
  validate(studentCareerGoalUpdateSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentCareerGoalResponse>) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        throw new AppError("Student profile not found", 404);
      }

      const goal = getOwnedCareerGoalRow(req.params.id, student.id, schoolId);
      if (!goal) {
        throw new AppError("Career goal not found", 404);
      }

      const payload = req.body as StudentCareerGoalUpdatePayload;
      const nextTitle =
        "career_title" in payload && payload.career_title
          ? payload.career_title.trim()
          : goal.career_title;
      const nextDescription =
        "description" in payload
          ? nullableTrimmed(payload.description)
          : goal.description;
      const nextStepsJson =
        "steps" in payload ? stepsToJson(payload.steps) : goal.steps_json;
      const nextTargetYear =
        "target_year" in payload
          ? payload.target_year ?? null
          : goal.target_year;
      const nextStatus = payload.status ?? goal.status;

      db.prepare(
        `UPDATE career_goals
       SET career_title = ?,
           description = ?,
           steps_json = ?,
           target_year = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND student_id = ? AND school_id = ?`,
      ).run(
        nextTitle,
        nextDescription,
        nextStepsJson,
        nextTargetYear,
        nextStatus,
        req.params.id,
        student.id,
        schoolId,
      );

      const updatedGoal = getOwnedCareerGoalRow(
        req.params.id,
        student.id,
        schoolId,
      );
      if (!updatedGoal) {
        throw new AppError("Career goal not found", 404);
      }

      const response: StudentCareerGoalResponse = {
        status: "success",
        data: mapCareerGoal(updatedGoal),
      };
      res.json(response);
    },
  ),
);

router.delete(
  "/:id",
  validate(studentCareerGoalItemParamsSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentCareerGoalEmptyResponse>) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        throw new AppError("Student profile not found", 404);
      }

      const goal = db
        .prepare(
          `SELECT id
         FROM career_goals
         WHERE id = ? AND student_id = ? AND school_id = ?`,
        )
        .get(req.params.id, student.id, schoolId) as
        | { id: string }
        | undefined;
      if (!goal) {
        throw new AppError("Career goal not found", 404);
      }

      db.prepare(
        `DELETE FROM career_goals
       WHERE id = ? AND student_id = ? AND school_id = ?`,
      ).run(req.params.id, student.id, schoolId);

      const response: StudentCareerGoalEmptyResponse = {
        status: "success",
        data: null,
      };
      res.json(response);
    },
  ),
);

export default router;
