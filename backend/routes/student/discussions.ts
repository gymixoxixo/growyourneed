import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface DiscussionPostRow {
  id: string;
  course_id: string;
  course_name: string | null;
  student_id: string;
  author_name: string;
  title: string;
  body: string;
  parent_id: string | null;
  likes: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StudentRow {
  id: string;
  name: string;
}

function getStudent(email: string, schoolId: string): StudentRow | undefined {
  return db
    .prepare(
      "SELECT id, name FROM students WHERE email = ? AND school_id = ? AND status = 'active'",
    )
    .get(email, schoolId) as StudentRow | undefined;
}

const router = Router();
router.use(protect);

// GET /api/student/discussions — list posts (filter by course_id optional)
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const courseId = req.query.course_id as string | undefined;
    const posts = courseId
      ? (db
          .prepare(
            `SELECT dp.*, c.name AS course_name
             FROM discussion_posts dp
             LEFT JOIN courses c ON dp.course_id = c.id
             WHERE dp.course_id = ? AND dp.school_id = ? AND dp.parent_id IS NULL
             ORDER BY dp.created_at DESC LIMIT 100`,
          )
          .all(courseId, req.user.school_id) as DiscussionPostRow[])
      : (db
          .prepare(
            `SELECT dp.*, c.name AS course_name
             FROM discussion_posts dp
             LEFT JOIN courses c ON dp.course_id = c.id
             WHERE dp.school_id = ? AND dp.parent_id IS NULL
             ORDER BY dp.created_at DESC LIMIT 100`,
          )
          .all(req.user.school_id) as DiscussionPostRow[]);
    res.json({ status: "success", data: posts });
  }),
);

// GET /api/student/discussions/my-posts — only the logged-in student's posts
router.get(
  "/my-posts",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) {
      res.json({ status: "success", data: [] });
      return;
    }
    const posts = db
      .prepare(
        `SELECT dp.*, c.name AS course_name
         FROM discussion_posts dp
         LEFT JOIN courses c ON dp.course_id = c.id
         WHERE dp.student_id = ? AND dp.school_id = ?
         ORDER BY dp.created_at DESC LIMIT 100`,
      )
      .all(student.id, req.user.school_id) as DiscussionPostRow[];
    res.json({ status: "success", data: posts });
  }),
);

// GET /api/student/discussions/:id/replies
router.get(
  "/:id/replies",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const replies = db
      .prepare(
        `SELECT dp.*, c.name AS course_name
         FROM discussion_posts dp
         LEFT JOIN courses c ON dp.course_id = c.id
         WHERE dp.parent_id = ? AND dp.school_id = ?
         ORDER BY dp.created_at ASC`,
      )
      .all(req.params.id, req.user.school_id) as DiscussionPostRow[];
    res.json({ status: "success", data: replies });
  }),
);

// POST /api/student/discussions — create a new top-level post
router.post(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const { course_id, title, body } = req.body as {
      course_id: string;
      title: string;
      body: string;
    };
    if (!course_id || !title?.trim() || !body?.trim())
      throw new AppError("course_id, title and body are required", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO discussion_posts (id, course_id, student_id, author_name, title, body, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      course_id,
      student.id,
      student.name,
      title.trim().slice(0, 200),
      body.trim(),
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// POST /api/student/discussions/:id/reply — add a reply
router.post(
  "/:id/reply",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const parent = db
      .prepare(
        `SELECT id, course_id FROM discussion_posts WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as
      | { id: string; course_id: string }
      | undefined;
    if (!parent) throw new AppError("Post not found", 404);

    const { body } = req.body as { body: string };
    if (!body?.trim()) throw new AppError("Reply body is required", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO discussion_posts (id, course_id, student_id, author_name, title, body, parent_id, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      parent.course_id,
      student.id,
      student.name,
      "Re: reply",
      body.trim(),
      req.params.id,
      req.user.school_id,
    );
    res.status(201).json({ status: "success", data: { id } });
  }),
);

// DELETE /api/student/discussions/:id — delete own post
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const student = getStudent(req.user.email, req.user.school_id);
    if (!student) throw new AppError("Student profile not found", 404);

    const post = db
      .prepare(
        `SELECT id FROM discussion_posts WHERE id = ? AND student_id = ? AND school_id = ?`,
      )
      .get(req.params.id, student.id, req.user.school_id) as
      | { id: string }
      | undefined;
    if (!post) throw new AppError("Post not found or access denied", 404);

    db.prepare(`DELETE FROM discussion_posts WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

export default router;
