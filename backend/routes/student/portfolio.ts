import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import type {
  StudentPortfolioCreateResponse,
  StudentPortfolioCreatePayload,
  StudentPortfolioEmptyResponse,
  StudentPortfolioItemResponse,
  StudentPortfolioItem,
  StudentPortfolioListResponse,
  StudentPortfolioUpdatePayload,
} from "../../../shared/student-portfolio";
import { getSafeStudentPortfolioFileUrl } from "../../../shared/student-portfolio";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  studentPortfolioCreateSchema,
  studentPortfolioItemParamsSchema,
  studentPortfolioListQuerySchema,
  studentPortfolioUpdateSchema,
} from "../../validations";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

function nullableTrimmed(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function nullableSafeFileUrl(value: string | null | undefined): string | null {
  return getSafeStudentPortfolioFileUrl(value);
}

function serializePortfolioItem(item: StudentPortfolioItem): StudentPortfolioItem {
  return {
    ...item,
    file_url: getSafeStudentPortfolioFileUrl(item.file_url),
  };
}

function getOwnedPortfolioItem(
  itemId: string,
  studentId: string,
  schoolId: string,
): StudentPortfolioItem {
  const item = db
    .prepare(
      `SELECT id,
              student_id,
              title,
              description,
              category,
              file_url,
              achievement_date,
              school_id,
              created_at,
              updated_at
       FROM portfolio_items
       WHERE id = ? AND student_id = ? AND school_id = ?`,
    )
    .get(itemId, studentId, schoolId) as StudentPortfolioItem | undefined;

  if (!item) {
    throw new AppError("Portfolio item not found", 404);
  }

  return item;
}

router.get(
  "/",
  validate(studentPortfolioListQuerySchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentPortfolioListResponse>) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        const response: StudentPortfolioListResponse = {
          status: "success",
          data: [],
        };
        res.json(response);
        return;
      }

      const items = db
        .prepare(
          `SELECT id,
                student_id,
                title,
                description,
                category,
                file_url,
                achievement_date,
                school_id,
                created_at,
                updated_at
         FROM portfolio_items
         WHERE student_id = ? AND school_id = ?
         ORDER BY achievement_date DESC, created_at DESC`,
        )
        .all(student.id, schoolId) as StudentPortfolioItem[];

      const response: StudentPortfolioListResponse = {
        status: "success",
        data: items.map(serializePortfolioItem),
      };
      res.json(response);
    },
  ),
);

router.post(
  "/",
  validate(studentPortfolioCreateSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentPortfolioCreateResponse>) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        throw new AppError("Student profile not found", 404);
      }

      const { title, description, category, file_url, achievement_date } =
        req.body as StudentPortfolioCreatePayload;

      const id = uuidv4();
      db.prepare(
        `INSERT INTO portfolio_items (
         id,
         student_id,
         title,
         description,
         category,
         file_url,
         achievement_date,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        student.id,
        title.trim(),
        nullableTrimmed(description),
        category,
        nullableSafeFileUrl(file_url),
        nullableTrimmed(achievement_date),
        schoolId,
      );

      const response: StudentPortfolioCreateResponse = {
        status: "success",
        data: serializePortfolioItem(
          getOwnedPortfolioItem(id, student.id, schoolId),
        ),
      };
      res.status(201).json(response);
    },
  ),
);

router.put(
  "/:id",
  validate(studentPortfolioUpdateSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentPortfolioItemResponse>) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        throw new AppError("Student profile not found", 404);
      }

      const item = getOwnedPortfolioItem(req.params.id, student.id, schoolId);
      const payload = req.body as StudentPortfolioUpdatePayload;
      const hasDescription = Object.prototype.hasOwnProperty.call(
        payload,
        "description",
      );
      const hasFileUrl = Object.prototype.hasOwnProperty.call(
        payload,
        "file_url",
      );
      const hasAchievementDate = Object.prototype.hasOwnProperty.call(
        payload,
        "achievement_date",
      );
      const nextTitle =
        payload.title === undefined ? item.title : payload.title.trim();
      const nextDescription = hasDescription
        ? nullableTrimmed(payload.description)
        : item.description;
      const nextCategory = payload.category ?? item.category;
      const nextFileUrl = hasFileUrl
        ? nullableSafeFileUrl(payload.file_url)
        : item.file_url;
      const nextAchievementDate = hasAchievementDate
        ? nullableTrimmed(payload.achievement_date)
        : item.achievement_date;

      db.prepare(
        `UPDATE portfolio_items
         SET title = ?,
             description = ?,
             category = ?,
             file_url = ?,
             achievement_date = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND student_id = ? AND school_id = ?`,
      ).run(
        nextTitle,
        nextDescription,
        nextCategory,
        nextFileUrl,
        nextAchievementDate,
        req.params.id,
        student.id,
        schoolId,
      );

      const response: StudentPortfolioItemResponse = {
        status: "success",
        data: serializePortfolioItem(
          getOwnedPortfolioItem(req.params.id, student.id, schoolId),
        ),
      };
      res.json(response);
    },
  ),
);

router.delete(
  "/:id",
  validate(studentPortfolioItemParamsSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentPortfolioEmptyResponse>) => {
      const schoolId = requireStudentSchoolId(req);
      const student = getActiveStudentIdentity(req);
      if (!student) {
        throw new AppError("Student profile not found", 404);
      }

      getOwnedPortfolioItem(req.params.id, student.id, schoolId);

      db.prepare(
        `DELETE FROM portfolio_items
      WHERE id = ? AND student_id = ? AND school_id = ?`,
      ).run(req.params.id, student.id, schoolId);

      const response: StudentPortfolioEmptyResponse = {
        status: "success",
        data: null,
      };
      res.json(response);
    },
  ),
);

export default router;
