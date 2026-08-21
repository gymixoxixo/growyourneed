import { type Response, Router } from "express";
import { qAll } from "../db-query";
import { type AuthRequest, protect } from "../middleware/auth";
import { catchAsync } from "../utils/error-handler";

const router = Router();

router.use(protect);

interface FilterSearchResult {
  id: string;
  title: string;
  type: string;
}

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;

    if (!q) {
      return res.json({ status: "success", data: [] });
    }

    const query = `%${q}%`;
    const schoolId = req.user.school_id;
    const searchParams = [schoolId, query, query];

    // Search across multiple tables
    const students = await qAll<FilterSearchResult>(
      'SELECT id, name as title, "Student" as type FROM students WHERE school_id = ? AND (name LIKE ? OR email LIKE ?)',
      searchParams,
    );

    const users = await qAll<FilterSearchResult>(
      "SELECT id, name as title, role as type FROM users WHERE school_id = ? AND (name LIKE ? OR email LIKE ?)",
      searchParams,
    );

    const courses = await qAll<FilterSearchResult>(
      'SELECT id, name as title, "Course" as type FROM courses WHERE school_id = ? AND (name LIKE ? OR code LIKE ?)',
      searchParams,
    );

    const results = [...students, ...users, ...courses];

    res.json({
      status: "success",
      data: results,
    });
  }),
);

export default router;
