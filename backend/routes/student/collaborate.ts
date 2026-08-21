import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  StudentCollaborationEmptyResponse,
  StudentCollaborationGroup,
  StudentCollaborationGroupCreatePayload,
  StudentCollaborationGroupListResponse,
  StudentCollaborationGroupResponse,
  StudentCollaborationGroupUpdatePayload,
  StudentCollaborationTask,
  StudentCollaborationTaskCreatePayload,
  StudentCollaborationTaskListResponse,
  StudentCollaborationTaskResponse,
  StudentCollaborationTaskStatus,
  StudentCollaborationTaskStatusPayload,
  StudentCollaborationTaskUpdatePayload,
} from "../../../shared/student-collaboration";
import { knex, qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import type { ActiveStudentIdentity } from "../../utils/student-identity";
import { getActiveStudentIdentity, requireStudentSchoolId } from "../../utils/student-identity";
import {
  studentCollaborationGroupCreateSchema,
  studentCollaborationGroupJoinSchema,
  studentCollaborationGroupListQuerySchema,
  studentCollaborationGroupParamsSchema,
  studentCollaborationGroupUpdateSchema,
  studentCollaborationTaskCreateSchema,
  studentCollaborationTaskParamsSchema,
  studentCollaborationTaskStatusSchema,
  studentCollaborationTaskUpdateSchema,
} from "../../validations";

interface CollabMembershipRow {
  id: string;
  role: "owner" | "member";
}

interface CollabGroupExistsRow {
  id: string;
}

interface CollabTaskOwnerRow {
  id: string;
  group_id: string;
}

interface CollabTaskUpdateFields {
  titleProvided: boolean;
  descriptionProvided: boolean;
  assignedToProvided: boolean;
  dueDateProvided: boolean;
  statusProvided: boolean;
  title: string | null;
  description: string | null;
  assignedTo: string | null;
  dueDate: string | null;
  status: StudentCollaborationTaskStatus | null;
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

function nullableTrimmed(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function clearableTrimmed(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

async function requireActiveStudent(req: AuthRequest): Promise<ActiveStudentIdentity> {
  const student = await getActiveStudentIdentity(req);
  if (!student) {
    throw new AppError("Student profile not found", 404);
  }
  return student;
}

async function getGroup(groupId: string, schoolId: string): Promise<CollabGroupExistsRow | null> {
  const group = await qGet<CollabGroupExistsRow>(
    `SELECT id
     FROM collab_groups
     WHERE id = ? AND school_id = ?
     LIMIT 1`,
    [groupId, schoolId],
  );
  return group ?? null;
}

async function getMembership(
  groupId: string,
  studentId: string,
  schoolId: string,
): Promise<CollabMembershipRow | null> {
  const membership = await qGet<CollabMembershipRow>(
    `SELECT id, role
     FROM collab_group_members
     WHERE group_id = ? AND student_id = ? AND school_id = ?
     LIMIT 1`,
    [groupId, studentId, schoolId],
  );
  return membership ?? null;
}

async function ensureGroupMember(
  groupId: string,
  student: ActiveStudentIdentity,
  schoolId: string,
): Promise<void> {
  const group = await getGroup(groupId, schoolId);
  if (!group) {
    throw new AppError("Collaboration group not found", 404);
  }

  const membership = await getMembership(groupId, student.id, schoolId);
  if (!membership) {
    throw new AppError("Not a group member", 403);
  }
}

async function ensureGroupOwner(
  groupId: string,
  student: ActiveStudentIdentity,
  schoolId: string,
): Promise<void> {
  const group = await getGroup(groupId, schoolId);
  if (!group) {
    throw new AppError("Collaboration group not found", 404);
  }

  const membership = await getMembership(groupId, student.id, schoolId);
  if (membership?.role !== "owner") {
    throw new AppError("Only group owners can manage this group", 403);
  }
}

function buildTaskUpdateFields(
  payload: StudentCollaborationTaskUpdatePayload,
): CollabTaskUpdateFields {
  const titleProvided = Object.hasOwn(payload, "title");
  const descriptionProvided = Object.hasOwn(payload, "description");
  const assignedToProvided = Object.hasOwn(payload, "assigned_to");
  const dueDateProvided = Object.hasOwn(payload, "due_date");
  const statusProvided = Object.hasOwn(payload, "status");

  return {
    titleProvided,
    descriptionProvided,
    assignedToProvided,
    dueDateProvided,
    statusProvided,
    title: titleProvided ? (payload.title?.trim() ?? "") : null,
    description: descriptionProvided ? clearableTrimmed(payload.description) : null,
    assignedTo: assignedToProvided ? clearableTrimmed(payload.assigned_to) : null,
    dueDate: dueDateProvided ? clearableTrimmed(payload.due_date) : null,
    status: statusProvided ? (payload.status ?? null) : null,
  };
}

async function ensureCourseInSchool(courseId: string, schoolId: string): Promise<void> {
  const course = await qGet<CollabGroupExistsRow>(
    `SELECT id
     FROM courses
     WHERE id = ? AND school_id = ?
     LIMIT 1`,
    [courseId, schoolId],
  );
  if (!course) {
    throw new AppError("Course not found", 404);
  }
}

async function getCollaborationGroupById(
  groupId: string,
  schoolId: string,
  studentId: string,
): Promise<StudentCollaborationGroup | null> {
  const group = await qGet<StudentCollaborationGroup>(
    `SELECT cg.id,
            cg.name,
            cg.description,
            cg.course_id,
            c.name AS course_name,
            cg.created_by,
            cgm.role AS current_member_role,
            (
              SELECT COUNT(*)
              FROM collab_group_members member_counts
              WHERE member_counts.group_id = cg.id
                AND member_counts.school_id = cg.school_id
            ) AS member_count,
            cg.school_id,
            cg.created_at,
            cg.updated_at
     FROM collab_groups cg
     LEFT JOIN courses c
       ON c.id = cg.course_id AND c.school_id = cg.school_id
     LEFT JOIN collab_group_members cgm
       ON cgm.group_id = cg.id
      AND cgm.student_id = ?
      AND cgm.school_id = cg.school_id
     WHERE cg.id = ? AND cg.school_id = ?
     LIMIT 1`,
    [studentId, groupId, schoolId],
  );

  return group ?? null;
}

async function ensureAssignedStudentIsGroupMember(
  assignedStudentId: string,
  groupId: string,
  schoolId: string,
): Promise<void> {
  const assignedStudent = await qGet<CollabGroupExistsRow>(
    `SELECT id
     FROM students
     WHERE id = ? AND school_id = ? AND status = 'active'
     LIMIT 1`,
    [assignedStudentId, schoolId],
  );
  if (!assignedStudent) {
    throw new AppError("Assigned student not found", 404);
  }

  const membership = await getMembership(groupId, assignedStudentId, schoolId);
  if (!membership) {
    throw new AppError("Assigned student is not a group member", 400);
  }
}

async function getCollaborationTask(
  taskId: string,
  schoolId: string,
): Promise<CollabTaskOwnerRow | null> {
  const task = await qGet<CollabTaskOwnerRow>(
    `SELECT id, group_id
     FROM collab_tasks
     WHERE id = ? AND school_id = ?
     LIMIT 1`,
    [taskId, schoolId],
  );

  return task ?? null;
}

async function getCollaborationTaskById(
  taskId: string,
  schoolId: string,
): Promise<StudentCollaborationTask | null> {
  const task = await qGet<StudentCollaborationTask>(
    `SELECT ct.id,
            ct.group_id,
            ct.title,
            ct.description,
            ct.assigned_to,
            s.name AS assigned_name,
            ct.due_date,
            ct.status,
            ct.school_id,
            ct.created_at,
            ct.updated_at
     FROM collab_tasks ct
     LEFT JOIN students s
       ON s.id = ct.assigned_to AND s.school_id = ct.school_id
     WHERE ct.id = ? AND ct.school_id = ?
     LIMIT 1`,
    [taskId, schoolId],
  );

  return task ?? null;
}

router.get(
  "/groups",
  validate(studentCollaborationGroupListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCollaborationGroupListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await getActiveStudentIdentity(req);
    if (!student) {
      const response: StudentCollaborationGroupListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const groups = await qAll<StudentCollaborationGroup>(
      `SELECT cg.id,
              cg.name,
              cg.description,
              cg.course_id,
              c.name AS course_name,
              cg.created_by,
              cgm.role AS current_member_role,
              (
                SELECT COUNT(*)
                FROM collab_group_members member_counts
                WHERE member_counts.group_id = cg.id
                  AND member_counts.school_id = cg.school_id
              ) AS member_count,
              cg.school_id,
              cg.created_at,
              cg.updated_at
       FROM collab_groups cg
       LEFT JOIN courses c
         ON c.id = cg.course_id AND c.school_id = cg.school_id
       JOIN collab_group_members cgm
         ON cgm.group_id = cg.id
        AND cgm.student_id = ?
        AND cgm.school_id = cg.school_id
       WHERE cg.school_id = ?
       ORDER BY cg.updated_at DESC, cg.created_at DESC`,
      [student.id, schoolId],
    );

    const response: StudentCollaborationGroupListResponse = {
      status: "success",
      data: groups,
    };
    res.json(response);
  }),
);

router.get(
  "/groups/available",
  validate(studentCollaborationGroupListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCollaborationGroupListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await getActiveStudentIdentity(req);
    if (!student) {
      const response: StudentCollaborationGroupListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const groups = await qAll<StudentCollaborationGroup>(
      `SELECT cg.id,
              cg.name,
              cg.description,
              cg.course_id,
              c.name AS course_name,
              cg.created_by,
              NULL AS current_member_role,
              (
                SELECT COUNT(*)
                FROM collab_group_members member_counts
                WHERE member_counts.group_id = cg.id
                  AND member_counts.school_id = cg.school_id
              ) AS member_count,
              cg.school_id,
              cg.created_at,
              cg.updated_at
       FROM collab_groups cg
       LEFT JOIN courses c
         ON c.id = cg.course_id AND c.school_id = cg.school_id
       WHERE cg.school_id = ?
         AND NOT EXISTS (
           SELECT 1
           FROM collab_group_members cgm
           WHERE cgm.group_id = cg.id
             AND cgm.student_id = ?
             AND cgm.school_id = cg.school_id
         )
       ORDER BY cg.updated_at DESC, cg.created_at DESC`,
      [schoolId, student.id],
    );

    const response: StudentCollaborationGroupListResponse = {
      status: "success",
      data: groups,
    };
    res.json(response);
  }),
);

router.post(
  "/groups",
  validate(studentCollaborationGroupCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCollaborationGroupResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await requireActiveStudent(req);
    const { name, description, course_id } = req.body as StudentCollaborationGroupCreatePayload;

    if (course_id) {
      await ensureCourseInSchool(course_id, schoolId);
    }

    const groupId = uuidv4();
    await knex.transaction(async (trx) => {
      await trx.raw(
        `INSERT INTO collab_groups (
           id,
           name,
           description,
           course_id,
           created_by,
           school_id
         ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          groupId,
          name.trim(),
          nullableTrimmed(description),
          course_id ?? null,
          student.id,
          schoolId,
        ],
      );

      await trx.raw(
        `INSERT INTO collab_group_members (
           id,
           group_id,
           student_id,
           role,
           school_id
         ) VALUES (?, ?, ?, 'owner', ?)`,
        [uuidv4(), groupId, student.id, schoolId],
      );
    });

    const createdGroup = await getCollaborationGroupById(groupId, schoolId, student.id);
    if (!createdGroup) {
      throw new AppError("Collaboration group could not be loaded", 500);
    }

    const response: StudentCollaborationGroupResponse = {
      status: "success",
      data: createdGroup,
    };
    res.status(201).json(response);
  }),
);

router.post(
  "/groups/:id/join",
  validate(studentCollaborationGroupJoinSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCollaborationGroupResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await requireActiveStudent(req);
    const group = await getGroup(req.params.id, schoolId);
    if (!group) {
      throw new AppError("Collaboration group not found", 404);
    }

    await knex.transaction(async (trx) => {
      await trx("collab_group_members")
        .insert({
          id: uuidv4(),
          group_id: req.params.id,
          student_id: student.id,
          role: "member",
          school_id: schoolId,
        })
        .onConflict(["group_id", "student_id"])
        .ignore();

      await trx.raw(
        `UPDATE collab_groups
         SET updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [req.params.id, schoolId],
      );
    });

    const joinedGroup = await getCollaborationGroupById(req.params.id, schoolId, student.id);
    if (!joinedGroup) {
      throw new AppError("Joined collaboration group could not be loaded", 500);
    }

    const response: StudentCollaborationGroupResponse = {
      status: "success",
      data: joinedGroup,
    };
    res.json(response);
  }),
);

router.patch(
  "/groups/:id",
  validate(studentCollaborationGroupUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCollaborationGroupResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await requireActiveStudent(req);
    await ensureGroupOwner(req.params.id, student, schoolId);

    const payload = req.body as StudentCollaborationGroupUpdatePayload;
    const nameProvided = Object.hasOwn(payload, "name");
    const descriptionProvided = Object.hasOwn(payload, "description");
    const courseIdProvided = Object.hasOwn(payload, "course_id");

    const name = nameProvided ? (payload.name?.trim() ?? "") : null;
    const description = descriptionProvided ? clearableTrimmed(payload.description) : null;
    const courseId = courseIdProvided ? clearableTrimmed(payload.course_id) : null;

    if (courseId) {
      await ensureCourseInSchool(courseId, schoolId);
    }

    await qRun(
      `UPDATE collab_groups
       SET name = CASE WHEN ? THEN ? ELSE name END,
           description = CASE WHEN ? THEN ? ELSE description END,
           course_id = CASE WHEN ? THEN ? ELSE course_id END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        nameProvided,
        name,
        descriptionProvided,
        description,
        courseIdProvided,
        courseId,
        req.params.id,
        schoolId,
      ],
    );

    const updatedGroup = await getCollaborationGroupById(req.params.id, schoolId, student.id);
    if (!updatedGroup) {
      throw new AppError("Collaboration group not found", 404);
    }

    const response: StudentCollaborationGroupResponse = {
      status: "success",
      data: updatedGroup,
    };
    res.json(response);
  }),
);

router.delete(
  "/groups/:id",
  validate(studentCollaborationGroupParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCollaborationEmptyResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await requireActiveStudent(req);
    await ensureGroupOwner(req.params.id, student, schoolId);

    await knex.transaction(async (trx) => {
      await trx.raw(
        `DELETE FROM collab_tasks
         WHERE group_id = ? AND school_id = ?`,
        [req.params.id, schoolId],
      );

      await trx.raw(
        `DELETE FROM collab_group_members
         WHERE group_id = ? AND school_id = ?`,
        [req.params.id, schoolId],
      );

      await trx.raw(
        `DELETE FROM collab_groups
         WHERE id = ? AND school_id = ?`,
        [req.params.id, schoolId],
      );
    });

    const response: StudentCollaborationEmptyResponse = {
      status: "success",
      data: null,
    };
    res.json(response);
  }),
);

router.get(
  "/groups/:id/tasks",
  validate(studentCollaborationGroupParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCollaborationTaskListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await getActiveStudentIdentity(req);
    if (!student) {
      const response: StudentCollaborationTaskListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    await ensureGroupMember(req.params.id, student, schoolId);

    const tasks = await qAll<StudentCollaborationTask>(
      `SELECT ct.id,
              ct.group_id,
              ct.title,
              ct.description,
              ct.assigned_to,
              s.name AS assigned_name,
              ct.due_date,
              ct.status,
              ct.school_id,
              ct.created_at,
              ct.updated_at
       FROM collab_tasks ct
       LEFT JOIN students s
         ON s.id = ct.assigned_to AND s.school_id = ct.school_id
       WHERE ct.group_id = ? AND ct.school_id = ?
       ORDER BY ct.status ASC, ct.due_date ASC, ct.created_at DESC`,
      [req.params.id, schoolId],
    );

    const response: StudentCollaborationTaskListResponse = {
      status: "success",
      data: tasks,
    };
    res.json(response);
  }),
);

router.post(
  "/groups/:id/tasks",
  validate(studentCollaborationTaskCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCollaborationTaskResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await requireActiveStudent(req);
    await ensureGroupMember(req.params.id, student, schoolId);

    const { title, description, assigned_to, due_date } =
      req.body as StudentCollaborationTaskCreatePayload;
    if (assigned_to) {
      await ensureAssignedStudentIsGroupMember(assigned_to, req.params.id, schoolId);
    }

    const taskId = uuidv4();
    await knex.transaction(async (trx) => {
      await trx.raw(
        `INSERT INTO collab_tasks (
           id,
           group_id,
           title,
           description,
           assigned_to,
           due_date,
           school_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          taskId,
          req.params.id,
          title.trim(),
          nullableTrimmed(description),
          assigned_to ?? null,
          nullableTrimmed(due_date),
          schoolId,
        ],
      );

      await trx.raw(
        `UPDATE collab_groups
         SET updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [req.params.id, schoolId],
      );
    });

    const createdTask = await getCollaborationTaskById(taskId, schoolId);
    if (!createdTask) {
      throw new AppError("Collaboration task could not be loaded", 500);
    }

    const response: StudentCollaborationTaskResponse = {
      status: "success",
      data: createdTask,
    };
    res.status(201).json(response);
  }),
);

router.put(
  "/tasks/:id",
  validate(studentCollaborationTaskStatusSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCollaborationTaskResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await requireActiveStudent(req);
    const task = await getCollaborationTask(req.params.id, schoolId);
    if (!task) {
      throw new AppError("Task not found", 404);
    }

    await ensureGroupMember(task.group_id, student, schoolId);

    const { status } = req.body as StudentCollaborationTaskStatusPayload;
    await knex.transaction(async (trx) => {
      await trx.raw(
        `UPDATE collab_tasks
         SET status = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [status, req.params.id, schoolId],
      );

      await trx.raw(
        `UPDATE collab_groups
         SET updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [task.group_id, schoolId],
      );
    });

    const updatedTask = await getCollaborationTaskById(req.params.id, schoolId);
    if (!updatedTask) {
      throw new AppError("Task not found", 404);
    }

    const response: StudentCollaborationTaskResponse = {
      status: "success",
      data: updatedTask,
    };
    res.json(response);
  }),
);

router.patch(
  "/tasks/:id",
  validate(studentCollaborationTaskUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCollaborationTaskResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await requireActiveStudent(req);
    const task = await getCollaborationTask(req.params.id, schoolId);
    if (!task) {
      throw new AppError("Task not found", 404);
    }

    await ensureGroupMember(task.group_id, student, schoolId);

    const payload = buildTaskUpdateFields(req.body as StudentCollaborationTaskUpdatePayload);

    if (payload.assignedTo) {
      await ensureAssignedStudentIsGroupMember(payload.assignedTo, task.group_id, schoolId);
    }

    await knex.transaction(async (trx) => {
      await trx.raw(
        `UPDATE collab_tasks
         SET title = CASE WHEN ? THEN ? ELSE title END,
             description = CASE WHEN ? THEN ? ELSE description END,
             assigned_to = CASE WHEN ? THEN ? ELSE assigned_to END,
             due_date = CASE WHEN ? THEN ? ELSE due_date END,
             status = CASE WHEN ? THEN ? ELSE status END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [
          payload.titleProvided,
          payload.title,
          payload.descriptionProvided,
          payload.description,
          payload.assignedToProvided,
          payload.assignedTo,
          payload.dueDateProvided,
          payload.dueDate,
          payload.statusProvided,
          payload.status,
          req.params.id,
          schoolId,
        ],
      );

      await trx.raw(
        `UPDATE collab_groups
         SET updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [task.group_id, schoolId],
      );
    });

    const updatedTask = await getCollaborationTaskById(req.params.id, schoolId);
    if (!updatedTask) {
      throw new AppError("Task not found", 404);
    }

    const response: StudentCollaborationTaskResponse = {
      status: "success",
      data: updatedTask,
    };
    res.json(response);
  }),
);

router.delete(
  "/tasks/:id",
  validate(studentCollaborationTaskParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCollaborationEmptyResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await requireActiveStudent(req);
    const task = await getCollaborationTask(req.params.id, schoolId);
    if (!task) {
      throw new AppError("Task not found", 404);
    }

    await ensureGroupMember(task.group_id, student, schoolId);

    await knex.transaction(async (trx) => {
      await trx.raw(
        `DELETE FROM collab_tasks
         WHERE id = ? AND school_id = ?`,
        [req.params.id, schoolId],
      );

      await trx.raw(
        `UPDATE collab_groups
         SET updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [task.group_id, schoolId],
      );
    });

    const response: StudentCollaborationEmptyResponse = {
      status: "success",
      data: null,
    };
    res.json(response);
  }),
);

export default router;
