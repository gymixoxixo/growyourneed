import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface CollabGroupRow {
  id: string;
  name: string;
  description: string | null;
  course_id: string | null;
  course_name: string | null;
  created_by: string;
  member_count: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface CollabTaskRow {
  id: string;
  group_id: string;
  title: string;
  description: string | null;
  assigned_to: string | null;
  assigned_name: string | null;
  due_date: string | null;
  status: "todo" | "in-progress" | "done";
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StudentRow {
  id: string;
  name: string;
}

function getStudent(
  email: string,
  schoolId: string,
): StudentRow | undefined {
  return db
    .prepare(
      "SELECT id, name FROM students WHERE email = ? AND school_id = ? AND status = 'active'",
    )
    .get(email, schoolId) as StudentRow | undefined;
}

const router = Router();
router.use(protect);

// GET /api/student/collaborate/groups — groups I'm a member of
router.get(
  "/groups",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }
    const groups = db
      .prepare(
        `SELECT cg.*, c.name AS course_name,
                (SELECT COUNT(*) FROM collab_group_members WHERE group_id = cg.id) AS member_count
         FROM collab_groups cg
         LEFT JOIN courses c ON cg.course_id = c.id
         JOIN collab_group_members cgm ON cgm.group_id = cg.id AND cgm.student_id = ?
         WHERE cg.school_id = ?
         ORDER BY cg.updated_at DESC`,
      )
      .all(student.id, req.user.school_id) as CollabGroupRow[];
    res.json({ status: "success", data: groups });
  }),
);

// POST /api/student/collaborate/groups — create group
router.post(
  "/groups",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const { name, description, course_id } = req.body as {
      name: string;
      description?: string;
      course_id?: string;
    };
    if (!name?.trim()) throw new AppError("Group name is required", 400);

    const groupId = uuidv4();
    db.prepare(
      `INSERT INTO collab_groups (id, name, description, course_id, created_by, school_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      groupId,
      name.trim(),
      description?.trim() || null,
      course_id || null,
      student.id,
      req.user.school_id,
    );
    // Auto-add creator as owner member
    db.prepare(
      `INSERT OR IGNORE INTO collab_group_members (id, group_id, student_id, role, school_id)
       VALUES (?, ?, ?, 'owner', ?)`,
    ).run(uuidv4(), groupId, student.id, req.user.school_id);

    res.status(201).json({ status: "success", data: { id: groupId } });
  }),
);

// POST /api/student/collaborate/groups/:id/join — join a group
router.post(
  "/groups/:id/join",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const group = db
      .prepare(
        `SELECT id FROM collab_groups WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as { id: string } | undefined;
    if (!group) throw new AppError("Group not found", 404);

    db.prepare(
      `INSERT OR IGNORE INTO collab_group_members (id, group_id, student_id, role, school_id)
       VALUES (?, ?, ?, 'member', ?)`,
    ).run(uuidv4(), req.params.id, student.id, req.user.school_id);
    res.json({ status: "success", data: null });
  }),
);

// GET /api/student/collaborate/groups/:id/tasks
router.get(
  "/groups/:id/tasks",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const tasks = db
      .prepare(
        `SELECT ct.*, s.name AS assigned_name
         FROM collab_tasks ct
         LEFT JOIN students s ON ct.assigned_to = s.id
         WHERE ct.group_id = ? AND ct.school_id = ?
         ORDER BY ct.status ASC, ct.due_date ASC`,
      )
      .all(req.params.id, req.user.school_id) as CollabTaskRow[];
    res.json({ status: "success", data: tasks });
  }),
);

// POST /api/student/collaborate/groups/:id/tasks — create task
router.post(
  "/groups/:id/tasks",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    // Verify student is a member
    const membership = db
      .prepare(
        `SELECT id FROM collab_group_members WHERE group_id = ? AND student_id = ?`,
      )
      .get(req.params.id, student.id) as { id: string } | undefined;
    if (!membership) throw new AppError("Not a group member", 403);

    const { title, description, assigned_to, due_date } = req.body as {
      title: string;
      description?: string;
      assigned_to?: string;
      due_date?: string;
    };
    if (!title?.trim()) throw new AppError("Task title is required", 400);

    const taskId = uuidv4();
    db.prepare(
      `INSERT INTO collab_tasks (id, group_id, title, description, assigned_to, due_date, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      taskId,
      req.params.id,
      title.trim(),
      description?.trim() || null,
      assigned_to || null,
      due_date || null,
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id: taskId } });
  }),
);

// PUT /api/student/collaborate/tasks/:id — update task status
router.put(
  "/tasks/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const task = db
      .prepare(`SELECT id FROM collab_tasks WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id) as { id: string } | undefined;
    if (!task) throw new AppError("Task not found", 404);

    const { status } = req.body as { status: string };
    const validStatuses = ["todo", "in-progress", "done"];
    if (!validStatuses.includes(status)) throw new AppError("Invalid status", 400);

    db.prepare(
      `UPDATE collab_tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(status, req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
