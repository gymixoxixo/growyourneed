import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  StudentGoal,
  StudentGoalCreatePayload,
  StudentGoalEmptyResponse,
  StudentGoalListResponse,
  StudentGoalMutationResponse,
  StudentGoalResponse,
  StudentGoalUpdatePayload,
} from "../../../shared/student-goals";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { getActiveStudentIdentity, requireStudentSchoolId } from "../../utils/student-identity";
import {
  studentGoalCreateSchema,
  studentGoalItemParamsSchema,
  studentGoalListQuerySchema,
  studentGoalUpdateSchema,
} from "../../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

const STUDENT_GOAL_COLUMNS = `id,
  student_id,
  title,
  description,
  target_date,
  progress,
  status,
  school_id,
  created_at,
  updated_at`;

function nullableTrimmed(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function getOwnedGoal(
  goalId: string,
  studentId: string,
  schoolId: string,
): Promise<StudentGoal | undefined> {
  return qGet<StudentGoal>(
    `SELECT ${STUDENT_GOAL_COLUMNS}
       FROM student_goals
       WHERE id = ? AND student_id = ? AND school_id = ?`,
    [goalId, studentId, schoolId],
  );
}

router.get(
  "/",
  validate(studentGoalListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentGoalListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await getActiveStudentIdentity(req);
    if (!student) {
      const response: StudentGoalListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const goals = await qAll<StudentGoal>(
      `SELECT ${STUDENT_GOAL_COLUMNS}
         FROM student_goals
         WHERE student_id = ? AND school_id = ?
         ORDER BY status ASC, created_at DESC`,
      [student.id, schoolId],
    );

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
    const student = await getActiveStudentIdentity(req);
    if (!student) {
      throw new AppError("Student profile not found", 404);
    }

    const { title, description, target_date } = req.body as StudentGoalCreatePayload;
    const id = uuidv4();

    await qRun(
      `INSERT INTO student_goals (
         id,
         student_id,
         title,
         description,
         target_date,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        student.id,
        title.trim(),
        nullableTrimmed(description),
        nullableTrimmed(target_date),
        schoolId,
      ],
    );

    const createdGoal = await getOwnedGoal(id, student.id, schoolId);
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
    const student = await getActiveStudentIdentity(req);
    if (!student) {
      throw new AppError("Student profile not found", 404);
    }

    const goal = await getOwnedGoal(req.params.id, student.id, schoolId);
    if (!goal) {
      throw new AppError("Goal not found", 404);
    }

    const body = req.body as StudentGoalUpdatePayload;
    const hasDescription = Object.hasOwn(body, "description");
    const hasTargetDate = Object.hasOwn(body, "target_date");
    const nextTitle = body.title === undefined ? goal.title : body.title.trim();
    const nextDescription = hasDescription ? nullableTrimmed(body.description) : goal.description;
    const nextTargetDate = hasTargetDate ? nullableTrimmed(body.target_date) : goal.target_date;
    const nextProgress = body.progress ?? goal.progress;
    const nextStatus = body.status ?? goal.status;

    await qRun(
      `UPDATE student_goals
       SET title = ?,
           description = ?,
           target_date = ?,
           progress = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND student_id = ? AND school_id = ?`,
      [
        nextTitle,
        nextDescription,
        nextTargetDate,
        nextProgress,
        nextStatus,
        req.params.id,
        student.id,
        schoolId,
      ],
    );

    const updatedGoal = await getOwnedGoal(req.params.id, student.id, schoolId);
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
    const student = await getActiveStudentIdentity(req);
    if (!student) {
      throw new AppError("Student profile not found", 404);
    }

    const goal = await getOwnedGoal(req.params.id, student.id, schoolId);
    if (!goal) {
      throw new AppError("Goal not found", 404);
    }

    await qRun(
      `DELETE FROM student_goals
      WHERE id = ? AND student_id = ? AND school_id = ?`,
      [req.params.id, student.id, schoolId],
    );

    const response: StudentGoalEmptyResponse = {
      status: "success",
      data: null,
    };
    res.json(response);
  }),
);

export default router;
