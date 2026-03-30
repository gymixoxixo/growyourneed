import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { catchAsync } from "../../utils/error-handler";

interface CourseContentRow {
  id: string;
  course_id: string;
  course_name: string | null;
  teacher_id: string;
  teacher_name: string | null;
  title: string;
  content_type: "video" | "pdf" | "slides" | "link" | "document";
  file_url: string | null;
  description: string | null;
  order_index: number;
  school_id: string;
  created_at: string;
}

const router = Router();
router.use(protect);

// GET /api/student/content — list content (filter by course_id optional)
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const courseId = req.query.course_id as string | undefined;
    const content = courseId
      ? (db
          .prepare(
            `SELECT cc.*, c.name AS course_name, u.name AS teacher_name
             FROM course_content cc
             LEFT JOIN courses c ON cc.course_id = c.id
             LEFT JOIN users u ON cc.teacher_id = u.id
             WHERE cc.course_id = ? AND cc.school_id = ?
             ORDER BY cc.order_index ASC, cc.created_at DESC`,
          )
          .all(courseId, req.user.school_id) as CourseContentRow[])
      : (db
          .prepare(
            `SELECT cc.*, c.name AS course_name, u.name AS teacher_name
             FROM course_content cc
             LEFT JOIN courses c ON cc.course_id = c.id
             LEFT JOIN users u ON cc.teacher_id = u.id
             WHERE cc.school_id = ?
             ORDER BY cc.created_at DESC LIMIT 100`,
          )
          .all(req.user.school_id) as CourseContentRow[]);
    res.json({ status: "success", data: content });
  }),
);

// GET /api/student/content/recent — most recently added items
router.get(
  "/recent",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const content = db
      .prepare(
        `SELECT cc.*, c.name AS course_name, u.name AS teacher_name
         FROM course_content cc
         LEFT JOIN courses c ON cc.course_id = c.id
         LEFT JOIN users u ON cc.teacher_id = u.id
         WHERE cc.school_id = ?
         ORDER BY cc.created_at DESC LIMIT 20`,
      )
      .all(req.user.school_id) as CourseContentRow[];
    res.json({ status: "success", data: content });
  }),
);

// GET /api/student/content/:id — single content item
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const item = db
      .prepare(
        `SELECT cc.*, c.name AS course_name, u.name AS teacher_name
         FROM course_content cc
         LEFT JOIN courses c ON cc.course_id = c.id
         LEFT JOIN users u ON cc.teacher_id = u.id
         WHERE cc.id = ? AND cc.school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as CourseContentRow | undefined;
    if (!item) {
      res.status(404).json({ status: "error", message: "Content not found" });
      return;
    }
    res.json({ status: "success", data: item });
  }),
);

export default router;
