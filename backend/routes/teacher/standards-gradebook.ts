import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";

interface StandardRow {
  id: string;
  code: string;
  title: string;
  description: string | null;
  subject: string | null;
  grade_level: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface StandardGradeRow {
  id: string;
  student_id: string;
  standard_id: string;
  course_id: string;
  teacher_id: string;
  mastery_level: "not-yet" | "developing" | "proficient" | "mastered";
  evidence: string | null;
  assessed_at: string;
  school_id: string;
}

const router = Router();
router.use(protect);

// GET /api/teacher/standards-gradebook/standards
router.get(
  "/standards",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const standards = db
      .prepare(
        `SELECT id, code, title, description, subject, grade_level, school_id, created_at, updated_at FROM standards WHERE school_id = ? ORDER BY subject, code`,
      )
      .all(req.user.school_id) as StandardRow[];
    res.json({ status: "success", data: standards });
  }),
);

// POST /api/teacher/standards-gradebook/standards
router.post(
  "/standards",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { code, title, description, subject, grade_level } = req.body as {
      code: string;
      title: string;
      description?: string;
      subject?: string;
      grade_level?: string;
    };
    if (!code || !title) throw new AppError("code and title are required", 400);
    const id = uuidv4();
    db.prepare(
      `INSERT INTO standards (id, code, title, description, subject, grade_level, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      code,
      title,
      description ?? null,
      subject ?? null,
      grade_level ?? null,
      req.user.school_id,
    );
    const row = db
      .prepare(
        `SELECT id, code, title, description, subject, grade_level, school_id, created_at, updated_at FROM standards WHERE id = ?`,
      )
      .get(id) as StandardRow;
    res.status(201).json({ status: "success", data: row });
  }),
);

// PUT /api/teacher/standards-gradebook/standards/:id
router.put(
  "/standards/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { code, title, description, subject, grade_level } = req.body as {
      code?: string;
      title?: string;
      description?: string;
      subject?: string;
      grade_level?: string;
    };
    const existing = db
      .prepare(
        `SELECT id, code, title, description, subject, grade_level, school_id, created_at, updated_at FROM standards WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as StandardRow | undefined;
    if (!existing) throw new AppError("Standard not found", 404);
    db.prepare(
      `UPDATE standards SET code = ?, title = ?, description = ?, subject = ?, grade_level = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(
      code ?? existing.code,
      title ?? existing.title,
      description ?? existing.description,
      subject ?? existing.subject,
      grade_level ?? existing.grade_level,
      req.params.id,
    );
    const updated = db
      .prepare(
        `SELECT id, code, title, description, subject, grade_level, school_id, created_at, updated_at FROM standards WHERE id = ?`,
      )
      .get(req.params.id) as StandardRow;
    res.json({ status: "success", data: updated });
  }),
);

// DELETE /api/teacher/standards-gradebook/standards/:id
router.delete(
  "/standards/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(`SELECT id FROM standards WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    if (!existing) throw new AppError("Standard not found", 404);
    db.prepare(`DELETE FROM standards WHERE id = ?`).run(req.params.id);
    res.json({ status: "success", data: null });
  }),
);

// GET /api/teacher/standards-gradebook/grades/:courseId
router.get(
  "/grades/:courseId",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const grades = db
      .prepare(
        `SELECT sg.*, s.name AS student_name, st.code AS standard_code, st.title AS standard_title
         FROM standard_grades sg
         JOIN students s ON s.id = sg.student_id
         JOIN standards st ON st.id = sg.standard_id
         WHERE sg.course_id = ? AND sg.teacher_id = ? AND sg.school_id = ?
         ORDER BY s.name, st.code`,
      )
      .all(
        req.params.courseId,
        req.user.id,
        req.user.school_id,
      ) as (StandardGradeRow & {
      student_name: string;
      standard_code: string;
      standard_title: string;
    })[];
    res.json({ status: "success", data: grades });
  }),
);

// POST /api/teacher/standards-gradebook/grades
router.post(
  "/grades",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { student_id, standard_id, course_id, mastery_level, evidence } =
      req.body as {
        student_id: string;
        standard_id: string;
        course_id: string;
        mastery_level: string;
        evidence?: string;
      };
    if (!student_id || !standard_id || !course_id || !mastery_level)
      throw new AppError(
        "student_id, standard_id, course_id, mastery_level are required",
        400,
      );
    const validLevels = ["not-yet", "developing", "proficient", "mastered"];
    if (!validLevels.includes(mastery_level))
      throw new AppError("Invalid mastery_level", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO standard_grades (id, student_id, standard_id, course_id, teacher_id, mastery_level, evidence, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(student_id, standard_id, course_id) DO UPDATE SET
         mastery_level = excluded.mastery_level,
         evidence = excluded.evidence,
         assessed_at = CURRENT_TIMESTAMP`,
    ).run(
      id,
      student_id,
      standard_id,
      course_id,
      req.user.id,
      mastery_level,
      evidence ?? null,
      req.user.school_id,
    );

    res.status(201).json({ status: "success", data: { id } });
  }),
);

export default router;
