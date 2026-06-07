import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  studentDiscussionReplyBodyMaxLength,
  studentDiscussionTitleMaxLength,
  type StudentDiscussionEmptyResponse,
  type StudentDiscussionMutationResponse,
  type StudentDiscussionPost,
  type StudentDiscussionPostCreatePayload,
  type StudentDiscussionPostListResponse,
  type StudentDiscussionPostResponse,
  type StudentDiscussionPostUpdatePayload,
  type StudentDiscussionReplyCreatePayload,
} from "../../../shared/student-discussions";
import { AppError, catchAsync } from "../../utils/error-handler";
import type { ActiveStudentIdentity } from "../../utils/student-identity";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import {
  studentDiscussionEmptyQuerySchema,
  studentDiscussionListQuerySchema,
  studentDiscussionPostCreateSchema,
  studentDiscussionPostParamsSchema,
  studentDiscussionPostUpdateSchema,
  studentDiscussionReplyCreateSchema,
} from "../../validations";

interface AccessibleCourseRow {
  id: string;
}

interface ParentDiscussionRow {
  id: string;
  course_id: string;
  title: string;
}

interface OwnedDiscussionRow {
  id: string;
  course_id: string;
  parent_id: string | null;
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

function requireActiveStudent(req: AuthRequest): ActiveStudentIdentity {
  const student = getActiveStudentIdentity(req);
  if (!student) {
    throw new AppError("Student profile not found", 404);
  }
  return student;
}

function getAccessibleCourse(
  courseId: string,
  studentId: string,
  schoolId: string,
): AccessibleCourseRow | null {
  const course = db
    .prepare(
      `SELECT c.id
       FROM courses c
       JOIN enrollments e
         ON e.course_id = c.id
        AND e.school_id = c.school_id
        AND e.student_id = ?
        AND e.status = 'active'
       WHERE c.id = ?
         AND c.school_id = ?
         AND c.status = 'active'
       LIMIT 1`,
    )
    .get(studentId, courseId, schoolId) as AccessibleCourseRow | undefined;

  return course ?? null;
}

function ensureAccessibleCourse(
  courseId: string,
  studentId: string,
  schoolId: string,
): void {
  const course = getAccessibleCourse(courseId, studentId, schoolId);
  if (!course) {
    throw new AppError("Course not found", 404);
  }
}

function getAccessibleTopLevelPost(
  postId: string,
  studentId: string,
  schoolId: string,
): ParentDiscussionRow | null {
  const post = db
    .prepare(
      `SELECT dp.id,
              dp.course_id,
              dp.title
       FROM discussion_posts dp
       JOIN courses c
         ON c.id = dp.course_id
        AND c.school_id = dp.school_id
        AND c.status = 'active'
       JOIN enrollments e
         ON e.course_id = dp.course_id
        AND e.school_id = dp.school_id
        AND e.student_id = ?
        AND e.status = 'active'
       WHERE dp.id = ?
         AND dp.school_id = ?
         AND dp.parent_id IS NULL
       LIMIT 1`,
    )
    .get(studentId, postId, schoolId) as ParentDiscussionRow | undefined;

  return post ?? null;
}

function discussionSelectSql() {
  return `SELECT dp.id,
                 dp.course_id,
                 c.name AS course_name,
                 dp.student_id,
                 dp.author_name,
                 dp.title,
                 dp.body,
                 dp.parent_id,
                 COALESCE(dp.likes, 0) AS likes,
                 dp.school_id,
                 dp.created_at,
                 dp.updated_at
          FROM discussion_posts dp
          JOIN courses c
            ON c.id = dp.course_id
           AND c.school_id = dp.school_id
           AND c.status = 'active'`;
}

function getOwnedDiscussionPost(
  postId: string,
  studentId: string,
  schoolId: string,
): OwnedDiscussionRow | null {
  const post = db
    .prepare(
      `SELECT id,
              course_id,
              parent_id
       FROM discussion_posts
       WHERE id = ?
         AND student_id = ?
         AND school_id = ?
       LIMIT 1`,
    )
    .get(postId, studentId, schoolId) as OwnedDiscussionRow | undefined;

  return post ?? null;
}

function getDiscussionPostById(
  postId: string,
  schoolId: string,
): StudentDiscussionPost | null {
  const post = db
    .prepare(
      `SELECT dp.id,
              dp.course_id,
              c.name AS course_name,
              dp.student_id,
              dp.author_name,
              dp.title,
              dp.body,
              dp.parent_id,
              COALESCE(dp.likes, 0) AS likes,
              dp.school_id,
              dp.created_at,
              dp.updated_at
       FROM discussion_posts dp
       LEFT JOIN courses c
         ON c.id = dp.course_id
        AND c.school_id = dp.school_id
       WHERE dp.id = ?
         AND dp.school_id = ?
       LIMIT 1`,
    )
    .get(postId, schoolId) as StudentDiscussionPost | undefined;

  return post ?? null;
}

router.get(
  "/",
  validate(studentDiscussionListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentDiscussionPostListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      const response: StudentDiscussionPostListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const courseId =
      typeof req.query.course_id === "string" ? req.query.course_id : undefined;
    if (courseId) {
      ensureAccessibleCourse(courseId, student.id, schoolId);
    }

    const posts = courseId
      ? (db
          .prepare(
            `${discussionSelectSql()}
             JOIN enrollments e
               ON e.course_id = dp.course_id
              AND e.school_id = dp.school_id
              AND e.student_id = ?
              AND e.status = 'active'
             WHERE dp.school_id = ?
               AND dp.parent_id IS NULL
               AND dp.course_id = ?
             ORDER BY dp.created_at DESC, dp.id DESC
             LIMIT 100`,
          )
          .all(student.id, schoolId, courseId) as StudentDiscussionPost[])
      : (db
          .prepare(
            `${discussionSelectSql()}
             JOIN enrollments e
               ON e.course_id = dp.course_id
              AND e.school_id = dp.school_id
              AND e.student_id = ?
              AND e.status = 'active'
             WHERE dp.school_id = ?
               AND dp.parent_id IS NULL
             ORDER BY dp.created_at DESC, dp.id DESC
             LIMIT 100`,
          )
          .all(student.id, schoolId) as StudentDiscussionPost[]);

    const response: StudentDiscussionPostListResponse = {
      status: "success",
      data: posts,
    };
    res.json(response);
  }),
);

router.get(
  "/my-posts",
  validate(studentDiscussionEmptyQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentDiscussionPostListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      const response: StudentDiscussionPostListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const posts = db
      .prepare(
        `${discussionSelectSql()}
         JOIN enrollments e
           ON e.course_id = dp.course_id
          AND e.school_id = dp.school_id
          AND e.student_id = ?
          AND e.status = 'active'
         WHERE dp.student_id = ?
           AND dp.school_id = ?
         ORDER BY dp.created_at DESC, dp.id DESC
         LIMIT 100`,
      )
      .all(student.id, student.id, schoolId) as StudentDiscussionPost[];

    const response: StudentDiscussionPostListResponse = {
      status: "success",
      data: posts,
    };
    res.json(response);
  }),
);

router.get(
  "/:id/replies",
  validate(studentDiscussionPostParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentDiscussionPostListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);
    if (!student) {
      const response: StudentDiscussionPostListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const parent = getAccessibleTopLevelPost(req.params.id, student.id, schoolId);
    if (!parent) {
      throw new AppError("Post not found", 404);
    }

    const replies = db
      .prepare(
        `${discussionSelectSql()}
         WHERE dp.parent_id = ?
           AND dp.school_id = ?
           AND dp.course_id = ?
         ORDER BY dp.created_at ASC, dp.id ASC`,
      )
      .all(req.params.id, schoolId, parent.course_id) as StudentDiscussionPost[];

    const response: StudentDiscussionPostListResponse = {
      status: "success",
      data: replies,
    };
    res.json(response);
  }),
);

router.post(
  "/",
  validate(studentDiscussionPostCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentDiscussionMutationResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = requireActiveStudent(req);
    const { course_id, title, body } =
      req.body as StudentDiscussionPostCreatePayload;

    ensureAccessibleCourse(course_id, student.id, schoolId);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO discussion_posts (
         id,
         course_id,
         student_id,
         author_name,
         title,
         body,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      course_id,
      student.id,
      student.name,
      title.trim(),
      body.trim(),
      schoolId,
    );

    const createdPost = getDiscussionPostById(id, schoolId);
    if (!createdPost) {
      throw new AppError("Discussion post could not be loaded", 500);
    }

    const response: StudentDiscussionMutationResponse = {
      status: "success",
      data: createdPost,
    };
    res.status(201).json(response);
  }),
);

router.post(
  "/:id/reply",
  validate(studentDiscussionReplyCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentDiscussionMutationResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = requireActiveStudent(req);
    const parent = getAccessibleTopLevelPost(req.params.id, student.id, schoolId);
    if (!parent) {
      throw new AppError("Post not found", 404);
    }

    const { body } = req.body as StudentDiscussionReplyCreatePayload;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO discussion_posts (
         id,
         course_id,
         student_id,
         author_name,
         title,
         body,
         parent_id,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      parent.course_id,
      student.id,
      student.name,
      `Re: ${parent.title}`.slice(0, studentDiscussionTitleMaxLength),
      body.trim(),
      parent.id,
      schoolId,
    );

    const createdReply = getDiscussionPostById(id, schoolId);
    if (!createdReply) {
      throw new AppError("Discussion reply could not be loaded", 500);
    }

    const response: StudentDiscussionMutationResponse = {
      status: "success",
      data: createdReply,
    };
    res.status(201).json(response);
  }),
);

router.put(
  "/:id",
  validate(studentDiscussionPostUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentDiscussionPostResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = requireActiveStudent(req);
    const post = getOwnedDiscussionPost(req.params.id, student.id, schoolId);
    if (!post) {
      throw new AppError("Post not found", 404);
    }

    const payload = req.body as StudentDiscussionPostUpdatePayload;
    const titleProvided = Object.prototype.hasOwnProperty.call(payload, "title");
    const bodyProvided = Object.prototype.hasOwnProperty.call(payload, "body");
    const trimmedTitle = titleProvided ? payload.title?.trim() : undefined;
    const trimmedBody = bodyProvided ? payload.body?.trim() : undefined;

    if (post.parent_id !== null && titleProvided) {
      throw new AppError("Reply titles are generated automatically", 400);
    }

    if (
      post.parent_id !== null &&
      trimmedBody &&
      trimmedBody.length > studentDiscussionReplyBodyMaxLength
    ) {
      throw new AppError(
        `Reply body must be ${studentDiscussionReplyBodyMaxLength} characters or fewer`,
        400,
      );
    }

    db.prepare(
      `UPDATE discussion_posts
       SET title = CASE WHEN ? THEN ? ELSE title END,
           body = CASE WHEN ? THEN ? ELSE body END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?
         AND student_id = ?
         AND school_id = ?`,
    ).run(
      titleProvided ? 1 : 0,
      trimmedTitle ?? null,
      bodyProvided ? 1 : 0,
      trimmedBody ?? null,
      req.params.id,
      student.id,
      schoolId,
    );

    const updatedPost = getDiscussionPostById(req.params.id, schoolId);
    if (!updatedPost) {
      throw new AppError("Post not found", 404);
    }

    const response: StudentDiscussionPostResponse = {
      status: "success",
      data: updatedPost,
    };
    res.json(response);
  }),
);

router.delete(
  "/:id",
  validate(studentDiscussionPostParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentDiscussionEmptyResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = requireActiveStudent(req);
    const post = getOwnedDiscussionPost(req.params.id, student.id, schoolId);
    if (!post) {
      throw new AppError("Post not found", 404);
    }

    const deletePost = db.transaction(() => {
      db.prepare(
        `DELETE FROM discussion_posts
         WHERE parent_id = ?
           AND school_id = ?
           AND course_id = ?`,
      ).run(req.params.id, schoolId, post.course_id);

      db.prepare(
        `DELETE FROM discussion_posts
         WHERE id = ?
           AND student_id = ?
           AND school_id = ?`,
      ).run(req.params.id, student.id, schoolId);
    });
    deletePost();

    const response: StudentDiscussionEmptyResponse = {
      status: "success",
      data: null,
    };
    res.json(response);
  }),
);

export default router;
