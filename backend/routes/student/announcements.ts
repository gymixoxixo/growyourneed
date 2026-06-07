import { Response, Router } from "express";
import type { ParsedQs } from "qs";
import type {
  StudentAnnouncement,
  StudentAnnouncementListResponse,
  StudentAnnouncementPriority,
  StudentAnnouncementAudience,
} from "../../../shared/student-announcements";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import { AppError, catchAsync } from "../../utils/error-handler";
import { studentAnnouncementListQuerySchema } from "../../validations";

interface StudentAnnouncementRow {
  id: string;
  title: string;
  content: string;
  author_id: string | null;
  author_name: string | null;
  target_audience: StudentAnnouncementAudience;
  priority: StudentAnnouncementPriority;
  status: "published";
  expires_at: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const COLS = `a.id, a.title, a.content, a.author_id, u.name AS author_name,
  a.target_audience, a.priority, a.status, a.expires_at, a.school_id,
  a.created_at, a.updated_at`;

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

type StudentAnnouncementQueryValue =
  | string
  | string[]
  | ParsedQs
  | ParsedQs[]
  | undefined;

function getOptionalQueryString(
  value: StudentAnnouncementQueryValue,
  label: string,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new AppError(`Invalid announcement ${label}`, 400);
  }

  const trimmed = value.trim();
  return trimmed || undefined;
}

function getOptionalAudience(
  value: StudentAnnouncementQueryValue,
): StudentAnnouncementAudience | undefined {
  const audience = getOptionalQueryString(value, "audience");
  switch (audience) {
    case undefined:
    case "all":
    case "students":
      return audience;
    default:
      throw new AppError("Invalid announcement audience", 400);
  }
}

function getOptionalPriority(
  value: StudentAnnouncementQueryValue,
): StudentAnnouncementPriority | undefined {
  const priority = getOptionalQueryString(value, "priority");
  switch (priority) {
    case undefined:
    case "low":
    case "normal":
    case "high":
    case "urgent":
      return priority;
    default:
      throw new AppError("Invalid announcement priority", 400);
  }
}

function serializeAnnouncement(
  announcement: StudentAnnouncementRow,
): StudentAnnouncement {
  return {
    id: announcement.id,
    title: announcement.title,
    content: announcement.content,
    author_id: announcement.author_id,
    author_name: announcement.author_name,
    target_audience: announcement.target_audience,
    priority: announcement.priority,
    status: announcement.status,
    expires_at: announcement.expires_at,
    school_id: announcement.school_id,
    created_at: announcement.created_at,
    updated_at: announcement.updated_at,
  };
}

router.get(
  "/",
  validate(studentAnnouncementListQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentAnnouncementListResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);

    if (!student) {
      const response: StudentAnnouncementListResponse = {
        status: "success",
        data: [],
      };
      res.json(response);
      return;
    }

    const search = getOptionalQueryString(req.query.q, "search");
    const targetAudience = getOptionalAudience(req.query.target_audience);
    const priority = getOptionalPriority(req.query.priority);
    const searchPattern = search ? `%${search}%` : null;

    const announcements = db
      .prepare(
        `SELECT ${COLS}
       FROM announcements a
       LEFT JOIN users u
         ON a.author_id = u.id
        AND a.school_id = u.school_id
       WHERE a.school_id = ?
         AND a.status = 'published'
         AND a.target_audience IN ('all', 'students')
         AND (a.expires_at IS NULL OR datetime(a.expires_at) >= datetime('now'))
         AND (? IS NULL OR a.target_audience = ?)
         AND (? IS NULL OR a.priority = ?)
         AND (
           ? IS NULL
           OR a.title LIKE ?
           OR a.content LIKE ?
           OR COALESCE(u.name, '') LIKE ?
         )
       ORDER BY a.created_at DESC, a.id ASC`,
      )
      .all(
        schoolId,
        targetAudience ?? null,
        targetAudience ?? null,
        priority ?? null,
        priority ?? null,
        searchPattern,
        searchPattern,
        searchPattern,
        searchPattern,
      ) as StudentAnnouncementRow[];

    const response: StudentAnnouncementListResponse = {
      status: "success",
      data: announcements.map(serializeAnnouncement),
    };

    res.json(response);
  }),
);

export default router;
