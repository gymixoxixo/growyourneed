import { type Response, Router } from "express";
import type {
  StudentContentType,
  StudentCourseContent,
  StudentCourseContentListResponse,
  StudentCourseContentResponse,
} from "../../../shared/student-content";
import { getSafeStudentContentUrl } from "../../../shared/student-content";
import { qAll, qGet } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import { getActiveStudentIdentity, requireStudentSchoolId } from "../../utils/student-identity";
import {
  studentContentEmptyQuerySchema,
  studentContentListQuerySchema,
  studentContentParamsSchema,
} from "../../validations";

const CONTENT_COLS = `cc.id,
  cc.course_id,
  c.name AS course_name,
  cc.teacher_id,
  u.name AS teacher_name,
  cc.title,
  cc.content_type,
  cc.file_url,
  cc.description,
  cc.order_index,
  cc.school_id,
  cc.created_at,
  cc.updated_at`;

type StudentContentRow = StudentCourseContent;

interface StudentContentListFilters {
  courseId?: string;
  contentType?: StudentContentType;
  limit: number;
  orderByCourseSequence: boolean;
}

function parseStudentContentType(value: string | undefined): StudentContentType | undefined {
  if (value === undefined) {
    return;
  }

  switch (value) {
    case "video":
    case "pdf":
    case "slides":
    case "link":
    case "document":
      return value;
    default:
      throw new AppError("Invalid content type", 400);
  }
}

async function listStudentContent(
  studentId: string,
  schoolId: string,
  filters: StudentContentListFilters,
): Promise<StudentCourseContent[]> {
  const whereParts = ["cc.school_id = ?"];
  const params: Array<string | number> = [schoolId];

  if (filters.courseId) {
    whereParts.push("cc.course_id = ?");
    params.push(filters.courseId);
  }

  if (filters.contentType) {
    whereParts.push("cc.content_type = ?");
    params.push(filters.contentType);
  }

  const orderBy = filters.orderByCourseSequence
    ? "cc.order_index ASC, cc.created_at DESC"
    : "cc.created_at DESC, cc.order_index ASC";

  const rows = await qAll<StudentContentRow>(
    `SELECT ${CONTENT_COLS}
       FROM course_content cc
       LEFT JOIN courses c
         ON c.id = cc.course_id
        AND c.school_id = cc.school_id
       LEFT JOIN users u
         ON u.id = cc.teacher_id
        AND u.school_id = cc.school_id
       WHERE ${whereParts.join(" AND ")}
         AND EXISTS (
           SELECT 1
           FROM enrollments e
           WHERE e.course_id = cc.course_id
             AND e.school_id = cc.school_id
             AND e.student_id = ?
             AND e.status = 'active'
       )
       ORDER BY ${orderBy}
       LIMIT ?`,
    [...params, studentId, filters.limit],
  );

  return rows.map(serializeStudentContent);
}

async function getStudentContentItem(
  studentId: string,
  schoolId: string,
  contentId: string,
): Promise<StudentCourseContent | undefined> {
  const row = await qGet<StudentContentRow>(
    `SELECT ${CONTENT_COLS}
       FROM course_content cc
       LEFT JOIN courses c
         ON c.id = cc.course_id
        AND c.school_id = cc.school_id
       LEFT JOIN users u
         ON u.id = cc.teacher_id
        AND u.school_id = cc.school_id
       WHERE cc.id = ?
         AND cc.school_id = ?
         AND EXISTS (
           SELECT 1
           FROM enrollments e
           WHERE e.course_id = cc.course_id
             AND e.school_id = cc.school_id
             AND e.student_id = ?
             AND e.status = 'active'
         )
       LIMIT 1`,
    [contentId, schoolId, studentId],
  );

  return row ? serializeStudentContent(row) : undefined;
}

function serializeStudentContent(row: StudentContentRow): StudentCourseContent {
  return {
    ...row,
    file_url: getSafeStudentContentUrl(row.file_url),
  };
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

// GET /api/student/content - content from the student's active enrollments
router.get(
  "/",
  validate(studentContentListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCourseContentListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await getActiveStudentIdentity(req);
    if (!student) {
      const response: StudentCourseContentListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const queryCourseId = req.query.course_id;
    const courseId = typeof queryCourseId === "string" ? queryCourseId : undefined;
    const queryContentType = req.query.content_type;
    const contentType = parseStudentContentType(
      typeof queryContentType === "string" ? queryContentType : undefined,
    );

    const response: StudentCourseContentListResponse = {
      status: "success",
      data: await listStudentContent(student.id, schoolId, {
        courseId,
        contentType,
        limit: 100,
        orderByCourseSequence: Boolean(courseId),
      }),
    };
    res.json(response);
  }),
);

// GET /api/student/content/recent - recently added content from active enrollments
router.get(
  "/recent",
  validate(studentContentEmptyQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCourseContentListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await getActiveStudentIdentity(req);
    if (!student) {
      const response: StudentCourseContentListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const response: StudentCourseContentListResponse = {
      status: "success",
      data: await listStudentContent(student.id, schoolId, {
        limit: 20,
        orderByCourseSequence: false,
      }),
    };
    res.json(response);
  }),
);

// GET /api/student/content/:id - one content item from an active enrolled course
router.get(
  "/:id",
  validate(studentContentParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentCourseContentResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = await getActiveStudentIdentity(req);
    if (!student) {
      throw new AppError("Content not found", 404);
    }

    const item = await getStudentContentItem(student.id, schoolId, req.params.id);
    if (!item) {
      throw new AppError("Content not found", 404);
    }

    const response: StudentCourseContentResponse = {
      status: "success",
      data: item,
    };
    res.json(response);
  }),
);

export default router;
