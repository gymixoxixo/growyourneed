import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import type {
  StudentGoal,
  StudentGoalCreatePayload,
  StudentGoalEmptyResponse,
  StudentGoalListResponse,
  StudentGoalUpdatePayload,
  StudentGoalMutationResponse,
  StudentGoalResponse,
} from "../../../shared/student-goals";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  studentGoalCreateSchema,
  studentGoalItemParamsSchema,
  studentGoalListQuerySchema,
  studentGoalUpdateSchema,
} from "../../validations";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

function nullableTrimmed(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function getOwnedGoal(
  goalId: string,
  studentId: string,
  schoolId: string,
): StudentGoal | undefined {
  return db
    .prepare(
      `SELECT id,
              student_id,
              title,
              description,
              target_date,
              progress,
              status,
              school_id,
              created_at,
              updated_at
       FROM student_goals
       WHERE id = ? AND student_id = ? AND school_id = ?`,
    )
    .get(goalId, studentId, schoolId) as StudentGoal | undefined;
}

router.get(
  "/",
  validate(studentGoalListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentGoalListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      const response: StudentGoalListResponse = {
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
                title,
                description,
                target_date,
                progress,
                status,
                school_id,
                created_at,
                updated_at
         FROM student_goals
         WHERE student_id = ? AND school_id = ?
         ORDER BY status ASC, created_at DESC`,
      )
      .all(student.id, schoolId) as StudentGoal[];

    const response: StudentGoalListResponse = {
      status: "success",
      data: goals,
    };
    res.json(response);
  }),
);

router.post(
  "/",
  validate(studentGoalCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentGoalMutationResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      throw new AppError("Student profile not found", 404);
    }

    const { title, description, target_date } =
      req.body as StudentGoalCreatePayload;
    const id = uuidv4();

    db.prepare(
      `INSERT INTO student_goals (
         id,
         student_id,
         title,
         description,
         target_date,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      student.id,
      title.trim(),
      nullableTrimmed(description),
      nullableTrimmed(target_date),
      schoolId,
    );

    const createdGoal = getOwnedGoal(id, student.id, schoolId);
    if (!createdGoal) {
      throw new AppError("Goal could not be loaded", 500);
    }

    const response: StudentGoalMutationResponse = {
      status: "success",
      data: createdGoal,
    };
    res.status(201).json(response);
  }),
);

router.put(
  "/:id",
  validate(studentGoalUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentGoalResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      throw new AppError("Student profile not found", 404);
    }

    const goal = getOwnedGoal(req.params.id, student.id, schoolId);
    if (!goal) {
      throw new AppError("Goal not found", 404);
    }

    const body = req.body as StudentGoalUpdatePayload;
    const hasDescription = Object.prototype.hasOwnProperty.call(
      body,
      "description",
    );
    const hasTargetDate = Object.prototype.hasOwnProperty.call(
      body,
      "target_date",
    );
    const nextTitle = body.title === undefined ? goal.title : body.title.trim();
    const nextDescription = hasDescription
      ? nullableTrimmed(body.description)
      : goal.description;
    const nextTargetDate = hasTargetDate
      ? nullableTrimmed(body.target_date)
      : goal.target_date;
    const nextProgress = body.progress ?? goal.progress;
    const nextStatus = body.status ?? goal.status;

    db.prepare(
      `UPDATE student_goals
       SET title = ?,
           description = ?,
           target_date = ?,
           progress = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND student_id = ? AND school_id = ?`,
    ).run(
      nextTitle,
      nextDescription,
      nextTargetDate,
      nextProgress,
      nextStatus,
      req.params.id,
      student.id,
      schoolId,
    );

    const updatedGoal = getOwnedGoal(req.params.id, student.id, schoolId);
    if (!updatedGoal) {
      throw new AppError("Goal not found", 404);
    }

    const response: StudentGoalResponse = {
      status: "success",
      data: updatedGoal,
    };
    res.json(response);
  }),
);

router.delete(
  "/:id",
  validate(studentGoalItemParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentGoalEmptyResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      throw new AppError("Student profile not found", 404);
    }

    const goal = db
      .prepare(
        `SELECT id
         FROM student_goals
         WHERE id = ? AND student_id = ? AND school_id = ?`,
      )
      .get(req.params.id, student.id, schoolId) as { id: string } | undefined;
    if (!goal) {
      throw new AppError("Goal not found", 404);
    }

    db.prepare(
      `DELETE FROM student_goals
      WHERE id = ? AND student_id = ? AND school_id = ?`,
    ).run(req.params.id, student.id, schoolId);

    const response: StudentGoalEmptyResponse = {
      status: "success",
      data: null,
    };
    res.json(response);
  }),
);

export default router;
